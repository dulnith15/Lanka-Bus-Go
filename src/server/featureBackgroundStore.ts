import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  FeatureBackgroundId,
  FeatureBackgroundRecord,
  VALID_FEATURE_BACKGROUND_IDS
} from '../types/featureBackground.ts';

const DATA_DIR = path.resolve(process.cwd(), '.data');
const FEATURE_BG_FILE = path.join(DATA_DIR, 'feature-backgrounds.json');
const FEATURE_BG_UPLOADS_DIR = path.join(DATA_DIR, 'feature-bg-uploads');

type AllowedImageMime = 'image/jpeg' | 'image/png' | 'image/webp';

interface PersistedFeatureBackgroundStore {
  backgrounds: FeatureBackgroundRecord[];
  updatedAt: string;
}

const DEFAULT_STORE: PersistedFeatureBackgroundStore = {
  backgrounds: [],
  updatedAt: new Date(0).toISOString()
};

let bgLock: Promise<unknown> = Promise.resolve();

function withBgLock<T>(fn: () => Promise<T>): Promise<T> {
  const next = bgLock.then(fn, fn);
  bgLock = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

function ensureFeatureBgDirs(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(FEATURE_BG_UPLOADS_DIR)) {
    fs.mkdirSync(FEATURE_BG_UPLOADS_DIR, { recursive: true });
  }
}

function readStoreSync(): PersistedFeatureBackgroundStore {
  ensureFeatureBgDirs();
  if (!fs.existsSync(FEATURE_BG_FILE)) {
    return { ...DEFAULT_STORE };
  }
  try {
    const parsed = JSON.parse(
      fs.readFileSync(FEATURE_BG_FILE, 'utf8')
    ) as Partial<PersistedFeatureBackgroundStore>;
    return {
      backgrounds: Array.isArray(parsed.backgrounds) ? parsed.backgrounds : [],
      updatedAt: parsed.updatedAt || new Date().toISOString()
    };
  } catch {
    return { ...DEFAULT_STORE };
  }
}

