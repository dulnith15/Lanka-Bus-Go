import { COLOMBO_INSTITUTIONS } from '../data/colomboUrbanDatabase';
import { SRI_LANKA_TOWNS, TownLocation, calculateDistanceKm } from '../data/sriLankaTowns';
import { BusRouteRecord, RouteStopRecord } from '../types/database';
import { buildDirectionRecordsForRoute, matchesTown, normalizeTownName } from './directionBuilder';

export interface NearbyTownSummary {
  nameSi: string;
  nameEn: string;
  distanceKm: number;
  district?: string;
}

export interface ServingRouteSummary {
  routeId: string;
  routeNumber: string;
  routeTitle: string;
  stopNameSi: string;
  stopNameEn: string;
  distanceFromLocationKm: number;
  isNearbyHubFallback: boolean;
}

export interface VerifiedGeoLocation {
  locationId: string;
  nameSi: string;
  nameEn: string;
  displayLabelSi: string;
  displayLabelEn: string;
  aliases: string[];
  latitude: number;
  longitude: number;
  district: string;
  province: string;
  provinceSi: string;
  nearbyTowns: NearbyTownSummary[];
  servingRoutes: ServingRouteSummary[];
  nearbyHubNoteSi?: string;
  nearbyHubNoteEn?: string;
  verificationSource: 'verified_db_stops' | 'homonym_registry' | 'colombo_institution' | 'sri_lanka_towns';
  isDuplicateName: boolean;
}

export interface LocationResolutionResult {
  query: string;
  candidates: VerifiedGeoLocation[];
  hasDuplicates: boolean;
  separationKm: number | null;
  separationSummarySi?: string;
  separationSummaryEn?: string;
}

const DISTRICT_TO_PROVINCE: Record<string, { en: string; si: string }> = {
  colombo: { en: 'Western Province', si: 'බස්නාහිර පළාත' },
  gampaha: { en: 'Western Province', si: 'බස්නාහිර පළාත' },
  kalutara: { en: 'Western Province', si: 'බස්නාහිර පළාත' },
  galle: { en: 'Southern Province', si: 'දකුණු පළාත' },
  matara: { en: 'Southern Province', si: 'දකුණු පළාත' },
  hambantota: { en: 'Southern Province', si: 'දකුණු පළාත' },
  kandy: { en: 'Central Province', si: 'මධ්‍යම පළාත' },
  matale: { en: 'Central Province', si: 'මධ්‍යම පළාත' },
  nuwaraeliya: { en: 'Central Province', si: 'මධ්‍යම පළාත' },
  nuwareliya: { en: 'Central Province', si: 'මධ්‍යම පළාත' },
  'nuwara eliya': { en: 'Central Province', si: 'මධ්‍යම පළාත' },
  kurunegala: { en: 'North Western Province', si: 'වයඹ පළාත' },
  puttalam: { en: 'North Western Province', si: 'වයඹ පළාත' },
  anuradhapura: { en: 'North Central Province', si: 'උතුරු මැද පළාත' },
  polonnaruwa: { en: 'North Central Province', si: 'උතුරු මැද පළාත' },
  ratnapura: { en: 'Sabaragamuwa Province', si: 'සබරගමුව පළාත' },
  kegalle: { en: 'Sabaragamuwa Province', si: 'සබරගමුව පළාත' },
  badulla: { en: 'Uva Province', si: 'ඌව පළාත' },
  monaragala: { en: 'Uva Province', si: 'ඌව පළාත' },
  moneragala: { en: 'Uva Province', si: 'ඌව පළාත' },
  batticaloa: { en: 'Eastern Province', si: 'නැගෙනහිර පළාත' },
  ampara: { en: 'Eastern Province', si: 'නැගෙනහිර පළාත' },
  trincomalee: { en: 'Eastern Province', si: 'නැගෙනහිර පළාත' },
  jaffna: { en: 'Northern Province', si: 'උතුරු පළාත' },
  kilinochchi: { en: 'Northern Province', si: 'උතුරු පළාත' },
  mullaitivu: { en: 'Northern Province', si: 'උතුරු පළාත' },
  vavuniya: { en: 'Northern Province', si: 'උතුරු පළාත' },
  mannar: { en: 'Northern Province', si: 'උතුරු පළාත' }
};

