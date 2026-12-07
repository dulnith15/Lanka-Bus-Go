import {
  BusRouteRecord,
  DirectionStopRecord,
  RouteDirectionRecord,
  RouteStopRecord
} from '../types/database';
import { findTown } from '../data/sriLankaTowns';
import {
  buildDirectionRecordsForRoute,
  matchesTown,
  normalizeTownName,
  parseDepartureTimeToMinutes,
  parseSingleTimeTokenToMinutes
} from './directionBuilder';
import { isStopWithinGeoLock, VerifiedGeoLocation } from './smartLocationVerifier';

export interface TransferStopPoint {
  townSi: string;
  townEn: string;
  canonicalKey: string;
  latitude: number;
  longitude: number;
  stopSequence: number;
  distanceKmFromStart: number;
  departureTime: string | null;
  arrivalTime: string | null;
}

export interface TransferLeg {
  legIndex: number; // 0-based
  route: BusRouteRecord;
  direction: RouteDirectionRecord;
  boardingStop: TransferStopPoint;
  dropoffStop: TransferStopPoint;
  stopsBetweenCount: number;
  intermediateStops: { townSi: string; townEn: string }[];
  departureTime: string | null;
  arrivalTime: string | null;
  fareLkr: number | null;
  segmentDistanceKm: number | null;
  estimatedLegMinutes: number | null;
  isExactTimedDuration: boolean;
}

export interface TransferItinerary {
  id: string;
  optionNumber: number;
  transfersCount: number; // 1, 2, or 3
  legs: TransferLeg[];
  pathTowns: {
    townSi: string;
    townEn: string;
    canonicalKey: string;
    isTransfer: boolean;
  }[];
  transferHubs: {
    townSi: string;
    townEn: string;
    canonicalKey: string;
  }[];
  totalKnownFareLkr: number | null;
  fareCompleteness: 'COMPLETE' | 'PARTIAL' | 'UNAVAILABLE';
  totalKnownDistanceKm: number | null;
  distanceCompleteness: 'COMPLETE' | 'PARTIAL' | 'UNAVAILABLE';
  estimatedJourneyMinutes: number | null;
  durationCompleteness: 'COMPLETE' | 'PARTIAL' | 'UNAVAILABLE';
  totalStopsBetween: number;
}

export interface TransferSearchResult {
  searched: boolean;
  fromQuery: string;
  toQuery: string;
  options: TransferItinerary[];
}

/**
 * Authoritative alias groups used strictly for exact canonical town equivalence
 * (prevents loose substring / prefix collisions like Galle <-> Galagedara).
 */
const CANONICAL_ALIAS_GROUPS: string[][] = [
  ['colombo', 'colombo fort', 'pettah', 'fort', 'kolamba', 'කොළඹ', 'කොටුව', 'පිටකොටුව'],
  ['kandy', 'mahanuwara', 'මහනුවර'],
  ['galle', 'gaalla', 'gaalle', 'ගාල්ල'],
  ['matara', 'maathara', 'මාතර'],
  ['ja-ela', 'ja ela', 'jaela', 'ජාඇල', 'ජා-ඇල'],
  ['katunayake', 'katunayaka', 'bia', 'කටුනායක'],
  ['negombo', 'meegamuwa', 'මීගමුව'],
  ['minuwangoda', 'minuwangode', 'මිනුවන්ගොඩ'],
  ['kurunegala', 'kurunagala', 'kurunegale', 'කුරුණෑගල'],
  ['divulapitiya', 'diwulapitiya', 'දිවුලපිටිය'],
  ['narammala', 'naaraammala', 'නාරම්මල'],
  ['giriulla', 'giriualla', 'ගිරිඋල්ල'],
  ['dehiwala', 'dehiwela', 'දෙහිවල'],
  ['aluthgama', 'alutgama', 'අලුත්ගම'],
  ['battaramulla', 'bataramulla', 'බත්තරමුල්ල'],
  ['wattala', 'waththala', 'වත්තල'],
  ['kandana', 'kandhane', 'කඳාන'],
  ['ampara', 'ampaara', 'අම්පාර'],
  ['anuradhapura', 'anuradhapuraya', 'අනුරාධපුරය'],
  ['kataragama', 'katharagama', 'කතරගම'],
  ['trincomalee', 'trinco', 'ත්‍රිකුණාමලය'],
  ['batticaloa', 'batti', 'මඩකලපුව'],
  ['akkaraipattu', 'akkarapattu', 'akkaraipattuwa', 'akkarapattuwa', 'අක්කරපත්තුව'],
  ['mahiyanganaya', 'mahiyangana', 'මහියංගණය'],
  ['padiyathalawa', 'padiyatalawa', 'පදියතලාව'],
  ['teldeniya', 'theldeniya', 'teldaniya', 'තෙල්දෙණිය'],
  ['deraniyagala', 'deraniyagala depot', 'දෙරණියගල'],
  ['walapane', 'walapane depot', 'වලපනේ'],
  ['kalpitiya', 'kalpitiya town', 'කල්පිටිය'],
  ['narahenpita', 'narahenpita economic centre', 'නාරාහේන්පිට'],
  ['mulatiyana', 'mulatiyana junction', 'මුලටියන'],
  ['sripura', 'padavi sripura', 'ශ්‍රීපුර'],
  ['tangalle', 'තංගල්ල'],
  ['hambantota', 'හම්බන්තොට'],
  ['jaffna', 'යාපනය'],
  ['vavuniya', 'වවුනියාව'],
  ['polonnaruwa', 'පොළොන්නරුව'],
  ['badulla', 'බදුල්ල'],
  ['ratnapura', 'රත්නපුර'],
  ['nuwara eliya', 'nuwaraeliya', 'නුවරඑළිය'],
  ['avissawella', 'අවිස්සාවේල්ල'],
  ['panadura', 'පානදුර'],
  ['kalutara', 'කළුතර'],
  ['moratuwa', 'මොරටුව'],
  ['maharagama', 'මහරගම'],
  ['kadawatha', 'කඩවත'],
  ['peliyagoda', 'පෑලියගොඩ'],
  ['gampaha', 'ගම්පහ'],
  ['nittambuwa', 'නිට්ටඹුව'],
  ['kegalle', 'කෑගල්ල'],
  ['dambulla', 'දඹුල්ල'],
  ['chilaw', 'හලාවත'],
  ['puttalam', 'පුත්තලම'],
  ['monaragala', 'මොණරාගල'],
  ['embilipitiya', 'ඇඹිලිපිටිය'],
  ['elpitiya', 'ඇල්පිටිය'],
  ['moneragala', 'monaragala'],
  ['hakgala', 'haggala', 'හග්ගල'],
  ['migahatenna', 'meegahathenna', 'මීගහතැන්න'],
  ['kotadeniyawa', 'kotadeniya', 'කොටදෙණියාව'],
  ['heeralugedara', 'hiralugedara', 'හීරළුගෙදර'],
  ['dambadeniya', 'dambadeni', 'දඹදෙණිය'],
  ['mahabage', 'mahabhage', 'මහබාගේ'],
  ['walpita', 'walpitа', 'වල්පිට'],
  ['karaitivu', 'karativu', 'කරෙයිතිව්'],
  ['bibile', 'bibila', 'බිබිල'],
  ['udadumbara', 'ududumbara', 'උඩදුම්බර'],
  ['sainthamaruthu', 'sainthamarudu', 'සයින්දමරුදු'],
  ['keppetipola', 'kappetipola', 'කැප්පෙටිපොල'],
  ['katugastota', 'katugasthota', 'කටුගස්තොට'],
  ['pilimathalawa', 'pilimatalawa', 'පිළිමතලාව'],
  ['puthukkudiyiruppu', 'pudukkudiyiruppu', 'පුදුක්කුඩිඉරිප්පු'],
  ['mankulam', 'mankulama', 'මාන්කුලම්'],
  ['deiyandara', 'deyyandara', 'දෙයියන්දර'],
  ['pulmudai', 'pulmoddai', 'පුල්මුඩේ'],
  ['thawalama', 'tawalama', 'තවලම'],
  ['opatha', 'ඕපාත'],
  ['medagama', 'මැදගම']
];

