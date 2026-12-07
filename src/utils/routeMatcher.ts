import {
  BusRouteRecord,
  DirectionStopRecord,
  RouteDirectionRecord,
  RouteStopRecord
} from '../types/database';
import {
  buildDirectionRecordsForRoute,
  formatMinutesTo24h,
  matchesTown,
  normalizeTownName,
  parseDepartureTimeToMinutes,
  parseSingleTimeTokenToMinutes
} from './directionBuilder';
import { isStopWithinGeoLock, VerifiedGeoLocation } from './smartLocationVerifier';

export {
  normalizeTownName,
  matchesTown,
  parseDepartureTimeToMinutes,
  parseSingleTimeTokenToMinutes,
  formatMinutesTo24h
};

export interface MatchedStopInfo {
  townSi: string;
  townEn: string;
  stopOrder: number;
  distanceKmFromStart: number;
  departure_time: string | null;
  arrival_time: string | null;
}

export interface RouteMatchResult {
  route: BusRouteRecord;
  matchedDirection: RouteDirectionRecord;
  isDirectRoute: boolean;
  boardingStop: MatchedStopInfo;
  dropoffStop: MatchedStopInfo;
  segmentDistanceKm: number | null;
  boardingDepartureTime: string | null; // Strict DB departure time for boarding stop & direction; null if unavailable
  dropoffArrivalTime: string | null;
  earliestDepartureMinutes: number | null; // Minutes from midnight [0..1439] for chronological sorting
  stopsBetweenCount: number;
  matchedFromQuery: string;
  matchedToQuery: string;
}

export interface ChronologicalTripItem {
  id: string;
  departureMinutes: number;
  departure24h: string;
  rawTimeLabel: string;
  arrivalTimeLabel: string | null;
  tripLabel: string;
  operatingDays: string;
  matchResult: RouteMatchResult;
}

function toMatchedStopInfo(stop: DirectionStopRecord): MatchedStopInfo {
  return {
    townSi: stop.townSi,
    townEn: stop.townEn,
    stopOrder: stop.stop_sequence,
    distanceKmFromStart: stop.distance_km_from_start,
    departure_time: stop.departure_time,
    arrival_time: stop.arrival_time
  };
}

function isExactStopMatch(stopTownSi: string, stopTownEn: string, query: string): boolean {
  const qRaw = query.trim();
  if (!qRaw) return false;
  const qNorm = normalizeTownName(qRaw);
  const qCompact = qNorm.replace(/\s+/g, '');
  const siClean = stopTownSi.trim();
  const enNorm = normalizeTownName(stopTownEn);
  const enCompact = enNorm.replace(/\s+/g, '');
  return (
    siClean === qRaw ||
    siClean.replace(/[\s-]+/g, '') === qRaw.replace(/[\s-]+/g, '') ||
    (Boolean(enNorm) && (enNorm === qNorm || enCompact === qCompact))
  );
}

function splitTimetableStopName(stopName: string): { siPart: string; enPart: string } {
  const parenMatch = stopName.match(/\(([^)]+)\)/);
  const enPart = parenMatch ? parenMatch[1].trim() : stopName.trim();
  const siPart = stopName.split('(')[0].trim();
  return { siPart, enPart };
}

function findStopIndexInDirection(
  stops: DirectionStopRecord[],
  stopName: string
): number {
  const { siPart, enPart } = splitTimetableStopName(stopName);
  return stops.findIndex(
    (s) =>
      (enPart && matchesTown(s.townSi, s.townEn, enPart)) ||
      (siPart && matchesTown(s.townSi, s.townEn, siPart))
  );
}

/**
 * Checks whether a timetable entry belongs to the given ordered direction.
 */
