import {
  ColomboInstitution,
  ColomboUrbanRoute,
  ResolvedGooglePlaceData,
  ResolvedUrbanRoutePath
} from '../types/colomboUrban';

const PLACES_CACHE_KEY = 'lbg_colombo_places_cache_v1';
const ROUTES_CACHE_KEY = 'lbg_colombo_routes_cache_v1';
// Google Maps Platform Service Specific Terms limit geospatial caching to <= 30 consecutive days
const MAX_CACHE_AGE_MS = 29 * 24 * 60 * 60 * 1000;
const GMP_ATTRIBUTION_ID = 'gmp_mcp_codeassist_v1_aistudio';

const inFlightPlaceRequests: Record<string, Promise<ResolvedGooglePlaceData | null>> = {};
const inFlightRouteRequests: Record<string, Promise<ResolvedUrbanRoutePath | null>> = {};

export function isQuotaExceededError(err: unknown): boolean {
  if (!err) return false;
  const anyErr = err as Record<string, unknown>;
  const status = String(anyErr?.status || anyErr?.code || '');
  const message = String(anyErr?.message || anyErr || '');
  const combined = `${status} ${message}`;
  return (
    status === '429' ||
    combined.includes('OVER_QUERY_LIMIT') ||
    combined.includes('RESOURCE_EXHAUSTED') ||
    combined.includes('OverQuotaMapError') ||
    combined.includes('QuotaExceededError') ||
    /quota\s*(exceeded|limit|reached)/i.test(combined)
  );
}

export function dispatchQuotaExceededIfNeeded(err: unknown): boolean {
  if (isQuotaExceededError(err) && typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
    return true;
  }
  return false;
}

function readCacheStore<T extends { cachedAt: number }>(storageKey: string): Record<string, T> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, T>;
    const now = Date.now();
    const cleaned: Record<string, T> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (v && typeof v.cachedAt === 'number' && now - v.cachedAt < MAX_CACHE_AGE_MS) {
        cleaned[k] = v;
      }
    }
    return cleaned;
  } catch {
    return {};
  }
}

function writeCacheStore<T extends { cachedAt: number }>(
  storageKey: string,
  store: Record<string, T>
): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(storageKey, JSON.stringify(store));
  } catch {
    // ignore storage quota overflow
  }
}

export function loadCachedPlaces(): Record<string, ResolvedGooglePlaceData> {
  return readCacheStore<ResolvedGooglePlaceData>(PLACES_CACHE_KEY);
}

export function loadCachedRoutePaths(): Record<string, ResolvedUrbanRoutePath> {
  return readCacheStore<ResolvedUrbanRoutePath>(ROUTES_CACHE_KEY);
}

function extractLatLng(loc: unknown): { lat: number; lng: number } | null {
  if (!loc || typeof loc !== 'object') return null;
  const anyLoc = loc as { lat?: number | (() => number); lng?: number | (() => number) };
  const lat = typeof anyLoc.lat === 'function' ? anyLoc.lat() : anyLoc.lat;
  const lng = typeof anyLoc.lng === 'function' ? anyLoc.lng() : anyLoc.lng;
  if (typeof lat === 'number' && Number.isFinite(lat) && typeof lng === 'number' && Number.isFinite(lng)) {
    return { lat, lng };
  }
  return null;
}

function extractViewportFromPath(
  path: Array<{ lat: number; lng: number }>
): ResolvedUrbanRoutePath['viewport'] {
  if (path.length === 0) return undefined;
  let south = 90;
  let north = -90;
  let west = 180;
  let east = -180;
  for (const pt of path) {
    if (pt.lat < south) south = pt.lat;
    if (pt.lat > north) north = pt.lat;
    if (pt.lng < west) west = pt.lng;
    if (pt.lng > east) east = pt.lng;
  }
  return { south, west, north, east };
}

export async function resolveInstitutionPlace(
  placesLib: google.maps.PlacesLibrary,
  institution: ColomboInstitution
): Promise<{ data: ResolvedGooglePlaceData | null; quotaHit: boolean }> {
  const existingCache = loadCachedPlaces();
  if (existingCache[institution.id]) {
    return { data: existingCache[institution.id], quotaHit: false };
  }

  if (institution.id in inFlightPlaceRequests) {
    const data = await inFlightPlaceRequests[institution.id];
    return { data, quotaHit: false };
  }

  let quotaHit = false;
  const reqPromise = (async (): Promise<ResolvedGooglePlaceData | null> => {
    try {
      const response = await placesLib.Place.searchByText({
        textQuery: institution.searchQuery,
        fields: ['id', 'displayName', 'formattedAddress', 'location', 'googleMapsURI'],
        locationBias: { lat: 6.9271, lng: 79.8612 },
        maxResultCount: 1,
        region: 'lk',
        internalUsageAttributionIds: [GMP_ATTRIBUTION_ID]
      });

      const place = response?.places?.[0];
      if (!place || !place.location) return null;

      const coords = extractLatLng(place.location);
      if (!coords) return null;

      const rawAttributions = (place as unknown as {
        attributions?: Array<{ provider?: string; providerURI?: string }>;
      }).attributions;

      const resolved: ResolvedGooglePlaceData = {
        institutionId: institution.id,
        placeId: place.id || '',
        displayName: place.displayName || institution.nameEn,
        formattedAddress: place.formattedAddress || institution.areaEn,
        location: coords,
        googleMapsURI: place.googleMapsURI || undefined,
        attributions: Array.isArray(rawAttributions)
          ? rawAttributions.map((a) => ({
              provider: a?.provider || undefined,
              providerURI: a?.providerURI || undefined
            }))
          : undefined,
        cachedAt: Date.now()
      };

      const store = loadCachedPlaces();
      store[institution.id] = resolved;
      writeCacheStore(PLACES_CACHE_KEY, store);
      return resolved;
    } catch (err) {
      if (dispatchQuotaExceededIfNeeded(err)) {
        quotaHit = true;
      }
      return null;
    } finally {
      delete inFlightPlaceRequests[institution.id];
    }
  })();

  inFlightPlaceRequests[institution.id] = reqPromise;
  const data = await reqPromise;
  return { data, quotaHit };
}

