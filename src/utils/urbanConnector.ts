import {
  COLOMBO_INSTITUTIONS,
  COLOMBO_URBAN_ROUTES,
  getRoutesForInstitution
} from '../data/colomboUrbanDatabase';
import { calculateDistanceKm } from '../data/sriLankaTowns';
import { ColomboInstitution, ColomboUrbanRoute } from '../types/colomboUrban';
import {
  BusRouteRecord,
  DirectionStopRecord,
  RouteDirectionRecord,
  RouteStopRecord
} from '../types/database';
import {
  buildDirectionRecordsForRoute,
  matchesTown,
  normalizeTownName
} from './directionBuilder';
import { isStopWithinGeoLock, VerifiedGeoLocation } from './smartLocationVerifier';

export interface UrbanStopCoord {
  townSi: string;
  townEn: string;
  lat: number;
  lng: number;
  aliases?: string[];
}

/**
 * Authoritative GPS coordinate table for all verified Colombo Urban corridor stops.
 */
const COLOMBO_URBAN_STOP_COORDS: UrbanStopCoord[] = [
  { townSi: 'පානදුර', townEn: 'Panadura', lat: 6.7136, lng: 79.9073 },
  { townSi: 'මොරටුව', townEn: 'Moratuwa', lat: 6.7730, lng: 79.8816 },
  { townSi: 'සොයිසාපුර', townEn: 'Soysapura', lat: 6.7975, lng: 79.8825 },
  { townSi: 'රත්මලාන', townEn: 'Ratmalana', lat: 6.8194, lng: 79.8732 },
  { townSi: 'අඟුලාන', townEn: 'Angulana', lat: 6.8140, lng: 79.8648 },
  { townSi: 'ගල්කිස්ස', townEn: 'Mount Lavinia', lat: 6.8301, lng: 79.8669 },
  { townSi: 'කරගම්පිටිය', townEn: 'Karagampitiya', lat: 6.8465, lng: 79.8730 },
  { townSi: 'දෙහිවල සත්වෝද්‍යානය', townEn: 'Dehiwala Zoo', lat: 6.8568, lng: 79.8742 },
  { townSi: 'දෙහිවල', townEn: 'Dehiwala', lat: 6.8517, lng: 79.8659, aliases: ['dehiwela'] },
  { townSi: 'කළුබෝවිල', townEn: 'Kalubowila', lat: 6.8665, lng: 79.8768 },
  { townSi: 'වැල්ලවත්ත', townEn: 'Wellawatte', lat: 6.8740, lng: 79.8606 },
  { townSi: 'බම්බලපිටිය', townEn: 'Bambalapitiya', lat: 6.8935, lng: 79.8554 },
  { townSi: 'කොල්ලුපිටිය', townEn: 'Kollupitiya', lat: 6.9108, lng: 79.8505 },
  { townSi: 'ගාලු මුවදොර', townEn: 'Galle Face', lat: 6.9255, lng: 79.8447 },
  { townSi: 'කොම්පඤ්ඤවීදිය', townEn: 'Slave Island', lat: 6.9228, lng: 79.8529 },
  { townSi: 'ගංගාරාමය', townEn: 'Gangaramaya', lat: 6.9167, lng: 79.8566 },
  { townSi: 'සීමාමාලකය', townEn: 'Seema Malaka', lat: 6.9178, lng: 79.8548 },
  { townSi: 'ලේක් හවුස්', townEn: 'Lake House', lat: 6.9324, lng: 79.8506 },
  { townSi: 'කොළඹ කොටුව', townEn: 'Colombo Fort', lat: 6.9344, lng: 79.8428, aliases: ['fort'] },
  { townSi: 'පිටකොටුව', townEn: 'Pettah', lat: 6.9355, lng: 79.8545, aliases: ['colombo', 'කොළඹ'] },
  { townSi: 'ටෙක්නිකල් හන්දිය', townEn: 'Technical Junction', lat: 6.9325, lng: 79.8618 },
  { townSi: 'මරදාන', townEn: 'Maradana', lat: 6.9293, lng: 79.8660 },
  { townSi: 'හෙට්ටියාවත්ත', townEn: 'Hettiyawatta', lat: 6.9495, lng: 79.8595 },
  { townSi: 'කොච්චිකඩේ', townEn: 'Kochchikade', lat: 6.9425, lng: 79.8588 },
  { townSi: 'කොටහේන', townEn: 'Kotahena', lat: 6.9478, lng: 79.8602 },
  { townSi: 'මෝදර', townEn: 'Modara', lat: 6.9602, lng: 79.8675 },
  { townSi: 'මට්ටක්කුලිය', townEn: 'Mattakkuliya', lat: 6.9733, lng: 79.8748 },
  { townSi: 'ග්‍රෑන්ඩ්පාස්', townEn: 'Grandpass', lat: 6.9455, lng: 79.8745 },
  { townSi: 'පුංචි බොරැල්ල', townEn: 'Punchi Borella', lat: 6.9204, lng: 79.8732 },
  { townSi: 'බොරැල්ල', townEn: 'Borella', lat: 6.9147, lng: 79.8778 },
  { townSi: 'වෝඩ් පෙදෙස', townEn: 'Ward Place', lat: 6.9154, lng: 79.8698 },
  { townSi: 'ටවුන් හෝල්', townEn: 'Town Hall', lat: 6.9167, lng: 79.8632 },
  { townSi: 'තුම්මුල්ල', townEn: 'Thummulla', lat: 6.8980, lng: 79.8590 },
  { townSi: 'බෞද්ධාලෝක මාවත', townEn: 'Bauddhaloka Mw', lat: 6.9016, lng: 79.8662 },
  { townSi: 'හැව්ලොක් ටවුන්', townEn: 'Havelock Town', lat: 6.8888, lng: 79.8685 },
  { townSi: 'කිරුළපන', townEn: 'Kirulapone', lat: 6.8794, lng: 79.8773 },
  { townSi: 'නාරාහේන්පිට', townEn: 'Narahenpita', lat: 6.8920, lng: 79.8775 },
  { townSi: 'කොහුවල', townEn: 'Kohuwala', lat: 6.8630, lng: 79.8832 },
  { townSi: 'නුගේගොඩ', townEn: 'Nugegoda', lat: 6.8649, lng: 79.8997 },
  { townSi: 'නාවල', townEn: 'Nawala', lat: 6.8832, lng: 79.8878 },
  { townSi: 'රාජගිරිය', townEn: 'Rajagiriya', lat: 6.9098, lng: 79.8955 },
  { townSi: 'බත්තරමුල්ල', townEn: 'Battaramulla', lat: 6.9015, lng: 79.9185 },
  { townSi: 'කොස්වත්ත (SLBFE)', townEn: 'Koswatta (SLBFE)', lat: 6.9052, lng: 79.9278, aliases: ['koswatta'] },
  { townSi: 'කොස්වත්ත', townEn: 'Koswatta', lat: 6.9052, lng: 79.9278 },
  { townSi: 'පැලවත්ත', townEn: 'Pelawatta', lat: 6.8890, lng: 79.9270 },
  { townSi: 'තලවතුගොඩ', townEn: 'Thalawathugoda', lat: 6.8778, lng: 79.9348 },
  { townSi: 'තලපත්පිටිය', townEn: 'Thalapathpitiya', lat: 6.8725, lng: 79.9258 },
  { townSi: 'ජයවර්ධනපුර රෝහල', townEn: 'Sri Jayewardenepura General Hospital', lat: 6.8682, lng: 79.9288 },
  { townSi: 'මාලඹේ', townEn: 'Malabe', lat: 6.9061, lng: 79.9616 },
  { townSi: 'කඩුවෙල', townEn: 'Kaduwela', lat: 6.9333, lng: 79.9833 },
  { townSi: 'අතුරුගිරිය', townEn: 'Athurugiriya', lat: 6.8772, lng: 79.9912 },
  { townSi: 'ගොඩගම', townEn: 'Godagama', lat: 6.8548, lng: 80.0320 },
  { townSi: 'මීගොඩ', townEn: 'Meegoda', lat: 6.8465, lng: 80.0525 },
  { townSi: 'හෝමාගම', townEn: 'Homagama', lat: 6.8439, lng: 80.0022 },
  { townSi: 'කොට්ටාව', townEn: 'Kottawa', lat: 6.8407, lng: 79.9652 },
  { townSi: 'පන්නිපිටිය', townEn: 'Pannipitiya', lat: 6.8482, lng: 79.9488 },
  { townSi: 'මහරගම', townEn: 'Maharagama', lat: 6.8479, lng: 79.9265 },
  { townSi: 'බෙල්ලන්විල', townEn: 'Bellanwila', lat: 6.8473, lng: 79.8834 },
  { townSi: 'බොරලැස්ගමුව', townEn: 'Boralesgamuwa', lat: 6.8414, lng: 79.9016 },
  { townSi: 'වේරහැර', townEn: 'Werahera', lat: 6.8270, lng: 79.9070 },
  { townSi: 'පිළියන්දල', townEn: 'Piliyandala', lat: 6.8018, lng: 79.9227 },
  { townSi: 'කැස්බෑව', townEn: 'Kesbewa', lat: 6.7950, lng: 79.9383 },
  { townSi: 'බණ්ඩාරගම', townEn: 'Bandaragama', lat: 6.7145, lng: 79.9888 },
  { townSi: 'හොරණ', townEn: 'Horana', lat: 6.7159, lng: 80.0626 },
  { townSi: 'දෙමටගොඩ', townEn: 'Dematagoda', lat: 6.9358, lng: 79.8788 },
  { townSi: 'ඔරුගොඩවත්ත', townEn: 'Orugodawatta', lat: 6.9442, lng: 79.8780 },
  { townSi: 'පෑලියගොඩ', townEn: 'Peliyagoda', lat: 6.9577, lng: 79.8836 },
  { townSi: 'කැලණිය', townEn: 'Kelaniya', lat: 6.9553, lng: 79.9220 },
  { townSi: 'කිරිබත්ගොඩ', townEn: 'Kiribathgoda', lat: 6.9794, lng: 79.9281 },
  { townSi: 'කොළොන්නාව', townEn: 'Kolonnawa', lat: 6.9324, lng: 79.8935 },
  { townSi: 'IDH', townEn: 'IDH', lat: 6.9242, lng: 79.9094 },
  { townSi: 'ගොතටුව නව නගරය', townEn: 'Gothatuwa New Town', lat: 6.9212, lng: 79.9145 },
  { townSi: 'වැල්ලම්පිටිය', townEn: 'Wellampitiya', lat: 6.9378, lng: 79.8975 },
  { townSi: 'කොහිලවත්ත', townEn: 'Kohilawatta', lat: 6.9372, lng: 79.9138 },
  { townSi: 'අංගොඩ', townEn: 'Angoda', lat: 6.9328, lng: 79.9278 },
  { townSi: 'සල්මල් උයන', townEn: 'Salmal Uyana', lat: 6.9288, lng: 79.9362 }
];

