import { ServiceCategory } from './database';

export type FeatureBackgroundId =
  | 'ac_bus'
  | 'normal_bus'
  | 'semi_luxury_bus'
  | 'luxury_bus'
  | 'main_app_backdrop';

export interface FeatureBackgroundSlotMeta {
  featureId: FeatureBackgroundId;
  labelEn: string;
  labelSi: string;
  descriptionEn: string;
  descriptionSi: string;
  matchedCategory: ServiceCategory | null;
  recommendedAspect: string;
}

export interface FeatureBackgroundRecord {
  featureId: FeatureBackgroundId;
  imageUrl: string;
  mobileImageUrl?: string;
  fileName: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  width: number;
  height: number;
  sizeBytes: number;
  mobileSizeBytes?: number;
  isActive: boolean;
  updatedAt: string;
  updatedByUid?: string;
}

export const FEATURE_BACKGROUND_SLOTS: FeatureBackgroundSlotMeta[] = [
  {
    featureId: 'ac_bus',
    labelEn: 'AC Bus (Luxury A/C)',
    labelSi: 'වායුසමනය කළ බස් (Luxury A/C)',
    descriptionEn: 'Applied to Luxury A/C bus cards and A/C category search banner.',
    descriptionSi: 'Luxury A/C බස් කාඩ්පත් සහ A/C සෙවුම් පසුබිම සඳහා භාවිතා වේ.',
    matchedCategory: 'Luxury A/C',
    recommendedAspect: '16:9 Landscape'
  },
  {
    featureId: 'normal_bus',
    labelEn: 'Normal Bus (Normal Fare)',
    labelSi: 'සාමාන්‍ය බස් (Normal Fare)',
    descriptionEn: 'Applied to Normal Fare bus cards and Normal bus search view.',
    descriptionSi: 'සාමාන්‍ය ගාස්තු බස් කාඩ්පත් සහ සෙවුම් පසුබිම සඳහා භාවිතා වේ.',
    matchedCategory: 'Normal Fare',
    recommendedAspect: '16:9 Landscape'
  },
  {
    featureId: 'semi_luxury_bus',
    labelEn: 'Semi-Luxury Bus',
    labelSi: 'අර්ධ සුඛෝපභෝගී බස් (Semi-Luxury)',
    descriptionEn: 'Applied to Semi-Luxury bus cards and Semi-Luxury filter view.',
    descriptionSi: 'අර්ධ සුඛෝපභෝගී බස් කාඩ්පත් සහ සෙවුම් පසුබිම සඳහා භාවිතා වේ.',
    matchedCategory: 'Semi-Luxury',
    recommendedAspect: '16:9 Landscape'
  },
  {
    featureId: 'luxury_bus',
    labelEn: 'Luxury / Super Luxury Bus',
    labelSi: 'අධි සුඛෝපභෝගී බස් (Super Luxury)',
    descriptionEn: 'Applied to Super Luxury highway & express bus cards and category view.',
    descriptionSi: 'අධි සුඛෝපභෝගී බස් කාඩ්පත් සහ සෙවුම් පසුබිම සඳහා භාවිතා වේ.',
    matchedCategory: 'Super Luxury',
    recommendedAspect: '16:9 Landscape'
  },
  {
    featureId: 'main_app_backdrop',
    labelEn: 'Main App Wallpaper',
    labelSi: 'ප්‍රධාන යෙදුම් පසුබිම් රූපය',
    descriptionEn: 'Replaces the full-screen LankaBus Go backdrop across Home, Routes & More.',
    descriptionSi: 'මුළු යෙදුමේම ප්‍රධාන පසුබිම් රූපය ලෙස භාවිතා වේ.',
    matchedCategory: null,
    recommendedAspect: '16:9 Fullscreen'
  }
];

export const VALID_FEATURE_BACKGROUND_IDS = new Set<FeatureBackgroundId>([
  'ac_bus',
  'normal_bus',
  'semi_luxury_bus',
  'luxury_bus',
  'main_app_backdrop'
]);

export function mapCategoryToFeatureBackgroundId(
  category?: ServiceCategory | string | null
): FeatureBackgroundId | null {
  if (!category) return null;
  if (category === 'Luxury A/C') return 'ac_bus';
  if (category === 'Normal Fare') return 'normal_bus';
  if (category === 'Semi-Luxury') return 'semi_luxury_bus';
  if (category === 'Super Luxury') return 'luxury_bus';
  return null;
}

export function resolveFeatureBackgroundForCategory(
  category: ServiceCategory | string | null | undefined,
  backgrounds: FeatureBackgroundRecord[]
): FeatureBackgroundRecord | null {
  const slotId = mapCategoryToFeatureBackgroundId(category);
  if (!slotId) return null;
  const match = backgrounds.find((b) => b.featureId === slotId && b.isActive && b.imageUrl);
  return match || null;
}