export function getProvinceForDistrict(district?: string): { en: string; si: string } {
  if (!district) {
    return { en: 'Sri Lanka', si: 'ශ්‍රී ලංකාව' };
  }
  const key = district.trim().toLowerCase();
  return (
    DISTRICT_TO_PROVINCE[key] ||
    DISTRICT_TO_PROVINCE[key.replace(/\s+/g, '')] || {
      en: 'Sri Lanka',
      si: 'ශ්‍රී ලංකාව'
    }
  );
}

function isRealCoordinate(lat: number, lng: number): boolean {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  if (Math.abs(lat - 7.0) < 0.001 && Math.abs(lng - 80.0) < 0.001) return false;
  return lat >= 5.5 && lat <= 10.2 && lng >= 79.2 && lng <= 82.2;
}

interface HomonymSeed {
  locationId: string;
  groupKey: string;
  matchTerms: string[];
  nameSi: string;
  nameEn: string;
  displayLabelSi: string;
  displayLabelEn: string;
  latitude: number;
  longitude: number;
  district: string;
  nearbyFallbackHintSi?: string;
  nearbyFallbackHintEn?: string;
}

/**
 * Authoritative Sri Lankan duplicate/homonym place-name catalog so identical town names
 * located in different districts/provinces are NEVER merged or confused.
 */