const URBAN_STOP_BY_KEY = new Map<string, UrbanStopCoord>();
for (const entry of COLOMBO_URBAN_STOP_COORDS) {
  URBAN_STOP_BY_KEY.set(normalizeTownName(entry.townEn), entry);
  URBAN_STOP_BY_KEY.set(entry.townSi.trim(), entry);
  for (const a of entry.aliases || []) {
    URBAN_STOP_BY_KEY.set(normalizeTownName(a), entry);
  }
}

function lookupUrbanStopCoord(labelEn: string, labelSi: string): UrbanStopCoord {
  const cleanEn = labelEn.trim();
  const cleanSi = labelSi.trim();
  const hit =
    URBAN_STOP_BY_KEY.get(normalizeTownName(cleanEn)) ||
    URBAN_STOP_BY_KEY.get(cleanSi) ||
    URBAN_STOP_BY_KEY.get(normalizeTownName(cleanEn.replace(/\([^)]*\)/g, '')));
  if (hit) return hit;

  return {
    townSi: cleanSi || cleanEn,
    townEn: cleanEn || cleanSi,
    lat: 6.9147,
    lng: 79.8778
  };
}

/**
 * Area-level coordinate hints for COLOMBO_INSTITUTIONS so every institution snaps cleanly
 * to the nearest stop along each serving Colombo Urban route.
 */
