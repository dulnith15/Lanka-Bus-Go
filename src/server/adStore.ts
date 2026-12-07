import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  AD_DATE_MAX_LEN,
  AD_DESCRIPTION_MAX_LEN,
  AD_ID_PATTERN,
  AD_MAX_IMAGES_PER_AD,
  AD_TITLE_MAX_LEN,
  AD_URL_MAX_LEN,
  type AdvertisementImageRef,
  type AdvertisementMimeType,
  type AdvertisementRecord
} from '../types/advertisement.ts';
import { filterActiveScheduledAds, sanitizeAdDestinationUrl, sortAdvertisements } from '../utils/adScheduler.ts';

const DATA_DIR = path.resolve(process.cwd(), '.data');
const ADS_FILE = path.join(DATA_DIR, 'advertisements.json');
const AD_UPLOADS_DIR = path.join(DATA_DIR, 'ad-uploads');

interface PersistedAdsStore {
  ads: AdvertisementRecord[];
  deletedAdIds: string[];
  updatedAt: string;
}

const DEFAULT_ADS_STORE: PersistedAdsStore = {
  ads: [],
  deletedAdIds: [],
  updatedAt: new Date(0).toISOString()
};

let adLock: Promise<unknown> = Promise.resolve();

function withAdLock<T>(fn: () => Promise<T>): Promise<T> {
  const next = adLock.then(fn, fn);
  adLock = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

function ensureAdDirs(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(AD_UPLOADS_DIR)) {
    fs.mkdirSync(AD_UPLOADS_DIR, { recursive: true });
  }
}

function readAdsStoreSync(): PersistedAdsStore {
  ensureAdDirs();
  if (!fs.existsSync(ADS_FILE)) {
    return { ...DEFAULT_ADS_STORE };
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(ADS_FILE, 'utf8')) as Partial<PersistedAdsStore>;
    return {
      ads: Array.isArray(parsed.ads) ? parsed.ads : [],
      deletedAdIds: Array.isArray(parsed.deletedAdIds) ? parsed.deletedAdIds : [],
      updatedAt: parsed.updatedAt || new Date().toISOString()
    };
  } catch {
    return { ...DEFAULT_ADS_STORE };
  }
}