const CANONICAL_ALIAS_LOOKUP: Map<string, string> = (() => {
  const map = new Map<string, string>();
  for (const group of CANONICAL_ALIAS_GROUPS) {
    const primaryKey = normalizeTownName(group[0]).replace(/\s+/g, '-');
    for (const alias of group) {
      const norm = normalizeTownName(alias);
      const compact = norm.replace(/[\s-]+/g, '');
      if (norm) map.set(norm, primaryKey);
      if (compact) map.set(compact, primaryKey);
    }
  }
  return map;
})();

const CANONICAL_RESOLVE_CACHE = new Map<string, string>();

/**
 * Resolves any stop or town label into an exact canonical town key.
 * Uses only exact dictionary/alias lookups — NEVER loose prefix/substring matches.
 */
export function resolveCanonicalTownKey(townSi: string, townEn: string): string {
  const cacheKey = `${townSi}||${townEn}`;
  const cached = CANONICAL_RESOLVE_CACHE.get(cacheKey);
  if (cached) return cached;

  const enClean = (townEn || '').trim();
  const siClean = (townSi || '').trim();

  // 1. Check explicit alias groups first (unifies e.g. Pettah / Colombo Fort / Colombo)
  for (const candidate of [enClean, siClean]) {
    if (!candidate) continue;
    const norm = normalizeTownName(candidate);
    const compact = norm.replace(/[\s-]+/g, '');
    const aliasHit = CANONICAL_ALIAS_LOOKUP.get(norm) ?? CANONICAL_ALIAS_LOOKUP.get(compact);
    if (aliasHit) {
      CANONICAL_RESOLVE_CACHE.set(cacheKey, aliasHit);
      return aliasHit;
    }
  }

  // 2. Check exact SRI_LANKA_TOWNS match (English first, then Sinhala)
  const townMeta = (enClean ? findTown(enClean) : null) || (siClean ? findTown(siClean) : null);
  if (townMeta) {
    const metaNorm = normalizeTownName(townMeta.nameEn);
    const metaCompact = metaNorm.replace(/[\s-]+/g, '');
    const aliasForMeta =
      CANONICAL_ALIAS_LOOKUP.get(metaNorm) ?? CANONICAL_ALIAS_LOOKUP.get(metaCompact);
    const key = aliasForMeta || metaNorm.replace(/\s+/g, '-');
    CANONICAL_RESOLVE_CACHE.set(cacheKey, key);
    return key;
  }

  // 3. Fallback: strict normalized raw key (never matches across different spellings unless identical)
  const fallbackNorm = normalizeTownName(enClean || siClean);
  const key = `raw:${fallbackNorm || (siClean || enClean).toLowerCase()}`;
  CANONICAL_RESOLVE_CACHE.set(cacheKey, key);
  return key;
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function isRealCoordinate(lat: number, lng: number): boolean {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  // Placeholder fallback coordinates used when geocoding failed
  if (Math.abs(lat - 7.0) < 0.001 && Math.abs(lng - 80.0) < 0.001) return false;
  return lat >= 5.5 && lat <= 10.2 && lng >= 79.2 && lng <= 82.2;
}

/**
 * Verifies two stops represent a genuine physical bus transfer point.
 * Requires exact canonical town key equality + physical coordinate sanity guard.
 */
function canPhysicallyTransfer(stopA: CompiledStop, stopB: CompiledStop): boolean {
  if (stopA.canonicalKey !== stopB.canonicalKey) return false;
  if (
    isRealCoordinate(stopA.latitude, stopA.longitude) &&
    isRealCoordinate(stopB.latitude, stopB.longitude)
  ) {
    const dist = haversineKm(stopA.latitude, stopA.longitude, stopB.latitude, stopB.longitude);
    if (dist > 15) return false;
  }
  return true;
}

interface CompiledStop {
  index: number;
  canonicalKey: string;
  townSi: string;
  townEn: string;
  latitude: number;
  longitude: number;
  stopSequence: number;
  distanceKmFromStart: number;
  departureTime: string | null;
  arrivalTime: string | null;
  rawStop: DirectionStopRecord;
}

interface CompiledDirection {
  id: string;
  route: BusRouteRecord;
  direction: RouteDirectionRecord;
  stops: CompiledStop[];
  hasExplicitArrivalTimes: boolean;
  canonicalStopIndices: Map<string, number[]>;
}

function parseHoursFromTravelTimeText(text?: string): number | null {
  if (!text) return null;
  const trimmed = text.trim();
  if (!trimmed || trimmed === 'දත්ත නොමැත' || /not\s*available/i.test(trimmed)) return null;

  let hours = 0;
  let minutes = 0;

  // Sinhala: "පැය 8 විනාඩි 30" or "පැය 14"
  const siHour = trimmed.match(/පැය\s*(\d+(?:\.\d+)?)/);
  const siMin = trimmed.match(/විනාඩි\s*(\d+)/);
  if (siHour) hours += parseFloat(siHour[1]);
  if (siMin) minutes += parseInt(siMin[1], 10);

  // English: "4h 30m", "4 hrs 30 mins", "4.5 hours"
  if (!siHour && !siMin) {
    const enHour = trimmed.match(/(\d+(?:\.\d+)?)\s*(?:h|hr|hrs|hour|hours)\b/i);
    const enMin = trimmed.match(/(\d+)\s*(?:m|min|mins|minute|minutes)\b/i);
    if (enHour) hours += parseFloat(enHour[1]);
    if (enMin) minutes += parseInt(enMin[1], 10);
  }

  const totalHours = hours + minutes / 60;
  return totalHours > 0 ? totalHours : null;
}

function getVerifiedArrivalTime(
  compDir: CompiledDirection,
  dropoffStop: CompiledStop
): string | null {
  if (compDir.hasExplicitArrivalTimes && dropoffStop.arrivalTime) {
    return dropoffStop.arrivalTime;
  }

  const timetables = compDir.route.timetables || [];
  for (const tt of timetables) {
    for (const t of tt.times) {
      if (t.timeType !== 'ARRIVAL' || !t.time?.trim()) continue;
      const parenMatch = t.stopName.match(/\(([^)]+)\)/);
      const enPart = parenMatch ? parenMatch[1].trim() : t.stopName.trim();
      const siPart = t.stopName.split('(')[0].trim();
      const tCanonical = resolveCanonicalTownKey(siPart, enPart);
      if (tCanonical === dropoffStop.canonicalKey) {
        return t.time;
      }
    }
  }

  return null;
}