const AREA_STOP_ANCHOR_MAP: Record<string, string> = {
  nawala: 'Nawala',
  nugegoda: 'Nugegoda',
  kohuwala: 'Kohuwala',
  kalubowila: 'Kalubowila',
  dehiwala: 'Dehiwala',
  'mount lavinia': 'Mount Lavinia',
  ratmalana: 'Ratmalana',
  moratuwa: 'Moratuwa',
  panadura: 'Panadura',
  wellawatte: 'Wellawatte',
  bambalapitiya: 'Bambalapitiya',
  kollupitiya: 'Kollupitiya',
  'galle face': 'Galle Face',
  'slave island': 'Slave Island',
  fort: 'Colombo Fort',
  pettah: 'Pettah',
  maradana: 'Maradana',
  borella: 'Borella',
  'town hall': 'Town Hall',
  thummulla: 'Thummulla',
  'havelock town': 'Havelock Town',
  kirulapone: 'Kirulapone',
  narahenpita: 'Narahenpita',
  rajagiriya: 'Rajagiriya',
  battaramulla: 'Battaramulla',
  koswatta: 'Koswatta',
  pelawatta: 'Pelawatta',
  thalawathugoda: 'Thalawathugoda',
  malabe: 'Malabe',
  kaduwela: 'Kaduwela',
  maharagama: 'Maharagama',
  pannipitiya: 'Pannipitiya',
  kottawa: 'Kottawa',
  homagama: 'Homagama',
  werahera: 'Werahera',
  piliyandala: 'Piliyandala',
  boralesgamuwa: 'Boralesgamuwa',
  dematagoda: 'Dematagoda',
  peliyagoda: 'Peliyagoda',
  kelaniya: 'Kelaniya',
  kiribathgoda: 'Kiribathgoda',
  kotahena: 'Kotahena',
  mattakkuliya: 'Mattakkuliya',
  angoda: 'Angoda',
  kolonnawa: 'Kolonnawa',
  wellampitiya: 'Wellampitiya'
};

function resolveInstitutionAnchorCoord(inst: ColomboInstitution): UrbanStopCoord {
  const hay = `${inst.areaEn} ${inst.nameEn} ${inst.searchQuery}`.toLowerCase();
  for (const [areaKey, stopEn] of Object.entries(AREA_STOP_ANCHOR_MAP)) {
    if (hay.includes(areaKey)) {
      return lookupUrbanStopCoord(stopEn, stopEn);
    }
  }
  return lookupUrbanStopCoord(inst.areaEn, inst.areaSi);
}

/**
 * Checks whether a BusRouteRecord is a synthetic read-only wrapper for a Colombo Urban route.
 */
export function isColomboUrbanRouteRecord(route: BusRouteRecord): boolean {
  return route.dataSource === 'colombo_urban_services' || route.id.startsWith('URBAN_CU_');
}

export function extractColomboUrbanId(route: BusRouteRecord): string | null {
  if (route.id.startsWith('URBAN_')) {
    return route.id.slice('URBAN_'.length);
  }
  return null;
}

function parseCorridorStops(route: ColomboUrbanRoute): UrbanStopCoord[] {
  const enParts = route.corridorSummaryEn
    .split('→')
    .map((s) => s.trim())
    .filter(Boolean);
  const siParts = route.corridorSummarySi
    .split('→')
    .map((s) => s.trim())
    .filter(Boolean);

  if (enParts.length >= 2) {
    return enParts.map((en, idx) => {
      const si = siParts[idx] || en;
      const coord = lookupUrbanStopCoord(en, si);
      return {
        townSi: si || coord.townSi,
        townEn: en || coord.townEn,
        lat: coord.lat,
        lng: coord.lng
      };
    });
  }

  // Fallback for routes whose summary is descriptive (e.g. CU_122)
  const fallbackList: UrbanStopCoord[] = [
    lookupUrbanStopCoord(route.originEn.split('/')[0].trim(), route.originSi.split('/')[0].trim())
  ];
  for (const wp of route.waypointQueries) {
    const firstChunk = wp.split(',')[0].replace(/\b(Town|Junction|Bus Stand)\b/gi, '').trim();
    if (firstChunk) {
      fallbackList.push(lookupUrbanStopCoord(firstChunk, firstChunk));
    }
  }
  fallbackList.push(lookupUrbanStopCoord(route.destinationEn, route.destinationSi));
  return fallbackList;
}

