import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  AD_DATE_MAX_LEN,
  AD_DESCRIPTION_MAX_LEN,
  AD_ID_PATTERN,
  AD_MAX_IMAGES_PER_AD,
  AD_TITLE_MAX_LEN,
  AD_URL_MAX_LEN,
  AdvertisementImageRef,
  AdvertisementRecord
} from '../types/advertisement';
import { getAdminAuthHeaders } from './adminAuth';
import { prepareAdImageForUpload } from './adImageOptimizer';
import {
  filterActiveScheduledAds,
  sanitizeAdDestinationUrl,
  sortAdvertisements
} from './adScheduler';

const ADS_COLLECTION = 'advertisements';

function timestampToIso(value: unknown, fallbackIso: string): string {
  if (value && typeof (value as Timestamp).toDate === 'function') {
    return (value as Timestamp).toDate().toISOString();
  }
  if (typeof value === 'string' && value.trim()) {
    return value;
  }
  return fallbackIso;
}

function mapFirestoreDocToAdvertisement(docId: string, data: Record<string, any>): AdvertisementRecord | null {
  if (!data || typeof data.title !== 'string' || !Array.isArray(data.imageUrls)) {
    return null;
  }
  const nowIso = new Date().toISOString();
  const imageUrls = data.imageUrls
    .filter((u: unknown): u is string => typeof u === 'string' && u.length > 0)
    .slice(0, AD_MAX_IMAGES_PER_AD);
  if (imageUrls.length === 0) return null;

  const mobileImageUrls = Array.isArray(data.mobileImageUrls)
    ? data.mobileImageUrls
        .filter((u: unknown): u is string => typeof u === 'string')
        .slice(0, AD_MAX_IMAGES_PER_AD)
    : [];

  const images: AdvertisementImageRef[] = imageUrls.map((url, idx) => ({
    id: `${docId}_img_${idx}`,
    imageUrl: url,
    mobileImageUrl: mobileImageUrls[idx] && mobileImageUrls[idx] !== url ? mobileImageUrls[idx] : undefined,
    fileName: `ad-banner-${idx + 1}`,
    mimeType: 'image/jpeg',
    width: 1600,
    height: 900,
    sizeBytes: 0
  }));

  return {
    id: String(data.id || docId),
    title: data.title.slice(0, AD_TITLE_MAX_LEN),
    description: typeof data.description === 'string' ? data.description.slice(0, AD_DESCRIPTION_MAX_LEN) : '',
    destinationUrl:
      typeof data.destinationUrl === 'string' ? sanitizeAdDestinationUrl(data.destinationUrl) : '',
    images,
    imageUrls,
    mobileImageUrls,
    imageAspectRatio: typeof data.imageAspectRatio === 'string' ? data.imageAspectRatio : undefined,
    startDate: typeof data.startDate === 'string' ? data.startDate.slice(0, AD_DATE_MAX_LEN) : '',
    endDate: typeof data.endDate === 'string' ? data.endDate.slice(0, AD_DATE_MAX_LEN) : '',
    isActive: Boolean(data.isActive),
    displayOrder: typeof data.displayOrder === 'number' ? data.displayOrder : 0,
    createdByUid: typeof data.createdByUid === 'string' ? data.createdByUid : undefined,
    createdAt: timestampToIso(data.createdAt, nowIso),
    updatedAt: timestampToIso(data.updatedAt, nowIso)
  };
}

export async function fetchActiveAdvertisementsFromServer(): Promise<{
  ads: AdvertisementRecord[];
  deletedAdIds: string[];
}> {
  try {
    const res = await fetch('/api/ads/active', { cache: 'no-store' });
    if (!res.ok) return { ads: [], deletedAdIds: [] };
    const data = await res.json();
    const ads = Array.isArray(data?.ads) ? (data.ads as AdvertisementRecord[]) : [];
    const deletedAdIds = Array.isArray(data?.deletedAdIds) ? (data.deletedAdIds as string[]) : [];
    return {
      ads: filterActiveScheduledAds(ads, Date.now()),
      deletedAdIds
    };
  } catch {
    return { ads: [], deletedAdIds: [] };
  }
}

export async function fetchAllAdvertisementsAdmin(): Promise<AdvertisementRecord[]> {
  try {
    const res = await fetch('/api/admin/ads', {
      credentials: 'include',
      headers: getAdminAuthHeaders(),
      cache: 'no-store'
    });
    if (!res.ok) return [];
    const data = await res.json();
    const ads = Array.isArray(data?.ads) ? (data.ads as AdvertisementRecord[]) : [];
    return sortAdvertisements(ads);
  } catch {
    return [];
  }
}

export async function uploadAdvertisementImageFile(file: File): Promise<AdvertisementImageRef> {
  const prepared = await prepareAdImageForUpload(file);
  const res = await fetch('/api/admin/ads/upload', {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...getAdminAuthHeaders()
    },
    body: JSON.stringify(prepared)
  });

  const data = await res.json();
  if (!res.ok || !data?.success || !data?.image) {
    throw new Error(data?.error || 'Failed to upload advertisement image.');
  }
  return data.image as AdvertisementImageRef;
}