const HOMONYM_SEED_CATALOG: HomonymSeed[] = [
  {
    locationId: 'LOC_MINUWANGODA_GAMPAHA_WP',
    groupKey: 'minuwangoda',
    matchTerms: ['minuwangoda', 'minuwangode', 'මිනුවන්ගොඩ', 'minuwangoda gampaha'],
    nameSi: 'මිනුවන්ගොඩ',
    nameEn: 'Minuwangoda',
    displayLabelSi: 'මිනුවන්ගොඩ (ගම්පහ දිස්ත්‍රික්කය · බස්නාහිර පළාත)',
    displayLabelEn: 'Minuwangoda (Gampaha District · Western Province)',
    latitude: 7.1663,
    longitude: 79.9532,
    district: 'Gampaha'
  },
  {
    locationId: 'LOC_MINUWANGODA_GALLE_SP',
    groupKey: 'minuwangoda',
    matchTerms: [
      'minuwangoda',
      'minuwangode',
      'මිනුවන්ගොඩ',
      'minuwangoda galle',
      'minuwangoda karapitiya',
      'මිනුවන්ගොඩ ගාල්ල'
    ],
    nameSi: 'මිනුවන්ගොඩ (ගාල්ල / කරාපිටිය)',
    nameEn: 'Minuwangoda (Galle / Karapitiya)',
    displayLabelSi: 'මිනුවන්ගොඩ – ගාල්ල / කරාපිටිය (ගාල්ල දිස්ත්‍රික්කය · දකුණු පළාත)',
    displayLabelEn: 'Minuwangoda – Galle / Karapitiya (Galle District · Southern Province)',
    latitude: 6.0630,
    longitude: 80.2315,
    district: 'Galle',
    nearbyFallbackHintSi:
      'ගාල්ල මිනුවන්ගොඩ සඳහා සෘජු රූට් 05 බස් නොමැත — ආසන්නතම තහවුරු කළ බස් නැවතුම් වන්නේ කරාපිටිය (~0.5 km) සහ ගාල්ල (~1.6 km) වේ.',
    nearbyFallbackHintEn:
      'Gampaha Route 05 does not serve Galle Minuwangoda (~126 km south). Nearest verified bus stops are Karapitiya (~0.5 km) and Galle (~1.6 km).'
  },
  {
    locationId: 'LOC_MADAMPE_PUTTALAM_NWP',
    groupKey: 'madampe',
    matchTerms: ['madampe', 'මාදම්පේ', 'මැදැම්පෙ', 'madampe puttalama', 'madampe chilaw'],
    nameSi: 'මාදම්පේ (පුත්තලම)',
    nameEn: 'Madampe (Puttalam)',
    displayLabelSi: 'මාදම්පේ – හලාවත පාර (පුත්තලම දිස්ත්‍රික්කය · වයඹ පළාත)',
    displayLabelEn: 'Madampe – Chilaw Corridor (Puttalam District · North Western Province)',
    latitude: 7.4981,
    longitude: 79.8400,
    district: 'Puttalam'
  },
  {
    locationId: 'LOC_MADAMPE_RATNAPURA_SAB',
    groupKey: 'madampe',
    matchTerms: ['madampe', 'මාදම්පේ', 'මැදැම්පෙ', 'madampe ratnapura', 'මැදැම්පෙ රත්නපුර'],
    nameSi: 'මැදැම්පෙ / මාදම්පේ (රත්නපුර)',
    nameEn: 'Madampe (Ratnapura)',
    displayLabelSi: 'මැදැම්පෙ / මාදම්පේ – රක්වාන පාර (රත්නපුර දිස්ත්‍රික්කය · සබරගමුව පළාත)',
    displayLabelEn: 'Madampe – Rakwana Corridor (Ratnapura District · Sabaragamuwa Province)',
    latitude: 6.5500,
    longitude: 80.6000,
    district: 'Ratnapura'
  },
  {
    locationId: 'LOC_PELAWATTA_COLOMBO_WP',
    groupKey: 'pelawatta',
    matchTerms: [
      'pelawatta',
      'palawatta',
      'පැලවත්ත',
      'පැළවත්ත',
      'pelawatta battaramulla',
      'pelawatta colombo'
    ],
    nameSi: 'පැලවත්ත (බත්තරමුල්ල)',
    nameEn: 'Pelawatta (Battaramulla)',
    displayLabelSi: 'පැලවත්ත – බත්තරමුල්ල (කොළඹ දිස්ත්‍රික්කය · බස්නාහිර පළාත)',
    displayLabelEn: 'Pelawatta – Battaramulla (Colombo District · Western Province)',
    latitude: 6.8890,
    longitude: 79.9270,
    district: 'Colombo'
  },
  {
    locationId: 'LOC_PELAWATTA_KALUTARA_WP',
    groupKey: 'pelawatta',
    matchTerms: [
      'pelawatta',
      'palawatta',
      'පැලවත්ත',
      'පැළවත්ත',
      'pelawatta mathugama',
      'පැලවත්ත මතුගම'
    ],
    nameSi: 'පැලවත්ත (මතුගම)',
    nameEn: 'Pelawatta (Mathugama)',
    displayLabelSi: 'පැලවත්ත – මතුගම / මීගහතැන්න (කළුතර දිස්ත්‍රික්කය · බස්නාහිර පළාත)',
    displayLabelEn: 'Pelawatta – Mathugama (Kalutara District · Western Province)',
    latitude: 6.4167,
    longitude: 80.2000,
    district: 'Kalutara'
  },
  {
    locationId: 'LOC_KIRINDA_MATARA_SP',
    groupKey: 'kirinda',
    matchTerms: ['kirinda', 'කිරින්ද', 'kirinda matara', 'kirinda puhulwella'],
    nameSi: 'කිරින්ද (මාතර / පුහුල්වැල්ල)',
    nameEn: 'Kirinda (Matara)',
    displayLabelSi: 'කිරින්ද – පුහුල්වැල්ල (මාතර දිස්ත්‍රික්කය · දකුණු පළාත)',
    displayLabelEn: 'Kirinda – Puhulwella (Matara District · Southern Province)',
    latitude: 6.0667,
    longitude: 80.6167,
    district: 'Matara'
  },
  {
    locationId: 'LOC_KIRINDA_HAMBANTOTA_SP',
    groupKey: 'kirinda',
    matchTerms: ['kirinda', 'කිරින්ද', 'kirinda tissa', 'kirinda hambantota'],
    nameSi: 'කිරින්ද (හම්බන්තොට / තිස්ස)',
    nameEn: 'Kirinda (Hambantota)',
    displayLabelSi: 'කිරින්ද – තිස්සමහාරාමය (හම්බන්තොට දිස්ත්‍රික්කය · දකුණු පළාත)',
    displayLabelEn: 'Kirinda – Tissamaharama (Hambantota District · Southern Province)',
    latitude: 6.2153,
    longitude: 81.3358,
    district: 'Hambantota'
  }
];

