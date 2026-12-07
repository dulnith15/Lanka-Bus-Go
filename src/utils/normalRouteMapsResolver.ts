import { BusRouteRecord, RouteStopRecord } from '../types/database';
import { dispatchQuotaExceededIfNeeded } from './colomboMapsResolver';

const NORMAL_ROUTES_CACHE_KEY = 'lbg_normal_route_paths_v1';
const NORMAL_DEST_CACHE_KEY = 'lbg_normal_dest_places_v1';
// Google Maps Platform Service Specific Terms limit geospatial caching to <= 30 consecutive days
const MAX_CACHE_AGE_MS = 29 * 24 * 60 * 60 * 1000;
export const GMP_ATTRIBUTION_ID = 'gmp_mcp_codeassist_v1_aistudio';

export interface LatLngPoint {
  lat: number;
  lng: number;
}

export interface ResolvedNormalRoutePath {
  cacheKey: string;
  path: LatLngPoint[];
  distanceMeters?: number;
  durationMillis?: number;
  viewport?: {
    south: number;
    west: number;
    north: number;
    east: number;
  };
  source: 'google_routes' | 'verified_stops';
  cachedAt: number;
}

export interface ResolvedSearchedDestination {
  queryKey: string;
  query: string;
  placeId: string;
  displayName: string;
  formattedAddress: string;
  location: LatLngPoint;
  googleMapsURI?: string;
  attributions?: Array<{
    provider?: string;
    providerURI?: string;
  }>;
  cachedAt: number;
}

export type DestinationRelationStatus = 'DIRECT_PASSING' | 'NEARBY_STOP' | 'DISTANT_STOP';

export interface DestinationRouteRelationship {
  status: DestinationRelationStatus;
  nearestStop: {
    townSi: string;
    townEn: string;
    stopOrder: number;
    latitude: number;
    longitude: number;
    distanceKmFromStart: number;
  };
  distanceToNearestStopKm: number;
  distanceToRoutePathKm: number;
  stopNameMatchedQuery: boolean;
  summaryEn: string;
  summarySi: string;
  detailEn: string;
  detailSi: string;
}

const inFlightNormalRoutes: Record<string, Promise<ResolvedNormalRoutePath | null>> = {};
const inFlightDestPlaces: Record<string, Promise<ResolvedSearchedDestination | null>> = {};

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
    // Cap store size so localStorage stays compact
    const entries = Object.entries(store);
    if (entries.length > 60) {
      entries.sort((a, b) => b[1].cachedAt - a[1].cachedAt);
      const trimmed: Record<string, T> = {};
      for (const [k, v] of entries.slice(0, 60)) {
        trimmed[k] = v;
      }
      localStorage.setItem(storageKey, JSON.stringify(trimmed));
      return;
    }
    localStorage.setItem(storageKey, JSON.stringify(store));
  } catch {
    // Ignore storage quota overflow
  }
}

export function loadCachedNormalRoutePaths(): Record<string, ResolvedNormalRoutePath> {
  return readCacheStore<ResolvedNormalRoutePath>(NORMAL_ROUTES_CACHE_KEY);
}

export function loadCachedNormalDestinations(): Record<string, ResolvedSearchedDestination> {
  return readCacheStore<ResolvedSearchedDestination>(NORMAL_DEST_CACHE_KEY);
}

function extractLatLng(loc: unknown): LatLngPoint | null {
  if (!loc || typeof loc !== 'object') return null;
  const anyLoc = loc as { lat?: number | (() => number); lng?: number | (() => number) };
  const lat = typeof anyLoc.lat === 'function' ? anyLoc.lat() : anyLoc.lat;
  const lng = typeof anyLoc.lng === 'function' ? anyLoc.lng() : anyLoc.lng;
  if (
    typeof lat === 'number' &&
    Number.isFinite(lat) &&
    typeof lng === 'number' &&
    Number.isFinite(lng)
  ) {
    return { lat, lng };
  }
  return null;
}