export async function resolveInstitutionsBatch(
  placesLib: google.maps.PlacesLibrary,
  institutions: ColomboInstitution[],
  onProgress?: (resolvedItem: ResolvedGooglePlaceData) => void
): Promise<{ resolved: Record<string, ResolvedGooglePlaceData>; quotaHit: boolean }> {
  const cached = loadCachedPlaces();
  const result: Record<string, ResolvedGooglePlaceData> = {};
  const missing: ColomboInstitution[] = [];

  for (const inst of institutions) {
    if (cached[inst.id]) {
      result[inst.id] = cached[inst.id];
    } else if (!missing.some((m) => m.id === inst.id)) {
      missing.push(inst);
    }
  }

  let quotaHit = false;
  const CONCURRENCY = 3;
  for (let i = 0; i < missing.length; i += CONCURRENCY) {
    if (quotaHit) break;
    const chunk = missing.slice(i, i + CONCURRENCY);
    const settled = await Promise.all(
      chunk.map((inst) => resolveInstitutionPlace(placesLib, inst))
    );
    for (const item of settled) {
      if (item.quotaHit) {
        quotaHit = true;
      }
      if (item.data) {
        result[item.data.institutionId] = item.data;
        onProgress?.(item.data);
      }
    }
  }

  return { resolved: result, quotaHit };
}

export async function resolveUrbanRoutePath(
  routesLib: google.maps.RoutesLibrary,
  route: ColomboUrbanRoute
): Promise<{ data: ResolvedUrbanRoutePath | null; quotaHit: boolean }> {
  const cached = loadCachedRoutePaths();
  if (cached[route.id]) {
    return { data: cached[route.id], quotaHit: false };
  }

  if (route.id in inFlightRouteRequests) {
    const data = await inFlightRouteRequests[route.id];
    return { data, quotaHit: false };
  }

  let quotaHit = false;
  const reqPromise = (async (): Promise<ResolvedUrbanRoutePath | null> => {
    const executeCompute = async (useWaypoints: boolean) => {
      return routesLib.Route.computeRoutes({
        origin: route.originPlaceQuery,
        destination: route.destinationPlaceQuery,
        intermediates:
          useWaypoints && route.waypointQueries.length > 0
            ? route.waypointQueries.map((q) => ({ location: q, via: true }))
            : undefined,
        travelMode: routesLib.TravelMode.DRIVING,
        fields: ['path', 'distanceMeters', 'durationMillis', 'viewport'],
        region: 'lk',
        internalUsageAttributionIds: [GMP_ATTRIBUTION_ID]
      });
    };

    try {
      let response;
      try {
        response = await executeCompute(true);
      } catch (innerErr) {
        if (dispatchQuotaExceededIfNeeded(innerErr)) {
          quotaHit = true;
          return null;
        }
        // Retry with origin/destination only if an intermediate waypoint query was rejected
        response = await executeCompute(false);
      }

      const computed = response?.routes?.[0];
      if (!computed) return null;

      const rawPath = computed.path || [];
      const path: Array<{ lat: number; lng: number }> = [];
      for (const pt of rawPath) {
        const coords = extractLatLng(pt);
        if (coords) path.push(coords);
      }

      if (path.length === 0) return null;

      let viewport: ResolvedUrbanRoutePath['viewport'];
      if (computed.viewport) {
        try {
          const jsonBounds = computed.viewport.toJSON();
          viewport = {
            south: jsonBounds.south,
            west: jsonBounds.west,
            north: jsonBounds.north,
            east: jsonBounds.east
          };
        } catch {
          viewport = extractViewportFromPath(path);
        }
      } else {
        viewport = extractViewportFromPath(path);
      }

      const resolved: ResolvedUrbanRoutePath = {
        routeId: route.id,
        path,
        distanceMeters:
          typeof computed.distanceMeters === 'number' ? computed.distanceMeters : undefined,
        durationMillis:
          typeof computed.durationMillis === 'number' ? computed.durationMillis : undefined,
        viewport,
        cachedAt: Date.now()
      };

      const store = loadCachedRoutePaths();
      store[route.id] = resolved;
      writeCacheStore(ROUTES_CACHE_KEY, store);
      return resolved;
    } catch (err) {
      if (dispatchQuotaExceededIfNeeded(err)) {
        quotaHit = true;
      }
      return null;
    } finally {
      delete inFlightRouteRequests[route.id];
    }
  })();

  inFlightRouteRequests[route.id] = reqPromise;
  const data = await reqPromise;
  return { data, quotaHit };
}

export function buildGoogleMapsDirectionsUrl(
  place: ResolvedGooglePlaceData | undefined,
  fallbackQuery: string
): string {
  if (place && place.location) {
    const base = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
      `${place.location.lat},${place.location.lng}`
    )}`;
    return place.placeId
      ? `${base}&destination_place_id=${encodeURIComponent(place.placeId)}`
      : base;
  }
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(fallbackQuery)}`;
}