function findNearestTownDistrict(lat: number, lng: number): { district: string; nearbyTowns: NearbyTownSummary[] } {
  const uniqueByName = new Map<string, NearbyTownSummary>();
  let closestDistrict = 'Sri Lanka';
  let closestDist = Infinity;

  for (const t of Object.values(SRI_LANKA_TOWNS)) {
    if (!isRealCoordinate(t.lat, t.lng)) continue;
    const d = calculateDistanceKm(lat, lng, t.lat, t.lng);
    if (d < closestDist && t.district) {
      closestDist = d;
      closestDistrict = t.district;
    }
    if (d <= 15) {
      const key = t.nameEn.toLowerCase();
      const existing = uniqueByName.get(key);
      if (!existing || d < existing.distanceKm) {
        uniqueByName.set(key, {
          nameSi: t.nameSi,
          nameEn: t.nameEn,
          distanceKm: Math.round(d * 10) / 10,
          district: t.district
        });
      }
    }
  }

  const nearbyTowns = Array.from(uniqueByName.values())
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, 6);

  return { district: closestDistrict, nearbyTowns };
}

function collectServingRoutesNearCoordinate(
  lat: number,
  lng: number,
  targetNameQuery: string,
  routes: BusRouteRecord[],
  allStops: RouteStopRecord[],
  exactRadiusKm = 12,
  nearbyHubRadiusKm = 4
): ServingRouteSummary[] {
  const exactHits: ServingRouteSummary[] = [];
  const nearbyHubHits: ServingRouteSummary[] = [];
  const seenExactRoute = new Set<string>();
  const seenHubRoute = new Set<string>();

  for (const route of routes) {
    const dirs =
      route.directionRecords && route.directionRecords.length > 0
        ? route.directionRecords
        : buildDirectionRecordsForRoute(route, allStops);
    const stops = dirs[0]?.stops || [];

    for (const s of stops) {
      if (!isRealCoordinate(s.latitude, s.longitude)) continue;
      const dist = calculateDistanceKm(lat, lng, s.latitude, s.longitude);

      if (
        dist <= exactRadiusKm &&
        matchesTown(s.townSi, s.townEn, targetNameQuery) &&
        !seenExactRoute.has(route.id)
      ) {
        seenExactRoute.add(route.id);
        exactHits.push({
          routeId: route.id,
          routeNumber: route.routeNumber,
          routeTitle: `${route.originSi} – ${route.destinationSi}`,
          stopNameSi: s.townSi,
          stopNameEn: s.townEn,
          distanceFromLocationKm: Math.round(dist * 10) / 10,
          isNearbyHubFallback: false
        });
        break;
      }

      if (dist <= nearbyHubRadiusKm && !seenHubRoute.has(route.id)) {
        seenHubRoute.add(route.id);
        nearbyHubHits.push({
          routeId: route.id,
          routeNumber: route.routeNumber,
          routeTitle: `${route.originSi} – ${route.destinationSi}`,
          stopNameSi: s.townSi,
          stopNameEn: s.townEn,
          distanceFromLocationKm: Math.round(dist * 10) / 10,
          isNearbyHubFallback: true
        });
      }
    }
  }

  if (exactHits.length > 0) {
    return exactHits.sort((a, b) => a.distanceFromLocationKm - b.distanceFromLocationKm).slice(0, 12);
  }

  return nearbyHubHits
    .sort((a, b) => a.distanceFromLocationKm - b.distanceFromLocationKm)
    .slice(0, 8);
}

/**
 * Checks whether a stop coordinate satisfies an optional selected VerifiedGeoLocation lock.
 * Prevents Gampaha-Minuwangoda routes from ever matching Galle-Minuwangoda searches (and vice versa).
 */
export function isStopWithinGeoLock(
  stopLat: number,
  stopLng: number,
  stopTownSi: string,
  stopTownEn: string,
  geoLock?: VerifiedGeoLocation | null,
  radiusKm = 15
): boolean {
  if (!geoLock) return true;

  if (isRealCoordinate(stopLat, stopLng)) {
    const dist = calculateDistanceKm(geoLock.latitude, geoLock.longitude, stopLat, stopLng);
    return dist <= radiusKm;
  }

  // Fallback: check known district metadata from SRI_LANKA_TOWNS if coordinate missing
  const cleanEn = normalizeTownName(stopTownEn);
  for (const t of Object.values(SRI_LANKA_TOWNS)) {
    if (
      (t.nameSi === stopTownSi || normalizeTownName(t.nameEn) === cleanEn) &&
      isRealCoordinate(t.lat, t.lng)
    ) {
      return calculateDistanceKm(geoLock.latitude, geoLock.longitude, t.lat, t.lng) <= radiusKm;
    }
  }

  return true;
}