function buildTransferLeg(
  legIndex: number,
  compDir: CompiledDirection,
  boardIdx: number,
  alightIdx: number
): TransferLeg {
  const boarding = compDir.stops[boardIdx];
  const dropoff = compDir.stops[alightIdx];
  const route = compDir.route;

  const hasDist =
    route.distanceKm !== null &&
    route.distanceKm !== undefined &&
    route.distanceKm > 0 &&
    dropoff.distanceKmFromStart > boarding.distanceKmFromStart;

  const segmentDistanceKm = hasDist
    ? Math.max(0, Math.round((dropoff.distanceKmFromStart - boarding.distanceKmFromStart) * 10) / 10)
    : null;

  const departureTime = boarding.departureTime;
  const arrivalTime = getVerifiedArrivalTime(compDir, dropoff);

  // Determine exact leg duration if both verified dep & arr timestamps exist,
  // or proportional estimate only when DB provides valid route distance & travel duration.
  let estimatedLegMinutes: number | null = null;
  let isExactTimedDuration = false;

  if (departureTime && arrivalTime) {
    const depMins = parseDepartureTimeToMinutes(departureTime);
    const arrMins = parseSingleTimeTokenToMinutes(arrivalTime);
    if (depMins !== null && arrMins !== null) {
      let diff = arrMins - depMins;
      if (diff <= 0) diff += 1440; // Overnight crossing
      if (diff > 0 && diff <= 1200) {
        estimatedLegMinutes = diff;
        isExactTimedDuration = true;
      }
    }
  }

  if (estimatedLegMinutes === null && segmentDistanceKm !== null && route.distanceKm && route.distanceKm > 0) {
    const routeHours =
      route.travelTimeHoursEstimated && route.travelTimeHoursEstimated > 0
        ? route.travelTimeHoursEstimated
        : parseHoursFromTravelTimeText(route.travelTimeText);
    if (routeHours !== null && routeHours > 0) {
      const ratio = Math.min(1, segmentDistanceKm / route.distanceKm);
      const mins = Math.round(ratio * routeHours * 60);
      if (mins >= 5) {
        estimatedLegMinutes = mins;
      }
    }
  }

  const intermediateStops = compDir.stops
    .slice(boardIdx + 1, alightIdx)
    .map((s) => ({ townSi: s.townSi, townEn: s.townEn }));

  return {
    legIndex,
    route,
    direction: compDir.direction,
    boardingStop: {
      townSi: boarding.townSi,
      townEn: boarding.townEn,
      canonicalKey: boarding.canonicalKey,
      latitude: boarding.latitude,
      longitude: boarding.longitude,
      stopSequence: boarding.stopSequence,
      distanceKmFromStart: boarding.distanceKmFromStart,
      departureTime: boarding.departureTime,
      arrivalTime: boarding.arrivalTime
    },
    dropoffStop: {
      townSi: dropoff.townSi,
      townEn: dropoff.townEn,
      canonicalKey: dropoff.canonicalKey,
      latitude: dropoff.latitude,
      longitude: dropoff.longitude,
      stopSequence: dropoff.stopSequence,
      distanceKmFromStart: dropoff.distanceKmFromStart,
      departureTime: dropoff.departureTime,
      arrivalTime: dropoff.arrivalTime
    },
    stopsBetweenCount: Math.max(0, alightIdx - boardIdx - 1),
    intermediateStops,
    departureTime,
    arrivalTime,
    fareLkr: route.fareLkr ?? null,
    segmentDistanceKm,
    estimatedLegMinutes,
    isExactTimedDuration
  };
}