function buildUrbanBusRouteRecord(route: ColomboUrbanRoute): BusRouteRecord {
  const corridorStops = parseCorridorStops(route);

  const forwardStops: DirectionStopRecord[] = [];
  let accumKm = 0;
  for (let i = 0; i < corridorStops.length; i++) {
    const st = corridorStops[i];
    if (i > 0) {
      const prev = corridorStops[i - 1];
      accumKm += Math.max(1.2, Math.round(calculateDistanceKm(prev.lat, prev.lng, st.lat, st.lng) * 1.25 * 10) / 10);
    }
    forwardStops.push({
      stop_sequence: i + 1,
      stop_name: `${st.townSi} (${st.townEn})`,
      townSi: st.townSi,
      townEn: st.townEn,
      arrival_time: null,
      departure_time: null,
      distance_km_from_start: Math.round(accumKm * 10) / 10,
      latitude: st.lat,
      longitude: st.lng
    });
  }

  const totalDist = forwardStops.length > 0 ? forwardStops[forwardStops.length - 1].distance_km_from_start : 12;

  const reverseStops: DirectionStopRecord[] = [...forwardStops]
    .reverse()
    .map((st, idx) => ({
      ...st,
      stop_sequence: idx + 1,
      distance_km_from_start: Math.max(0, Math.round((totalDist - st.distance_km_from_start) * 10) / 10)
    }));

  const routeId = `URBAN_${route.id}`;
  const fwdDir: RouteDirectionRecord = {
    route_id: routeId,
    route_number: route.variantLabel || route.routeNumber,
    route_name: `${route.originSi} - ${route.destinationSi}`,
    direction_id: `${routeId}_FWD`,
    direction_type: 'FORWARD',
    direction_name: `${route.originSi} → ${route.destinationSi}`,
    origin: `${route.originSi} (${route.originEn})`,
    originSi: route.originSi,
    originEn: route.originEn,
    destination: `${route.destinationSi} (${route.destinationEn})`,
    destinationSi: route.destinationSi,
    destinationEn: route.destinationEn,
    service_type: 'Colombo Urban Service',
    operating_days: 'Daily (Frequent Urban Service)',
    has_timetable: false,
    stops: forwardStops
  };

  const revDir: RouteDirectionRecord = {
    route_id: routeId,
    route_number: route.variantLabel || route.routeNumber,
    route_name: `${route.destinationSi} - ${route.originSi}`,
    direction_id: `${routeId}_REV`,
    direction_type: 'REVERSE',
    direction_name: `${route.destinationSi} → ${route.originSi}`,
    origin: `${route.destinationSi} (${route.destinationEn})`,
    originSi: route.destinationSi,
    originEn: route.destinationEn,
    destination: `${route.originSi} (${route.originEn})`,
    destinationSi: route.originSi,
    destinationEn: route.originEn,
    service_type: 'Colombo Urban Service',
    operating_days: 'Daily (Frequent Urban Service)',
    has_timetable: false,
    stops: reverseStops
  };

  return {
    id: routeId,
    recordNumber: route.id,
    routeNumber: route.variantLabel || route.routeNumber,
    operatorId: 'OP_COLOMBO_URBAN',
    operatorName: 'Colombo Urban Bus Service (SLTB / WP)',
    operatorType: 'Private',
    originSi: route.originSi,
    originEn: route.originEn,
    destinationSi: route.destinationSi,
    destinationEn: route.destinationEn,
    serviceTypeSi: 'කොළඹ නාගරික බස් සේවාව',
    serviceTypeEn: 'Colombo Urban Service',
    category: 'Normal Fare',
    distanceKm: totalDist,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: 'WP Road Passenger Authority: 011 286 5888',
    operatingPattern: 'Frequent Urban Service',
    stopsCount: forwardStops.length,
    intermediateTownsSi: forwardStops.slice(1, -1).map((s) => s.townSi),
    intermediateTownsEn: forwardStops.slice(1, -1).map((s) => s.townEn),
    directionRecords: [fwdDir, revDir],
    dataSource: 'colombo_urban_services',
    verificationStatus: 'VERIFIED',
    accuracyStatus: 'ACCURATE',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z'
  };
}

let cachedUrbanRecords: Array<{ urbanRoute: ColomboUrbanRoute; busRoute: BusRouteRecord }> | null = null;

export function getColomboUrbanAsBusRoutes(): Array<{
  urbanRoute: ColomboUrbanRoute;
  busRoute: BusRouteRecord;
}> {
  if (!cachedUrbanRecords) {
    cachedUrbanRecords = COLOMBO_URBAN_ROUTES.map((urbanRoute) => ({
      urbanRoute,
      busRoute: buildUrbanBusRouteRecord(urbanRoute)
    }));
  }
  return cachedUrbanRecords;
}

const STOP_WORDS = new Set([
  'of',
  'sri',
  'lanka',
  'the',
  'in',
  'at',
  'and',
  'for',
  'bus',
  'route',
  'stop',
  'junction',
  'road',
  'near',
  'to',
  'from'
]);

function tokenizeQuery(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[().,/\\\-–—:]+/g, ' ')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
}

export interface ColomboTargetMatch {
  kind: 'INSTITUTION' | 'URBAN_STOP';
  labelSi: string;
  labelEn: string;
  institution?: ColomboInstitution;
  coord: UrbanStopCoord;
  /** Route IDs (e.g. 'CU_176') and their nearest stop index on that route */
  servingUrbanRoutes: Array<{
    urbanRoute: ColomboUrbanRoute;
    busRoute: BusRouteRecord;
    placement: 'ON_ROUTE' | 'NEARBY';
    anchorStopEn: string;
  }>;
  score: number;
}

/**
 * Matches a passenger query (such as "Nawala Open University", "National Hospital",
 * "Durdans Hospital", or "Nugegoda") against verified Colombo Institutions & Urban stops
 * using word-bag token matching so word order differences never miss valid targets.
 */
export function resolveColomboTargetMatches(query: string): ColomboTargetMatch[] {
  const clean = query.trim();
  if (!clean || clean.length < 2) return [];

  const qLower = clean.toLowerCase();
  const qTokens = tokenizeQuery(clean);
  const urbanEntries = getColomboUrbanAsBusRoutes();
  const matches: ColomboTargetMatch[] = [];

  // 1. Match COLOMBO_INSTITUTIONS (handles reversed order like "Nawala Open University")
  for (const inst of Object.values(COLOMBO_INSTITUTIONS)) {
    const hayLower = `${inst.nameEn} ${inst.nameSi} ${inst.areaEn} ${inst.areaSi} ${(inst.keywords || []).join(' ')}`.toLowerCase();

    let score = 0;
    if (inst.nameEn.toLowerCase() === qLower || inst.nameSi === clean) {
      score = 100;
    } else if (hayLower.includes(qLower) && qLower.length >= 4) {
      score = 85;
    } else if (qTokens.length >= 2) {
      const matchedTokens = qTokens.filter((tok) => hayLower.includes(tok));
      if (matchedTokens.length === qTokens.length) {
        score = 80 + matchedTokens.length * 2;
      } else if (
        matchedTokens.length >= 2 &&
        matchedTokens.length / qTokens.length >= 0.75
      ) {
        score = 60 + matchedTokens.length * 2;
      }
    } else if (qTokens.length === 1 && qTokens[0].length >= 4) {
      // Single distinctive token like "Durdans" or "Visakha" or "SLIIT"
      const nameOnlyLower = `${inst.nameEn} ${inst.nameSi} ${(inst.keywords || []).join(' ')}`.toLowerCase();
      if (nameOnlyLower.includes(qTokens[0])) {
        score = 65;
      }
    }

    if (score >= 60) {
      const servingLinks = getRoutesForInstitution(inst.id);
      const anchor = resolveInstitutionAnchorCoord(inst);
      const servingUrbanRoutes = servingLinks
        .map(({ route, link }) => {
          const entry = urbanEntries.find((u) => u.urbanRoute.id === route.id);
          if (!entry) return null;
          // Pick closest stop on this urban route to the institution's area coordinate
          const stops = entry.busRoute.directionRecords?.[0]?.stops || [];
          let bestStop = stops[0];
          let bestDist = Infinity;
          for (const st of stops) {
            // Exact area stop match gets priority
            if (matchesTown(st.townSi, st.townEn, inst.areaEn) || matchesTown(st.townSi, st.townEn, anchor.townEn)) {
              bestStop = st;
              bestDist = 0;
              break;
            }
            const d = calculateDistanceKm(anchor.lat, anchor.lng, st.latitude, st.longitude);
            if (d < bestDist) {
              bestDist = d;
              bestStop = st;
            }
          }
          return {
            urbanRoute: route,
            busRoute: entry.busRoute,
            placement: link.placement,
            anchorStopEn: bestStop?.townEn || anchor.townEn
          };
        })
        .filter((x): x is NonNullable<typeof x> => Boolean(x));

      if (servingUrbanRoutes.length > 0) {
        matches.push({
          kind: 'INSTITUTION',
          labelSi: inst.nameSi,
          labelEn: inst.nameEn,
          institution: inst,
          coord: anchor,
          servingUrbanRoutes,
          score
        });
      }
    }
  }

  // 2. Also match direct Colombo Urban corridor stop names (e.g. "Dehiwala", "Nawala", "Kohuwala")
  for (const stopCoord of COLOMBO_URBAN_STOP_COORDS) {
    if (matchesTown(stopCoord.townSi, stopCoord.townEn, clean)) {
      const isExact =
        normalizeTownName(stopCoord.townEn) === normalizeTownName(clean) ||
        stopCoord.townSi === clean;
      const servingUrbanRoutes = urbanEntries
        .filter(({ busRoute }) =>
          busRoute.directionRecords?.[0]?.stops.some((st) =>
            matchesTown(st.townSi, st.townEn, stopCoord.townEn)
          )
        )
        .map(({ urbanRoute, busRoute }) => ({
          urbanRoute,
          busRoute,
          placement: 'ON_ROUTE' as const,
          anchorStopEn: stopCoord.townEn
        }));

      if (servingUrbanRoutes.length > 0) {
        matches.push({
          kind: 'URBAN_STOP',
          labelSi: stopCoord.townSi,
          labelEn: stopCoord.townEn,
          coord: stopCoord,
          servingUrbanRoutes,
          score: isExact ? 75 : 55
        });
      }
    }
  }

  return matches.sort((a, b) => b.score - a.score);
}

