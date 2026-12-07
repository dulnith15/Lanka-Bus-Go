import {
  AD_DESCRIPTION_MAX_LEN,
  AD_MAX_IMAGES_PER_AD,
  AD_TITLE_MAX_LEN,
  AD_URL_MAX_LEN,
  AdvertisementBannerSlide,
  AdvertisementRecord,
  AdvertisementScheduleStatus
} from '../types/advertisement';

/**
 * Validates and sanitizes an advertisement destination URL.
 * Allows only safe http:// or https:// links; rejects javascript:/data:/vbscript:.
 */
export function sanitizeAdDestinationUrl(rawUrl?: string | null): string {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim().slice(0, AD_URL_MAX_LEN);
  if (!trimmed) return '';

  // Block dangerous schemes upfront
  if (/^(javascript|data|vbscript|file):/i.test(trimmed)) {
    return '';
  }

  let candidate = trimmed;
  if (!/^https?:\/\//i.test(candidate)) {
    if (/^[a-zA-Z0-9][a-zA-Z0-9.-]+\.[a-zA-Z]{2,}([/:?#].*)?$/.test(candidate)) {
      candidate = `https://${candidate}`;
    } else {
      return '';
    }
  }

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return '';
    }
    return parsed.toString().slice(0, AD_URL_MAX_LEN);
  } catch {
    return '';
  }
}

export function formatLocalDateInputValue(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDaysToDateString(dateStr: string, days: number): string {
  const parsed = parseScheduleBoundary(dateStr, 'start');
  const base = parsed ?? new Date();
  const copy = new Date(base.getTime());
  copy.setDate(copy.getDate() + days);
  return formatLocalDateInputValue(copy);
}

/**
 * Parses YYYY-MM-DD as local midnight (start) or local 23:59:59.999 (end)
 * so scheduled dates are cleanly inclusive for the user's local calendar day.
 */
export function parseScheduleBoundary(
  value: string | undefined | null,
  boundary: 'start' | 'end'
): Date | null {
  if (!value || typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  const ymdMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (ymdMatch) {
    const year = Number(ymdMatch[1]);
    const monthIdx = Number(ymdMatch[2]) - 1;
    const day = Number(ymdMatch[3]);
    const dt =
      boundary === 'start'
        ? new Date(year, monthIdx, day, 0, 0, 0, 0)
        : new Date(year, monthIdx, day, 23, 59, 59, 999);
    return Number.isNaN(dt.getTime()) ? null : dt;
  }

  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function getAdvertisementScheduleStatus(
  ad: Pick<AdvertisementRecord, 'isActive' | 'startDate' | 'endDate'>,
  nowMs: number = Date.now()
): AdvertisementScheduleStatus {
  if (!ad.isActive) return 'INACTIVE';

  const startDt = parseScheduleBoundary(ad.startDate, 'start');
  const endDt = parseScheduleBoundary(ad.endDate, 'end');

  if (startDt && nowMs < startDt.getTime()) {
    return 'SCHEDULED';
  }
  if (endDt && nowMs > endDt.getTime()) {
    return 'EXPIRED';
  }
  return 'ACTIVE';
}

export function isAdvertisementCurrentlyActive(
  ad: AdvertisementRecord,
  nowMs: number = Date.now()
): boolean {
  const hasImage =
    (Array.isArray(ad.images) && ad.images.length > 0) ||
    (Array.isArray(ad.imageUrls) && ad.imageUrls.length > 0);
  if (!hasImage) return false;
  return getAdvertisementScheduleStatus(ad, nowMs) === 'ACTIVE';
}

export function sortAdvertisements(ads: AdvertisementRecord[]): AdvertisementRecord[] {
  return [...ads].sort((a, b) => {
    const orderDiff = (a.displayOrder ?? 0) - (b.displayOrder ?? 0);
    if (orderDiff !== 0) return orderDiff;
    return new Date(b.updatedAt || 0).getTime() - new Date(a.updatedAt || 0).getTime();
  });
}

export function filterActiveScheduledAds(
  ads: AdvertisementRecord[],
  nowMs: number = Date.now()
): AdvertisementRecord[] {
  return sortAdvertisements(ads.filter((ad) => isAdvertisementCurrentlyActive(ad, nowMs)));
}

export function buildAdvertisementSlides(
  ads: AdvertisementRecord[],
  nowMs: number = Date.now()
): AdvertisementBannerSlide[] {
  const activeAds = filterActiveScheduledAds(ads, nowMs);
  const slides: AdvertisementBannerSlide[] = [];

  for (const ad of activeAds) {
    const safeUrl = sanitizeAdDestinationUrl(ad.destinationUrl);
    const images =
      ad.images && ad.images.length > 0
        ? ad.images
        : (ad.imageUrls || []).map((url, idx) => ({
            id: `${ad.id}_img_${idx}`,
            imageUrl: url,
            mobileImageUrl: ad.mobileImageUrls?.[idx] || undefined,
            fileName: `ad-${idx + 1}`,
            mimeType: 'image/jpeg' as const,
            width: 1600,
            height: 900,
            sizeBytes: 0
          }));

    images.slice(0, AD_MAX_IMAGES_PER_AD).forEach((img, idx) => {
      if (!img?.imageUrl) return;
      slides.push({
        slideId: `${ad.id}__${img.id || idx}`,
        adId: ad.id,
        title: (ad.title || '').slice(0, AD_TITLE_MAX_LEN),
        description: (ad.description || '').slice(0, AD_DESCRIPTION_MAX_LEN),
        destinationUrl: safeUrl,
        imageUrl: img.imageUrl,
        mobileImageUrl: img.mobileImageUrl,
        width: img.width || 1600,
        height: img.height || 900,
        imageIndex: idx,
        totalImagesInAd: images.length
      });
    });
  }

  return slides;
}
