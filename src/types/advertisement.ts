export const AD_ID_PATTERN = /^[a-zA-Z0-9_\-]+$/;
export const AD_TITLE_MAX_LEN = 120;
export const AD_DESCRIPTION_MAX_LEN = 500;
export const AD_URL_MAX_LEN = 1000;
export const AD_DATE_MAX_LEN = 40;
export const AD_MAX_IMAGES_PER_AD = 10;

export type AdvertisementMimeType = 'image/jpeg' | 'image/png' | 'image/webp';

export type AdvertisementScheduleStatus = 'ACTIVE' | 'SCHEDULED' | 'EXPIRED' | 'INACTIVE';

export interface AdvertisementImageRef {
  id: string;
  imageUrl: string;
  mobileImageUrl?: string;
  fileName: string;
  mimeType: AdvertisementMimeType;
  width: number;
  height: number;
  sizeBytes: number;
  mobileSizeBytes?: number;
}

export interface AdvertisementRecord {
  id: string;
  title: string;
  description: string;
  destinationUrl: string;
  images: AdvertisementImageRef[];
  imageUrls: string[];
  mobileImageUrls: string[];
  imageAspectRatio?: string;
  startDate: string; // YYYY-MM-DD (inclusive start)
  endDate: string; // YYYY-MM-DD (inclusive end)
  isActive: boolean;
  displayOrder: number;
  createdByUid?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdvertisementBannerSlide {
  slideId: string;
  adId: string;
  title: string;
  description: string;
  destinationUrl: string;
  imageUrl: string;
  mobileImageUrl?: string;
  width: number;
  height: number;
  imageIndex: number;
  totalImagesInAd: number;
}