export interface HybridLegSpec {
  serviceType: 'NORMAL_BUS' | 'COLOMBO_URBAN';
  route: BusRouteRecord;
  direction: RouteDirectionRecord;
  boardIdx: number;
  alightIdx: number;
  urbanRouteId?: string;
  targetInstitution?: ColomboInstitution;
  boardingDisplaySi?: string;
  boardingDisplayEn?: string;
  dropoffDisplaySi?: string;
  dropoffDisplayEn?: string;
}

export interface HybridTransferSpec {
  hubTownSi: string;
  hubTownEn: string;
  proximityKm: number;
  walkNoteSi?: string;
  walkNoteEn?: string;
}

export interface HybridJourneyCandidate {
  id: string;
  isPureUrbanDirect: boolean;
  legs: HybridLegSpec[];
  transfers: HybridTransferSpec[];
  totalHaversineKm: number;
  score: number;
}

function findStopIndexMatching(
  dir: RouteDirectionRecord,
  queryOrStopEn: string,
  querySi?: string
): number {
  let exactIdx = -1;
  let partialIdx = -1;
  for (let i = 0; i < dir.stops.length; i++) {
    const st = dir.stops[i];
    const hit =
      matchesTown(st.townSi, st.townEn, queryOrStopEn) ||
      (querySi ? matchesTown(st.townSi, st.townEn, querySi) : false);
    if (!hit) continue;
    const isExact =
      normalizeTownName(st.townEn) === normalizeTownName(queryOrStopEn) ||
      (querySi ? st.townSi.trim() === querySi.trim() : false);
    if (isExact) {
      exactIdx = i;
      break;
    }
    if (partialIdx === -1) partialIdx = i;
  }
  return exactIdx !== -1 ? exactIdx : partialIdx;
}

function findNormalStopIndex(
  dir: RouteDirectionRecord,
  query: string,
  geoLock: VerifiedGeoLocation | null | undefined,
  scanFromEnd: boolean
): number {
  const qNorm = normalizeTownName(query);
  const qRaw = query.trim();
  const start = scanFromEnd ? dir.stops.length - 1 : 0;
  const end = scanFromEnd ? 0 : dir.stops.length - 2;
  const step = scanFromEnd ? -1 : 1;

  let partialIdx = -1;
  for (let i = start; scanFromEnd ? i >= 1 : i <= end; i += step) {
    const st = dir.stops[i];
    if (
      !matchesTown(st.townSi, st.townEn, query) ||
      !isStopWithinGeoLock(st.latitude, st.longitude, st.townSi, st.townEn, geoLock)
    ) {
      continue;
    }
    const isExact =
      normalizeTownName(st.townEn) === qNorm || st.townSi.trim() === qRaw;
    if (isExact) return i;
    if (partialIdx === -1) partialIdx = i;
  }
  return partialIdx;
}

/**
 * Finds verified multi-modal journeys combining Normal/Intercity Bus Services
 * and Colombo Urban Services (without merging or altering either database).
 *
 * Supports:
 * - Pure Colombo Urban Direct (1 urban route, e.g. Dehiwala -> Nawala Open University)
 * - Normal Bus -> 1 Colombo Urban Bus (e.g. Galle -> Dehiwala [Normal] + Dehiwala -> Nawala Open University [Urban 176])
 * - 1 Colombo Urban Bus -> Normal Bus (reverse: Nawala Open University -> Dehiwala [Urban 176] + Dehiwala -> Galle [Normal])
 * - Normal Bus -> 2 Colombo Urban Buses (e.g. Galle -> Maharagama [EX01] + Urban 138 -> Nugegoda + Urban 176 -> Nawala Open University)
 */