export async function saveAdvertisementAdmin(
  payload: Partial<AdvertisementRecord>
): Promise<{ ad: AdvertisementRecord; ads: AdvertisementRecord[] }> {
  const isUpdate = Boolean(payload.id);
  const endpoint = isUpdate
    ? `/api/admin/ads/${encodeURIComponent(String(payload.id))}`
    : '/api/admin/ads';

  const res = await fetch(endpoint, {
    method: isUpdate ? 'PUT' : 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...getAdminAuthHeaders()
    },
    body: JSON.stringify(payload)
  });

  const data = await res.json();
  if (!res.ok || !data?.success || !data?.ad) {
    throw new Error(data?.error || 'Failed to save advertisement.');
  }
  return {
    ad: data.ad as AdvertisementRecord,
    ads: sortAdvertisements((data.ads || []) as AdvertisementRecord[])
  };
}

export async function deleteAdvertisementAdmin(
  adId: string
): Promise<{ deleted: boolean; ads: AdvertisementRecord[] }> {
  const res = await fetch(`/api/admin/ads/${encodeURIComponent(adId)}`, {
    method: 'DELETE',
    credentials: 'include',
    headers: getAdminAuthHeaders()
  });

  const data = await res.json();
  if (!res.ok || !data?.success) {
    throw new Error(data?.error || 'Failed to delete advertisement.');
  }
  return {
    deleted: Boolean(data.deleted),
    ads: sortAdvertisements((data.ads || []) as AdvertisementRecord[])
  };
}

/**
 * Syncs a saved advertisement into Firestore /advertisements/{adId}
 * adhering strictly to firebase-blueprint.json limits & firestore.rules.
 */
export async function syncAdvertisementToFirestore(
  ad: AdvertisementRecord,
  adminUid: string
): Promise<void> {
  if (!adminUid || !AD_ID_PATTERN.test(ad.id)) return;
  const safeId = ad.id.slice(0, 128);
  const imageUrls = (ad.images?.length ? ad.images.map((i) => i.imageUrl) : ad.imageUrls || [])
    .filter(Boolean)
    .slice(0, AD_MAX_IMAGES_PER_AD)
    .map((u) => u.slice(0, AD_URL_MAX_LEN));
  if (imageUrls.length === 0) return;

  const mobileImageUrls = (
    ad.images?.length
      ? ad.images.map((i) => i.mobileImageUrl || i.imageUrl)
      : ad.mobileImageUrls || imageUrls
  )
    .slice(0, AD_MAX_IMAGES_PER_AD)
    .map((u) => u.slice(0, AD_URL_MAX_LEN));

  const adRef = doc(db, ADS_COLLECTION, safeId);
  try {
    const existingSnap = await getDoc(adRef);
    const payloadCommon = {
      title: ad.title.trim().slice(0, AD_TITLE_MAX_LEN),
      description: (ad.description || '').trim().slice(0, AD_DESCRIPTION_MAX_LEN),
      destinationUrl: sanitizeAdDestinationUrl(ad.destinationUrl).slice(0, AD_URL_MAX_LEN),
      imageUrls,
      mobileImageUrls,
      imageAspectRatio: (ad.imageAspectRatio || '16:9').slice(0, 32),
      startDate: ad.startDate.slice(0, AD_DATE_MAX_LEN),
      endDate: ad.endDate.slice(0, AD_DATE_MAX_LEN),
      isActive: Boolean(ad.isActive),
      displayOrder: Math.max(0, Math.min(100000, Math.round(ad.displayOrder || 0))),
      updatedAt: serverTimestamp()
    };

    if (existingSnap.exists()) {
      await updateDoc(adRef, payloadCommon);
    } else {
      await setDoc(adRef, {
        id: safeId,
        ...payloadCommon,
        createdByUid: adminUid.slice(0, 128),
        createdAt: serverTimestamp()
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${ADS_COLLECTION}/${safeId}`);
  }
}

export async function deleteAdvertisementFromFirestore(adId: string): Promise<void> {
  if (!AD_ID_PATTERN.test(adId)) return;
  const adRef = doc(db, ADS_COLLECTION, adId);
  try {
    await deleteDoc(adRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${ADS_COLLECTION}/${adId}`);
  }
}

/**
 * Real-time Firestore listener strictly constrained with where('isActive', '==', true)
 * matching the security rule `allow list: if existing().isActive == true || isAdmin();`.
 */
export function subscribeActiveAdvertisementsFirestore(
  onAds: (ads: AdvertisementRecord[]) => void
): () => void {
  const q = query(collection(db, ADS_COLLECTION), where('isActive', '==', true));
  return onSnapshot(
    q,
    (snapshot) => {
      const parsed: AdvertisementRecord[] = [];
      snapshot.docs.forEach((docSnap) => {
        const mapped = mapFirestoreDocToAdvertisement(docSnap.id, docSnap.data());
        if (mapped) parsed.push(mapped);
      });
      onAds(filterActiveScheduledAds(parsed, Date.now()));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, ADS_COLLECTION);
    }
  );
}
