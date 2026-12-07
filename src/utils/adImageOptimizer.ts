import { AdvertisementMimeType } from '../types/advertisement';

export interface PreparedAdImageUpload {
  fileName: string;
  mimeType: AdvertisementMimeType;
  base64Data: string;
  mobileBase64Data?: string;
  mobileMimeType?: AdvertisementMimeType;
  width: number;
  height: number;
  sizeBytes: number;
  mobileSizeBytes?: number;
}

const ACCEPTED_MIME_TYPES: Record<string, AdvertisementMimeType> = {
  'image/jpeg': 'image/jpeg',
  'image/jpg': 'image/jpeg',
  'image/png': 'image/png',
  'image/webp': 'image/webp'
};

const MAX_UPLOAD_BYTES = 14 * 1024 * 1024; // 14 MB per original high-res image
const MOBILE_MAX_WIDTH = 1080;

function resolveMimeType(file: File): AdvertisementMimeType | null {
  const byMime = ACCEPTED_MIME_TYPES[file.type.toLowerCase()];
  if (byMime) return byMime;
  const ext = file.name.split('.').pop()?.toLowerCase();
  if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg';
  if (ext === 'png') return 'image/png';
  if (ext === 'webp') return 'image/webp';
  return null;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read image file.'));
      }
    };
    reader.onerror = () => reject(new Error('Unable to read selected image file.'));
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Selected file is not a valid image.'));
    img.src = src;
  });
}

function extractBase64Payload(dataUrl: string): string {
  const commaIdx = dataUrl.indexOf(',');
  return commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
}

/**
 * Prepares an image for upload while strictly preserving the original image bytes & quality,
 * plus creating a proportional mobile-optimized WebP companion when the original exceeds 1080px width.
 */
export async function prepareAdImageForUpload(file: File): Promise<PreparedAdImageUpload> {
  const mimeType = resolveMimeType(file);
  if (!mimeType) {
    throw new Error(
      `Unsupported image format (${file.name}). Please upload JPG, JPEG, PNG, or WebP images.`
    );
  }

  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error(
      `Image "${file.name}" exceeds the 14 MB limit (${(file.size / (1024 * 1024)).toFixed(1)} MB).`
    );
  }

  const originalDataUrl = await readFileAsDataUrl(file);
  const img = await loadImageElement(originalDataUrl);
  const width = img.naturalWidth || 0;
  const height = img.naturalHeight || 0;

  if (width <= 0 || height <= 0) {
    throw new Error(`Could not read dimensions of "${file.name}".`);
  }

  const base64Data = extractBase64Payload(originalDataUrl);

  // Generate an aspect-ratio-preserving mobile-optimized WebP variant only if width > 1080px
  let mobileBase64Data: string | undefined;
  let mobileMimeType: AdvertisementMimeType | undefined;
  let mobileSizeBytes: number | undefined;

  if (width > MOBILE_MAX_WIDTH) {
    try {
      const scale = MOBILE_MAX_WIDTH / width;
      const targetWidth = MOBILE_MAX_WIDTH;
      const targetHeight = Math.max(1, Math.round(height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = targetWidth;
      canvas.height = targetHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
        const webpDataUrl = canvas.toDataURL('image/webp', 0.88);
        const isWebpSupported = webpDataUrl.startsWith('data:image/webp');
        const chosenDataUrl = isWebpSupported
          ? webpDataUrl
          : canvas.toDataURL('image/jpeg', 0.88);
        const chosenMime: AdvertisementMimeType = isWebpSupported ? 'image/webp' : 'image/jpeg';
        const candidateBase64 = extractBase64Payload(chosenDataUrl);
        const approxBytes = Math.floor((candidateBase64.length * 3) / 4);

        if (approxBytes > 0 && approxBytes < file.size) {
          mobileBase64Data = candidateBase64;
          mobileMimeType = chosenMime;
          mobileSizeBytes = approxBytes;
        }
      }
    } catch {
      // Mobile variant is optional; original untouched image is always preserved.
    }
  }

  return {
    fileName: file.name.slice(0, 240),
    mimeType,
    base64Data,
    mobileBase64Data,
    mobileMimeType,
    width,
    height,
    sizeBytes: file.size,
    mobileSizeBytes
  };
}