export function extractViewportFromPath(
  path: LatLngPoint[]
): ResolvedNormalRoutePath['viewport'] | undefined {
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

/**
 * Evenly samples up to `maxCount` intermediate stops so total waypoints stay within
 * the Routes API 25-waypoint limit (origin + <= 23 intermediates + destination).
 */
function sampleIntermediateStops(
  stops: Array<{ latitude: number; longitude: number }>,
  maxCount = 20
): LatLngPoint[] {
  if (stops.length <= 2) return [];
  const middle = stops.slice(1, -1);
  if (middle.length <= maxCount) {
    return middle.map((s) => ({ lat: s.latitude, lng: s.longitude }));
  }
  const sampled: LatLngPoint[] = [];
  const step = (middle.length - 1) / (maxCount - 1);
  for (let i = 0; i < maxCount; i++) {
    const idx = Math.round(i * step);
    const st = middle[idx];
    if (st) {
      sampled.push({ lat: st.latitude, lng: st.longitude });
    }
  }
  return sampled;
}

export async function computeNormalBusRoutePath(
  routesLib: google.maps.RoutesLibrary,
  cacheKey: string,
  orderedStops: Array<{ latitude: number; longitude: number }>,
  fallbackRoadGeometry?: [number, number][]
): Promise<{ data: ResolvedNormalRoutePath | null; quotaHit: boolean }> {
  const cached = loadCachedNormalRoutePaths()[cacheKey];
  if (cached) {
    return { data: cached, quotaHit: false };
  }

  const validStops = orderedStops.filter(
    (s) =>
      Number.isFinite(s.latitude) &&
      Number.isFinite(s.longitude) &&
      s.latitude >= 5.5 &&
      s.latitude <= 10.2 &&
      s.longitude >= 79.3 &&
      s.longitude <= 82.2
  );

  if (validStops.length < 2) {
    if (fallbackRoadGeometry && fallbackRoadGeometry.length >= 2) {
      const path = fallbackRoadGeometry.map(([lat, lng]) => ({ lat, lng }));
      return {
        data: {
          cacheKey,
          path,
          viewport: extractViewportFromPath(path),
          source: 'verified_stops',
          cachedAt: Date.now()
        },
        quotaHit: false
      };
    }
    return { data: null, quotaHit: false };
  }

  if (cacheKey in inFlightNormalRoutes) {
    const data = await inFlightNormalRoutes[cacheKey];
    return { data, quotaHit: false };
  }

  let quotaHit = false;
  const reqPromise = (async (): Promise<ResolvedNormalRoutePath | null> => {
    const origin: LatLngPoint = {
      lat: validStops[0].latitude,
      lng: validStops[0].longitude
    };
    const destination: LatLngPoint = {
      lat: validStops[validStops.length - 1].latitude,
      lng: validStops[validStops.length - 1].longitude
    };
    const sampledIntermediates = sampleIntermediateStops(validStops, 20);

    const runCompute = async (intermediates: LatLngPoint[]) => {
      return routesLib.Route.computeRoutes({
        origin,
        destination,
        intermediates:
          intermediates.length > 0
            ? intermediates.map((loc) => ({ location: loc, via: true }))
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
        response = await runCompute(sampledIntermediates);
      } catch (firstErr) {
        if (dispatchQuotaExceededIfNeeded(firstErr)) {
          quotaHit = true;
          return null;
        }
        // Fallback: retry with fewer intermediate stops, then endpoints only
        try {
          response = await runCompute(sampleIntermediateStops(validStops, 6));
        } catch (secondErr) {
          if (dispatchQuotaExceededIfNeeded(secondErr)) {
            quotaHit = true;
            return null;
          }
          response = await runCompute([]);
        }
      }

      const computed = response?.routes?.[0];
      const rawPath = computed?.path || [];
      const path: LatLngPoint[] = [];
      for (const pt of rawPath) {
        const coords = extractLatLng(pt);
        if (coords) path.push(coords);
      }

      if (path.length >= 2) {
        let viewport: ResolvedNormalRoutePath['viewport'];
        if (computed?.viewport) {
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

        const resolved: ResolvedNormalRoutePath = {
          cacheKey,
          path,
          distanceMeters:
            typeof computed?.distanceMeters === 'number' ? computed.distanceMeters : undefined,
          durationMillis:
            typeof computed?.durationMillis === 'number' ? computed.durationMillis : undefined,
          viewport,
          source: 'google_routes',
          cachedAt: Date.now()
        };

        const store = loadCachedNormalRoutePaths();
        store[cacheKey] = resolved;
        writeCacheStore(NORMAL_ROUTES_CACHE_KEY, store);
        return resolved;
      }

      return null;
    } catch (err) {
      if (dispatchQuotaExceededIfNeeded(err)) {
        quotaHit = true;
      }
      return null;
    } finally {
      delete inFlightNormalRoutes[cacheKey];
    }
  })();

  inFlightNormalRoutes[cacheKey] = reqPromise;
  const computedData = await reqPromise;

  if (computedData) {
    return { data: computedData, quotaHit };
  }

  // Fallback strictly using existing verified database geometry / verified stop coordinates
  const fallbackPath: LatLngPoint[] =
    fallbackRoadGeometry && fallbackRoadGeometry.length >= 2
      ? fallbackRoadGeometry.map(([lat, lng]) => ({ lat, lng }))
      : validStops.map((s) => ({ lat: s.latitude, lng: s.longitude }));

  return {
    data:
      fallbackPath.length >= 2
        ? {
            cacheKey,
            path: fallbackPath,
            viewport: extractViewportFromPath(fallbackPath),
            source: 'verified_stops',
            cachedAt: Date.now()
          }
        : null,
    quotaHit
  };
}

export function normalizePlaceSearchKey(query: string): string {
  return query.trim().toLowerCase().replace(/\s+/g, ' ');
}

export async function resolveSearchedDestinationPlace(
  placesLib: google.maps.PlacesLibrary,
  rawQuery: string,
  biasCenter?: LatLngPoint
): Promise<{ data: ResolvedSearchedDestination | null; quotaHit: boolean }> {
  const trimmed = rawQuery.trim();
  if (!trimmed || trimmed.length < 2) {
    return { data: null, quotaHit: false };
  }

  const queryKey = normalizePlaceSearchKey(trimmed);
  const existing = loadCachedNormalDestinations()[queryKey];
  if (existing) {
    return { data: existing, quotaHit: false };
  }

  if (queryKey in inFlightDestPlaces) {
    const data = await inFlightDestPlaces[queryKey];
    return { data, quotaHit: false };
  }

  let quotaHit = false;
  const textQuery = /sri\s*lanka/i.test(trimmed) ? trimmed : `${trimmed}, Sri Lanka`;

  const reqPromise = (async (): Promise<ResolvedSearchedDestination | null> => {
    try {
      const response = await placesLib.Place.searchByText({
        textQuery,
        fields: ['id', 'displayName', 'formattedAddress', 'location', 'googleMapsURI'],
        locationBias: biasCenter || { lat: 7.8731, lng: 80.7718 },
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

      const resolved: ResolvedSearchedDestination = {
        queryKey,
        query: trimmed,
        placeId: place.id || '',
        displayName: place.displayName || trimmed,
        formattedAddress: place.formattedAddress || 'Sri Lanka',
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

      const store = loadCachedNormalDestinations();
      store[queryKey] = resolved;
      writeCacheStore(NORMAL_DEST_CACHE_KEY, store);
      return resolved;
    } catch (err) {
      if (dispatchQuotaExceededIfNeeded(err)) {
        quotaHit = true;
      }
      return null;
    } finally {
      delete inFlightDestPlaces[queryKey];
    }
  })();

  inFlightDestPlaces[queryKey] = reqPromise;
  const data = await reqPromise;
  return { data, quotaHit };
}

export function haversineKm(a: LatLngPoint, b: LatLngPoint): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h = sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function pointToSegmentDistanceKm(p: LatLngPoint, a: LatLngPoint, b: LatLngPoint): number {
  const latScale = 111.32;
  const lngScale = 111.32 * Math.cos((p.lat * Math.PI) / 180);
  const ax = (a.lng - p.lng) * lngScale;
  const ay = (a.lat - p.lat) * latScale;
  const bx = (b.lng - p.lng) * lngScale;
  const by = (b.lat - p.lat) * latScale;

  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) {
    return Math.hypot(ax, ay);
  }
  const t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / lenSq));
  const closestX = ax + t * dx;
  const closestY = ay + t * dy;
  return Math.hypot(closestX, closestY);
}

export function formatDistanceLabel(distanceKm: number): string {
  if (distanceKm < 1) {
    return `${Math.max(10, Math.round(distanceKm * 1000))} m`;
  }
  return `${distanceKm.toFixed(1)} km`;
}

/**
 * Evaluates the verified spatial relationship between a Google-Maps-resolved destination
 * and a bus route's verified stops + route polyline.
 */
export function analyzeDestinationRouteRelationship(
  destination: ResolvedSearchedDestination,
  orderedStops: Array<{
    townSi: string;
    townEn: string;
    stopOrder: number;
    latitude: number;
    longitude: number;
    distanceKmFromStart: number;
  }>,
  routePath: LatLngPoint[]
): DestinationRouteRelationship | null {
  if (orderedStops.length === 0) return null;

  let nearestStop = orderedStops[0];
  let minStopDistKm = Infinity;
  for (const st of orderedStops) {
    const d = haversineKm(destination.location, { lat: st.latitude, lng: st.longitude });
    if (d < minStopDistKm) {
      minStopDistKm = d;
      nearestStop = st;
    }
  }

  let minPathDistKm = minStopDistKm;
  if (routePath.length >= 2) {
    for (let i = 0; i < routePath.length - 1; i++) {
      const segDist = pointToSegmentDistanceKm(destination.location, routePath[i], routePath[i + 1]);
      if (segDist < minPathDistKm) {
        minPathDistKm = segDist;
      }
    }
  }

  const qLower = destination.query.toLowerCase();
  const stopNameMatchedQuery = Boolean(
    (nearestStop.townEn && qLower.includes(nearestStop.townEn.toLowerCase())) ||
      (nearestStop.townSi && destination.query.includes(nearestStop.townSi))
  );

  const distPathText = formatDistanceLabel(minPathDistKm);
  const distStopText = formatDistanceLabel(minStopDistKm);

  // Classify conservatively: only claim direct passing if path runs within 350m OR verified stop matches within 800m
  if (minPathDistKm <= 0.35 || (stopNameMatchedQuery && minStopDistKm <= 0.8)) {
    return {
      status: 'DIRECT_PASSING',
      nearestStop,
      distanceToNearestStopKm: minStopDistKm,
      distanceToRoutePathKm: minPathDistKm,
      stopNameMatchedQuery,
      summaryEn: `Passes directly near destination (~${distPathText} from route)`,
      summarySi: `බස් මාර්ගය මෙම ස්ථානය අසලින් සෘජුව ගමන් කරයි (~${distPathText})`,
      detailEn: `Verified route corridor passes within ${distPathText} of ${destination.displayName}. Nearest listed stop: ${nearestStop.townEn} (${distStopText}).`,
      detailSi: `${destination.displayName} වෙත බස් මාර්ගය ${distPathText}ක් තුළින් සෘජුව ගමන් කරයි. ආසන්නතම තහවුරු කළ නැවතුම: ${nearestStop.townSi} (${distStopText}).`
    };
  }

  if (minStopDistKm <= 5.0 || minPathDistKm <= 3.5) {
    return {
      status: 'NEARBY_STOP',
      nearestStop,
      distanceToNearestStopKm: minStopDistKm,
      distanceToRoutePathKm: minPathDistKm,
      stopNameMatchedQuery,
      summaryEn: `Nearby route — ~${distStopText} from ${nearestStop.townEn} stop`,
      summarySi: `අවට ප්‍රවේශය — ${nearestStop.townSi} නැවතුමේ සිට ~${distStopText}`,
      detailEn: `This bus stops at ${nearestStop.townEn}, which is approximately ${distStopText} from ${destination.displayName} (${distPathText} from route path). Short local transfer or walk required.`,
      detailSi: `මෙම බසය ${nearestStop.townSi} නැවතුමේ නවත්වන අතර එතැන් සිට ${destination.displayName} වෙත දළ වශයෙන් ${distStopText}ක දුරක් ඇත.`
    };
  }

  return {
    status: 'DISTANT_STOP',
    nearestStop,
    distanceToNearestStopKm: minStopDistKm,
    distanceToRoutePathKm: minPathDistKm,
    stopNameMatchedQuery,
    summaryEn: `Not direct — closest stop ${nearestStop.townEn} is ~${distStopText} away`,
    summarySi: `සෘජු නොවේ — ආසන්නතම නැවතුම (${nearestStop.townSi}) ~${distStopText} දුරින්`,
    detailEn: `${destination.displayName} is ~${distStopText} from the nearest verified stop (${nearestStop.townEn}) on this route.`,
    detailSi: `${destination.displayName} ස්ථානය මෙම මාර්ගයේ ආසන්නතම නැවතුම වන ${nearestStop.townSi} සිට ~${distStopText}ක් දුරින් පිහිටා ඇත.`
  };
}

export interface NearbyRouteSuggestion {
  route: BusRouteRecord;
  nearestStop: RouteStopRecord;
  distanceKm: number;
}

/**
 * Finds normal bus routes with verified stops near a Google-Maps-resolved destination.
 * Additive helper only — does not replace or modify findMatchingRoutes.
 */
export function findNearestBusRoutesForDestination(
  destLocation: LatLngPoint,
  routes: BusRouteRecord[],
  allStops: RouteStopRecord[],
  maxDistanceKm = 8,
  limit = 8
): NearbyRouteSuggestion[] {
  const stopsByRoute = new Map<string, RouteStopRecord[]>();
  for (const s of allStops) {
    const arr = stopsByRoute.get(s.routeId);
    if (arr) arr.push(s);
    else stopsByRoute.set(s.routeId, [s]);
  }

  const hits: NearbyRouteSuggestion[] = [];
  for (const route of routes) {
    const rStops = stopsByRoute.get(route.id) || [];
    if (rStops.length === 0) continue;
    let bestStop = rStops[0];
    let bestDist = Infinity;
    for (const s of rStops) {
      const d = haversineKm(destLocation, { lat: s.latitude, lng: s.longitude });
      if (d < bestDist) {
        bestDist = d;
        bestStop = s;
      }
    }
    if (bestDist <= maxDistanceKm) {
      hits.push({
        route,
        nearestStop: bestStop,
        distanceKm: bestDist
      });
    }
  }

  hits.sort(
    (a, b) =>
      a.distanceKm - b.distanceKm ||
      a.route.routeNumber.localeCompare(b.route.routeNumber)
  );
  return hits.slice(0, limit);
}