function doesTimetableMatchDirection(
  tt: NonNullable<BusRouteRecord['timetables']>[number],
  dir: RouteDirectionRecord
): boolean {
  const orderedIndices: number[] = [];
  for (const t of tt.times) {
    const idx = findStopIndexInDirection(dir.stops, t.stopName);
    if (idx !== -1) orderedIndices.push(idx);
  }
  if (orderedIndices.length >= 2) {
    return orderedIndices[0] < orderedIndices[orderedIndices.length - 1];
  }

  const parts = tt.direction.split(/➔|->|→|↔/).map((p) => p.trim());
  if (parts.length >= 2) {
    const cleanFrom = parts[0].replace(/\([^)]*\)/g, '').trim();
    const cleanTo = parts[1].replace(/\([^)]*\)/g, '').trim();
    const fIdx = findStopIndexInDirection(dir.stops, cleanFrom);
    const tIdx = findStopIndexInDirection(dir.stops, cleanTo);
    if (fIdx !== -1 && tIdx !== -1) {
      return fIdx < tIdx;
    }
  }
  return false;
}

/**
 * Extracts individual scheduled departures sorted strictly from 00:00 to 23:59,
 * plus any matching routes whose boarding stop has no recorded departure time.
 */
export function buildChronologicalSchedule(
  results: RouteMatchResult[]
): {
  scheduledTrips: ChronologicalTripItem[];
  unscheduledResults: RouteMatchResult[];
} {
  const scheduledTrips: ChronologicalTripItem[] = [];
  const unscheduledResults: RouteMatchResult[] = [];
  const seenKeys = new Set<string>();

  for (const res of results) {
    const timetables = res.route.timetables || [];
    let foundTripForResult = false;

    for (let ttIdx = 0; ttIdx < timetables.length; ttIdx++) {
      const tt = timetables[ttIdx];
      if (!doesTimetableMatchDirection(tt, res.matchedDirection)) continue;

      // Find boarding stop & optional dropoff stop inside this timetable's times
      let bTimeIdx = -1;
      let dTimeIdx = -1;
      for (let i = 0; i < tt.times.length; i++) {
        const { siPart, enPart } = splitTimetableStopName(tt.times[i].stopName);
        if (
          bTimeIdx === -1 &&
          (matchesTown(res.boardingStop.townSi, res.boardingStop.townEn, enPart) ||
            matchesTown(res.boardingStop.townSi, res.boardingStop.townEn, siPart))
        ) {
          bTimeIdx = i;
        }
        if (
          matchesTown(res.dropoffStop.townSi, res.dropoffStop.townEn, enPart) ||
          matchesTown(res.dropoffStop.townSi, res.dropoffStop.townEn, siPart)
        ) {
          dTimeIdx = i;
        }
      }

      if (bTimeIdx === -1) continue;
      if (dTimeIdx !== -1 && bTimeIdx >= dTimeIdx) continue;

      const boardingEntry = tt.times[bTimeIdx];
      // Do not treat an arrival-only destination timestamp as a boarding departure time
      if (boardingEntry.timeType === 'ARRIVAL') continue;

      const rawCell = boardingEntry.time;
      const dropoffEntry = dTimeIdx !== -1 ? tt.times[dTimeIdx] : null;
      const arrCell =
        dropoffEntry && (!dropoffEntry.timeType || dropoffEntry.timeType === 'ARRIVAL')
          ? dropoffEntry.time
          : null;

      // Split multi-time cells unless it's an Arr/Dep pair for a single departure
      const timeTokens =
        /\(arr\)/i.test(rawCell) || /\(dep\)/i.test(rawCell)
          ? [rawCell]
          : rawCell.split(/\s*[\/,]\s*/).map((s) => s.trim()).filter(Boolean);

      for (const token of timeTokens) {
        const mins = parseSingleTimeTokenToMinutes(token);
        if (mins === null) continue;

        const dedupeKey = `${res.route.id}|${res.matchedDirection.direction_id}|${mins}`;
        if (seenKeys.has(dedupeKey)) {
          foundTripForResult = true;
          continue;
        }
        seenKeys.add(dedupeKey);
        foundTripForResult = true;

        scheduledTrips.push({
          id: `${res.route.id}_${res.matchedDirection.direction_id}_${mins}_${ttIdx}`,
          departureMinutes: mins,
          departure24h: formatMinutesTo24h(mins),
          rawTimeLabel: token,
          arrivalTimeLabel: arrCell,
          tripLabel: tt.direction,
          operatingDays: tt.operatingDays || res.matchedDirection.operating_days || 'Daily',
          matchResult: res
        });
      }
    }

    // Fallback if boardingDepartureTime exists on the stop even without explicit tt match
    if (!foundTripForResult && res.boardingDepartureTime) {
      const raw = res.boardingDepartureTime;
      const tokens =
        /\(arr\)/i.test(raw) || /\(dep\)/i.test(raw)
          ? [raw]
          : raw.split(/\s*[\/,]\s*/).map((s) => s.trim()).filter(Boolean);

      for (let idx = 0; idx < tokens.length; idx++) {
        const mins = parseSingleTimeTokenToMinutes(tokens[idx]);
        if (mins === null) continue;
        const dedupeKey = `${res.route.id}|${res.matchedDirection.direction_id}|${mins}`;
        if (seenKeys.has(dedupeKey)) {
          foundTripForResult = true;
          continue;
        }
        seenKeys.add(dedupeKey);
        foundTripForResult = true;

        scheduledTrips.push({
          id: `${res.route.id}_${res.matchedDirection.direction_id}_${mins}_fb_${idx}`,
          departureMinutes: mins,
          departure24h: formatMinutesTo24h(mins),
          rawTimeLabel: tokens[idx],
          arrivalTimeLabel: res.dropoffArrivalTime,
          tripLabel: res.matchedDirection.direction_name,
          operatingDays: res.matchedDirection.operating_days || 'Daily',
          matchResult: res
        });
      }
    }

    if (!foundTripForResult) {
      unscheduledResults.push(res);
    }
  }

  scheduledTrips.sort(
    (a, b) =>
      a.departureMinutes - b.departureMinutes ||
      a.matchResult.route.routeNumber.localeCompare(b.matchResult.route.routeNumber)
  );

  return { scheduledTrips, unscheduledResults };
}