function writeStoreSync(store: PersistedFeatureBackgroundStore): void {
  ensureFeatureBgDirs();
  const tempPath = `${FEATURE_BG_FILE}.${Date.now()}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(store, null, 2), 'utf8');
  fs.renameSync(tempPath, FEATURE_BG_FILE);
}

export function detectFeatureImageTypeFromMagicBytes(
  buf: Buffer
): { mimeType: AllowedImageMime; ext: string } | null {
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

export function resolveSafeFeatureBgMediaPath(
  fileName: string
): { filePath: string; contentType: AllowedImageMime } | null {
  if (!/^[a-zA-Z0-9_\-]+\.(jpg|jpeg|png|webp)$/i.test(fileName)) {
    return null;
  }
  const safeName = path.basename(fileName);
  const fullPath = path.join(FEATURE_BG_UPLOADS_DIR, safeName);
  if (!fullPath.startsWith(FEATURE_BG_UPLOADS_DIR + path.sep) || !fs.existsSync(fullPath)) {
    return null;
  }
  const ext = safeName.split('.').pop()?.toLowerCase();
  const contentType: AllowedImageMime =
    ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';
  return { filePath: fullPath, contentType };
}

export interface UploadedFeatureBgRef {
  imageUrl: string;
  mobileImageUrl?: string;
  fileName: string;
  mimeType: AllowedImageMime;
  width: number;
  height: number;
  sizeBytes: number;
  mobileSizeBytes?: number;
}

export async function saveUploadedFeatureBgImage(payload: {
  fileName: string;
  base64Data: string;
  mobileBase64Data?: string;
  width?: number;
  height?: number;
}): Promise<UploadedFeatureBgRef> {
  return withBgLock(async () => {
    ensureFeatureBgDirs();

    const cleanBase64 = String(payload.base64Data || '').replace(
      /^data:image\/[a-zA-Z+]+;base64,/,
      ''
    );
    if (!cleanBase64) {
      throw Object.assign(new Error('Empty image payload.'), { status: 400 });
    }

    const rawBuf = Buffer.from(cleanBase64, 'base64');
    if (rawBuf.length === 0 || rawBuf.length > 15 * 1024 * 1024) {
      throw Object.assign(new Error('Image size must be between 1 byte and 15 MB.'), { status: 400 });
    }

    const detected = detectFeatureImageTypeFromMagicBytes(rawBuf);
    if (!detected) {
      throw Object.assign(
        new Error('Invalid image file. Only valid JPG, JPEG, PNG, and WebP images are supported.'),
        { status: 400 }
      );
    }

    const imageId = `FBG_${Date.now()}_${crypto.randomBytes(5).toString('hex')}`;
    const originalFileName = `${imageId}.${detected.ext}`;
    const originalPath = path.join(FEATURE_BG_UPLOADS_DIR, originalFileName);
    fs.writeFileSync(originalPath, rawBuf);

    let mobileImageUrl: string | undefined;
    let mobileSizeBytes: number | undefined;

    if (payload.mobileBase64Data) {
      const cleanMobile = String(payload.mobileBase64Data).replace(
        /^data:image\/[a-zA-Z+]+;base64,/,
        ''
      );
      const mobileBuf = Buffer.from(cleanMobile, 'base64');
      const mobileDetected = detectFeatureImageTypeFromMagicBytes(mobileBuf);
      if (mobileDetected && mobileBuf.length > 0 && mobileBuf.length < rawBuf.length) {
        const mobileFileName = `${imageId}-mobile.${mobileDetected.ext}`;
        fs.writeFileSync(path.join(FEATURE_BG_UPLOADS_DIR, mobileFileName), mobileBuf);
        mobileImageUrl = `/media/backgrounds/${mobileFileName}`;
        mobileSizeBytes = mobileBuf.length;
      }
    }

    const width = Number.isFinite(Number(payload.width)) ? Math.max(1, Math.round(Number(payload.width))) : 1600;
    const height = Number.isFinite(Number(payload.height))
      ? Math.max(1, Math.round(Number(payload.height)))
      : 900;

    return {
      imageUrl: `/media/backgrounds/${originalFileName}`,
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

function cleanupUnreferencedFeatureBgFiles(
  backgrounds: FeatureBackgroundRecord[],
  keepUrls: string[] = []
): void {
  try {
    if (!fs.existsSync(FEATURE_BG_UPLOADS_DIR)) return;
    const referenced = new Set<string>();
    const addRef = (url?: string) => {
      if (url && url.startsWith('/media/backgrounds/')) {
        referenced.add(path.basename(url));
      }
    };
    for (const bg of backgrounds) {
      addRef(bg.imageUrl);
      addRef(bg.mobileImageUrl);
    }
    for (const url of keepUrls) {
      addRef(url);
    }

    const now = Date.now();
    for (const file of fs.readdirSync(FEATURE_BG_UPLOADS_DIR)) {
      if (!referenced.has(file)) {
        const fullPath = path.join(FEATURE_BG_UPLOADS_DIR, file);
        try {
          // Leave newly uploaded uncommitted draft files (< 15 minutes old) untouched so preview-before-publish works seamlessly
          const stat = fs.statSync(fullPath);
          if (now - stat.mtimeMs > 15 * 60 * 1000) {
            fs.unlinkSync(fullPath);
          }
        } catch {
          // ignore cleanup failure
        }
      }
    }
  } catch {
    // ignore cleanup failure
  }
}

function sanitizeImageUrl(url: unknown): string {
  const raw = String(url || '').trim().slice(0, 500);
  if (!raw) return '';
  if (raw.startsWith('/media/backgrounds/') || raw.startsWith('/assets/')) {
    return raw;
  }
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    return '';
  }
  return '';
}

export async function getPublicFeatureBackgrounds(): Promise<{
  backgrounds: FeatureBackgroundRecord[];
  updatedAt: string;
}> {
  return withBgLock(async () => {
    const store = readStoreSync();
    return {
      backgrounds: store.backgrounds.filter((b) => b.isActive && Boolean(b.imageUrl)),
      updatedAt: store.updatedAt
    };
  });
}

export async function getAdminFeatureBackgrounds(): Promise<{
  backgrounds: FeatureBackgroundRecord[];
  updatedAt: string;
}> {
  return withBgLock(async () => {
    const store = readStoreSync();
    return {
      backgrounds: store.backgrounds,
      updatedAt: store.updatedAt
    };
  });
}

export async function upsertFeatureBackgroundServer(
  featureId: string,
  payload: Partial<FeatureBackgroundRecord>
): Promise<{
  background: FeatureBackgroundRecord;
  backgrounds: FeatureBackgroundRecord[];
  updatedAt: string;
}> {
  return withBgLock(async () => {
    if (!VALID_FEATURE_BACKGROUND_IDS.has(featureId as FeatureBackgroundId)) {
      throw Object.assign(new Error('Invalid feature background slot ID.'), { status: 400 });
    }

    const imageUrl = sanitizeImageUrl(payload.imageUrl);
    if (!imageUrl) {
      throw Object.assign(new Error('Valid uploaded background image URL is required.'), { status: 400 });
    }

    const mobileImageUrl = payload.mobileImageUrl ? sanitizeImageUrl(payload.mobileImageUrl) : undefined;
    const nowIso = new Date().toISOString();
    const mimeType: AllowedImageMime =
      payload.mimeType === 'image/png' || payload.mimeType === 'image/webp'
        ? payload.mimeType
        : 'image/jpeg';

    const record: FeatureBackgroundRecord = {
      featureId: featureId as FeatureBackgroundId,
      imageUrl,
      mobileImageUrl: mobileImageUrl || undefined,
      fileName: String(payload.fileName || `${featureId}.jpg`).slice(0, 240),
      mimeType,
      width: Number.isFinite(Number(payload.width)) ? Math.max(1, Math.round(Number(payload.width))) : 1600,
      height: Number.isFinite(Number(payload.height))
        ? Math.max(1, Math.round(Number(payload.height)))
        : 900,
      sizeBytes: Number.isFinite(Number(payload.sizeBytes))
        ? Math.max(0, Math.round(Number(payload.sizeBytes)))
        : 0,
      mobileSizeBytes:
        payload.mobileSizeBytes !== undefined && Number.isFinite(Number(payload.mobileSizeBytes))
          ? Math.max(0, Math.round(Number(payload.mobileSizeBytes)))
          : undefined,
      isActive: typeof payload.isActive === 'boolean' ? payload.isActive : true,
      updatedAt: nowIso,
      updatedByUid: payload.updatedByUid ? String(payload.updatedByUid).slice(0, 128) : 'admin'
    };

    const store = readStoreSync();
    const idx = store.backgrounds.findIndex((b) => b.featureId === featureId);
    const oldBg = idx >= 0 ? store.backgrounds[idx] : undefined;

    if (idx >= 0) {
      store.backgrounds[idx] = record;
    } else {
      store.backgrounds.push(record);
    }
    store.updatedAt = nowIso;
    writeStoreSync(store);

    // If the slot replaced a previously stored file, immediately remove the replaced media file
    if (oldBg && oldBg.imageUrl !== record.imageUrl && oldBg.imageUrl.startsWith('/media/backgrounds/')) {
      const oldPath = path.join(FEATURE_BG_UPLOADS_DIR, path.basename(oldBg.imageUrl));
      if (oldPath.startsWith(FEATURE_BG_UPLOADS_DIR + path.sep) && fs.existsSync(oldPath)) {
        try {
          fs.unlinkSync(oldPath);
        } catch {
          // ignore
        }
      }
      if (oldBg.mobileImageUrl && oldBg.mobileImageUrl.startsWith('/media/backgrounds/')) {
        const oldMobilePath = path.join(FEATURE_BG_UPLOADS_DIR, path.basename(oldBg.mobileImageUrl));
        if (oldMobilePath.startsWith(FEATURE_BG_UPLOADS_DIR + path.sep) && fs.existsSync(oldMobilePath)) {
          try {
            fs.unlinkSync(oldMobilePath);
          } catch {
            // ignore
          }
        }
      }
    }

    cleanupUnreferencedFeatureBgFiles(store.backgrounds);

    return {
      background: record,
      backgrounds: store.backgrounds,
      updatedAt: store.updatedAt
    };
  });
}

export async function deleteFeatureBackgroundServer(
  featureId: string
): Promise<{
  deleted: boolean;
  backgrounds: FeatureBackgroundRecord[];
  updatedAt: string;
}> {
  return withBgLock(async () => {
    if (!VALID_FEATURE_BACKGROUND_IDS.has(featureId as FeatureBackgroundId)) {
      throw Object.assign(new Error('Invalid feature background slot ID.'), { status: 400 });
    }
    const store = readStoreSync();
    const target = store.backgrounds.find((b) => b.featureId === featureId);
    if (!target) {
      return {
        deleted: false,
        backgrounds: store.backgrounds,
        updatedAt: store.updatedAt
      };
    }

    store.backgrounds = store.backgrounds.filter((b) => b.featureId !== featureId);
    store.updatedAt = new Date().toISOString();
    writeStoreSync(store);

    for (const url of [target.imageUrl, target.mobileImageUrl]) {
      if (url && url.startsWith('/media/backgrounds/')) {
        const p = path.join(FEATURE_BG_UPLOADS_DIR, path.basename(url));
        if (p.startsWith(FEATURE_BG_UPLOADS_DIR + path.sep) && fs.existsSync(p)) {
          try {
            fs.unlinkSync(p);
          } catch {
            // ignore
          }
        }
      }
    }

    return {
      deleted: true,
      backgrounds: store.backgrounds,
      updatedAt: store.updatedAt
    };
  });
}