function writeAdsStoreSync(store: PersistedAdsStore): void {
  ensureAdDirs();
  const tempPath = `${ADS_FILE}.${Date.now()}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(store, null, 2), 'utf8');
  fs.renameSync(tempPath, ADS_FILE);
}

function detectImageTypeFromMagicBytes(buf: Buffer): { mimeType: AdvertisementMimeType; ext: string } | null {
  if (buf.length < 12) return null;

  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { mimeType: 'image/jpeg', ext: 'jpg' };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return { mimeType: 'image/png', ext: 'png' };
  }

  // WebP: RIFF....WEBP
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { mimeType: 'image/webp', ext: 'webp' };
  }

  return null;
}

export function resolveSafeAdMediaPath(
  fileName: string
): { filePath: string; contentType: AdvertisementMimeType } | null {
  if (!/^[a-zA-Z0-9_\-]+\.(jpg|jpeg|png|webp)$/i.test(fileName)) {
    return null;
  }
  const safeName = path.basename(fileName);
  const fullPath = path.join(AD_UPLOADS_DIR, safeName);
  if (!fullPath.startsWith(AD_UPLOADS_DIR + path.sep) || !fs.existsSync(fullPath)) {
    return null;
  }
  const ext = safeName.split('.').pop()?.toLowerCase();
  const contentType: AdvertisementMimeType =
    ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';
  return { filePath: fullPath, contentType };
}

export async function saveUploadedAdImage(payload: {
  fileName: string;
  base64Data: string;
  mobileBase64Data?: string;
  width?: number;
  height?: number;
}): Promise<AdvertisementImageRef> {
  return withAdLock(async () => {
    ensureAdDirs();

    const cleanBase64 = String(payload.base64Data || '').replace(/^data:image\/[a-zA-Z+]+;base64,/, '');
    if (!cleanBase64) {
      throw Object.assign(new Error('Empty image payload.'), { status: 400 });
    }

    const rawBuf = Buffer.from(cleanBase64, 'base64');
    if (rawBuf.length === 0 || rawBuf.length > 15 * 1024 * 1024) {
      throw Object.assign(new Error('Image size must be between 1 byte and 15 MB.'), { status: 400 });
    }

    const detected = detectImageTypeFromMagicBytes(rawBuf);
    if (!detected) {
      throw Object.assign(
        new Error('Invalid image file. Only valid JPG, JPEG, PNG, and WebP images are supported.'),
        { status: 400 }
      );
    }

    const imageId = `ADIMG_${Date.now()}_${crypto.randomBytes(5).toString('hex')}`;
    const originalFileName = `${imageId}.${detected.ext}`;
    const originalPath = path.join(AD_UPLOADS_DIR, originalFileName);
    fs.writeFileSync(originalPath, rawBuf);

    let mobileImageUrl: string | undefined;
    let mobileSizeBytes: number | undefined;

    if (payload.mobileBase64Data) {
      const cleanMobile = String(payload.mobileBase64Data).replace(
        /^data:image\/[a-zA-Z+]+;base64,/,
        ''
      );
      const mobileBuf = Buffer.from(cleanMobile, 'base64');
      const mobileDetected = detectImageTypeFromMagicBytes(mobileBuf);
      if (mobileDetected && mobileBuf.length > 0 && mobileBuf.length < rawBuf.length) {
        const mobileFileName = `${imageId}-mobile.${mobileDetected.ext}`;
        fs.writeFileSync(path.join(AD_UPLOADS_DIR, mobileFileName), mobileBuf);
        mobileImageUrl = `/media/ads/${mobileFileName}`;
        mobileSizeBytes = mobileBuf.length;
      }
    }

    const width = Number.isFinite(Number(payload.width)) ? Math.max(1, Math.round(Number(payload.width))) : 1600;
    const height = Number.isFinite(Number(payload.height))
      ? Math.max(1, Math.round(Number(payload.height)))
      : 900;

    return {
      id: imageId,
      imageUrl: `/media/ads/${originalFileName}`,
      mobileImageUrl,
      fileName: String(payload.fileName || originalFileName).slice(0, 240),
      mimeType: detected.mimeType,
      width,
      height,
      sizeBytes: rawBuf.length,
      mobileSizeBytes
    };
  });
}

function sanitizeAdvertisementPayload(
  input: Partial<AdvertisementRecord>,
  existing?: AdvertisementRecord
): AdvertisementRecord {
  const nowIso = new Date().toISOString();
  const rawId = String(input.id || existing?.id || `AD_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`).trim();
  const id = AD_ID_PATTERN.test(rawId)
    ? rawId.slice(0, 128)
    : `AD_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;

  const title = String(input.title ?? existing?.title ?? '').trim().slice(0, AD_TITLE_MAX_LEN);
  if (!title) {
    throw Object.assign(new Error('Advertisement title is required.'), { status: 400 });
  }

  const description = String(input.description ?? existing?.description ?? '')
    .trim()
    .slice(0, AD_DESCRIPTION_MAX_LEN);
  const rawUrl = String(input.destinationUrl ?? existing?.destinationUrl ?? '').trim();
  const destinationUrl = rawUrl ? sanitizeAdDestinationUrl(rawUrl) : '';
  if (rawUrl && !destinationUrl) {
    throw Object.assign(
      new Error('Destination URL must be a valid http:// or https:// web address.'),
      { status: 400 }
    );
  }

  const startDate = String(input.startDate ?? existing?.startDate ?? '').trim().slice(0, AD_DATE_MAX_LEN);
  const endDate = String(input.endDate ?? existing?.endDate ?? '').trim().slice(0, AD_DATE_MAX_LEN);
  if (!startDate || !endDate) {
    throw Object.assign(new Error('Start date and end date are required.'), { status: 400 });
  }
  if (endDate < startDate) {
    throw Object.assign(new Error('End date cannot be earlier than start date.'), { status: 400 });
  }

  const rawImages = Array.isArray(input.images)
    ? input.images
    : existing?.images || [];
  const images: AdvertisementImageRef[] = rawImages
    .filter((img) => Boolean(img?.imageUrl))
    .slice(0, AD_MAX_IMAGES_PER_AD)
    .map((img, idx) => ({
      id: String(img.id || `${id}_img_${idx}`).slice(0, 128),
      imageUrl: String(img.imageUrl).slice(0, AD_URL_MAX_LEN),
      mobileImageUrl: img.mobileImageUrl ? String(img.mobileImageUrl).slice(0, AD_URL_MAX_LEN) : undefined,
      fileName: String(img.fileName || `image-${idx + 1}`).slice(0, 240),
      mimeType: img.mimeType || 'image/jpeg',
      width: Number.isFinite(Number(img.width)) ? Math.max(1, Math.round(Number(img.width))) : 1600,
      height: Number.isFinite(Number(img.height)) ? Math.max(1, Math.round(Number(img.height))) : 900,
      sizeBytes: Number.isFinite(Number(img.sizeBytes)) ? Math.max(0, Math.round(Number(img.sizeBytes))) : 0,
      mobileSizeBytes:
        img.mobileSizeBytes !== undefined && Number.isFinite(Number(img.mobileSizeBytes))
          ? Math.max(0, Math.round(Number(img.mobileSizeBytes)))
          : undefined
    }));

  if (images.length === 0) {
    throw Object.assign(new Error('Please upload at least one advertisement image.'), { status: 400 });
  }

  const imageUrls = images.map((i) => i.imageUrl);
  const mobileImageUrls = images.map((i) => i.mobileImageUrl || i.imageUrl);
  const firstImg = images[0];
  const imageAspectRatio = `${firstImg.width}:${firstImg.height}`.slice(0, 32);

  const displayOrderRaw = Number(input.displayOrder ?? existing?.displayOrder ?? 0);
  const displayOrder = Number.isFinite(displayOrderRaw)
    ? Math.max(0, Math.min(100000, Math.round(displayOrderRaw)))
    : 0;

  return {
    id,
    title,
    description,
    destinationUrl,
    images,
    imageUrls,
    mobileImageUrls,
    imageAspectRatio,
    startDate,
    endDate,
    isActive: typeof input.isActive === 'boolean' ? input.isActive : existing?.isActive ?? true,
    displayOrder,
    createdByUid: input.createdByUid || existing?.createdByUid || 'admin',
    createdAt: existing?.createdAt || input.createdAt || nowIso,
    updatedAt: nowIso
  };
}