interface RawStep {
  compDir: CompiledDirection;
  boardIdx: number;
  alightIdx: number;
}

interface PartialPathState {
  steps: RawStep[];
  currentStop: CompiledStop;
  usedRouteIds: Set<string>;
  visitedCanonicalKeys: Set<string>;
  stopsBetweenTotal: number;
  haversineLegTotalKm: number;
  scheduledLegsCount: number;
  fareLegsCount: number;
}

function buildQueryMatchingKeys(
  query: string,
  allCanonicalTowns: Map<string, { townSi: string; townEn: string }>
): Set<string> {
  const result = new Set<string>();
  const trimmed = query.trim();
  if (!trimmed) return result;

  // 1. Exact canonical match first (prevents e.g. "Galle" matching "Galagedara")
  const queryCanonical = resolveCanonicalTownKey(trimmed, trimmed);
  if (allCanonicalTowns.has(queryCanonical)) {
    result.add(queryCanonical);
    return result;
  }

  // Also check if SRI_LANKA_TOWNS resolves an exact town whose canonical key exists in DB
  const exactMeta = findTown(trimmed);
  if (exactMeta) {
    const metaCanonical = resolveCanonicalTownKey(exactMeta.nameSi, exactMeta.nameEn);
    if (allCanonicalTowns.has(metaCanonical)) {
      result.add(metaCanonical);
      return result;
    }
  }

  // 2. Fallback to matchesTown (handles Sinhala/English partial or alternate spellings when no exact key hit)
  for (const [key, labels] of allCanonicalTowns.entries()) {
    if (matchesTown(labels.townSi, labels.townEn, trimmed)) {
      result.add(key);
    }
  }

  return result;
}

function estimateStepHaversineKm(a: CompiledStop, b: CompiledStop): number {
  if (
    isRealCoordinate(a.latitude, a.longitude) &&
    isRealCoordinate(b.latitude, b.longitude)
  ) {
    return haversineKm(a.latitude, a.longitude, b.latitude, b.longitude);
  }
  return 25;
}

function scoreCandidateSteps(steps: RawStep[]): {
  transfersCount: number;
  scheduledRatio: number;
  fareCoverageRatio: number;
  totalStopsBetween: number;
  haversineTotalKm: number;
  knownSegmentDistanceKm: number;
  earliestDepartureMins: number | null;
} {
  let scheduledLegs = 0;
  let fareLegs = 0;
  let totalStopsBetween = 0;
  let haversineTotalKm = 0;
  let knownSegmentDistanceKm = 0;

  for (const st of steps) {
    const b = st.compDir.stops[st.boardIdx];
    const d = st.compDir.stops[st.alightIdx];
    if (b.departureTime) scheduledLegs++;
    if (st.compDir.route.fareLkr !== null && st.compDir.route.fareLkr !== undefined) fareLegs++;
    totalStopsBetween += Math.max(0, st.alightIdx - st.boardIdx - 1);
    haversineTotalKm += estimateStepHaversineKm(b, d);
    if (d.distanceKmFromStart > b.distanceKmFromStart) {
      knownSegmentDistanceKm += d.distanceKmFromStart - b.distanceKmFromStart;
    }
  }

  const firstDep = parseDepartureTimeToMinutes(steps[0].compDir.stops[steps[0].boardIdx].departureTime);

  return {
    transfersCount: steps.length - 1,
    scheduledRatio: scheduledLegs / steps.length,
    fareCoverageRatio: fareLegs / steps.length,
    totalStopsBetween,
    haversineTotalKm,
    knownSegmentDistanceKm,
    earliestDepartureMins: firstDep
  };
}

/**
 * Smart Bus Transfer Finder
 *
 * Searches multi-leg connecting bus journeys across verified database routes
 * ONLY when no direct / passing-through bus route exists between origin and destination.
 *
 * Supports 1 transfer (2 buses), 2 transfers (3 buses), and maximum 3 transfers (4 buses).
 * Prioritizes fewer transfers and physically valid ordered stop overlaps.
 */
