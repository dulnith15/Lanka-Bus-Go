import {
  BusRouteRecord,
  DirectionStopRecord,
  RouteDirectionRecord,
  RouteStopRecord
} from '../types/database';
import { findTown } from '../data/sriLankaTowns';

/**
 * Normalizes English & Sinhala stop names for consistent matching.
 */
export function normalizeTownName(name: string): string {
  if (!name) return '';
  return name
    .toLowerCase()
    .trim()
    .replace(/[(),.\-/\\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const SL_ALIAS_GROUPS: string[][] = [
  ['ja ela', 'jaela', 'ja-ela'],
  ['kurunegala', 'kurunagala', 'kurunegale'],
  ['divulapitiya', 'diwulapitiya'],
  ['dehiwala', 'dehiwela'],
  ['aluthgama', 'alutgama'],
  ['battaramulla', 'bataramulla'],
  ['wattala', 'waththala'],
  ['kandana', 'kandhane'],
  ['giriulla', 'giriualla'],
  ['narammala', 'naaraammala'],
  ['minuwangoda', 'minuwangode'],
  ['colombo', 'colombo fort', 'pettah', 'fort', 'kolamba'],
  ['kandy', 'mahanuwara'],
  ['galle', 'gaalla', 'gaalle'],
  ['matara', 'maathara'],
  ['katunayake', 'katunayaka', 'bia'],
  ['negombo', 'meegamuwa'],
  ['ampara', 'ampaara'],
  ['anuradhapura', 'anuradhapuraya'],
  ['kataragama', 'katharagama'],
  ['trincomalee', 'trinco'],
  ['batticaloa', 'batti'],
  ['karaitivu', 'karativu'],
  ['bibile', 'bibila'],
  ['udadumbara', 'ududumbara'],
  ['sainthamaruthu', 'sainthamarudu'],
  ['padiyathalawa', 'padiyatalawa'],
  ['mahiyanganaya', 'mahiyangana'],
  ['keppetipola', 'kappetipola'],
  ['migahatenna', 'meegahathenna'],
  ['palawatta', 'pelawatta'],
  ['raddawana', 'radawana'],
  ['atabage', 'athabage'],
  ['thiniyawala', 'tiniyawala'],
  ['katugastota', 'katugasthota'],
  ['pilimathalawa', 'pilimatalawa'],
  ['hakgala', 'haggala'],
  ['walpita', 'walpitta', 'වල්පිට'],
  ['kotadeniyawa', 'kotadeniya'],
  ['heeralugedara', 'hiralugedara'],
  ['dambadeniya', 'dambadeni'],
  ['mahabage', 'mahabhage'],
  ['teldeniya', 'theldeniya', 'teldaniya'],
  ['deraniyagala', 'deraniyagala depot'],
  ['walapane', 'walapane depot'],
  ['puthukkudiyiruppu', 'pudukkudiyiruppu'],
  ['mankulam', 'mankulama'],
  ['akkaraipattu', 'akkarapattu', 'akkaraipattuwa', 'akkarapattuwa'],
  ['deiyandara', 'deyyandara'],
  ['mulatiyana', 'mulatiyana junction'],
  ['sripura', 'padavi sripura'],
  ['narahenpita', 'narahenpita economic centre'],
  ['kiribathgoda', 'kiribathgoda'],
  ['kadawatha', 'kadawatha'],
  ['kurulubedda', 'kurulubedda welikanda'],
  ['kalpitiya', 'kalpitiya town'],
  ['pulmudai', 'pulmoddai'],
  ['thawalama', 'tawalama'],
  ['nindavur', 'ninthavur', 'nintavur', 'නින්දවූර්'],
  ['karthivu', 'karaitivu', 'karativu', 'කරයිතිව්'],
  ['sammanthurai', 'samanthurai', 'සමන්තුරේ'],
  ['kalawanchikudy', 'kaluwanchikudy', 'කළුවංචිකුඩි'],
  ['oddamawadi', 'oddamavadi', 'ඔඩ්ඩමාවඩි'],
  ['wellawatte', 'wellawatta', 'වැල්ලවත්ත'],
  ['tellippalai', 'thelippalai', 'තෙල්ලිප්පලෙයි'],
  ['agunukolapelessa', 'angunakolapelessa', 'අඟුණකොළපැලැස්ස'],
  ['udawalawe', 'udawalawa', 'උඩවලව'],
  ['katubedda', 'කටුබැද්ද'],
  ['pothuhera', 'pothuhara', 'පොතුහැර'],
  ['thirappane', 'tirappane', 'තිරප්පනේ'],
  ['sravasthipura', 'shrawasthipura', 'ශ්‍රාවස්තිපුර'],
  ['gatambe', 'getambe', 'ගැටඹේ'],
  ['dangaovita', 'danowita', 'දංඕවිට'],
  ['adaulpotha', 'andaulpotha', 'ආඳාඋල්පත'],
  ['belligammana', 'beligammana', 'බෙලිගම්මන'],
  ['digampathaha', 'digampathana', 'දිගම්පතන'],
  ['wewahera', 'wehera', 'වෙහෙර'],
  ['pelawatta', 'palawatta', 'pallewatta'],
  ['eragama', 'එරගම'],
  ['thirukkovil', 'tirukkovil', 'තිරුක්කෝවිල්'],
  ['anamaduwa', 'ආණමඩුව'],
  ['kankesanthurai', 'කන්කසන්තුරේ'],
  ['manipay', 'මනිපායි'],
  ['kinniya', 'කින්නියා'],
  ['arayampathy', 'ආරයම්පති'],
  ['lunugamvehera', 'ලුණුගම්වෙහෙර']
];

const SL_ALIAS_LOOKUP: Map<string, number> = (() => {
  const map = new Map<string, number>();
  SL_ALIAS_GROUPS.forEach((group, groupIdx) => {
    for (const alias of group) {
      const norm = normalizeTownName(alias);
      const compact = alias.replace(/[\s-]+/g, '').toLowerCase();
      if (norm) map.set(norm, groupIdx);
      if (compact) map.set(compact, groupIdx);
    }
  });
  return map;
})();

/**
 * Parses a single time token (24h like "04:00", "14:30", "03:45 (Arr) / 04:00 (Dep)",
 * or 12h AM/PM like "2:15 AM", "12:00 PM", "12:30 AM") into minutes from midnight [0..1439].
 * Always prefers "(Dep)" or "Dep:" over "(Arr)"/"Arr:" when both appear in the same cell.
 */
export function parseSingleTimeTokenToMinutes(rawToken: string): number | null {
  if (!rawToken) return null;
  let token = rawToken.trim();
  if (!token) return null;

  // Handle "03:45 (Arr) / 04:00 (Dep)" or "Arr: 02:15 AM | Dep: 02:20 AM" formats: pick Dep if present
  if (/dep/i.test(token) && (token.includes('/') || token.includes('|'))) {
    const depSeg = token.split(/[\/|]/).find((seg) => /dep/i.test(seg));
    if (depSeg) token = depSeg.trim();
  }

  // Match 12-hour format with AM/PM (e.g. "2:15 AM", "12:00 PM", "11:45pm")
  const ampmMatch = token.match(/\b(\d{1,2})[:.](\d{2})\s*(AM|PM)\b/i);
  if (ampmMatch) {
    let hours = parseInt(ampmMatch[1], 10);
    const mins = parseInt(ampmMatch[2], 10);
    const meridiem = ampmMatch[3].toUpperCase();
    if (hours < 1 || hours > 12 || mins < 0 || mins > 59) return null;
    if (meridiem === 'AM') {
      if (hours === 12) hours = 0;
    } else {
      if (hours !== 12) hours += 12;
    }
    return hours * 60 + mins;
  }

  // Match 24-hour format (e.g. "00:00", "04:05", "18:30", "24:00")
  const match24 = token.match(/\b(\d{1,2})[:.](\d{2})\b/);
  if (match24) {
    const hours = parseInt(match24[1], 10);
    const mins = parseInt(match24[2], 10);
    if (hours === 24 && mins === 0) return 0;
    if (hours < 0 || hours > 23 || mins < 0 || mins > 59) return null;
    return hours * 60 + mins;
  }

  return null;
}

/**
 * Parses a potentially multi-trip departure string (e.g. "6:15 AM / 2:50 PM" or
 * "03:45 (Arr) / 04:00 (Dep)") and returns the earliest valid departure minute [0..1439].
 */
export function parseDepartureTimeToMinutes(timeStr: string | null | undefined): number | null {
  if (!timeStr) return null;
  const trimmed = timeStr.trim();
  if (!trimmed) return null;

  // If this is a single arrival+departure pair, extract departure directly
  if (/\(arr\)|\(dep\)|\b(?:arr|dep)\s*:/i.test(trimmed)) {
    return parseSingleTimeTokenToMinutes(trimmed);
  }

  const parts = trimmed.split(/\s*\/\s*|\s*,\s*/);
  let earliest: number | null = null;
  for (const part of parts) {
    const mins = parseSingleTimeTokenToMinutes(part);
    if (mins !== null && (earliest === null || mins < earliest)) {
      earliest = mins;
    }
  }
  return earliest;
}

/**
 * Formats minutes from midnight [0..1439] as strict 24-hour HH:MM (00:00 – 23:59).
 */
export function formatMinutesTo24h(minutes: number): string {
  const normalized = ((Math.round(minutes) % 1440) + 1440) % 1440;
  const h = Math.floor(normalized / 60);
  const m = normalized % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

const HAS_SINHALA_RE = /[\u0D80-\u0DFF]/;

function simplifySinhalaSpelling(s: string): string {
  return s
    .replace(/[\s\-()]/g, '')
    .replace(/[ැෑ]/g, 'ෙ')
    .replace(/ඳ/g, 'ද')
    .replace(/[ී]/g, 'ි')
    .replace(/[ූ]/g, 'ු')
    .replace(/[ෟ]/g, '');
}

const CROSS_DISTRICT_JUNCTION_RE =
  /(?:jaffna|matale|anuradhapura|batticaloa|kandy|colombo|trinco|galle)\s*junction|^(?:යාපනය|මාතලේ|අනුරාධපුර|මඩකලපුව|මහනුවර|කොළඹ)\s*(?:හන්දිය|හංදිය)/i;

const CITY_NAME_LANDMARK_RE =
  /(?:^|\b)(?:galle\s*face(?:\s*green)?|(?:galle|kandy|colombo|negombo|matara)\s*road)\b|(?:ගෝල්\s*ෆේස්|ගාලු\s*මුවදොර|ගාලු\s*පාර|නුවර\s*පාර)/i;

/**
 * Checks whether a stop town (Sinhala + English) matches a user search query.
 */
export function matchesTown(
  stopTownSi: string,
  stopTownEn: string,
  query: string
): boolean {
  if (!query || !query.trim()) return false;
  const qRaw = query.trim();

  // Do not treat "Jaffna Junction (Anuradhapura)" etc. as the destination city "Jaffna" unless user asked for a junction
  const userAskedForJunction = /junction|හන්දිය|හංදිය/i.test(qRaw);
  if (
    !userAskedForJunction &&
    (CROSS_DISTRICT_JUNCTION_RE.test(stopTownSi || '') ||
      CROSS_DISTRICT_JUNCTION_RE.test(stopTownEn || ''))
  ) {
    return false;
  }

  // Do not treat "Galle Face" (in Colombo) or "Galle Road" as "Galle" city unless user asked for Face/Road
  const userAskedForLandmark = /face|green|road|ෆේස්|මුවදොර|පාර/i.test(qRaw);
  if (
    !userAskedForLandmark &&
    (CITY_NAME_LANDMARK_RE.test(stopTownSi || '') ||
      CITY_NAME_LANDMARK_RE.test(stopTownEn || ''))
  ) {
    return false;
  }

  const stripParens = (val: string) => val.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();

  const qNorm = normalizeTownName(qRaw);
  const qCompact = qNorm.replace(/\s+/g, '');
  const qBaseNorm = normalizeTownName(stripParens(qRaw));
  const qBaseCompact = qBaseNorm.replace(/\s+/g, '');

  const townEnNorm = normalizeTownName(stopTownEn);
  const townEnCompact = townEnNorm.replace(/\s+/g, '');
  const townBaseEnNorm = normalizeTownName(stripParens(stopTownEn));
  const townBaseEnCompact = townBaseEnNorm.replace(/\s+/g, '');

  // Treat query as an already-known full town when it matches an alias or gazetteer entry
  const isKnownCompleteTown =
    Boolean(SL_ALIAS_LOOKUP.has(qNorm) || SL_ALIAS_LOOKUP.has(qCompact)) ||
    Boolean(qBaseNorm && (SL_ALIAS_LOOKUP.has(qBaseNorm) || SL_ALIAS_LOOKUP.has(qBaseCompact))) ||
    Boolean(findTown(qRaw) || (qBaseNorm && findTown(qBaseNorm)));

  if (townEnNorm && qNorm) {
    if (
      townEnNorm === qNorm ||
      townEnCompact === qCompact ||
      (townBaseEnNorm && qBaseNorm && (townBaseEnNorm === qBaseNorm || townBaseEnCompact === qBaseCompact))
    ) {
      return true;
    }

    const qWords = qNorm.split(' ').filter(Boolean);
    const tWords = (townBaseEnNorm || townEnNorm).split(' ').filter(Boolean);

    // Match disambiguated queries like "Galle Southern" against base stop "Galle"
    if (tWords.length > 0 && tWords.every((tw) => qWords.includes(tw))) {
      return true;
    }

    // Multi-word prefix or exact multi-word phrase inside stop name (e.g. "Nawala Open University")
    if (
      qWords.length > 1 &&
      (townEnNorm === qNorm ||
        townEnNorm.startsWith(`${qNorm} `) ||
        (townBaseEnNorm && townBaseEnNorm.startsWith(`${qBaseNorm} `)))
    ) {
      return true;
    }

    // Allow suffix modifiers like "Colombo Bus Stand" / "Kalpitiya Town" when query is a complete town
    const ALLOWED_STOP_SUFFIXES = new Set([
      'town',
      'city',
      'depot',
      'stand',
      'bus',
      'station',
      'railway',
      'hospital',
      'campus',
      'university',
      'fort'
    ]);
    if (
      tWords.length >= 2 &&
      tWords[0] === (qBaseNorm || qNorm) &&
      tWords.slice(1).every((w) => ALLOWED_STOP_SUFFIXES.has(w))
    ) {
      return true;
    }

    // Partial-typing fallback ONLY when user did not supply a complete known town (prevents Galle -> Gallegama, Ella -> Pus Ella)
    if (
      !isKnownCompleteTown &&
      qCompact.length >= 5 &&
      (townBaseEnCompact || townEnCompact).startsWith(qCompact)
    ) {
      return true;
    }
  }

  const qAliasGroup =
    SL_ALIAS_LOOKUP.get(qNorm) ??
    SL_ALIAS_LOOKUP.get(qCompact) ??
    SL_ALIAS_LOOKUP.get(qBaseNorm) ??
    SL_ALIAS_LOOKUP.get(qBaseCompact);
  if (qAliasGroup !== undefined) {
    const tAliasGroup =
      SL_ALIAS_LOOKUP.get(townEnNorm) ??
      SL_ALIAS_LOOKUP.get(townEnCompact) ??
      SL_ALIAS_LOOKUP.get(townBaseEnNorm) ??
      SL_ALIAS_LOOKUP.get(townBaseEnCompact);
    if (tAliasGroup === qAliasGroup) return true;
  }

  if (stopTownSi && HAS_SINHALA_RE.test(qRaw) && HAS_SINHALA_RE.test(stopTownSi)) {
    const siRaw = stopTownSi.trim();
    const siBase = stripParens(siRaw);
    const qSiBase = stripParens(qRaw);
    const siNoSpace = siRaw.replace(/[\s-]+/g, '');
    const siBaseNoSpace = siBase.replace(/[\s-]+/g, '');
    const qNoSpace = qRaw.replace(/[\s-]+/g, '');
    const qBaseNoSpace = qSiBase.replace(/[\s-]+/g, '');

    if (
      siNoSpace === qNoSpace ||
      (siBaseNoSpace && qBaseNoSpace && siBaseNoSpace === qBaseNoSpace)
    ) {
      return true;
    }

    // Handle disambiguated Sinhala queries containing the stop town + district (e.g. "ගාල්ල දකුණ")
    const qSiWords = qSiBase.split(/\s+/).filter(Boolean);
    const tSiWords = siBase.split(/\s+/).filter(Boolean);
    if (tSiWords.length > 0 && tSiWords.every((tw) => qSiWords.includes(tw))) {
      return true;
    }

    const siSimp = simplifySinhalaSpelling(siBase || siRaw);
    const qSimp = simplifySinhalaSpelling(qSiBase || qRaw);
    if (siSimp && qSimp && siSimp === qSimp) {
      return true;
    }

    if (
      !isKnownCompleteTown &&
      qBaseNoSpace.length >= 4 &&
      (siBaseNoSpace.startsWith(qBaseNoSpace) || siSimp.startsWith(qSimp))
    ) {
      return true;
    }
  }

  return false;
}

interface ResolvedBaseStop {
  townSi: string;
  townEn: string;
  latitude: number;
  longitude: number;
  distanceKmFromStart: number;
}

function resolveBaseStops(route: BusRouteRecord, allStops: RouteStopRecord[]): ResolvedBaseStop[] {
  const matchingStops = allStops
    .filter((s) => s.routeId === route.id)
    .sort((a, b) => a.stopOrder - b.stopOrder);

  if (matchingStops.length > 0) {
    return matchingStops.map((s) => ({
      townSi: s.townSi,
      townEn: s.townEn,
      latitude: s.latitude,
      longitude: s.longitude,
      distanceKmFromStart: s.distanceKmFromStart
    }));
  }

  const totalDist = route.distanceKm ?? 0;
  const fallback: ResolvedBaseStop[] = [
    {
      townSi: route.originSi,
      townEn: route.originEn,
      latitude: 6.9271,
      longitude: 79.8612,
      distanceKmFromStart: 0
    }
  ];

  const interSi = route.intermediateTownsSi || [];
  const interEn = route.intermediateTownsEn || [];
  const count = Math.max(interSi.length, interEn.length);

  for (let i = 0; i < count; i++) {
    fallback.push({
      townSi: interSi[i] || interEn[i] || `Stop ${i + 1}`,
      townEn: interEn[i] || interSi[i] || `Stop ${i + 1}`,
      latitude: 7.0,
      longitude: 80.0,
      distanceKmFromStart: totalDist > 0 ? Math.round(((i + 1) / (count + 1)) * totalDist) : 0
    });
  }

  fallback.push({
    townSi: route.destinationSi,
    townEn: route.destinationEn,
    latitude: 7.2906,
    longitude: 80.6337,
    distanceKmFromStart: totalDist
  });

  return fallback;
}

function resolveReturnBaseStops(
  route: BusRouteRecord,
  forwardBaseStops: ResolvedBaseStop[],
  totalDist: number
): ResolvedBaseStop[] {
  if (route.returnTownsSi && route.returnTownsSi.length > 0) {
    return route.returnTownsSi.map((townSi, idx) => {
      const existing = forwardBaseStops.find(
        (fs) => fs.townSi === townSi || matchesTown(fs.townSi, fs.townEn, townSi)
      );
      if (existing) {
        return {
          townSi: existing.townSi,
          townEn: existing.townEn,
          latitude: existing.latitude,
          longitude: existing.longitude,
          distanceKmFromStart:
            totalDist > 0 ? Math.max(0, Math.round((totalDist - existing.distanceKmFromStart) * 10) / 10) : 0
        };
      }
      const townData = findTown(townSi);
      return {
        townSi,
        townEn: townData ? townData.nameEn : townSi,
        latitude: townData ? townData.lat : 7.0 + idx * 0.05,
        longitude: townData ? townData.lng : 80.0 + idx * 0.05,
        distanceKmFromStart:
          totalDist > 0
            ? Math.round((idx / Math.max(1, route.returnTownsSi!.length - 1)) * totalDist * 10) / 10
            : 0
      };
    });
  }

  return [...forwardBaseStops].reverse().map((s) => ({
    townSi: s.townSi,
    townEn: s.townEn,
    latitude: s.latitude,
    longitude: s.longitude,
    distanceKmFromStart: totalDist > 0 ? Math.max(0, Math.round((totalDist - s.distanceKmFromStart) * 10) / 10) : 0
  }));
}

function findStopIndexInOrdered(
  orderedStops: { townSi: string; townEn: string }[],
  label: string
): number {
  const clean = label
    .replace(/\([^)]*\)/g, ' ')
    .replace(/trip\s*\d+/gi, ' ')
    .trim();

  const parenMatch = label.match(/\(([^)]+)\)/);
  const englishPart = parenMatch ? parenMatch[1].trim() : clean;
  const sinhalaPart = label.split('(')[0].trim();

  for (let i = 0; i < orderedStops.length; i++) {
    const s = orderedStops[i];
    if (
      (englishPart && matchesTown(s.townSi, s.townEn, englishPart)) ||
      (sinhalaPart && matchesTown(s.townSi, s.townEn, sinhalaPart)) ||
      (clean && matchesTown(s.townSi, s.townEn, clean))
    ) {
      return i;
    }
  }
  return -1;
}

function classifyTimetables(
  route: BusRouteRecord,
  forwardBaseStops: { townSi: string; townEn: string }[]
) {
  const forwardTimetables: NonNullable<BusRouteRecord['timetables']> = [];
  const reverseTimetables: NonNullable<BusRouteRecord['timetables']> = [];

  for (const tt of route.timetables || []) {
    const parts = tt.direction.split(/➔|->|→|↔/).map((p) => p.trim());
    if (parts.length >= 2) {
      const fromPart = parts[0];
      const toPart = parts[1];

      const fromIsDest = matchesTown(route.destinationSi, route.destinationEn, fromPart);
      const fromIsOrigin = matchesTown(route.originSi, route.originEn, fromPart);
      const toIsOrigin = matchesTown(route.originSi, route.originEn, toPart);
      const toIsDest = matchesTown(route.destinationSi, route.destinationEn, toPart);

      if (fromIsDest || toIsOrigin) {
        reverseTimetables.push(tt);
        continue;
      }
      if (fromIsOrigin || toIsDest) {
        forwardTimetables.push(tt);
        continue;
      }

      const fIdx = findStopIndexInOrdered(forwardBaseStops, fromPart);
      const tIdx = findStopIndexInOrdered(forwardBaseStops, toPart);
      if (fIdx !== -1 && tIdx !== -1) {
        if (fIdx > tIdx) reverseTimetables.push(tt);
        else forwardTimetables.push(tt);
        continue;
      }
    }

    if (tt.times.length >= 2) {
      const firstIdx = findStopIndexInOrdered(forwardBaseStops, tt.times[0].stopName);
      const lastIdx = findStopIndexInOrdered(forwardBaseStops, tt.times[tt.times.length - 1].stopName);
      if (firstIdx !== -1 && lastIdx !== -1 && firstIdx > lastIdx) {
        reverseTimetables.push(tt);
        continue;
      }
    }

    forwardTimetables.push(tt);
  }

  return { forwardTimetables, reverseTimetables };
}

function lookupStopTimes(
  stop: { townSi: string; townEn: string },
  timetables: NonNullable<BusRouteRecord['timetables']>
): { arrivalTime: string | null; departureTime: string | null } {
  const legacyTimes: string[] = [];
  const explicitDepTimes: string[] = [];
  const explicitArrTimes: string[] = [];
  let hasExplicitTimeType = false;

  for (const tt of timetables) {
    for (const t of tt.times) {
      const parenMatch = t.stopName.match(/\(([^)]+)\)/);
      const enPart = parenMatch ? parenMatch[1].trim() : t.stopName.trim();
      const siPart = t.stopName.split('(')[0].trim();

      if (
        matchesTown(stop.townSi, stop.townEn, enPart) ||
        matchesTown(stop.townSi, stop.townEn, siPart)
      ) {
        if (!t.time || !t.time.trim()) continue;
        if (t.timeType) {
          hasExplicitTimeType = true;
          if (t.timeType === 'ARRIVAL') {
            if (!explicitArrTimes.includes(t.time)) explicitArrTimes.push(t.time);
          } else {
            if (!explicitDepTimes.includes(t.time)) explicitDepTimes.push(t.time);
          }
        } else {
          if (!legacyTimes.includes(t.time)) {
            legacyTimes.push(t.time);
          }
        }
      }
    }
  }

  if (hasExplicitTimeType) {
    return {
      arrivalTime: explicitArrTimes.length > 0 ? explicitArrTimes.join(' / ') : null,
      departureTime:
        explicitDepTimes.length > 0
          ? explicitDepTimes.join(' / ')
          : legacyTimes.length > 0
          ? legacyTimes.join(' / ')
          : null
    };
  }

  if (legacyTimes.length === 0) {
    return { arrivalTime: null, departureTime: null };
  }

  const combined = legacyTimes.join(' / ');
  return { arrivalTime: combined, departureTime: combined };
}

/**
 * Builds independent searchable Direction Records (`FORWARD` and `REVERSE`) strictly from uploaded PDF/TXT data.
 * - Preserves asymmetric return sequences (`returnTownsSi`).
 * - Builds REVERSE when explicit reverse timetables exist OR when route is a timetable-less PDF bidirectional (`↔`) entry.
 */
export function buildDirectionRecordsForRoute(
  route: BusRouteRecord,
  allStops: RouteStopRecord[]
): RouteDirectionRecord[] {
  const forwardBaseStops = resolveBaseStops(route, allStops);
  if (forwardBaseStops.length === 0) return [];

  const { forwardTimetables, reverseTimetables } = classifyTimetables(route, forwardBaseStops);
  const routeName = `${route.originSi} ↔ ${route.destinationSi} (${route.originEn} ↔ ${route.destinationEn})`;
  const totalDist =
    route.distanceKm && forwardBaseStops[forwardBaseStops.length - 1]?.distanceKmFromStart
      ? forwardBaseStops[forwardBaseStops.length - 1].distanceKmFromStart
      : route.distanceKm || 0;

  const directions: RouteDirectionRecord[] = [];

  // 1. FORWARD Direction Record
  const forwardStops: DirectionStopRecord[] = forwardBaseStops.map((s, idx) => {
    const times = lookupStopTimes(s, forwardTimetables);
    return {
      stop_sequence: idx + 1,
      stop_name: `${s.townSi} (${s.townEn})`,
      townSi: s.townSi,
      townEn: s.townEn,
      arrival_time: times.arrivalTime,
      departure_time: times.departureTime,
      distance_km_from_start: totalDist > 0 ? Math.round(s.distanceKmFromStart * 10) / 10 : 0,
      latitude: s.latitude,
      longitude: s.longitude
    };
  });

  directions.push({
    route_id: route.id,
    route_number: route.routeNumber,
    route_name: routeName,
    direction_id: `${route.id}_FWD`,
    direction_type: 'FORWARD',
    direction_name: `${route.originEn} ➔ ${route.destinationEn}`,
    origin: `${route.originSi} (${route.originEn})`,
    originSi: route.originSi,
    originEn: route.originEn,
    destination: `${route.destinationSi} (${route.destinationEn})`,
    destinationSi: route.destinationSi,
    destinationEn: route.destinationEn,
    service_type: route.serviceTypeEn || route.category,
    operating_days: forwardTimetables[0]?.operatingDays || (forwardTimetables.length > 0 ? 'Daily' : 'Schedule Varies'),
    has_timetable: forwardTimetables.some((t) => t.times.length > 0),
    stops: forwardStops
  });

  // 2. REVERSE Direction Record(s) — built when reverse timetables exist, returnTownsSi is defined, OR bidirectional route has no timetable data
  const hasAnyTimetable = (route.timetables || []).some((t) => t.times.length > 0);
  const shouldBuildReverse =
    reverseTimetables.length > 0 ||
    (route.returnTownsSi && route.returnTownsSi.length > 0) ||
    !hasAnyTimetable;

  if (shouldBuildReverse) {
    const reversedBase = resolveReturnBaseStops(route, forwardBaseStops, totalDist);

    // Separate reverse timetables that match the primary reversedBase span vs distinct reverse legs (e.g. 059 Galle -> Deniyaya)
    const primaryReverseTimetables: NonNullable<BusRouteRecord['timetables']> = [];
    const extraReverseLegs: NonNullable<BusRouteRecord['timetables']> = [];

    for (const tt of reverseTimetables) {
      if (tt.times.length >= 2) {
        const firstInRev = findStopIndexInOrdered(reversedBase, tt.times[0].stopName);
        const lastInRev = findStopIndexInOrdered(reversedBase, tt.times[tt.times.length - 1].stopName);
        const allTimesMatchRev = firstInRev !== -1 && lastInRev !== -1 && firstInRev < lastInRev;

        // Also check if an explicit returnTownsSi excluded downstream leg towns
        if (!allTimesMatchRev && route.returnTownsSi && route.returnTownsSi.length > 0) {
          extraReverseLegs.push(tt);
          continue;
        }
      }
      primaryReverseTimetables.push(tt);
    }

    const reverseStops: DirectionStopRecord[] = reversedBase.map((s, idx) => {
      const times = lookupStopTimes(s, primaryReverseTimetables);
      return {
        stop_sequence: idx + 1,
        stop_name: `${s.townSi} (${s.townEn})`,
        townSi: s.townSi,
        townEn: s.townEn,
        arrival_time: times.arrivalTime,
        departure_time: times.departureTime,
        distance_km_from_start: totalDist > 0 ? Math.round(s.distanceKmFromStart * 10) / 10 : 0,
        latitude: s.latitude,
        longitude: s.longitude
      };
    });

    const revFirst = reverseStops[0];
    const revLast = reverseStops[reverseStops.length - 1];

    directions.push({
      route_id: route.id,
      route_number: route.routeNumber,
      route_name: routeName,
      direction_id: `${route.id}_REV`,
      direction_type: 'REVERSE',
      direction_name: `${revFirst?.townEn || route.destinationEn} ➔ ${revLast?.townEn || route.originEn}`,
      origin: `${revFirst?.townSi || route.destinationSi} (${revFirst?.townEn || route.destinationEn})`,
      originSi: revFirst?.townSi || route.destinationSi,
      originEn: revFirst?.townEn || route.destinationEn,
      destination: `${revLast?.townSi || route.originSi} (${revLast?.townEn || route.originEn})`,
      destinationSi: revLast?.townSi || route.originSi,
      destinationEn: revLast?.townEn || route.originEn,
      service_type: route.serviceTypeEn || route.category,
      operating_days: primaryReverseTimetables[0]?.operatingDays || (primaryReverseTimetables.length > 0 ? 'Daily' : 'Schedule Varies'),
      has_timetable: primaryReverseTimetables.some((t) => t.times.length > 0),
      stops: reverseStops
    });

    // Emit extra REVERSE leg direction(s) for multi-leg timetables (e.g. 059 Galle ➔ Deniyaya)
    extraReverseLegs.forEach((legTt, legIdx) => {
      const firstFwdIdx = findStopIndexInOrdered(forwardBaseStops, legTt.times[0].stopName);
      const lastFwdIdx = findStopIndexInOrdered(
        forwardBaseStops,
        legTt.times[legTt.times.length - 1].stopName
      );

      let legBaseStops: ResolvedBaseStop[] = [];
      if (firstFwdIdx !== -1 && lastFwdIdx !== -1 && firstFwdIdx > lastFwdIdx) {
        const sliced = forwardBaseStops.slice(lastFwdIdx, firstFwdIdx + 1).reverse();
        const legOriginDist = sliced[0]?.distanceKmFromStart || 0;
        legBaseStops = sliced.map((s) => ({
          ...s,
          distanceKmFromStart: Math.max(0, Math.round((legOriginDist - s.distanceKmFromStart) * 10) / 10)
        }));
      } else {
        legBaseStops = legTt.times.map((t, idx) => {
          const parenMatch = t.stopName.match(/\(([^)]+)\)/);
          const enPart = parenMatch ? parenMatch[1].trim() : t.stopName.trim();
          const siPart = t.stopName.split('(')[0].trim();
          const found = findTown(siPart) || findTown(enPart);
          return {
            townSi: found ? found.nameSi : siPart,
            townEn: found ? found.nameEn : enPart,
            latitude: found ? found.lat : 7.0 + idx * 0.05,
            longitude: found ? found.lng : 80.0 + idx * 0.05,
            distanceKmFromStart: 0
          };
        });
      }

      if (legBaseStops.length >= 2) {
        const legStops: DirectionStopRecord[] = legBaseStops.map((s, idx) => {
          const times = lookupStopTimes(s, [legTt]);
          return {
            stop_sequence: idx + 1,
            stop_name: `${s.townSi} (${s.townEn})`,
            townSi: s.townSi,
            townEn: s.townEn,
            arrival_time: times.arrivalTime,
            departure_time: times.departureTime,
            distance_km_from_start: totalDist > 0 ? Math.round(s.distanceKmFromStart * 10) / 10 : 0,
            latitude: s.latitude,
            longitude: s.longitude
          };
        });
        const lFirst = legStops[0];
        const lLast = legStops[legStops.length - 1];
        directions.push({
          route_id: route.id,
          route_number: route.routeNumber,
          route_name: routeName,
          direction_id: `${route.id}_REV_LEG_${legIdx + 1}`,
          direction_type: 'REVERSE',
          direction_name: `${lFirst.townEn} ➔ ${lLast.townEn}`,
          origin: `${lFirst.townSi} (${lFirst.townEn})`,
          originSi: lFirst.townSi,
          originEn: lFirst.townEn,
          destination: `${lLast.townSi} (${lLast.townEn})`,
          destinationSi: lLast.townSi,
          destinationEn: lLast.townEn,
          service_type: route.serviceTypeEn || route.category,
          operating_days: legTt.operatingDays || 'Daily',
          has_timetable: legTt.times.length > 0,
          stops: legStops
        });
      }
    });
  }

  return directions;
}

