import { FeatureBackgroundId, FeatureBackgroundRecord } from '../types/featureBackground';
import { getAdminAuthHeaders } from './adminAuth';
import { prepareAdImageForUpload } from './adImageOptimizer';
import type { UploadedFeatureBgRef } from '../server/featureBackgroundStore';

const FEATURE_BG_CACHE_KEY = 'lankabus_feature_backgrounds_v1';

export function getCachedFeatureBackgrounds(): FeatureBackgroundRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(FEATURE_BG_CACHE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function setCachedFeatureBackgrounds(backgrounds: FeatureBackgroundRecord[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(FEATURE_BG_CACHE_KEY, JSON.stringify(backgrounds));
  } catch {
    // ignore quota exceeded
  }
}

export async function fetchPublicFeatureBackgrounds(): Promise<FeatureBackgroundRecord[]> {
  try {
    const res = await fetch('/api/feature-backgrounds', { cache: 'no-store' });
    if (!res.ok) return getCachedFeatureBackgrounds();
    const data = await res.json();
    const list = Array.isArray(data?.backgrounds)
      ? (data.backgrounds as FeatureBackgroundRecord[])
      : [];
    setCachedFeatureBackgrounds(list);
    return list;
  } catch {
    return getCachedFeatureBackgrounds();
  }
}

export async function fetchAdminFeatureBackgrounds(): Promise<FeatureBackgroundRecord[]> {
  try {
    const res = await fetch('/api/admin/feature-backgrounds', {
      credentials: 'include',
      headers: getAdminAuthHeaders(),
      cache: 'no-store'
    });
    if (!res.ok) return getCachedFeatureBackgrounds();
    const data = await res.json();
    const list = Array.isArray(data?.backgrounds)
      ? (data.backgrounds as FeatureBackgroundRecord[])
      : [];
    setCachedFeatureBackgrounds(list);
    return list;
  } catch {
    return getCachedFeatureBackgrounds();
  }
}

export async function uploadFeatureBackgroundFile(file: File): Promise<UploadedFeatureBgRef> {
  const prepared = await prepareAdImageForUpload(file);
  const res = await fetch('/api/admin/feature-backgrounds/upload', {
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
    throw new Error(data?.error || 'Failed to upload feature background image.');
  }
  return data.image as UploadedFeatureBgRef;
}

export async function saveFeatureBackgroundAdmin(
  featureId: FeatureBackgroundId,
  payload: Partial<FeatureBackgroundRecord>
): Promise<{ background: FeatureBackgroundRecord; backgrounds: FeatureBackgroundRecord[] }> {
  const res = await fetch(`/api/admin/feature-backgrounds/${encodeURIComponent(featureId)}`, {
    method: 'PUT',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...getAdminAuthHeaders()
    },
    body: JSON.stringify({ ...payload, featureId })
  });

  const data = await res.json();
  if (!res.ok || !data?.success || !data?.background) {
    throw new Error(data?.error || 'Failed to save feature background.');
  }
  const list = Array.isArray(data.backgrounds)
    ? (data.backgrounds as FeatureBackgroundRecord[])
    : [];
  setCachedFeatureBackgrounds(list);
  return {
    background: data.background as FeatureBackgroundRecord,
    backgrounds: list
  };
}

export async function deleteFeatureBackgroundAdmin(
  featureId: FeatureBackgroundId
): Promise<{ deleted: boolean; backgrounds: FeatureBackgroundRecord[] }> {
  const res = await fetch(`/api/admin/feature-backgrounds/${encodeURIComponent(featureId)}`, {
    method: 'DELETE',
    credentials: 'include',
    headers: getAdminAuthHeaders()
  });

  const data = await res.json();
  if (!res.ok || !data?.success) {
    throw new Error(data?.error || 'Failed to delete feature background.');
  }
  const list = Array.isArray(data.backgrounds)
    ? (data.backgrounds as FeatureBackgroundRecord[])
    : [];
  setCachedFeatureBackgrounds(list);
  return {
    deleted: Boolean(data.deleted),
    backgrounds: list
  };
}