function cleanupUnreferencedMediaFiles(ads: AdvertisementRecord[]): void {
  try {
    if (!fs.existsSync(AD_UPLOADS_DIR)) return;
    const referenced = new Set<string>();
    for (const ad of ads) {
      for (const img of ad.images || []) {
        if (img.imageUrl?.startsWith('/media/ads/')) {
          referenced.add(path.basename(img.imageUrl));
        }
        if (img.mobileImageUrl?.startsWith('/media/ads/')) {
          referenced.add(path.basename(img.mobileImageUrl));
        }
      }
    }
    for (const file of fs.readdirSync(AD_UPLOADS_DIR)) {
      if (!referenced.has(file)) {
        try {
          fs.unlinkSync(path.join(AD_UPLOADS_DIR, file));
        } catch {
          // ignore cleanup failure
        }
      }
    }
  } catch {
    // ignore cleanup failure
  }
}

export async function getActivePublicAdvertisements(): Promise<{
  ads: AdvertisementRecord[];
  deletedAdIds: string[];
  updatedAt: string;
}> {
  return withAdLock(async () => {
    const store = readAdsStoreSync();
    return {
      ads: filterActiveScheduledAds(store.ads, Date.now()),
      deletedAdIds: store.deletedAdIds,
      updatedAt: store.updatedAt
    };
  });
}

export async function getAllAdminAdvertisements(): Promise<{
  ads: AdvertisementRecord[];
  deletedAdIds: string[];
  updatedAt: string;
}> {
  return withAdLock(async () => {
    const store = readAdsStoreSync();
    return {
      ads: sortAdvertisements(store.ads),
      deletedAdIds: store.deletedAdIds,
      updatedAt: store.updatedAt
    };
  });
}

export async function upsertAdvertisementServer(
  input: Partial<AdvertisementRecord>
): Promise<{ ad: AdvertisementRecord; ads: AdvertisementRecord[]; updatedAt: string }> {
  return withAdLock(async () => {
    const store = readAdsStoreSync();
    const existingIdx = input.id ? store.ads.findIndex((a) => a.id === input.id) : -1;
    const existingAd = existingIdx >= 0 ? store.ads[existingIdx] : undefined;
    const sanitized = sanitizeAdvertisementPayload(input, existingAd);

    if (existingIdx >= 0) {
      store.ads[existingIdx] = sanitized;
    } else {
      store.ads.push(sanitized);
    }

    store.deletedAdIds = store.deletedAdIds.filter((id) => id !== sanitized.id);
    store.ads = sortAdvertisements(store.ads);
    store.updatedAt = sanitized.updatedAt;
    writeAdsStoreSync(store);
    cleanupUnreferencedMediaFiles(store.ads);

    return {
      ad: sanitized,
      ads: store.ads,
      updatedAt: store.updatedAt
    };
  });
}

export async function deleteAdvertisementServer(
  adId: string
): Promise<{ deleted: boolean; ads: AdvertisementRecord[]; updatedAt: string }> {
  return withAdLock(async () => {
    const store = readAdsStoreSync();
    const before = store.ads.length;
    store.ads = store.ads.filter((a) => a.id !== adId);
    const deleted = store.ads.length < before;

    if (deleted) {
      store.deletedAdIds = Array.from(new Set([...store.deletedAdIds, adId])).slice(-200);
      store.updatedAt = new Date().toISOString();
      writeAdsStoreSync(store);
      cleanupUnreferencedMediaFiles(store.ads);
    }

    return {
      deleted,
      ads: sortAdvertisements(store.ads),
      updatedAt: store.updatedAt
    };
  });
}