/**
 * Resolves any user-typed location query into one or more geographically verified Sri Lankan locations.
 * Automatically detects duplicate / homonym names (> 15 km apart) and assigns unique locationIds,
 * district, province, GPS coordinates, nearby towns, and verified serving bus routes.
 */
export function resolveLocationCandidates(
  rawQuery: string,
  routes: BusRouteRecord[],
  allStops: RouteStopRecord[]
): LocationResolutionResult {
  const query = rawQuery.trim();
  if (!query || query.length < 2) {
    return { query, candidates: [], hasDuplicates: false, separationKm: null };
  }

  const qNorm = normalizeTownName(query);
  const qCompact = qNorm.replace(/[\s-]+/g, '');

  // 1. Check Homonym Registry first (e.g. Minuwangoda, Madampe, Pelawatta, Kirinda)
  const matchedHomonymSeeds = HOMONYM_SEED_CATALOG.filter((seed) =>
    seed.matchTerms.some((term) => {
      const tNorm = normalizeTownName(term);
      const tCompact = tNorm.replace(/[\s-]+/g, '');
      return (
        tNorm === qNorm ||
        tCompact === qCompact ||
        (qNorm.includes(tNorm) && tNorm.length >= 4) ||
        seed.nameSi === query
      );
    })
  );

  // Check if user already included a disambiguating district/area word (e.g. "Minuwangoda Galle")
  const explicitDistrictSeeds = matchedHomonymSeeds.filter((seed) => {
    const dLower = seed.district.toLowerCase();
    const nLower = seed.nameEn.toLowerCase();
    return (
      qNorm.includes(dLower) ||
      (nLower.includes('karapitiya') && qNorm.includes('karapitiya')) ||
      (nLower.includes('battaramulla') && qNorm.includes('battaramulla')) ||
      (nLower.includes('mathugama') && qNorm.includes('mathugama'))
    );
  });

  if (matchedHomonymSeeds.length >= 2 || explicitDistrictSeeds.length >= 1) {
    const seedsToBuild =
      explicitDistrictSeeds.length === 1 && matchedHomonymSeeds.length > 1
        ? explicitDistrictSeeds
        : matchedHomonymSeeds;

    const candidates: VerifiedGeoLocation[] = seedsToBuild.map((seed) => {
      const prov = getProvinceForDistrict(seed.district);
      const { nearbyTowns } = findNearestTownDistrict(seed.latitude, seed.longitude);
      const filteredNearby = nearbyTowns.filter(
        (nt) => normalizeTownName(nt.nameEn) !== normalizeTownName(seed.nameEn.split('(')[0])
      );
      const servingRoutes = collectServingRoutesNearCoordinate(
        seed.latitude,
        seed.longitude,
        seed.nameSi.split('(')[0].trim(),
        routes,
        allStops
      );
      const hasExactStopRoute = servingRoutes.some((r) => !r.isNearbyHubFallback);

      return {
        locationId: seed.locationId,
        nameSi: seed.nameSi,
        nameEn: seed.nameEn,
        displayLabelSi: seed.displayLabelSi,
        displayLabelEn: seed.displayLabelEn,
        aliases: seed.matchTerms,
        latitude: seed.latitude,
        longitude: seed.longitude,
        district: seed.district,
        province: prov.en,
        provinceSi: prov.si,
        nearbyTowns: filteredNearby.slice(0, 5),
        servingRoutes,
        nearbyHubNoteSi: !hasExactStopRoute ? seed.nearbyFallbackHintSi : undefined,
        nearbyHubNoteEn: !hasExactStopRoute ? seed.nearbyFallbackHintEn : undefined,
        verificationSource: 'homonym_registry',
        isDuplicateName: matchedHomonymSeeds.length > 1
      };
    });

    let sepKm: number | null = null;
    if (candidates.length >= 2) {
      sepKm = Math.round(
        calculateDistanceKm(
          candidates[0].latitude,
          candidates[0].longitude,
          candidates[1].latitude,
          candidates[1].longitude
        ) * 10
      ) / 10;
    }

    return {
      query,
      candidates,
      hasDuplicates: candidates.length > 1,
      separationKm: sepKm,
      separationSummarySi:
        sepKm !== null
          ? `මෙම නමින් එකිනෙකට කි.මී. ${sepKm}ක් දුරින් පිහිටි වෙනස් ස්ථාන ${candidates.length}ක් හමුවිය!`
          : undefined,
      separationSummaryEn:
        sepKm !== null
          ? `Detected ${candidates.length} distinct Sri Lankan locations sharing "${query}" (${sepKm} km apart). Select the exact one.`
          : undefined
    };
  }

  // 2. Dynamic coordinate-cluster discovery across all DB stops + SRI_LANKA_TOWNS
  interface ClusterAccum {
    latSum: number;
    lngSum: number;
    count: number;
    repLat: number;
    repLng: number;
    townSi: string;
    townEn: string;
    district?: string;
    source: 'verified_db_stops' | 'sri_lanka_towns';
  }

  const clusters: ClusterAccum[] = [];

  const pushPoint = (
    townSi: string,
    townEn: string,
    lat: number,
    lng: number,
    source: 'verified_db_stops' | 'sri_lanka_towns',
    district?: string
  ) => {
    if (!isRealCoordinate(lat, lng)) return;
    const hit = clusters.find((c) => calculateDistanceKm(c.repLat, c.repLng, lat, lng) <= 15);
    if (hit) {
      hit.latSum += lat;
      hit.lngSum += lng;
      hit.count += 1;
      if (!hit.district && district) hit.district = district;
    } else {
      clusters.push({
        latSum: lat,
        lngSum: lng,
        count: 1,
        repLat: lat,
        repLng: lng,
        townSi,
        townEn,
        district,
        source
      });
    }
  };

  // Scan SRI_LANKA_TOWNS entries for exact or strong matches
  for (const t of Object.values(SRI_LANKA_TOWNS)) {
    if (!isRealCoordinate(t.lat, t.lng)) continue;
    const enNorm = normalizeTownName(t.nameEn);
    const siNorm = t.nameSi.trim();
    if (
      enNorm === qNorm ||
      enNorm.replace(/\s+/g, '') === qCompact ||
      siNorm === query ||
      (qNorm.length >= 4 && (enNorm === `${qNorm} town` || enNorm.startsWith(`${qNorm} (`)))
    ) {
      pushPoint(t.nameSi, t.nameEn, t.lat, t.lng, 'sri_lanka_towns', t.district);
    }
  }

  // Scan verified DB stops across routes
  for (const route of routes) {
    const dirs =
      route.directionRecords && route.directionRecords.length > 0
        ? route.directionRecords
        : buildDirectionRecordsForRoute(route, allStops);
    for (const s of dirs[0]?.stops || []) {
      if (!isRealCoordinate(s.latitude, s.longitude)) continue;
      if (matchesTown(s.townSi, s.townEn, query)) {
        // Prefer exact match if query itself matches full name; skip loose prefix false-positives when clusters exist
        const sEnNorm = normalizeTownName(s.townEn);
        const isExact =
          sEnNorm === qNorm ||
          sEnNorm.replace(/\s+/g, '') === qCompact ||
          s.townSi.trim() === query;
        if (isExact || clusters.length === 0) {
          pushPoint(s.townSi, s.townEn, s.latitude, s.longitude, 'verified_db_stops');
        }
      }
    }
  }

  // Also check Colombo Institutions if nothing found yet
  if (clusters.length === 0) {
    const instMatch = Object.values(COLOMBO_INSTITUTIONS).find((inst) => {
      const hay = `${inst.nameEn} ${inst.nameSi} ${inst.areaEn} ${(inst.keywords || []).join(' ')}`.toLowerCase();
      return hay.includes(qNorm);
    });
    if (instMatch) {
      return {
        query,
        candidates: [
          {
            locationId: `LOC_INST_${instMatch.id.toUpperCase()}`,
            nameSi: instMatch.nameSi,
            nameEn: instMatch.nameEn,
            displayLabelSi: `${instMatch.nameSi} (${instMatch.areaSi} · කොළඹ දිස්ත්‍රික්කය)`,
            displayLabelEn: `${instMatch.nameEn} (${instMatch.areaEn} · Colombo District)`,
            aliases: [instMatch.nameEn, instMatch.nameSi, ...(instMatch.keywords || [])],
            latitude: 6.9147,
            longitude: 79.8778,
            district: 'Colombo',
            province: 'Western Province',
            provinceSi: 'බස්නාහිර පළාත',
            nearbyTowns: [],
            servingRoutes: [],
            verificationSource: 'colombo_institution',
            isDuplicateName: false
          }
        ],
        hasDuplicates: false,
        separationKm: null
      };
    }
  }

  const candidates: VerifiedGeoLocation[] = clusters.slice(0, 5).map((c) => {
    const lat = Math.round((c.latSum / c.count) * 10000) / 10000;
    const lng = Math.round((c.lngSum / c.count) * 10000) / 10000;
    const { district: resolvedDistrict, nearbyTowns } = findNearestTownDistrict(lat, lng);
    const district = c.district || resolvedDistrict;
    const prov = getProvinceForDistrict(district);
    const slugEn = normalizeTownName(c.townEn).replace(/[^a-z0-9]+/g, '_').toUpperCase();
    const distSlug = district.replace(/[^a-z0-9]+/gi, '_').toUpperCase();
    const locationId = `LOC_${slugEn || 'SL'}_${distSlug}`;
    const servingRoutes = collectServingRoutesNearCoordinate(
      lat,
      lng,
      c.townEn || query,
      routes,
      allStops
    );

    return {
      locationId,
      nameSi: c.townSi,
      nameEn: c.townEn,
      displayLabelSi: `${c.townSi} (${district} දිස්ත්‍රික්කය · ${prov.si})`,
      displayLabelEn: `${c.townEn} (${district} District · ${prov.en})`,
      aliases: [c.townSi, c.townEn],
      latitude: lat,
      longitude: lng,
      district,
      province: prov.en,
      provinceSi: prov.si,
      nearbyTowns: nearbyTowns
        .filter((nt) => normalizeTownName(nt.nameEn) !== normalizeTownName(c.townEn))
        .slice(0, 5),
      servingRoutes,
      verificationSource: c.source,
      isDuplicateName: clusters.length > 1
    };
  });

  let sepKm: number | null = null;
  if (candidates.length >= 2) {
    sepKm =
      Math.round(
        calculateDistanceKm(
          candidates[0].latitude,
          candidates[0].longitude,
          candidates[1].latitude,
          candidates[1].longitude
        ) * 10
      ) / 10;
  }

  return {
    query,
    candidates,
    hasDuplicates: candidates.length > 1,
    separationKm: sepKm,
    separationSummarySi:
      sepKm !== null
        ? `මෙම නමින් එකිනෙකට කි.මී. ${sepKm}ක් දුරින් පිහිටි ස්ථාන ${candidates.length}ක් හමුවිය.`
        : undefined,
    separationSummaryEn:
      sepKm !== null
        ? `Detected ${candidates.length} distinct locations (${sepKm} km apart). Confirm your intended location.`
        : undefined
  };
}

export function getAllHomonymAutocompleteEntries(): Array<{
  locationId: string;
  nameSi: string;
  nameEn: string;
  district: string;
  province: string;
  queryValueSi: string;
  queryValueEn: string;
}> {
  return HOMONYM_SEED_CATALOG.map((s) => ({
    locationId: s.locationId,
    nameSi: s.displayLabelSi,
    nameEn: s.displayLabelEn,
    district: s.district,
    province: getProvinceForDistrict(s.district).en,
    queryValueSi: s.nameSi,
    queryValueEn: s.nameEn
  }));
}

export function getAllSriLankaTownsWithCoords(): Array<TownLocation & { province: string }> {
  return Object.values(SRI_LANKA_TOWNS).map((t) => ({
    ...t,
    province: getProvinceForDistrict(t.district).en
  }));
}