export function findTransferOptions(
  routes: BusRouteRecord[],
  allStops: RouteStopRecord[],
  options: {
    fromQuery: string;
    toQuery: string;
    category?: string;
    maxOptions?: number;
    originGeoLock?: VerifiedGeoLocation | null;
    destGeoLock?: VerifiedGeoLocation | null;
  }
): TransferSearchResult {
  const fromQuery = (options.fromQuery || '').trim();
  const toQuery = (options.toQuery || '').trim();
  const category = options.category || 'ALL';
  const maxOptions = options.maxOptions ?? 8;
  const originGeoLock = options.originGeoLock || null;
  const destGeoLock = options.destGeoLock || null;

  if (!fromQuery || !toQuery) {
    return { searched: false, fromQuery, toQuery, options: [] };
  }

  // 1. Compile verified direction graphs and index canonical towns
  const compiledDirs: CompiledDirection[] = [];
  const allCanonicalTowns = new Map<string, { townSi: string; townEn: string }>();
  const boardingsByTown = new Map<string, { compDir: CompiledDirection; stopIdx: number }[]>();

  for (const route of routes) {
    if (category !== 'ALL' && route.category !== category) continue;

    const directions =
      route.directionRecords && route.directionRecords.length > 0
        ? route.directionRecords
        : buildDirectionRecordsForRoute(route, allStops);

    const hasExplicitArrivalTimes = Boolean(
      route.timetables?.some((tt) => tt.times.some((t) => t.timeType === 'ARRIVAL'))
    );

    for (const dir of directions) {
      if (!dir.stops || dir.stops.length < 2) continue;

      const compiledStops: CompiledStop[] = [];
      const canonicalStopIndices = new Map<string, number[]>();

      for (let i = 0; i < dir.stops.length; i++) {
        const s = dir.stops[i];
        const canonicalKey = resolveCanonicalTownKey(s.townSi, s.townEn);

        // Keep town label registry for query resolution
        if (!allCanonicalTowns.has(canonicalKey)) {
          allCanonicalTowns.set(canonicalKey, { townSi: s.townSi, townEn: s.townEn });
        }

        const cStop: CompiledStop = {
          index: i,
          canonicalKey,
          townSi: s.townSi,
          townEn: s.townEn,
          latitude: s.latitude,
          longitude: s.longitude,
          stopSequence: s.stop_sequence,
          distanceKmFromStart: s.distance_km_from_start,
          departureTime: s.departure_time,
          arrivalTime: s.arrival_time,
          rawStop: s
        };
        compiledStops.push(cStop);

        const list = canonicalStopIndices.get(canonicalKey);
        if (list) list.push(i);
        else canonicalStopIndices.set(canonicalKey, [i]);
      }

      const compDir: CompiledDirection = {
        id: `${route.id}|${dir.direction_id}`,
        route,
        direction: dir,
        stops: compiledStops,
        hasExplicitArrivalTimes,
        canonicalStopIndices
      };
      compiledDirs.push(compDir);

      // Register boardable stops (must have at least 1 downstream stop)
      for (let i = 0; i < compiledStops.length - 1; i++) {
        const cKey = compiledStops[i].canonicalKey;
        const arr = boardingsByTown.get(cKey);
        const entry = { compDir, stopIdx: i };
        if (arr) arr.push(entry);
        else boardingsByTown.set(cKey, [entry]);
      }
    }
  }

  // 2. Resolve Origin & Destination canonical key sets
  const startKeys = buildQueryMatchingKeys(fromQuery, allCanonicalTowns);
  const endKeys = buildQueryMatchingKeys(toQuery, allCanonicalTowns);

  // Exclude overlap (that would be same town)
  for (const k of startKeys) {
    if (endKeys.has(k)) endKeys.delete(k);
  }

  if (startKeys.size === 0 || endKeys.size === 0) {
    return { searched: true, fromQuery, toQuery, options: [] };
  }

  // Compute direct baseline distance between Origin & Destination to reject massive geographic backtracks
  let directBaselineKm = 120;
  if (
    originGeoLock &&
    destGeoLock &&
    isRealCoordinate(originGeoLock.latitude, originGeoLock.longitude) &&
    isRealCoordinate(destGeoLock.latitude, destGeoLock.longitude)
  ) {
    directBaselineKm = Math.max(
      25,
      haversineKm(
        originGeoLock.latitude,
        originGeoLock.longitude,
        destGeoLock.latitude,
        destGeoLock.longitude
      )
    );
  } else {
    outerCoord: for (const dir of compiledDirs) {
      let startStop: CompiledStop | null = null;
      for (const k of startKeys) {
        const idxs = dir.canonicalStopIndices.get(k);
        if (idxs && idxs.length > 0) {
          const candidate = dir.stops[idxs[0]];
          if (
            isStopWithinGeoLock(
              candidate.latitude,
              candidate.longitude,
              candidate.townSi,
              candidate.townEn,
              originGeoLock
            )
          ) {
            startStop = candidate;
            break;
          }
        }
      }
      if (!startStop) continue;
      for (const dir2 of compiledDirs) {
        for (const ek of endKeys) {
          const idxs2 = dir2.canonicalStopIndices.get(ek);
          if (idxs2 && idxs2.length > 0) {
            const endStop = dir2.stops[idxs2[0]];
            if (
              isStopWithinGeoLock(
                endStop.latitude,
                endStop.longitude,
                endStop.townSi,
                endStop.townEn,
                destGeoLock
              ) &&
              isRealCoordinate(startStop.latitude, startStop.longitude) &&
              isRealCoordinate(endStop.latitude, endStop.longitude)
            ) {
              directBaselineKm = Math.max(
                25,
                haversineKm(startStop.latitude, startStop.longitude, endStop.latitude, endStop.longitude)
              );
              break outerCoord;
            }
          }
        }
      }
    }
  }
  const maxAllowedHaversineKm = Math.max(directBaselineKm * 2.6, directBaselineKm + 95);

  // 3. Build fast reverse lookup: finalLegsByBoardTown (every boarding stop that directly reaches endKeys)
  interface FinalLegCandidate {
    compDir: CompiledDirection;
    boardIdx: number;
    alightIdx: number;
    boardStop: CompiledStop;
    alightStop: CompiledStop;
    haversineKm: number;
  }

  const finalLegsByBoardTown = new Map<string, FinalLegCandidate[]>();
  for (const compDir of compiledDirs) {
    for (const endKey of endKeys) {
      const endIdxs = compDir.canonicalStopIndices.get(endKey);
      if (!endIdxs || endIdxs.length === 0) continue;
      const alightIdx = endIdxs[0];
      if (alightIdx <= 0) continue;
      const alightStop = compDir.stops[alightIdx];
      if (
        !isStopWithinGeoLock(
          alightStop.latitude,
          alightStop.longitude,
          alightStop.townSi,
          alightStop.townEn,
          destGeoLock
        )
      ) {
        continue;
      }

      for (let bIdx = 0; bIdx < alightIdx; bIdx++) {
        const boardStop = compDir.stops[bIdx];
        if (startKeys.has(boardStop.canonicalKey)) continue; // Would have been direct!
        if (endKeys.has(boardStop.canonicalKey)) continue;

        const list = finalLegsByBoardTown.get(boardStop.canonicalKey);
        const candidate: FinalLegCandidate = {
          compDir,
          boardIdx: bIdx,
          alightIdx,
          boardStop,
          alightStop,
          haversineKm: estimateStepHaversineKm(boardStop, alightStop)
        };
        if (list) list.push(candidate);
        else finalLegsByBoardTown.set(boardStop.canonicalKey, [candidate]);
      }
    }
  }

  // 4. Seed Frontier 1 (all 1st-leg segments starting at `startKeys`)
  const frontier1States: PartialPathState[] = [];
  const frontier1ByTown = new Map<string, PartialPathState[]>();
  const seenLeg1Signatures = new Set<string>();

  for (const sKey of startKeys) {
    const startBoardings = boardingsByTown.get(sKey) || [];
    for (const { compDir, stopIdx: boardIdx } of startBoardings) {
      const boardStop = compDir.stops[boardIdx];
      if (
        !isStopWithinGeoLock(
          boardStop.latitude,
          boardStop.longitude,
          boardStop.townSi,
          boardStop.townEn,
          originGeoLock
        )
      ) {
        continue;
      }

      for (let tIdx = boardIdx + 1; tIdx < compDir.stops.length; tIdx++) {
        const transferStop = compDir.stops[tIdx];
        if (startKeys.has(transferStop.canonicalKey)) continue;
        if (endKeys.has(transferStop.canonicalKey)) continue; // Direct would already exist

        const sig = `${compDir.id}|${boardIdx}->${tIdx}`;
        if (seenLeg1Signatures.has(sig)) continue;
        seenLeg1Signatures.add(sig);

        const legDistHav = estimateStepHaversineKm(boardStop, transferStop);
        if (legDistHav > maxAllowedHaversineKm) continue;

        const visited = new Set<string>([boardStop.canonicalKey, transferStop.canonicalKey]);
        const state: PartialPathState = {
          steps: [{ compDir, boardIdx, alightIdx: tIdx }],
          currentStop: transferStop,
          usedRouteIds: new Set<string>([compDir.route.id]),
          visitedCanonicalKeys: visited,
          stopsBetweenTotal: Math.max(0, tIdx - boardIdx - 1),
          haversineLegTotalKm: legDistHav,
          scheduledLegsCount: boardStop.departureTime ? 1 : 0,
          fareLegsCount:
            compDir.route.fareLkr !== null && compDir.route.fareLkr !== undefined ? 1 : 0
        };

        frontier1States.push(state);
        const bucket = frontier1ByTown.get(transferStop.canonicalKey);
        if (bucket) bucket.push(state);
        else frontier1ByTown.set(transferStop.canonicalKey, [state]);
      }
    }
  }

  // Prune each town bucket in Frontier 1 to top 4 distinct paths for expansion speed
  const pruneFrontierMap = (
    frontierMap: Map<string, PartialPathState[]>,
    maxPerTown: number
  ): PartialPathState[] => {
    const flat: PartialPathState[] = [];
    for (const bucket of frontierMap.values()) {
      bucket.sort(
        (a, b) =>
          b.scheduledLegsCount - a.scheduledLegsCount ||
          a.haversineLegTotalKm - b.haversineLegTotalKm ||
          a.stopsBetweenTotal - b.stopsBetweenTotal
      );
      const kept = bucket.slice(0, maxPerTown);
      flat.push(...kept);
    }
    return flat;
  };

  const collectedCandidates: RawStep[][] = [];

  const collectCompletionsFromFrontier = (frontierStates: PartialPathState[]) => {
    for (const st of frontierStates) {
      const finals = finalLegsByBoardTown.get(st.currentStop.canonicalKey);
      if (!finals) continue;

      for (const fin of finals) {
        if (st.usedRouteIds.has(fin.compDir.route.id)) continue;
        if (!canPhysicallyTransfer(st.currentStop, fin.boardStop)) continue;
        if (st.visitedCanonicalKeys.has(fin.alightStop.canonicalKey)) continue;

        // Ensure final leg doesn't loop back through earlier transfer hubs
        let loopsEarlierHub = false;
        for (let k = fin.boardIdx + 1; k < fin.alightIdx; k++) {
          const midKey = fin.compDir.stops[k].canonicalKey;
          if (startKeys.has(midKey)) {
            loopsEarlierHub = true;
            break;
          }
        }
        if (loopsEarlierHub) continue;

        const totalHav = st.haversineLegTotalKm + fin.haversineKm;
        if (totalHav > maxAllowedHaversineKm) continue;

        collectedCandidates.push([
          ...st.steps,
          { compDir: fin.compDir, boardIdx: fin.boardIdx, alightIdx: fin.alightIdx }
        ]);
      }
    }
  };

  // --- PASS 1: 1-Transfer (2 Bus Legs) ---
  collectCompletionsFromFrontier(frontier1States);

  // Deduplicate + rank helper
  const rankAndSelectCandidates = (rawList: RawStep[][]): RawStep[][] => {
    const bestByExactSig = new Map<string, RawStep[]>();
    for (const steps of rawList) {
      const hubSig = steps
        .slice(0, -1)
        .map((s) => s.compDir.stops[s.alightIdx].canonicalKey)
        .join('>');
      const routeSig = steps.map((s) => `${s.compDir.route.id}:${s.compDir.direction.direction_type}`).join('|');
      const fullSig = `${hubSig}::${routeSig}`;
      if (!bestByExactSig.has(fullSig)) {
        bestByExactSig.set(fullSig, steps);
      }
    }

    const scored = Array.from(bestByExactSig.values()).map((steps) => ({
      steps,
      score: scoreCandidateSteps(steps)
    }));

    scored.sort((a, b) => {
      // 1. Strictly prioritize journeys with FEWER transfers
      if (a.score.transfersCount !== b.score.transfersCount) {
        return a.score.transfersCount - b.score.transfersCount;
      }
      // 2. Prefer direct geographic corridors (avoid large detours)
      const havDiff = a.score.haversineTotalKm - b.score.haversineTotalKm;
      if (Math.abs(havDiff) > 25) return havDiff;
      // 3. Prefer itineraries where more legs have verified schedules
      if (b.score.scheduledRatio !== a.score.scheduledRatio) {
        return b.score.scheduledRatio - a.score.scheduledRatio;
      }
      // 4. Fewer intermediate stops
      if (a.score.totalStopsBetween !== b.score.totalStopsBetween) {
        return a.score.totalStopsBetween - b.score.totalStopsBetween;
      }
      // 5. Known fares
      if (b.score.fareCoverageRatio !== a.score.fareCoverageRatio) {
        return b.score.fareCoverageRatio - a.score.fareCoverageRatio;
      }
      // 6. Earlier departure
      const depA = a.score.earliestDepartureMins;
      const depB = b.score.earliestDepartureMins;
      if (depA !== null && depB !== null && depA !== depB) return depA - depB;
      return a.score.haversineTotalKm - b.score.haversineTotalKm;
    });

    // Apply hub-diversity guard so one major terminal doesn't crowd out distinct alternatives
    const selected: RawStep[][] = [];
    const hubChainCount = new Map<string, number>();
    const routePairSeen = new Set<string>();

    for (const item of scored) {
      if (selected.length >= maxOptions) break;
      const hubChainKey = item.steps
        .slice(0, -1)
        .map((s) => s.compDir.stops[s.alightIdx].canonicalKey)
        .join('->');
      const routeChainKey = item.steps.map((s) => s.compDir.route.routeNumber).join('+');

      // Avoid showing the same route numbers via slightly shifted adjacent towns if already shown via same route numbers
      const routeComboKey = `${item.score.transfersCount}::${routeChainKey}`;
      if (routePairSeen.has(routeComboKey)) continue;

      const currentHubCount = hubChainCount.get(hubChainKey) || 0;
      const maxPerHubChain = scored.length > 4 ? 2 : 3;
      if (currentHubCount >= maxPerHubChain) continue;

      selected.push(item.steps);
      hubChainCount.set(hubChainKey, currentHubCount + 1);
      routePairSeen.add(routeComboKey);
    }

    // If diversity filtering left fewer than maxOptions and there are remaining non-duplicate route chains, backfill (max 3 per hub chain)
    if (selected.length < maxOptions) {
      for (const item of scored) {
        if (selected.length >= maxOptions) break;
        if (selected.includes(item.steps)) continue;
        const hubChainKey = item.steps
          .slice(0, -1)
          .map((s) => s.compDir.stops[s.alightIdx].canonicalKey)
          .join('->');
        if ((hubChainCount.get(hubChainKey) || 0) >= 3) continue;
        const routeChainKey = `${item.score.transfersCount}::${item.steps
          .map((s) => s.compDir.route.routeNumber)
          .join('+')}`;
        if (routePairSeen.has(routeChainKey)) continue;
        selected.push(item.steps);
        hubChainCount.set(hubChainKey, (hubChainCount.get(hubChainKey) || 0) + 1);
        routePairSeen.add(routeChainKey);
      }
    }

    return selected;
  };

  let oneTransferCount = rankAndSelectCandidates(collectedCandidates).length;

  // --- PASS 2: 2-Transfer (3 Bus Legs) when fewer than 6 good 1-transfer options exist ---
  const expandFrontier = (prevFrontier: PartialPathState[]): Map<string, PartialPathState[]> => {
    const nextByTown = new Map<string, PartialPathState[]>();

    for (const st of prevFrontier) {
      const boardings = boardingsByTown.get(st.currentStop.canonicalKey) || [];
      for (const { compDir, stopIdx: boardIdx } of boardings) {
        if (st.usedRouteIds.has(compDir.route.id)) continue;
        const boardStop = compDir.stops[boardIdx];
        if (!canPhysicallyTransfer(st.currentStop, boardStop)) continue;

        for (let tIdx = boardIdx + 1; tIdx < compDir.stops.length; tIdx++) {
          const nextStop = compDir.stops[tIdx];
          if (st.visitedCanonicalKeys.has(nextStop.canonicalKey)) continue;
          if (startKeys.has(nextStop.canonicalKey) || endKeys.has(nextStop.canonicalKey)) continue;

          const stepHav = estimateStepHaversineKm(boardStop, nextStop);
          const totalHav = st.haversineLegTotalKm + stepHav;
          if (totalHav > maxAllowedHaversineKm) continue;

          const nextVisited = new Set(st.visitedCanonicalKeys);
          nextVisited.add(nextStop.canonicalKey);
          const nextUsedRoutes = new Set(st.usedRouteIds);
          nextUsedRoutes.add(compDir.route.id);

          const nextState: PartialPathState = {
            steps: [...st.steps, { compDir, boardIdx, alightIdx: tIdx }],
            currentStop: nextStop,
            usedRouteIds: nextUsedRoutes,
            visitedCanonicalKeys: nextVisited,
            stopsBetweenTotal: st.stopsBetweenTotal + Math.max(0, tIdx - boardIdx - 1),
            haversineLegTotalKm: totalHav,
            scheduledLegsCount: st.scheduledLegsCount + (boardStop.departureTime ? 1 : 0),
            fareLegsCount:
              st.fareLegsCount +
              (compDir.route.fareLkr !== null && compDir.route.fareLkr !== undefined ? 1 : 0)
          };

          const arr = nextByTown.get(nextStop.canonicalKey);
          if (arr) arr.push(nextState);
          else nextByTown.set(nextStop.canonicalKey, [nextState]);
        }
      }
    }

    return nextByTown;
  };

  let frontier2States: PartialPathState[] = [];
  if (oneTransferCount < 4) {
    const prunedF1 = pruneFrontierMap(frontier1ByTown, 3);
    const frontier2ByTown = expandFrontier(prunedF1);
    frontier2States = pruneFrontierMap(frontier2ByTown, 3);
    collectCompletionsFromFrontier(frontier2States);
  }

  let twoOrFewerCount = rankAndSelectCandidates(collectedCandidates).length;

  // --- PASS 3: 3-Transfer (4 Bus Legs, max 3 transfers) only if 1- & 2-transfer found < 3 options ---
  if (twoOrFewerCount < 3 && frontier2States.length > 0) {
    const frontier2Map = new Map<string, PartialPathState[]>();
    for (const s of frontier2States) {
      const arr = frontier2Map.get(s.currentStop.canonicalKey);
      if (arr) arr.push(s);
      else frontier2Map.set(s.currentStop.canonicalKey, [s]);
    }
    const prunedF2 = pruneFrontierMap(frontier2Map, 2);
    const frontier3ByTown = expandFrontier(prunedF2);
    const frontier3States = pruneFrontierMap(frontier3ByTown, 2);
    collectCompletionsFromFrontier(frontier3States);
  }

  const finalStepsList = rankAndSelectCandidates(collectedCandidates);

  // 5. Materialize polished TransferItinerary objects with verified-only fares, times, and distances
  const itineraries: TransferItinerary[] = finalStepsList.map((steps, idx) => {
    const legs = steps.map((st, legIdx) =>
      buildTransferLeg(legIdx, st.compDir, st.boardIdx, st.alightIdx)
    );

    const pathTowns: TransferItinerary['pathTowns'] = [];
    const transferHubs: TransferItinerary['transferHubs'] = [];

    legs.forEach((leg, lIdx) => {
      if (lIdx === 0) {
        pathTowns.push({
          townSi: leg.boardingStop.townSi,
          townEn: leg.boardingStop.townEn,
          canonicalKey: leg.boardingStop.canonicalKey,
          isTransfer: false
        });
      }
      const isLast = lIdx === legs.length - 1;
      pathTowns.push({
        townSi: leg.dropoffStop.townSi,
        townEn: leg.dropoffStop.townEn,
        canonicalKey: leg.dropoffStop.canonicalKey,
        isTransfer: !isLast
      });
      if (!isLast) {
        transferHubs.push({
          townSi: leg.dropoffStop.townSi,
          townEn: leg.dropoffStop.townEn,
          canonicalKey: leg.dropoffStop.canonicalKey
        });
      }
    });

    const legsWithFare = legs.filter((l) => l.fareLkr !== null && l.fareLkr !== undefined);
    const fareCompleteness: TransferItinerary['fareCompleteness'] =
      legsWithFare.length === 0
        ? 'UNAVAILABLE'
        : legsWithFare.length === legs.length
        ? 'COMPLETE'
        : 'PARTIAL';
    const totalKnownFareLkr =
      legsWithFare.length > 0
        ? legsWithFare.reduce((sum, l) => sum + (l.fareLkr || 0), 0)
        : null;

    const legsWithDistance = legs.filter((l) => l.segmentDistanceKm !== null);
    const distanceCompleteness: TransferItinerary['distanceCompleteness'] =
      legsWithDistance.length === 0
        ? 'UNAVAILABLE'
        : legsWithDistance.length === legs.length
        ? 'COMPLETE'
        : 'PARTIAL';
    const totalKnownDistanceKm =
      legsWithDistance.length === legs.length
        ? Math.round(
            legsWithDistance.reduce((sum, l) => sum + (l.segmentDistanceKm || 0), 0) * 10
          ) / 10
        : null;

    const legsWithDuration = legs.filter((l) => l.estimatedLegMinutes !== null);
    const durationCompleteness: TransferItinerary['durationCompleteness'] =
      legsWithDuration.length === 0
        ? 'UNAVAILABLE'
        : legsWithDuration.length === legs.length
        ? 'COMPLETE'
        : 'PARTIAL';
    const estimatedJourneyMinutes =
      legsWithDuration.length === legs.length
        ? legsWithDuration.reduce((sum, l) => sum + (l.estimatedLegMinutes || 0), 0)
        : null;

    const totalStopsBetween = legs.reduce((sum, l) => sum + l.stopsBetweenCount, 0);

    return {
      id: `transfer_${idx + 1}_${legs.map((l) => l.route.id).join('_')}`,
      optionNumber: idx + 1,
      transfersCount: legs.length - 1,
      legs,
      pathTowns,
      transferHubs,
      totalKnownFareLkr,
      fareCompleteness,
      totalKnownDistanceKm,
      distanceCompleteness,
      estimatedJourneyMinutes,
      durationCompleteness,
      totalStopsBetween
    };
  });

  return {
    searched: true,
    fromQuery,
    toQuery,
    options: itineraries
  };
}