/**
 * Intelligent Bidirectional & Intermediate-Stop Route Matching Engine
 *
 * Searches both independent FORWARD and REVERSE direction records for every bus route.
 * Validates strict ordered stop sequence:
 *   - If FROM index < TO index  => VALID JOURNEY in that direction
 *   - If FROM index > TO index  => INVALID JOURNEY in that direction (rejected)
 */
export function findMatchingRoutes(
  routes: BusRouteRecord[],
  allStops: RouteStopRecord[],
  options: {
    fromQuery?: string;
    toQuery?: string;
    routeNumberQuery?: string;
    category?: string;
    sortBy?: 'departure' | 'route' | 'distance' | 'stops' | 'record';
    originGeoLock?: VerifiedGeoLocation | null;
    destGeoLock?: VerifiedGeoLocation | null;
  }
): RouteMatchResult[] {
  const {
    fromQuery = '',
    toQuery = '',
    routeNumberQuery = '',
    category = 'ALL',
    sortBy = 'departure',
    originGeoLock = null,
    destGeoLock = null
  } = options;

  const hasFrom = Boolean(fromQuery.trim());
  const hasTo = Boolean(toQuery.trim());
  const hasRouteNo = Boolean(routeNumberQuery.trim());

  const results: RouteMatchResult[] = [];
  const seenDirectionKeys = new Set<string>();

  const stopsByRouteId = new Map<string, RouteStopRecord[]>();
  for (const s of allStops) {
    const arr = stopsByRouteId.get(s.routeId);
    if (arr) arr.push(s);
    else stopsByRouteId.set(s.routeId, [s]);
  }

  const normalizeRouteNumStr = (val: string) =>
    val.toLowerCase().trim().replace(/\s+/g, '').replace(/^0+(?=\d)/, '');

  const getRouteMatchRank = (route: BusRouteRecord, rawQuery: string): number => {
    const qRaw = rawQuery.toLowerCase().trim();
    if (!qRaw) return 0;
    if (qRaw.startsWith('#')) {
      const recQ = qRaw.slice(1).replace(/^0+(?=\d)/, '');
      const recNorm = route.recordNumber.toLowerCase().replace(/^0+(?=\d)/, '');
      return recNorm === recQ ? 3 : -1;
    }
    if (qRaw.startsWith('lbg-')) {
      return (route.lbgId || '').toLowerCase() === qRaw ? 3 : -1;
    }

    const rNoLower = route.routeNumber.toLowerCase().trim();
    const qNorm = normalizeRouteNumStr(qRaw);
    const rNorm = normalizeRouteNumStr(rNoLower);
    if (rNoLower === qRaw || rNorm === qNorm) return 3;

    const tokens = rNoLower
      .split(/[\/,&|+]+/)
      .map((t) => normalizeRouteNumStr(t))
      .filter(Boolean);
    if (tokens.some((tok) => tok === qNorm)) return 2;

    if (
      tokens.some((tok) => {
        const basePart = tok.split(/[-]/)[0];
        const tailPart = tok.split(/[-]/).pop() || '';
        return basePart === qNorm || normalizeRouteNumStr(tailPart) === qNorm;
      })
    ) {
      return 1;
    }

    if (qRaw.length >= 2 && rNoLower.includes(qRaw)) return 0;
    return -1;
  };

  for (const route of routes) {
    // 1. Category filter
    if (category !== 'ALL' && route.category !== category) {
      continue;
    }

    // 2. Route number filter (strictly matches routeNumber tokens, or #record / LBG-xxx when explicitly prefixed)
    if (hasRouteNo && getRouteMatchRank(route, routeNumberQuery) < 0) {
      continue;
    }

    // Always build fresh directions if route.directionRecords is missing or stale vs route stops
    const routeStopCount = (stopsByRouteId.get(route.id) || []).length;
    const firstDirStopsCount = route.directionRecords?.[0]?.stops?.length || 0;
    const needsRebuild =
      !route.directionRecords ||
      route.directionRecords.length === 0 ||
      (routeStopCount >= 2 && firstDirStopsCount !== routeStopCount);
    const directions = needsRebuild
      ? buildDirectionRecordsForRoute(route, allStops)
      : route.directionRecords!;

    // Browse mode (no From & no To): display primary FORWARD record once per route
    if (!hasFrom && !hasTo) {
      const primaryDir = directions[0];
      if (!primaryDir || primaryDir.stops.length === 0) continue;
      const key = `${route.id}|${primaryDir.direction_id}`;
      if (seenDirectionKeys.has(key)) continue;
      seenDirectionKeys.add(key);

      const firstStop = primaryDir.stops[0];
      const lastStop = primaryDir.stops[primaryDir.stops.length - 1];

      results.push({
        route,
        matchedDirection: primaryDir,
        isDirectRoute: true,
        boardingStop: toMatchedStopInfo(firstStop),
        dropoffStop: toMatchedStopInfo(lastStop),
        segmentDistanceKm: route.distanceKm,
        boardingDepartureTime: firstStop.departure_time,
        dropoffArrivalTime: lastStop.arrival_time,
        earliestDepartureMinutes: parseDepartureTimeToMinutes(firstStop.departure_time),
        stopsBetweenCount: Math.max(0, primaryDir.stops.length - 2),
        matchedFromQuery: '',
        matchedToQuery: ''
      });
      continue;
    }

    // Search each direction record (FORWARD and actual REVERSE) independently
    for (const dir of directions) {
      const orderedStops = dir.stops;
      const totalStops = orderedStops.length;
      if (totalStops < 2) continue;

      const dedupeKey = `${route.id}|${dir.direction_id}`;
      if (seenDirectionKeys.has(dedupeKey)) continue;

      // Case A: Both FROM and TO provided (prefer exact stop matches over prefix hits like Jaffna Junction)
      if (hasFrom && hasTo) {
        let matchedFromIdx = -1;
        let matchedToIdx = -1;
        let bestPairScore = -1;

        for (let i = 0; i < totalStops - 1; i++) {
          const sFrom = orderedStops[i];
          if (!matchesTown(sFrom.townSi, sFrom.townEn, fromQuery)) continue;
          if (!isStopWithinGeoLock(sFrom.latitude, sFrom.longitude, sFrom.townSi, sFrom.townEn, originGeoLock)) {
            continue;
          }
          const fromExact = isExactStopMatch(sFrom.townSi, sFrom.townEn, fromQuery) ? 2 : 0;

          // Scan forward along remaining stops to enforce strictly FROM index < TO index
          for (let j = i + 1; j < totalStops; j++) {
            const sTo = orderedStops[j];
            if (!matchesTown(sTo.townSi, sTo.townEn, toQuery)) continue;
            if (!isStopWithinGeoLock(sTo.latitude, sTo.longitude, sTo.townSi, sTo.townEn, destGeoLock)) {
              continue;
            }
            const toExact = isExactStopMatch(sTo.townSi, sTo.townEn, toQuery) ? 2 : 0;
            const pairScore = fromExact + toExact;
            if (pairScore > bestPairScore) {
              bestPairScore = pairScore;
              matchedFromIdx = i;
              matchedToIdx = j;
            }
            if (pairScore === 4) break;
          }
          if (bestPairScore === 4) break;
        }

        if (matchedFromIdx === -1 || matchedToIdx === -1) {
          continue; // Either missing or wrong direction (fromIndex > toIndex)
        }

        seenDirectionKeys.add(dedupeKey);
        const boarding = orderedStops[matchedFromIdx];
        const dropoff = orderedStops[matchedToIdx];
        const isDirect = matchedFromIdx === 0 && matchedToIdx === totalStops - 1;
        const segmentDist =
          route.distanceKm !== null && route.distanceKm !== undefined
            ? Math.max(
                0,
                Math.round((dropoff.distance_km_from_start - boarding.distance_km_from_start) * 10) / 10
              )
            : null;

        results.push({
          route,
          matchedDirection: dir,
          isDirectRoute: isDirect,
          boardingStop: toMatchedStopInfo(boarding),
          dropoffStop: toMatchedStopInfo(dropoff),
          segmentDistanceKm: segmentDist,
          boardingDepartureTime: boarding.departure_time,
          dropoffArrivalTime: dropoff.arrival_time,
          earliestDepartureMinutes: parseDepartureTimeToMinutes(boarding.departure_time),
          stopsBetweenCount: matchedToIdx - matchedFromIdx - 1,
          matchedFromQuery: fromQuery,
          matchedToQuery: toQuery
        });
      }
      // Case B: Only FROM provided
      else if (hasFrom && !hasTo) {
        let matchedFromIdx = -1;
        for (let i = 0; i < totalStops - 1; i++) {
          const sFrom = orderedStops[i];
          if (
            matchesTown(sFrom.townSi, sFrom.townEn, fromQuery) &&
            isStopWithinGeoLock(sFrom.latitude, sFrom.longitude, sFrom.townSi, sFrom.townEn, originGeoLock)
          ) {
            if (
              matchedFromIdx === -1 ||
              isExactStopMatch(sFrom.townSi, sFrom.townEn, fromQuery)
            ) {
              matchedFromIdx = i;
              if (isExactStopMatch(sFrom.townSi, sFrom.townEn, fromQuery)) break;
            }
          }
        }

        if (matchedFromIdx === -1) continue;

        seenDirectionKeys.add(dedupeKey);
        const boarding = orderedStops[matchedFromIdx];
        const dropoff = orderedStops[totalStops - 1];
        const isDirect = matchedFromIdx === 0;
        const segmentDist =
          route.distanceKm !== null && route.distanceKm !== undefined
            ? Math.max(
                0,
                Math.round((dropoff.distance_km_from_start - boarding.distance_km_from_start) * 10) / 10
              )
            : null;

        results.push({
          route,
          matchedDirection: dir,
          isDirectRoute: isDirect,
          boardingStop: toMatchedStopInfo(boarding),
          dropoffStop: toMatchedStopInfo(dropoff),
          segmentDistanceKm: segmentDist,
          boardingDepartureTime: boarding.departure_time,
          dropoffArrivalTime: dropoff.arrival_time,
          earliestDepartureMinutes: parseDepartureTimeToMinutes(boarding.departure_time),
          stopsBetweenCount: Math.max(0, totalStops - 1 - matchedFromIdx - 1),
          matchedFromQuery: fromQuery,
          matchedToQuery: ''
        });
      }
      // Case C: Only TO provided
      else if (!hasFrom && hasTo) {
        let matchedToIdx = -1;
        for (let j = 1; j < totalStops; j++) {
          const sTo = orderedStops[j];
          if (
            matchesTown(sTo.townSi, sTo.townEn, toQuery) &&
            isStopWithinGeoLock(sTo.latitude, sTo.longitude, sTo.townSi, sTo.townEn, destGeoLock)
          ) {
            if (
              matchedToIdx === -1 ||
              isExactStopMatch(sTo.townSi, sTo.townEn, toQuery)
            ) {
              matchedToIdx = j;
              if (isExactStopMatch(sTo.townSi, sTo.townEn, toQuery)) break;
            }
          }
        }

        if (matchedToIdx === -1) continue;

        seenDirectionKeys.add(dedupeKey);
        const boarding = orderedStops[0];
        const dropoff = orderedStops[matchedToIdx];
        const isDirect = matchedToIdx === totalStops - 1;
        const segmentDist =
          route.distanceKm !== null && route.distanceKm !== undefined
            ? Math.max(
                0,
                Math.round((dropoff.distance_km_from_start - boarding.distance_km_from_start) * 10) / 10
              )
            : null;

        results.push({
          route,
          matchedDirection: dir,
          isDirectRoute: isDirect,
          boardingStop: toMatchedStopInfo(boarding),
          dropoffStop: toMatchedStopInfo(dropoff),
          segmentDistanceKm: segmentDist,
          boardingDepartureTime: boarding.departure_time,
          dropoffArrivalTime: dropoff.arrival_time,
          earliestDepartureMinutes: parseDepartureTimeToMinutes(boarding.departure_time),
          stopsBetweenCount: Math.max(0, matchedToIdx - 1),
          matchedFromQuery: '',
          matchedToQuery: toQuery
        });
      }
    }
  }

  // Sort strictly chronologically by default (00:00 -> 23:59, unscheduled at the end)
  return results.sort((a, b) => {
    if (hasRouteNo) {
      const rankDiff =
        getRouteMatchRank(b.route, routeNumberQuery) -
        getRouteMatchRank(a.route, routeNumberQuery);
      if (rankDiff !== 0) return rankDiff;
    }

    if (sortBy === 'departure') {
      const tA = a.earliestDepartureMinutes;
      const tB = b.earliestDepartureMinutes;
      if (tA !== null && tB !== null && tA !== tB) return tA - tB;
      if (tA !== null && tB === null) return -1;
      if (tA === null && tB !== null) return 1;
      if (hasFrom && hasTo && a.isDirectRoute !== b.isDirectRoute) {
        return a.isDirectRoute ? -1 : 1;
      }
      return a.route.routeNumber.localeCompare(b.route.routeNumber);
    }

    if (hasFrom && hasTo) {
      if (a.isDirectRoute && !b.isDirectRoute) return -1;
      if (!a.isDirectRoute && b.isDirectRoute) return 1;
    }

    if (sortBy === 'route') return a.route.routeNumber.localeCompare(b.route.routeNumber);
    if (sortBy === 'distance') {
      const distA = a.segmentDistanceKm ?? a.route.distanceKm ?? 0;
      const distB = b.segmentDistanceKm ?? b.route.distanceKm ?? 0;
      return distB - distA;
    }
    if (sortBy === 'stops') return b.route.stopsCount - a.route.stopsCount;
    return a.route.recordNumber.localeCompare(b.route.recordNumber);
  });
}