export function findCombinedUrbanNormalJourneys(
  normalRoutes: BusRouteRecord[],
  allStops: RouteStopRecord[],
  options: {
    origin: string;
    destination: string;
    category?: string;
    originGeoLock?: VerifiedGeoLocation | null;
    destGeoLock?: VerifiedGeoLocation | null;
    maxOptions?: number;
  }
): HybridJourneyCandidate[] {
  const origin = options.origin.trim();
  const destination = options.destination.trim();
  const category = options.category || 'ALL';
  const maxOptions = options.maxOptions ?? 8;

  if (!origin || !destination) return [];

  const originUrbanTargets = resolveColomboTargetMatches(origin);
  const destUrbanTargets = resolveColomboTargetMatches(destination);

  if (originUrbanTargets.length === 0 && destUrbanTargets.length === 0) {
    return [];
  }

  const urbanEntries = getColomboUrbanAsBusRoutes();
  const candidates: HybridJourneyCandidate[] = [];
  const seenSignatures = new Set<string>();

  const pushCandidate = (cand: HybridJourneyCandidate) => {
    const sig = cand.legs
      .map((l) => `${l.route.id}:${l.direction.direction_type}:${l.boardIdx}->${l.alightIdx}`)
      .join('|');
    if (seenSignatures.has(sig)) return;
    seenSignatures.add(sig);
    candidates.push(cand);
  };

  // Precompute normal route directions (respecting category filter)
  const normalDirs: Array<{ route: BusRouteRecord; dir: RouteDirectionRecord }> = [];
  for (const r of normalRoutes) {
    if (category !== 'ALL' && r.category !== category) continue;
    const dirs =
      r.directionRecords && r.directionRecords.length > 0
        ? r.directionRecords
        : buildDirectionRecordsForRoute(r, allStops);
    for (const d of dirs) {
      if (d.stops.length >= 2) normalDirs.push({ route: r, dir: d });
    }
  }

  const MAX_HUB_BRIDGE_KM = 2.5;

  const buildBridgeTransfer = (
    normalStop: DirectionStopRecord,
    urbanStop: DirectionStopRecord
  ): HybridTransferSpec | null => {
    const dist = calculateDistanceKm(
      normalStop.latitude,
      normalStop.longitude,
      urbanStop.latitude,
      urbanStop.longitude
    );
    if (dist > MAX_HUB_BRIDGE_KM) return null;

    const rounded = Math.round(dist * 10) / 10;
    const sameName = matchesTown(normalStop.townSi, normalStop.townEn, urbanStop.townEn);
    const walkNoteSi =
      !sameName || rounded > 0.35
        ? `${normalStop.townSi} නැවතුමෙන් බැස, ~${rounded} km දුරින් පිහිටි ${urbanStop.townSi} නැවතුමෙන් කොළඹ නාගරික බස් රථයට මාරු වන්න.`
        : `${normalStop.townSi} හුවමාරු ස්ථානයේදී කොළඹ නාගරික බස් රථයට මාරු වන්න.`;
    const walkNoteEn =
      !sameName || rounded > 0.35
        ? `Alight at ${normalStop.townEn} and board the Colombo Urban bus at nearby ${urbanStop.townEn} (~${rounded} km transfer).`
        : `Transfer directly at ${normalStop.townEn} junction to the Colombo Urban bus service.`;

    return {
      hubTownSi: normalStop.townSi,
      hubTownEn: normalStop.townEn,
      proximityKm: rounded,
      walkNoteSi,
      walkNoteEn
    };
  };

  // =====================================================================
  // CASE A: DESTINATION IS A COLOMBO URBAN TARGET (e.g. Galle -> Nawala Open University)
  // =====================================================================
  const primaryDestTarget = destUrbanTargets[0];
  if (primaryDestTarget && (category === 'ALL' || category === 'Normal Fare' || normalDirs.length > 0)) {
    // 1. Check Pure Colombo Urban Direct first (e.g., Dehiwala -> Nawala Open University)
    if (originUrbanTargets.length > 0) {
      for (const srv of primaryDestTarget.servingUrbanRoutes) {
        for (const dir of srv.busRoute.directionRecords || []) {
          const destIdx = findStopIndexMatching(dir, srv.anchorStopEn);
          if (destIdx <= 0) continue;

          for (let bIdx = 0; bIdx < destIdx; bIdx++) {
            const bStop = dir.stops[bIdx];
            if (!matchesTown(bStop.townSi, bStop.townEn, origin)) continue;
            if (
              !isStopWithinGeoLock(
                bStop.latitude,
                bStop.longitude,
                bStop.townSi,
                bStop.townEn,
                options.originGeoLock
              )
            ) {
              continue;
            }
            const dStop = dir.stops[destIdx];
            const hav = calculateDistanceKm(
              bStop.latitude,
              bStop.longitude,
              dStop.latitude,
              dStop.longitude
            );
            pushCandidate({
              id: `hybrid_urban_direct_${srv.urbanRoute.id}_${bIdx}_${destIdx}`,
              isPureUrbanDirect: true,
              legs: [
                {
                  serviceType: 'COLOMBO_URBAN',
                  route: srv.busRoute,
                  direction: dir,
                  boardIdx: bIdx,
                  alightIdx: destIdx,
                  urbanRouteId: srv.urbanRoute.id,
                  targetInstitution: primaryDestTarget.institution,
                  dropoffDisplaySi: primaryDestTarget.institution
                    ? `${primaryDestTarget.institution.nameSi} (${dStop.townSi})`
                    : dStop.townSi,
                  dropoffDisplayEn: primaryDestTarget.institution
                    ? `${primaryDestTarget.institution.nameEn} (${dStop.townEn})`
                    : dStop.townEn
                }
              ],
              transfers: [],
              totalHaversineKm: hav,
              score: 50 + hav * 2 + (srv.placement === 'NEARBY' ? 15 : 0)
            });
          }
        }
      }
    }

    // 2. Normal Bus (origin -> hub) + 1 Colombo Urban Bus (hub -> destination)
    for (const srv of primaryDestTarget.servingUrbanRoutes) {
      for (const urbanDir of srv.busRoute.directionRecords || []) {
        const uDestIdx = findStopIndexMatching(urbanDir, srv.anchorStopEn);
        if (uDestIdx <= 0) continue;
        const uDestStop = urbanDir.stops[uDestIdx];

        for (let uBoardIdx = 0; uBoardIdx < uDestIdx; uBoardIdx++) {
          const uBoardStop = urbanDir.stops[uBoardIdx];

          for (const { route: nRoute, dir: nDir } of normalDirs) {
            // Find origin on normal route (exact town match preferred)
            const nBoardIdx = findNormalStopIndex(nDir, origin, options.originGeoLock, false);
            if (nBoardIdx === -1) continue;
            const nBoardStop = nDir.stops[nBoardIdx];

            // Find matching or nearby (< 2.5km) hub stop downstream on normal route
            for (let j = nBoardIdx + 1; j < nDir.stops.length; j++) {
              const nAlightStop = nDir.stops[j];
              const bridge = buildBridgeTransfer(nAlightStop, uBoardStop);
              if (!bridge) continue;

              const leg1Hav = calculateDistanceKm(
                nBoardStop.latitude,
                nBoardStop.longitude,
                nAlightStop.latitude,
                nAlightStop.longitude
              );
              const leg2Hav = calculateDistanceKm(
                uBoardStop.latitude,
                uBoardStop.longitude,
                uDestStop.latitude,
                uDestStop.longitude
              );

              // Favor shorter urban rides & exact-name major hubs
              const isExpress =
                /^EX|\bEX\d|expressway|highway/i.test(nRoute.routeNumber) ||
                /expressway|අධිවේගී/i.test(nRoute.serviceTypeEn || nRoute.serviceTypeSi || '');
              const sameHubPenalty = bridge.proximityKm <= 0.35 ? 0 : 12 + bridge.proximityKm * 10;
              const urbanStopsPenalty = (uDestIdx - uBoardIdx) * 3;
              const score =
                350 +
                (leg1Hav + leg2Hav) * 1.4 +
                sameHubPenalty +
                urbanStopsPenalty +
                (srv.placement === 'NEARBY' ? 20 : 0) +
                (isExpress ? -12 : 0);

              pushCandidate({
                id: `hybrid_n_u_${nRoute.id}_${nBoardIdx}_${j}_${srv.urbanRoute.id}_${uBoardIdx}_${uDestIdx}`,
                isPureUrbanDirect: false,
                legs: [
                  {
                    serviceType: 'NORMAL_BUS',
                    route: nRoute,
                    direction: nDir,
                    boardIdx: nBoardIdx,
                    alightIdx: j
                  },
                  {
                    serviceType: 'COLOMBO_URBAN',
                    route: srv.busRoute,
                    direction: urbanDir,
                    boardIdx: uBoardIdx,
                    alightIdx: uDestIdx,
                    urbanRouteId: srv.urbanRoute.id,
                    targetInstitution: primaryDestTarget.institution,
                    dropoffDisplaySi: primaryDestTarget.institution
                      ? `${primaryDestTarget.institution.nameSi} (${uDestStop.townSi})`
                      : uDestStop.townSi,
                    dropoffDisplayEn: primaryDestTarget.institution
                      ? `${primaryDestTarget.institution.nameEn} (${uDestStop.townEn})`
                      : uDestStop.townEn
                  }
                ],
                transfers: [bridge],
                totalHaversineKm: leg1Hav + leg2Hav,
                score
              });
            }
          }
        }
      }
    }

    // 3. Normal Bus (origin -> outer Colombo hub e.g. Maharagama/Makumbura) + Urban 1 -> Urban 2 (e.g. 138 + 176)
    for (const srv2 of primaryDestTarget.servingUrbanRoutes) {
      for (const uDir2 of srv2.busRoute.directionRecords || []) {
        const u2DestIdx = findStopIndexMatching(uDir2, srv2.anchorStopEn);
        if (u2DestIdx <= 0) continue;
        const u2DestStop = uDir2.stops[u2DestIdx];

        for (let u2BoardIdx = 0; u2BoardIdx < u2DestIdx; u2BoardIdx++) {
          const u2BoardStop = uDir2.stops[u2BoardIdx];

          for (const entry1 of urbanEntries) {
            if (entry1.urbanRoute.id === srv2.urbanRoute.id) continue;
            for (const uDir1 of entry1.busRoute.directionRecords || []) {
              const u1AlightIdx = findStopIndexMatching(uDir1, u2BoardStop.townEn, u2BoardStop.townSi);
              if (u1AlightIdx <= 0) continue;
              const u1AlightStop = uDir1.stops[u1AlightIdx];

              for (let u1BoardIdx = 0; u1BoardIdx < u1AlightIdx; u1BoardIdx++) {
                const u1BoardStop = uDir1.stops[u1BoardIdx];

                for (const { route: nRoute, dir: nDir } of normalDirs) {
                  const nBoardIdx = findNormalStopIndex(nDir, origin, options.originGeoLock, false);
                  if (nBoardIdx === -1) continue;
                  const nBoardStop = nDir.stops[nBoardIdx];

                  for (let j = nBoardIdx + 1; j < nDir.stops.length; j++) {
                    const nAlightStop = nDir.stops[j];
                    const bridge1 = buildBridgeTransfer(nAlightStop, u1BoardStop);
                    if (!bridge1) continue;

                    const leg1Hav = calculateDistanceKm(
                      nBoardStop.latitude,
                      nBoardStop.longitude,
                      nAlightStop.latitude,
                      nAlightStop.longitude
                    );
                    const leg2Hav = calculateDistanceKm(
                      u1BoardStop.latitude,
                      u1BoardStop.longitude,
                      u1AlightStop.latitude,
                      u1AlightStop.longitude
                    );
                    const leg3Hav = calculateDistanceKm(
                      u2BoardStop.latitude,
                      u2BoardStop.longitude,
                      u2DestStop.latitude,
                      u2DestStop.longitude
                    );

                    const score =
                      900 +
                      (leg1Hav + leg2Hav + leg3Hav) * 1.4 +
                      bridge1.proximityKm * 10 +
                      (srv2.placement === 'NEARBY' ? 20 : 0);

                    pushCandidate({
                      id: `hybrid_n_uu_${nRoute.id}_${entry1.urbanRoute.id}_${srv2.urbanRoute.id}_${j}`,
                      isPureUrbanDirect: false,
                      legs: [
                        {
                          serviceType: 'NORMAL_BUS',
                          route: nRoute,
                          direction: nDir,
                          boardIdx: nBoardIdx,
                          alightIdx: j
                        },
                        {
                          serviceType: 'COLOMBO_URBAN',
                          route: entry1.busRoute,
                          direction: uDir1,
                          boardIdx: u1BoardIdx,
                          alightIdx: u1AlightIdx,
                          urbanRouteId: entry1.urbanRoute.id
                        },
                        {
                          serviceType: 'COLOMBO_URBAN',
                          route: srv2.busRoute,
                          direction: uDir2,
                          boardIdx: u2BoardIdx,
                          alightIdx: u2DestIdx,
                          urbanRouteId: srv2.urbanRoute.id,
                          targetInstitution: primaryDestTarget.institution,
                          dropoffDisplaySi: primaryDestTarget.institution
                            ? `${primaryDestTarget.institution.nameSi} (${u2DestStop.townSi})`
                            : u2DestStop.townSi,
                          dropoffDisplayEn: primaryDestTarget.institution
                            ? `${primaryDestTarget.institution.nameEn} (${u2DestStop.townEn})`
                            : u2DestStop.townEn
                        }
                      ],
                      transfers: [
                        bridge1,
                        {
                          hubTownSi: u1AlightStop.townSi,
                          hubTownEn: u1AlightStop.townEn,
                          proximityKm: 0,
                          walkNoteSi: `${u1AlightStop.townSi} නැවතුමෙන් රූට් ${srv2.urbanRoute.routeNumber} කොළඹ නාගරික බසයට මාරු වන්න.`,
                          walkNoteEn: `Transfer at ${u1AlightStop.townEn} to Colombo Urban Route ${srv2.urbanRoute.routeNumber}.`
                        }
                      ],
                      totalHaversineKm: leg1Hav + leg2Hav + leg3Hav,
                      score
                    });
                  }
                }
              }
            }
          }
        }
      }
    }
  }

  // =====================================================================
  // CASE B: ORIGIN IS A COLOMBO URBAN TARGET (e.g. Nawala Open University -> Galle)
  // =====================================================================
  const primaryOriginTarget = originUrbanTargets[0];
  if (primaryOriginTarget) {
    for (const srv of primaryOriginTarget.servingUrbanRoutes) {
      for (const urbanDir of srv.busRoute.directionRecords || []) {
        const uOriginIdx = findStopIndexMatching(urbanDir, srv.anchorStopEn);
        if (uOriginIdx < 0 || uOriginIdx >= urbanDir.stops.length - 1) continue;
        const uOriginStop = urbanDir.stops[uOriginIdx];

        for (let uAlightIdx = uOriginIdx + 1; uAlightIdx < urbanDir.stops.length; uAlightIdx++) {
          const uAlightStop = urbanDir.stops[uAlightIdx];

          for (const { route: nRoute, dir: nDir } of normalDirs) {
            const nAlightIdx = findNormalStopIndex(nDir, destination, options.destGeoLock, true);
            if (nAlightIdx <= 0) continue;
            const nAlightStop = nDir.stops[nAlightIdx];

            for (let bIdx = 0; bIdx < nAlightIdx; bIdx++) {
              const nBoardStop = nDir.stops[bIdx];
              const bridge = buildBridgeTransfer(nBoardStop, uAlightStop);
              if (!bridge) continue;

              const leg1Hav = calculateDistanceKm(
                uOriginStop.latitude,
                uOriginStop.longitude,
                uAlightStop.latitude,
                uAlightStop.longitude
              );
              const leg2Hav = calculateDistanceKm(
                nBoardStop.latitude,
                nBoardStop.longitude,
                nAlightStop.latitude,
                nAlightStop.longitude
              );

              const score =
                350 +
                (leg1Hav + leg2Hav) * 1.4 +
                bridge.proximityKm * 10 +
                (uAlightIdx - uOriginIdx) * 3;

              pushCandidate({
                id: `hybrid_u_n_${srv.urbanRoute.id}_${uOriginIdx}_${uAlightIdx}_${nRoute.id}_${bIdx}_${nAlightIdx}`,
                isPureUrbanDirect: false,
                legs: [
                  {
                    serviceType: 'COLOMBO_URBAN',
                    route: srv.busRoute,
                    direction: urbanDir,
                    boardIdx: uOriginIdx,
                    alightIdx: uAlightIdx,
                    urbanRouteId: srv.urbanRoute.id,
                    targetInstitution: primaryOriginTarget.institution,
                    boardingDisplaySi: primaryOriginTarget.institution
                      ? `${primaryOriginTarget.institution.nameSi} (${uOriginStop.townSi})`
                      : uOriginStop.townSi,
                    boardingDisplayEn: primaryOriginTarget.institution
                      ? `${primaryOriginTarget.institution.nameEn} (${uOriginStop.townEn})`
                      : uOriginStop.townEn
                  },
                  {
                    serviceType: 'NORMAL_BUS',
                    route: nRoute,
                    direction: nDir,
                    boardIdx: bIdx,
                    alightIdx: nAlightIdx
                  }
                ],
                transfers: [
                  {
                    hubTownSi: uAlightStop.townSi,
                    hubTownEn: uAlightStop.townEn,
                    proximityKm: bridge.proximityKm,
                    walkNoteSi: `${uAlightStop.townSi} නැවතුමෙන් බැස ${nBoardStop.townSi} හරහා රූට් ${nRoute.routeNumber} බසයට මාරු වන්න.`,
                    walkNoteEn: `Alight at ${uAlightStop.townEn} and board Normal Route ${nRoute.routeNumber} at ${nBoardStop.townEn}.`
                  }
                ],
                totalHaversineKm: leg1Hav + leg2Hav,
                score
              });
            }
          }
        }
      }
    }
  }

  // Sort by score and diversify by route chain + transfer hub
  candidates.sort((a, b) => a.score - b.score);

  const selected: HybridJourneyCandidate[] = [];
  const seenChains = new Set<string>();
  const hubCounts = new Map<string, number>();

  for (const cand of candidates) {
    if (selected.length >= maxOptions) break;
    const chainKey = cand.legs
      .map((l) => l.route.routeNumber.trim().toLowerCase())
      .join('+') + '@' + cand.transfers.map((t) => t.hubTownEn.toLowerCase()).join('>');
    if (seenChains.has(chainKey)) continue;

    const hubKey = cand.transfers.map((t) => t.hubTownEn.toLowerCase()).join('>');
    const currHubCount = hubCounts.get(hubKey) || 0;
    if (currHubCount >= 3 && candidates.length > 4) continue;

    seenChains.add(chainKey);
    hubCounts.set(hubKey, currHubCount + 1);
    selected.push(cand);
  }

  return selected;
}
