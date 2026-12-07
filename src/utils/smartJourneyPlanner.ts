import { Language } from '../types/bus';
import { BusRouteRecord, RouteDirectionRecord, RouteStopRecord } from '../types/database';
import {
  buildDirectionRecordsForRoute,
  formatMinutesTo24h,
  matchesTown,
  parseSingleTimeTokenToMinutes
} from './directionBuilder';
import { findMatchingRoutes, RouteMatchResult } from './routeMatcher';
import { findTransferOptions, TransferItinerary } from './transferFinder';
import { formatCleanBusTitle } from './timetableDisplay';
import { VerifiedGeoLocation } from './smartLocationVerifier';
import {
  findCombinedUrbanNormalJourneys,
  HybridJourneyCandidate
} from './urbanConnector';

export interface PlannedLegDetail {
  legIndex: number;
  route: BusRouteRecord;
  direction: RouteDirectionRecord;
  routeNumber: string;
  busTitle: string;
  boardingTownSi: string;
  boardingTownEn: string;
  dropoffTownSi: string;
  dropoffTownEn: string;
  departureTime24h: string | null;
  isDepartureEstimated: boolean;
  arrivalTime24h: string | null;
  isArrivalEstimated: boolean;
  legDurationMinutes: number | null;
  isDurationEstimated: boolean;
  segmentDistanceKm: number | null;
  isDistanceEstimated: boolean;
  intermediateStops: { townSi: string; townEn: string }[];
  hasHighFrequencyNote: boolean;
  availableDeparturesCount: number;
  legServiceType?: 'NORMAL_BUS' | 'COLOMBO_URBAN';
  urbanRouteId?: string;
  targetInstitutionId?: string;
  targetInstitutionNameSi?: string;
  targetInstitutionNameEn?: string;
}

export interface PlannedTransferStep {
  transferIndex: number;
  hubTownSi: string;
  hubTownEn: string;
  firstBusArrivalTime24h: string | null;
  isFirstBusArrivalEstimated: boolean;
  nextBusDepartureTime24h: string | null;
  isNextBusDepartureEstimated: boolean;
  waitingMinutes: number | null;
  isWaitingEstimated: boolean;
  easeLevel: 'HIGH' | 'MODERATE' | 'LIMITED';
  easeTextSi: string;
  easeTextEn: string;
  hubRoutesCount: number;
  transferWalkNoteSi?: string;
  transferWalkNoteEn?: string;
}

export interface PlannedJourneyOption {
  id: string;
  rank: number; // 1 = Best Option, 2 = Option 02, 3 = Option 03
  transfersCount: number;
  legs: PlannedLegDetail[];
  transfers: PlannedTransferStep[];
  pathTowns: { townSi: string; townEn: string; isTransfer: boolean }[];
  totalTransitMinutes: number | null;
  totalWaitingMinutes: number | null;
  totalJourneyMinutes: number | null;
  isTotalTimeEstimated: boolean;
  totalDistanceKm: number | null;
  isTotalDistanceEstimated: boolean;
  hasAnyVerifiedSchedule: boolean;
  score: number;
}

export interface SmartJourneyPlan {
  originQuery: string;
  destinationQuery: string;
  hasDirectBus: boolean;
  bestOption: PlannedJourneyOption | null;
  alternativeOptions: PlannedJourneyOption[];
  extraOptions: PlannedJourneyOption[];
  finalRecommendationSi: string;
  finalRecommendationEn: string;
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

function isRealCoord(lat: number, lng: number): boolean {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  if (Math.abs(lat - 7.0) < 0.001 && Math.abs(lng - 80.0) < 0.001) return false;
  return lat >= 5.5 && lat <= 10.2 && lng >= 79.2 && lng <= 82.2;
}

function parseHoursFromTravelTimeText(text?: string | null): number | null {
  if (!text) return null;
  const trimmed = text.trim();
  if (!trimmed || trimmed === 'දත්ත නොමැත' || /not\s*available/i.test(trimmed)) return null;

  let hours = 0;
  let minutes = 0;
  const siHour = trimmed.match(/පැය\s*(\d+(?:\.\d+)?)/);
  const siMin = trimmed.match(/විනාඩි\s*(\d+)/);
  if (siHour) hours += parseFloat(siHour[1]);
  if (siMin) minutes += parseInt(siMin[1], 10);

  if (!siHour && !siMin) {
    const enHour = trimmed.match(/(\d+(?:\.\d+)?)\s*(?:h|hr|hrs|hour|hours)\b/i);
    const enMin = trimmed.match(/(\d+)\s*(?:m|min|mins|minute|minutes)\b/i);
    if (enHour) hours += parseFloat(enHour[1]);
    if (enMin) minutes += parseInt(enMin[1], 10);
  }

  const totalHours = hours + minutes / 60;
  return totalHours > 0 ? totalHours : null;
}

function getCategoryAverageSpeedKmh(route: BusRouteRecord): number {
  const num = route.routeNumber.toUpperCase();
  const svc = `${route.serviceTypeSi || ''} ${route.serviceTypeEn || ''}`.toLowerCase();
  if (/^EX|\bEX\d|\bE0?\d|EXPRESSWAY|HIGHWAY/i.test(num) || /expressway|highway|අධිවේගී/.test(svc)) {
    return 62;
  }
  if (route.category === 'Super Luxury') return 50;
  if (route.category === 'Luxury A/C') return 44;
  if (route.category === 'Semi-Luxury') return 40;
  return 34;
}

function splitTimetableStopName(stopName: string): { siPart: string; enPart: string } {
  const parenMatch = stopName.match(/\(([^)]+)\)/);
  const enPart = parenMatch ? parenMatch[1].trim() : stopName.trim();
  const siPart = stopName.split('(')[0].trim();
  return { siPart, enPart };
}

function stopMatchesTimetableLabel(
  townSi: string,
  townEn: string,
  stopName: string
): boolean {
  const { siPart, enPart } = splitTimetableStopName(stopName);
  return Boolean(
    (enPart && matchesTown(townSi, townEn, enPart)) ||
      (siPart && matchesTown(townSi, townEn, siPart))
  );
}

interface ExtractedTripTiming {
  depMin: number;
  arrMin: number | null;
  isArrExact: boolean;
}

function extractTimingsForSegment(
  route: BusRouteRecord,
  direction: RouteDirectionRecord,
  boardingTownSi: string,
  boardingTownEn: string,
  dropoffTownSi: string,
  dropoffTownEn: string,
  fallbackDepRaw: string | null
): {
  trips: ExtractedTripTiming[];
  hasHighFrequencyNote: boolean;
} {
  const trips: ExtractedTripTiming[] = [];
  const seenDep = new Set<number>();
  let hasHighFrequencyNote = false;

  const timetables = route.timetables || [];

  for (const tt of timetables) {
    // Check direction compatibility via stops or header string
    const dirIndices: number[] = [];
    for (const t of tt.times) {
      const idx = direction.stops.findIndex((s) =>
        stopMatchesTimetableLabel(s.townSi, s.townEn, t.stopName)
      );
      if (idx !== -1) dirIndices.push(idx);
    }

    let matchesDir = false;
    if (dirIndices.length >= 2) {
      matchesDir = dirIndices[0] < dirIndices[dirIndices.length - 1];
    } else {
      const parts = tt.direction.split(/➔|->|→/).map((p) => p.trim());
      if (parts.length >= 2) {
        const fIdx = direction.stops.findIndex((s) =>
          stopMatchesTimetableLabel(s.townSi, s.townEn, parts[0])
        );
        const tIdx = direction.stops.findIndex((s) =>
          stopMatchesTimetableLabel(s.townSi, s.townEn, parts[1])
        );
        if (fIdx !== -1 && tIdx !== -1) {
          matchesDir = fIdx < tIdx;
        }
      }
    }

    if (!matchesDir) continue;

    if (
      /every\s*\d+|min|මිනිත්තු|විනාඩි|සෑම/i.test(tt.operatingDays || '') ||
      tt.times.some((t) => /every|සෑම/i.test(t.time || ''))
    ) {
      hasHighFrequencyNote = true;
    }

    let bIdx = -1;
    let dIdx = -1;
    for (let i = 0; i < tt.times.length; i++) {
      if (
        bIdx === -1 &&
        stopMatchesTimetableLabel(boardingTownSi, boardingTownEn, tt.times[i].stopName)
      ) {
        bIdx = i;
      }
      if (stopMatchesTimetableLabel(dropoffTownSi, dropoffTownEn, tt.times[i].stopName)) {
        dIdx = i;
      }
    }

    if (bIdx === -1) continue;
    if (dIdx !== -1 && bIdx >= dIdx) continue;

    const bEntry = tt.times[bIdx];
    if (bEntry.timeType === 'ARRIVAL') continue;

    const dEntry = dIdx !== -1 ? tt.times[dIdx] : null;
    const isPairedSingleTrip =
      Boolean(dEntry && (!dEntry.timeType || dEntry.timeType === 'ARRIVAL')) &&
      !/\//.test(bEntry.time) &&
      !/\//.test(dEntry?.time || '');

    const arrTokenSingle =
      isPairedSingleTrip && dEntry ? parseSingleTimeTokenToMinutes(dEntry.time) : null;

    const tokens =
      /\(arr\)|\(dep\)/i.test(bEntry.time)
        ? [bEntry.time]
        : bEntry.time.split(/\s*\/\s*|\s*,\s*/).map((s) => s.trim()).filter(Boolean);

    for (const token of tokens) {
      const mins = parseSingleTimeTokenToMinutes(token);
      if (mins === null || seenDep.has(mins)) continue;
      seenDep.add(mins);
      trips.push({
        depMin: mins,
        arrMin: arrTokenSingle,
        isArrExact: arrTokenSingle !== null
      });
    }
  }

  // Fallback to stop's compiled departure_time string
  if (trips.length === 0 && fallbackDepRaw) {
    if (/every|සෑම/i.test(fallbackDepRaw)) {
      hasHighFrequencyNote = true;
    }
    const tokens =
      /\(arr\)|\(dep\)/i.test(fallbackDepRaw)
        ? [fallbackDepRaw]
        : fallbackDepRaw.split(/\s*\/\s*|\s*,\s*/).map((s) => s.trim()).filter(Boolean);
    for (const token of tokens) {
      const mins = parseSingleTimeTokenToMinutes(token);
      if (mins === null || seenDep.has(mins)) continue;
      seenDep.add(mins);
      trips.push({ depMin: mins, arrMin: null, isArrExact: false });
    }
  }

  trips.sort((a, b) => a.depMin - b.depMin);
  return { trips, hasHighFrequencyNote };
}

function estimateSegmentDistanceAndMinutes(
  route: BusRouteRecord,
  knownSegmentDistanceKm: number | null,
  fromLat: number,
  fromLng: number,
  toLat: number,
  toLng: number,
  exactMinutes: number | null
): {
  distanceKm: number | null;
  isDistanceEstimated: boolean;
  durationMinutes: number | null;
  isDurationEstimated: boolean;
} {
  // Only report verified DB distance (never approximate/estimate km)
  const distanceKm =
    knownSegmentDistanceKm !== null && knownSegmentDistanceKm > 0 ? knownSegmentDistanceKm : null;
  const isDistanceEstimated = false;

  // Internal road estimate used strictly for travel-time estimation when exact duration is absent
  let internalDistanceForTimeKm = distanceKm;
  if (internalDistanceForTimeKm === null && isRealCoord(fromLat, fromLng) && isRealCoord(toLat, toLng)) {
    const rawHav = haversineKm(fromLat, fromLng, toLat, toLng);
    if (rawHav > 0.5) {
      internalDistanceForTimeKm = Math.round(rawHav * 1.28 * 10) / 10;
    }
  }

  if (exactMinutes !== null && exactMinutes > 0) {
    return {
      distanceKm,
      isDistanceEstimated,
      durationMinutes: exactMinutes,
      isDurationEstimated: false
    };
  }

  // Try scaling from official DB route duration & official DB distance
  const routeHours =
    route.travelTimeHoursEstimated && route.travelTimeHoursEstimated > 0
      ? route.travelTimeHoursEstimated
      : parseHoursFromTravelTimeText(route.travelTimeText);

  if (
    routeHours !== null &&
    routeHours > 0 &&
    route.distanceKm &&
    route.distanceKm > 0 &&
    internalDistanceForTimeKm !== null &&
    internalDistanceForTimeKm > 0
  ) {
    const ratio = Math.min(1, internalDistanceForTimeKm / route.distanceKm);
    const scaled = Math.max(10, Math.round(ratio * routeHours * 60));
    return {
      distanceKm,
      isDistanceEstimated,
      durationMinutes: scaled,
      isDurationEstimated: true
    };
  }

  // Fallback category speed estimate based on real segment distance
  if (internalDistanceForTimeKm !== null && internalDistanceForTimeKm > 0) {
    const speedKmh = getCategoryAverageSpeedKmh(route);
    const estMins = Math.max(10, Math.round((internalDistanceForTimeKm / speedKmh) * 60));
    return {
      distanceKm,
      isDistanceEstimated,
      durationMinutes: estMins,
      isDurationEstimated: true
    };
  }

  return {
    distanceKm,
    isDistanceEstimated,
    durationMinutes: routeHours !== null ? Math.round(routeHours * 60) : null,
    isDurationEstimated: true
  };
}

function countHubServices(
  routes: BusRouteRecord[],
  allStops: RouteStopRecord[],
  hubTownSi: string,
  hubTownEn: string
): number {
  let count = 0;
  for (const r of routes) {
    const dirs =
      r.directionRecords && r.directionRecords.length > 0
        ? r.directionRecords
        : buildDirectionRecordsForRoute(r, allStops);
    if (
      dirs[0]?.stops.some((s) => matchesTown(s.townSi, s.townEn, hubTownEn) || matchesTown(s.townSi, s.townEn, hubTownSi))
    ) {
      count++;
    }
  }
  return count;
}

function classifyTransferEase(
  hubRoutesCount: number,
  nextLegTripsCount: number,
  nextLegHighFreq: boolean
): {
  easeLevel: 'HIGH' | 'MODERATE' | 'LIMITED';
  easeTextSi: string;
  easeTextEn: string;
} {
  if (nextLegHighFreq || nextLegTripsCount >= 6 || hubRoutesCount >= 12) {
    return {
      easeLevel: 'HIGH',
      easeTextSi: `ඉහළ පහසුව (ප්‍රධාන හුවමාරු නගරයකි — බස් සේවා ${hubRoutesCount}+ ක් හරහා ගමන් කරයි)`,
      easeTextEn: `High availability (Major hub served by ${hubRoutesCount}+ routes)`
    };
  }
  if (nextLegTripsCount >= 2 || hubRoutesCount >= 4) {
    return {
      easeLevel: 'MODERATE',
      easeTextSi: `සාමාන්‍ය පහසුව (නියමිත වේලාවන් අනුව පහසුවෙන් මාරු විය හැක)`,
      easeTextEn: `Moderate ease (Scheduled connecting departures available)`
    };
  }
  return {
    easeLevel: 'LIMITED',
    easeTextSi: `වේලාවන් පරීක්ෂා කරන්න (සීමිත බස් වාර ගණනක් පමණි)`,
    easeTextEn: `Check timetable carefully (Limited daily departures)`
  };
}

export function formatDurationCompact(totalMinutes: number | null, language: Language): string {
  if (totalMinutes === null) {
    return language === 'si' ? 'නිශ්චිත නැත' : 'Not available';
  }
  const hrs = Math.floor(totalMinutes / 60);
  const mins = Math.round(totalMinutes % 60);
  if (language === 'si') {
    if (hrs > 0 && mins > 0) return `පැය ${hrs} විනාඩි ${mins}`;
    if (hrs > 0) return `පැය ${hrs}`;
    return `විනාඩි ${mins}`;
  }
  if (hrs > 0 && mins > 0) return `${hrs}h ${mins}m`;
  if (hrs > 0) return `${hrs}h`;
  return `${mins}m`;
}

function buildDirectJourneyOption(
  match: RouteMatchResult,
  allStops: RouteStopRecord[]
): PlannedJourneyOption {
  const dir = match.matchedDirection;
  const stops = dir.stops;
  const bIdx = stops.findIndex((s) => s.stop_sequence === match.boardingStop.stopOrder);
  const dIdx = stops.findIndex((s) => s.stop_sequence === match.dropoffStop.stopOrder);
  const safeB = bIdx >= 0 ? stops[bIdx] : stops[0];
  const safeD = dIdx >= 0 ? stops[dIdx] : stops[stops.length - 1];

  const interStops =
    bIdx >= 0 && dIdx > bIdx
      ? stops.slice(bIdx + 1, dIdx).map((s) => ({ townSi: s.townSi, townEn: s.townEn }))
      : [];

  const { trips, hasHighFrequencyNote } = extractTimingsForSegment(
    match.route,
    dir,
    safeB.townSi,
    safeB.townEn,
    safeD.townSi,
    safeD.townEn,
    match.boardingDepartureTime
  );

  // Pick best trip (prefer earliest daytime departure >= 05:00 if multiple exist, or earliest)
  const chosenTrip =
    trips.find((t) => t.depMin >= 300) || (trips.length > 0 ? trips[0] : null);

  let exactDurationMins: number | null = null;
  if (chosenTrip && chosenTrip.arrMin !== null) {
    let diff = chosenTrip.arrMin - chosenTrip.depMin;
    if (diff <= 0) diff += 1440;
    if (diff > 0 && diff <= 1200) exactDurationMins = diff;
  }

  const est = estimateSegmentDistanceAndMinutes(
    match.route,
    match.segmentDistanceKm,
    safeB.latitude,
    safeB.longitude,
    safeD.latitude,
    safeD.longitude,
    exactDurationMins
  );

  const dep24h = chosenTrip ? formatMinutesTo24h(chosenTrip.depMin) : null;
  let arr24h: string | null = null;
  let isArrEstimated = false;
  if (chosenTrip) {
    if (chosenTrip.arrMin !== null) {
      arr24h = formatMinutesTo24h(chosenTrip.arrMin);
      isArrEstimated = false;
    } else if (est.durationMinutes !== null) {
      arr24h = formatMinutesTo24h((chosenTrip.depMin + est.durationMinutes) % 1440);
      isArrEstimated = true;
    }
  } else if (match.dropoffArrivalTime) {
    const parsedArr = parseSingleTimeTokenToMinutes(match.dropoffArrivalTime);
    if (parsedArr !== null) {
      arr24h = formatMinutesTo24h(parsedArr);
      isArrEstimated = false;
    }
  }

  const leg: PlannedLegDetail = {
    legIndex: 0,
    route: match.route,
    direction: dir,
    routeNumber: match.route.routeNumber,
    busTitle: formatCleanBusTitle(match.route, 'si'),
    boardingTownSi: safeB.townSi,
    boardingTownEn: safeB.townEn,
    dropoffTownSi: safeD.townSi,
    dropoffTownEn: safeD.townEn,
    departureTime24h: dep24h,
    isDepartureEstimated: false,
    arrivalTime24h: arr24h,
    isArrivalEstimated: isArrEstimated,
    legDurationMinutes: est.durationMinutes,
    isDurationEstimated: est.isDurationEstimated,
    segmentDistanceKm: est.distanceKm,
    isDistanceEstimated: est.isDistanceEstimated,
    intermediateStops: interStops,
    hasHighFrequencyNote,
    availableDeparturesCount: trips.length
  };

  // Lower score is better
  const durationPenalty = est.durationMinutes ?? 240;
  const scheduleBonus = dep24h ? -40 : 20;
  const expresswayBonus =
    /^EX|\bEX\d|expressway/i.test(match.route.routeNumber) ||
    /expressway|අධිවේගී/i.test(match.route.serviceTypeEn || match.route.serviceTypeSi || '')
      ? -20
      : 0;
  const stopPenalty = Math.min(40, interStops.length * 0.6);

  return {
    id: `plan_direct_${match.route.id}_${dir.direction_id}`,
    rank: 1,
    transfersCount: 0,
    legs: [leg],
    transfers: [],
    pathTowns: [
      { townSi: safeB.townSi, townEn: safeB.townEn, isTransfer: false },
      { townSi: safeD.townSi, townEn: safeD.townEn, isTransfer: false }
    ],
    totalTransitMinutes: est.durationMinutes,
    totalWaitingMinutes: 0,
    totalJourneyMinutes: est.durationMinutes,
    isTotalTimeEstimated: est.isDurationEstimated,
    totalDistanceKm: est.distanceKm,
    isTotalDistanceEstimated: est.isDistanceEstimated,
    hasAnyVerifiedSchedule: Boolean(dep24h),
    score: durationPenalty + scheduleBonus + expresswayBonus + stopPenalty
  };
}

function buildTransferJourneyOption(
  itinerary: TransferItinerary,
  allRoutes: BusRouteRecord[],
  allStops: RouteStopRecord[]
): PlannedJourneyOption {
  // 1. Extract all verified departures & duration estimates per leg
  const legPrep = itinerary.legs.map((tLeg) => {
    const { trips, hasHighFrequencyNote } = extractTimingsForSegment(
      tLeg.route,
      tLeg.direction,
      tLeg.boardingStop.townSi,
      tLeg.boardingStop.townEn,
      tLeg.dropoffStop.townSi,
      tLeg.dropoffStop.townEn,
      tLeg.departureTime
    );

    const sampleExact =
      trips.length === 1 && trips[0].arrMin !== null
        ? (() => {
            let d = trips[0].arrMin! - trips[0].depMin;
            if (d <= 0) d += 1440;
            return d > 0 && d <= 1200 ? d : null;
          })()
        : null;

    const est = estimateSegmentDistanceAndMinutes(
      tLeg.route,
      tLeg.segmentDistanceKm,
      tLeg.boardingStop.latitude,
      tLeg.boardingStop.longitude,
      tLeg.dropoffStop.latitude,
      tLeg.dropoffStop.longitude,
      sampleExact
    );

    return { tLeg, trips, hasHighFrequencyNote, est };
  });

  // 2. Sequentially pair departures to minimize realistic waiting time!
  const chosenTrips: (ExtractedTripTiming | null)[] = new Array(legPrep.length).fill(null);
  const computedWaits: (number | null)[] = new Array(Math.max(0, legPrep.length - 1)).fill(null);
  const waitIsEstimated: boolean[] = new Array(Math.max(0, legPrep.length - 1)).fill(true);

  if (legPrep.length >= 2) {
    // Try every departure of Leg 0 (or null if unscheduled) to find minimal total wait
    const leg0Candidates = legPrep[0].trips.length > 0 ? legPrep[0].trips : [null];
    let bestComboScore = Number.POSITIVE_INFINITY;
    let bestTrips: (ExtractedTripTiming | null)[] = new Array(legPrep.length).fill(null);
    let bestWaits: (number | null)[] = new Array(legPrep.length - 1).fill(null);
    let bestWaitEst: boolean[] = new Array(legPrep.length - 1).fill(true);

    for (const firstTrip of leg0Candidates) {
      const candidateTrips: (ExtractedTripTiming | null)[] = [firstTrip];
      const candidateWaits: (number | null)[] = [];
      const candidateWaitEst: boolean[] = [];
      let totalWaitAcc = 0;
      let validCombo = true;

      for (let i = 0; i < legPrep.length - 1; i++) {
        const prevTrip = candidateTrips[i];
        const prevDur = legPrep[i].est.durationMinutes;
        const nextTrips = legPrep[i + 1].trips;

        let prevArrMin: number | null = null;
        let isPrevArrEst = true;

        if (prevTrip) {
          if (prevTrip.arrMin !== null) {
            prevArrMin = prevTrip.arrMin;
            isPrevArrEst = false;
          } else if (prevDur !== null) {
            prevArrMin = (prevTrip.depMin + prevDur) % 1440;
            isPrevArrEst = true;
          }
        }

        if (prevArrMin !== null && nextTrips.length > 0) {
          // Pick connecting departure with comfortable buffer >= 5 mins (prefer >= 10 mins if available within 90m)
          let chosenNext: ExtractedTripTiming | null = null;
          let chosenWait = Number.POSITIVE_INFINITY;

          for (const nt of nextTrips) {
            let w = (nt.depMin - prevArrMin + 1440) % 1440;
            if (w < 5) w += 1440; // too tight (<5m), look for later or next day
            if (w < chosenWait) {
              chosenWait = w;
              chosenNext = nt;
            }
          }

          if (chosenNext && chosenWait <= 720) {
            candidateTrips.push(chosenNext);
            candidateWaits.push(chosenWait);
            candidateWaitEst.push(isPrevArrEst);
            totalWaitAcc += chosenWait;
          } else if (chosenNext) {
            // Only very long / overnight connection exists
            candidateTrips.push(chosenNext);
            candidateWaits.push(chosenWait);
            candidateWaitEst.push(isPrevArrEst);
            totalWaitAcc += chosenWait;
          } else {
            candidateTrips.push(nextTrips[0]);
            candidateWaits.push(null);
            candidateWaitEst.push(true);
            totalWaitAcc += 60;
          }
        } else {
          // One side lacks timetable times — preserve without inventing clock times
          const nextPick =
            nextTrips.find((t) => t.depMin >= 360) || (nextTrips.length > 0 ? nextTrips[0] : null);
          candidateTrips.push(nextPick);
          candidateWaits.push(null);
          candidateWaitEst.push(true);
          totalWaitAcc += nextTrips.length > 0 ? 35 : 55;
        }
      }

      if (!validCombo) continue;
      // Prefer daytime starts (>= 05:00) slightly over 00:30 AM when waits tie
      const earlyPenalty = firstTrip && firstTrip.depMin < 270 ? 25 : 0;
      const comboScore = totalWaitAcc + earlyPenalty;
      if (comboScore < bestComboScore) {
        bestComboScore = comboScore;
        bestTrips = candidateTrips;
        bestWaits = candidateWaits;
        bestWaitEst = candidateWaitEst;
      }
    }

    for (let i = 0; i < legPrep.length; i++) chosenTrips[i] = bestTrips[i];
    for (let i = 0; i < legPrep.length - 1; i++) {
      computedWaits[i] = bestWaits[i];
      waitIsEstimated[i] = bestWaitEst[i];
    }
  }

  // 3. Materialize leg details and transfer steps
  const legs: PlannedLegDetail[] = legPrep.map((prep, idx) => {
    const trip = chosenTrips[idx];
    let exactMins: number | null = null;
    if (trip && trip.arrMin !== null) {
      let diff = trip.arrMin - trip.depMin;
      if (diff <= 0) diff += 1440;
      if (diff > 0 && diff <= 1200) exactMins = diff;
    }

    const durMins = exactMins ?? prep.est.durationMinutes;
    const isDurEst = exactMins !== null ? false : prep.est.isDurationEstimated;

    const dep24h = trip ? formatMinutesTo24h(trip.depMin) : null;
    let arr24h: string | null = null;
    let isArrEst = false;

    if (trip) {
      if (trip.arrMin !== null) {
        arr24h = formatMinutesTo24h(trip.arrMin);
        isArrEst = false;
      } else if (durMins !== null) {
        arr24h = formatMinutesTo24h((trip.depMin + durMins) % 1440);
        isArrEst = true;
      }
    }

    return {
      legIndex: idx,
      route: prep.tLeg.route,
      direction: prep.tLeg.direction,
      routeNumber: prep.tLeg.route.routeNumber,
      busTitle: formatCleanBusTitle(prep.tLeg.route, 'si'),
      boardingTownSi: prep.tLeg.boardingStop.townSi,
      boardingTownEn: prep.tLeg.boardingStop.townEn,
      dropoffTownSi: prep.tLeg.dropoffStop.townSi,
      dropoffTownEn: prep.tLeg.dropoffStop.townEn,
      departureTime24h: dep24h,
      isDepartureEstimated: false,
      arrivalTime24h: arr24h,
      isArrivalEstimated: isArrEst,
      legDurationMinutes: durMins,
      isDurationEstimated: isDurEst,
      segmentDistanceKm: prep.est.distanceKm,
      isDistanceEstimated: prep.est.isDistanceEstimated,
      intermediateStops: prep.tLeg.intermediateStops,
      hasHighFrequencyNote: prep.hasHighFrequencyNote,
      availableDeparturesCount: prep.trips.length
    };
  });

  const transfers: PlannedTransferStep[] = [];
  for (let i = 0; i < legs.length - 1; i++) {
    const currLeg = legs[i];
    const nextLeg = legs[i + 1];
    const hubRoutesCount = countHubServices(
      allRoutes,
      allStops,
      currLeg.dropoffTownSi,
      currLeg.dropoffTownEn
    );
    const ease = classifyTransferEase(
      hubRoutesCount,
      nextLeg.availableDeparturesCount,
      nextLeg.hasHighFrequencyNote
    );

    transfers.push({
      transferIndex: i,
      hubTownSi: currLeg.dropoffTownSi,
      hubTownEn: currLeg.dropoffTownEn,
      firstBusArrivalTime24h: currLeg.arrivalTime24h,
      isFirstBusArrivalEstimated: currLeg.isArrivalEstimated,
      nextBusDepartureTime24h: nextLeg.departureTime24h,
      isNextBusDepartureEstimated: false,
      waitingMinutes: computedWaits[i],
      isWaitingEstimated: waitIsEstimated[i],
      easeLevel: ease.easeLevel,
      easeTextSi: ease.easeTextSi,
      easeTextEn: ease.easeTextEn,
      hubRoutesCount
    });
  }

  const allDurationsKnown = legs.every((l) => l.legDurationMinutes !== null);
  const totalTransitMinutes = allDurationsKnown
    ? legs.reduce((sum, l) => sum + (l.legDurationMinutes || 0), 0)
    : null;

  const knownWaits = transfers.filter((t) => t.waitingMinutes !== null);
  const allWaitsKnown = transfers.length > 0 && knownWaits.length === transfers.length;
  const totalWaitingMinutes = allWaitsKnown
    ? knownWaits.reduce((sum, t) => sum + (t.waitingMinutes || 0), 0)
    : null;

  const totalJourneyMinutes =
    totalTransitMinutes !== null
      ? totalTransitMinutes + (totalWaitingMinutes ?? 0)
      : null;

  const isTotalTimeEstimated =
    legs.some((l) => l.isDurationEstimated) ||
    transfers.some((t) => t.isWaitingEstimated) ||
    !allWaitsKnown;

  const allDistKnown = legs.every((l) => l.segmentDistanceKm !== null);
  const totalDistanceKm = allDistKnown
    ? Math.round(legs.reduce((sum, l) => sum + (l.segmentDistanceKm || 0), 0) * 10) / 10
    : null;
  const isTotalDistanceEstimated = legs.some((l) => l.isDistanceEstimated);

  const hasAnyVerifiedSchedule = legs.some((l) => l.departureTime24h !== null);

  // Score: fewer transfers, shortest total time (with wait), convenient hub, verified schedules
  const transferPenalty = itinerary.transfersCount * 500;
  const timePenalty = totalJourneyMinutes ?? 480;
  const unscheduledWaitPenalty = allWaitsKnown ? 0 : transfers.length * 45;
  const hubBonus = transfers.reduce(
    (acc, t) => acc - (t.easeLevel === 'HIGH' ? 25 : t.easeLevel === 'MODERATE' ? 10 : 0),
    0
  );
  const unscheduledPenalty = legs.filter((l) => !l.departureTime24h).length * 35;

  return {
    id: `plan_transfer_${itinerary.id}`,
    rank: 1,
    transfersCount: itinerary.transfersCount,
    legs,
    transfers,
    pathTowns: itinerary.pathTowns.map((p) => ({
      townSi: p.townSi,
      townEn: p.townEn,
      isTransfer: p.isTransfer
    })),
    totalTransitMinutes,
    totalWaitingMinutes,
    totalJourneyMinutes,
    isTotalTimeEstimated,
    totalDistanceKm,
    isTotalDistanceEstimated,
    hasAnyVerifiedSchedule,
    score:
      transferPenalty +
      timePenalty +
      unscheduledWaitPenalty +
      hubBonus +
      unscheduledPenalty
  };
}

function buildFinalRecommendationText(
  origin: string,
  destination: string,
  hasDirectBus: boolean,
  best: PlannedJourneyOption | null,
  alternatives: PlannedJourneyOption[]
): { si: string; en: string } {
  if (!best) {
    return {
      si: `වත්මන් LankaBus Go දත්ත ගබඩාවේ ${origin} සිට ${destination} දක්වා ගමන් මාර්ග හමු නොවීය. ආසන්න ප්‍රධාන නගරයක් තෝරා නැවත පරීක්ෂා කරන්න.`,
      en: `No verified bus routes or connections were found from ${origin} to ${destination} in the current LankaBus Go database. Try nearby major town hubs.`
    };
  }

  const routeChainSi = best.legs.map((l) => l.routeNumber).join(' → ');
  const totalTimeSi =
    best.totalJourneyMinutes !== null
      ? `${best.isTotalTimeEstimated ? '~' : ''}${formatDurationCompact(best.totalJourneyMinutes, 'si')}`
      : 'ලැබුණු කාලසටහන් අනුව';
  const totalTimeEn =
    best.totalJourneyMinutes !== null
      ? `${best.isTotalTimeEstimated ? '~' : ''}${formatDurationCompact(best.totalJourneyMinutes, 'en')}`
      : 'based on recorded schedules';

  if (hasDirectBus) {
    const compareAltSi =
      alternatives.length > 0
        ? ` විකල්ප සේවාවන් (${alternatives.map((a) => a.legs[0]?.routeNumber).join(', ')}) සමඟ සසඳන විට,`
        : '';
    const compareAltEn =
      alternatives.length > 0
        ? ` Compared to alternative options (${alternatives.map((a) => a.legs[0]?.routeNumber).join(', ')}),`
        : '';

    return {
      si: `${origin} සිට ${destination} දක්වා සෘජු බස් සේවාවක් පවතින බැවින් අනවශ්‍ය බස් මාරු කිරීම්වලින් තොරව රූට් ${routeChainSi} හරහා ගමන් කිරීම වඩාත් පහසු වේ.${compareAltSi} මෙය අඩුම ගමන් කාලය (${totalTimeSi}) සහ කාලසටහන් පහසුව ලබාදෙන හොඳම විකල්පයයි.`,
      en: `Since a direct bus service is available from ${origin} to ${destination}, Route ${routeChainSi} is recommended with zero transfers.${compareAltEn} it provides the shortest overall travel time (${totalTimeEn}) and direct convenience.`
    };
  }

  const hubsSi = best.transfers.map((t) => t.hubTownSi).join(' → ');
  const hubsEn = best.transfers.map((t) => t.hubTownEn).join(' → ');
  const waitSi =
    best.totalWaitingMinutes !== null
      ? `${best.transfers.some((t) => t.isWaitingEstimated) ? 'ඇස්තමේන්තුගත ' : ''}බලා සිටීමේ කාලය ${formatDurationCompact(best.totalWaitingMinutes, 'si')}ක් පමණක්`
      : 'ප්‍රධාන හුවමාරු මධ්‍යස්ථානයක් හරහා පහසුවෙන් බස් ලබාගත හැකි';
  const waitEn =
    best.totalWaitingMinutes !== null
      ? `${best.transfers.some((t) => t.isWaitingEstimated) ? 'estimated ' : ''}waiting time of ${formatDurationCompact(best.totalWaitingMinutes, 'en')}`
      : 'convenient hub transfer connectivity';

  const compareAltSi =
    alternatives.length > 0
      ? ` Option 02 (${alternatives[0].legs.map((l) => l.routeNumber).join(' + ')}) ඇතුළු අනෙකුත් විකල්ප හා සසඳන විට,`
      : '';
  const compareAltEn =
    alternatives.length > 0
      ? ` Compared against alternative connections like Option 02 (${alternatives[0].legs.map((l) => l.routeNumber).join(' + ')}),`
      : '';

  return {
    si: `${origin} සිට ${destination} දක්වා සෘජු බස් සේවාවක් නොමැති බැවින්, ${hubsSi} හරහා රූට් ${routeChainSi} (බස් මාරු ${best.transfersCount}) භාවිත කිරීම හොඳම විකල්පය වේ.${compareAltSi} මෙමගින් අඩුම මුළු ගමන් කාලය (${totalTimeSi}), ${waitSi} වීම සහ ඊළඟ බසය පහසුවෙන් ලබාගැනීමේ හැකියාව ලැබේ.`,
    en: `Because no direct bus operates from ${origin} to ${destination}, traveling via ${hubsEn} on routes ${routeChainSi} (${best.transfersCount} transfer${best.transfersCount > 1 ? 's' : ''}) is the optimal choice.${compareAltEn} it offers the lowest total journey duration (${totalTimeEn}), ${waitEn}, and reliable hub connections.`
  };
}

function buildHybridJourneyOption(
  hybrid: HybridJourneyCandidate,
  allRoutes: BusRouteRecord[],
  allStops: RouteStopRecord[]
): PlannedJourneyOption {
  const legPrep = hybrid.legs.map((hLeg) => {
    const bStop = hLeg.direction.stops[hLeg.boardIdx];
    const dStop = hLeg.direction.stops[hLeg.alightIdx];
    const bSi = hLeg.boardingDisplaySi || bStop.townSi;
    const bEn = hLeg.boardingDisplayEn || bStop.townEn;
    const dSi = hLeg.dropoffDisplaySi || dStop.townSi;
    const dEn = hLeg.dropoffDisplayEn || dStop.townEn;

    const { trips, hasHighFrequencyNote } = extractTimingsForSegment(
      hLeg.route,
      hLeg.direction,
      bStop.townSi,
      bStop.townEn,
      dStop.townSi,
      dStop.townEn,
      bStop.departure_time
    );

    const knownSegmentDistanceKm =
      hLeg.route.distanceKm !== null &&
      hLeg.route.distanceKm !== undefined &&
      hLeg.route.distanceKm > 0 &&
      dStop.distance_km_from_start > bStop.distance_km_from_start
        ? Math.max(
            0,
            Math.round((dStop.distance_km_from_start - bStop.distance_km_from_start) * 10) / 10
          )
        : null;

    const sampleExact =
      trips.length === 1 && trips[0].arrMin !== null
        ? (() => {
            let d = trips[0].arrMin! - trips[0].depMin;
            if (d <= 0) d += 1440;
            return d > 0 && d <= 1200 ? d : null;
          })()
        : null;

    const est = estimateSegmentDistanceAndMinutes(
      hLeg.route,
      knownSegmentDistanceKm,
      bStop.latitude,
      bStop.longitude,
      dStop.latitude,
      dStop.longitude,
      sampleExact
    );

    const interStops = hLeg.direction.stops
      .slice(hLeg.boardIdx + 1, hLeg.alightIdx)
      .map((s) => ({ townSi: s.townSi, townEn: s.townEn }));

    return {
      hLeg,
      bStop,
      dStop,
      bSi,
      bEn,
      dSi,
      dEn,
      trips,
      hasHighFrequencyNote: hasHighFrequencyNote || hLeg.serviceType === 'COLOMBO_URBAN',
      est,
      interStops
    };
  });

  // Pair schedules sequentially across legs
  const chosenTrips: (ExtractedTripTiming | null)[] = new Array(legPrep.length).fill(null);
  const computedWaits: (number | null)[] = new Array(Math.max(0, legPrep.length - 1)).fill(null);
  const waitIsEstimated: boolean[] = new Array(Math.max(0, legPrep.length - 1)).fill(true);

  if (legPrep.length === 1) {
    const trips = legPrep[0].trips;
    chosenTrips[0] = trips.find((t) => t.depMin >= 300) || trips[0] || null;
  } else if (legPrep.length >= 2) {
    const leg0Candidates = legPrep[0].trips.length > 0 ? legPrep[0].trips : [null];
    let bestComboScore = Number.POSITIVE_INFINITY;
    let bestTrips: (ExtractedTripTiming | null)[] = new Array(legPrep.length).fill(null);
    let bestWaits: (number | null)[] = new Array(legPrep.length - 1).fill(null);
    let bestWaitEst: boolean[] = new Array(legPrep.length - 1).fill(true);

    for (const firstTrip of leg0Candidates) {
      const candidateTrips: (ExtractedTripTiming | null)[] = [firstTrip];
      const candidateWaits: (number | null)[] = [];
      const candidateWaitEst: boolean[] = [];
      let totalWaitAcc = 0;

      for (let i = 0; i < legPrep.length - 1; i++) {
        const prevTrip = candidateTrips[i];
        const prevDur = legPrep[i].est.durationMinutes;
        const nextTrips = legPrep[i + 1].trips;

        let prevArrMin: number | null = null;
        let isPrevArrEst = true;

        if (prevTrip) {
          if (prevTrip.arrMin !== null) {
            prevArrMin = prevTrip.arrMin;
            isPrevArrEst = false;
          } else if (prevDur !== null) {
            prevArrMin = (prevTrip.depMin + prevDur) % 1440;
            isPrevArrEst = true;
          }
        }

        if (prevArrMin !== null && nextTrips.length > 0) {
          let chosenNext: ExtractedTripTiming | null = null;
          let chosenWait = Number.POSITIVE_INFINITY;
          for (const nt of nextTrips) {
            let w = (nt.depMin - prevArrMin + 1440) % 1440;
            if (w < 5) w += 1440;
            if (w < chosenWait) {
              chosenWait = w;
              chosenNext = nt;
            }
          }
          candidateTrips.push(chosenNext);
          candidateWaits.push(chosenNext ? chosenWait : null);
          candidateWaitEst.push(isPrevArrEst);
          totalWaitAcc += chosenNext ? chosenWait : 35;
        } else {
          // Colombo Urban frequent services typically wait ~10-15m at major hubs
          const nextPick =
            nextTrips.find((t) => t.depMin >= 360) || (nextTrips.length > 0 ? nextTrips[0] : null);
          candidateTrips.push(nextPick);
          candidateWaits.push(
            legPrep[i + 1].hLeg.serviceType === 'COLOMBO_URBAN' ? 12 : null
          );
          candidateWaitEst.push(true);
          totalWaitAcc += legPrep[i + 1].hLeg.serviceType === 'COLOMBO_URBAN' ? 12 : 35;
        }
      }

      const earlyPenalty = firstTrip && firstTrip.depMin < 270 ? 25 : 0;
      const comboScore = totalWaitAcc + earlyPenalty;
      if (comboScore < bestComboScore) {
        bestComboScore = comboScore;
        bestTrips = candidateTrips;
        bestWaits = candidateWaits;
        bestWaitEst = candidateWaitEst;
      }
    }

    for (let i = 0; i < legPrep.length; i++) chosenTrips[i] = bestTrips[i];
    for (let i = 0; i < legPrep.length - 1; i++) {
      computedWaits[i] = bestWaits[i];
      waitIsEstimated[i] = bestWaitEst[i];
    }
  }

  const legs: PlannedLegDetail[] = legPrep.map((prep, idx) => {
    const trip = chosenTrips[idx];
    let exactMins: number | null = null;
    if (trip && trip.arrMin !== null) {
      let diff = trip.arrMin - trip.depMin;
      if (diff <= 0) diff += 1440;
      if (diff > 0 && diff <= 1200) exactMins = diff;
    }

    const durMins = exactMins ?? prep.est.durationMinutes;
    const isDurEst = exactMins !== null ? false : prep.est.isDurationEstimated;
    const dep24h = trip ? formatMinutesTo24h(trip.depMin) : null;
    let arr24h: string | null = null;
    let isArrEst = false;

    if (trip) {
      if (trip.arrMin !== null) {
        arr24h = formatMinutesTo24h(trip.arrMin);
        isArrEst = false;
      } else if (durMins !== null) {
        arr24h = formatMinutesTo24h((trip.depMin + durMins) % 1440);
        isArrEst = true;
      }
    }

    return {
      legIndex: idx,
      route: prep.hLeg.route,
      direction: prep.hLeg.direction,
      routeNumber: prep.hLeg.route.routeNumber,
      busTitle:
        prep.hLeg.serviceType === 'COLOMBO_URBAN'
          ? `Colombo Urban ${prep.hLeg.route.routeNumber} (${prep.hLeg.route.originSi} ↔ ${prep.hLeg.route.destinationSi})`
          : formatCleanBusTitle(prep.hLeg.route, 'si'),
      boardingTownSi: prep.bSi,
      boardingTownEn: prep.bEn,
      dropoffTownSi: prep.dSi,
      dropoffTownEn: prep.dEn,
      departureTime24h: dep24h,
      isDepartureEstimated: false,
      arrivalTime24h: arr24h,
      isArrivalEstimated: isArrEst,
      legDurationMinutes: durMins,
      isDurationEstimated: isDurEst,
      segmentDistanceKm: prep.est.distanceKm,
      isDistanceEstimated: prep.est.isDistanceEstimated,
      intermediateStops: prep.interStops,
      hasHighFrequencyNote: prep.hasHighFrequencyNote,
      availableDeparturesCount: prep.trips.length,
      legServiceType: prep.hLeg.serviceType,
      urbanRouteId: prep.hLeg.urbanRouteId,
      targetInstitutionId: prep.hLeg.targetInstitution?.id,
      targetInstitutionNameSi: prep.hLeg.targetInstitution?.nameSi,
      targetInstitutionNameEn: prep.hLeg.targetInstitution?.nameEn
    };
  });

  const transfers: PlannedTransferStep[] = [];
  for (let i = 0; i < legs.length - 1; i++) {
    const currLeg = legs[i];
    const nextLeg = legs[i + 1];
    const hTransfer = hybrid.transfers[i];
    const hubRoutesCount = Math.max(
      1,
      countHubServices(allRoutes, allStops, currLeg.dropoffTownSi, currLeg.dropoffTownEn)
    );
    const isNextUrban = nextLeg.legServiceType === 'COLOMBO_URBAN';
    const ease = isNextUrban
      ? {
          easeLevel: 'HIGH' as const,
          easeTextSi: `ඉහළ පහසුව (නිරන්තර කොළඹ නාගරික බස් සේවාව — රූට් ${nextLeg.routeNumber})`,
          easeTextEn: `High frequency (Colombo Urban Route ${nextLeg.routeNumber} operates frequently)`
        }
      : classifyTransferEase(
          hubRoutesCount,
          nextLeg.availableDeparturesCount,
          nextLeg.hasHighFrequencyNote
        );

    transfers.push({
      transferIndex: i,
      hubTownSi: hTransfer?.hubTownSi || currLeg.dropoffTownSi,
      hubTownEn: hTransfer?.hubTownEn || currLeg.dropoffTownEn,
      firstBusArrivalTime24h: currLeg.arrivalTime24h,
      isFirstBusArrivalEstimated: currLeg.isArrivalEstimated,
      nextBusDepartureTime24h: nextLeg.departureTime24h,
      isNextBusDepartureEstimated: false,
      waitingMinutes: computedWaits[i],
      isWaitingEstimated: waitIsEstimated[i],
      easeLevel: ease.easeLevel,
      easeTextSi: ease.easeTextSi,
      easeTextEn: ease.easeTextEn,
      hubRoutesCount,
      transferWalkNoteSi: hTransfer?.walkNoteSi,
      transferWalkNoteEn: hTransfer?.walkNoteEn
    });
  }

  const pathTowns: PlannedJourneyOption['pathTowns'] = [];
  legs.forEach((leg, lIdx) => {
    if (lIdx === 0) {
      pathTowns.push({
        townSi: leg.boardingTownSi,
        townEn: leg.boardingTownEn,
        isTransfer: false
      });
    }
    const isLast = lIdx === legs.length - 1;
    pathTowns.push({
      townSi: leg.dropoffTownSi,
      townEn: leg.dropoffTownEn,
      isTransfer: !isLast
    });
  });

  const allDurationsKnown = legs.every((l) => l.legDurationMinutes !== null);
  const totalTransitMinutes = allDurationsKnown
    ? legs.reduce((sum, l) => sum + (l.legDurationMinutes || 0), 0)
    : null;

  const knownWaits = transfers.filter((t) => t.waitingMinutes !== null);
  const allWaitsKnown = transfers.length > 0 && knownWaits.length === transfers.length;
  const totalWaitingMinutes =
    transfers.length === 0
      ? 0
      : allWaitsKnown
      ? knownWaits.reduce((sum, t) => sum + (t.waitingMinutes || 0), 0)
      : null;

  const totalJourneyMinutes =
    totalTransitMinutes !== null ? totalTransitMinutes + (totalWaitingMinutes ?? 0) : null;

  const isTotalTimeEstimated =
    legs.some((l) => l.isDurationEstimated) ||
    transfers.some((t) => t.isWaitingEstimated) ||
    (transfers.length > 0 && !allWaitsKnown);

  const allDistKnown = legs.every((l) => l.segmentDistanceKm !== null);
  const totalDistanceKm = allDistKnown
    ? Math.round(legs.reduce((sum, l) => sum + (l.segmentDistanceKm || 0), 0) * 10) / 10
    : null;

  const transfersCount = Math.max(0, legs.length - 1);
  const hasAnyVerifiedSchedule = legs.some((l) => l.departureTime24h !== null);
  const transferPenalty = transfersCount * 500;
  const timePenalty = totalJourneyMinutes ?? Math.round(hybrid.totalHaversineKm * 1.8);
  const proximityPenalty = hybrid.transfers.reduce((acc, t) => acc + t.proximityKm * 18, 0);
  const scheduleBonus = hasAnyVerifiedSchedule ? -25 : 0;

  return {
    id: `plan_${hybrid.id}`,
    rank: 1,
    transfersCount,
    legs,
    transfers,
    pathTowns,
    totalTransitMinutes,
    totalWaitingMinutes,
    totalJourneyMinutes,
    isTotalTimeEstimated,
    totalDistanceKm,
    isTotalDistanceEstimated: false,
    hasAnyVerifiedSchedule,
    score: transferPenalty + timePenalty + proximityPenalty + scheduleBonus
  };
}

export function buildSmartJourneyPlan(
  routes: BusRouteRecord[],
  allStops: RouteStopRecord[],
  options: {
    origin: string;
    destination: string;
    category?: string;
    originGeoLock?: VerifiedGeoLocation | null;
    destGeoLock?: VerifiedGeoLocation | null;
  }
): SmartJourneyPlan {
  const originQuery = options.origin.trim();
  const destinationQuery = options.destination.trim();
  const category = options.category || 'ALL';

  const directMatches = findMatchingRoutes(routes, allStops, {
    fromQuery: originQuery,
    toQuery: destinationQuery,
    category,
    sortBy: 'departure',
    originGeoLock: options.originGeoLock,
    destGeoLock: options.destGeoLock
  });

  let hasDirectBus = directMatches.length > 0;
  let rankedCandidates: PlannedJourneyOption[] = [];

  if (hasDirectBus) {
    // Deduplicate by routeNumber + direction signature so Option 01/02/03 compare genuinely distinct services
    const bestPerRouteNo = new Map<string, PlannedJourneyOption>();
    for (const m of directMatches) {
      const candidate = buildDirectJourneyOption(m, allStops);
      candidate.legs.forEach((l) => {
        l.legServiceType = 'NORMAL_BUS';
      });
      const key = `${m.route.routeNumber.trim().toLowerCase()}|${m.route.operatorType}`;
      const existing = bestPerRouteNo.get(key);
      if (!existing || candidate.score < existing.score) {
        bestPerRouteNo.set(key, candidate);
      }
    }

    rankedCandidates = Array.from(bestPerRouteNo.values()).sort(
      (a, b) => a.score - b.score
    );
  } else {
    const transferRes = findTransferOptions(routes, allStops, {
      fromQuery: originQuery,
      toQuery: destinationQuery,
      category,
      maxOptions: 8,
      originGeoLock: options.originGeoLock,
      destGeoLock: options.destGeoLock
    });

    const hybridMatches = findCombinedUrbanNormalJourneys(routes, allStops, {
      origin: originQuery,
      destination: destinationQuery,
      category,
      originGeoLock: options.originGeoLock,
      destGeoLock: options.destGeoLock,
      maxOptions: 8
    });

    const normalTransferPlans = transferRes.options.map((it) => {
      const p = buildTransferJourneyOption(it, routes, allStops);
      p.legs.forEach((l) => {
        l.legServiceType = 'NORMAL_BUS';
      });
      return p;
    });

    const hybridPlans = hybridMatches.map((hm) =>
      buildHybridJourneyOption(hm, routes, allStops)
    );

    const pureUrbanDirects = hybridPlans.filter((hp) => hp.transfersCount === 0);
    if (pureUrbanDirects.length > 0) {
      hasDirectBus = true;
    }

    const combined = [...normalTransferPlans, ...hybridPlans].sort((a, b) => a.score - b.score);

    // Deduplicate by route chain + transfer hub
    const seenKeys = new Set<string>();
    const deduped: PlannedJourneyOption[] = [];
    for (const opt of combined) {
      const routeSig = opt.legs.map((l) => l.routeNumber.trim().toLowerCase()).join('+');
      const hubSig = opt.transfers.map((t) => t.hubTownEn.trim().toLowerCase()).join('>');
      const fullKey = `${opt.transfersCount}::${routeSig}::${hubSig}`;
      if (seenKeys.has(fullKey)) continue;
      seenKeys.add(fullKey);
      deduped.push(opt);
    }

    rankedCandidates = deduped;
  }

  const numbered = rankedCandidates.map((opt, idx) => ({
    ...opt,
    rank: idx + 1
  }));

  const bestOption = numbered[0] || null;
  const alternativeOptions = numbered.slice(1, 3); // Option 02 & Option 03
  const extraOptions = numbered.slice(3);

  const rec = buildFinalRecommendationText(
    originQuery,
    destinationQuery,
    hasDirectBus,
    bestOption,
    alternativeOptions
  );

  return {
    originQuery,
    destinationQuery,
    hasDirectBus,
    bestOption,
    alternativeOptions,
    extraOptions,
    finalRecommendationSi: rec.si,
    finalRecommendationEn: rec.en
  };
}

export function formatSmartJourneyPlanPlainText(
  plan: SmartJourneyPlan,
  language: Language
): string {
  const lines: string[] = [];
  lines.push('🚌 LANKABUS GO – JOURNEY PLANNER');
  lines.push('');
  lines.push(`📍 ආරම්භක ස්ථානය: ${plan.originQuery}`);
  lines.push(`🏁 ගමනාන්තය: ${plan.destinationQuery}`);
  lines.push('');
  lines.push('🚌 සෘජු බස් සේවාව:');
  lines.push(plan.hasDirectBus ? 'තිබේ (Direct Bus Available)' : 'තනි බස් රථ නොමැත / No Direct Bus Available');

  if (!plan.bestOption) {
    lines.push('');
    lines.push(plan.finalRecommendationSi);
    return lines.join('\n');
  }

  const best = plan.bestOption;
  lines.push('');
  lines.push('🔴 BEST SOLUTION – RECOMMENDED');

  const legLabelsSi = ['පළමු බස් රථය', 'දෙවන බස් රථය', 'තෙවන බස් රථය', 'සිව්වන බස් රථය'];

  best.legs.forEach((leg, idx) => {
    const stepNum = String(idx + 1).padStart(2, '0');
    const svcTag = leg.legServiceType === 'COLOMBO_URBAN' ? ' [Colombo Urban Service]' : ' [Normal / Intercity Bus]';
    lines.push('');
    lines.push(`🔹 STEP ${stepNum} – ${legLabelsSi[idx] || `බස් රථය ${idx + 1}`}${svcTag}`);
    lines.push(`• රූට් අංකය: ${leg.routeNumber} (${leg.busTitle})`);
    lines.push(`• ගමන් මාර්ගය: ${leg.boardingTownSi} → ${leg.dropoffTownSi}`);
    lines.push(
      `• පිටත්වීම: ${
        leg.departureTime24h
          ? `${leg.departureTime24h} (නිශ්චිත)`
          : leg.legServiceType === 'COLOMBO_URBAN'
          ? 'නිරන්තර නාගරික සේවාව (Frequent Colombo Urban Service)'
          : 'සඳහන් නැත (Database හි වේලාවක් නොමැත)'
      }`
    );
    const arrFieldLabel = idx === best.legs.length - 1 && idx > 0 ? 'ගමනාන්තයට පැමිණීම' : 'පැමිණීම';
    lines.push(
      `• ${arrFieldLabel}: ${
        leg.arrivalTime24h
          ? `${leg.arrivalTime24h} (${leg.isArrivalEstimated ? 'ඇස්තමේන්තුගත' : 'නිශ්චිත'})`
          : leg.legDurationMinutes !== null
          ? `පිටත්වීමෙන් ${leg.isDurationEstimated ? 'ඇස්තමේන්තුගත ' : ''}${formatDurationCompact(leg.legDurationMinutes, 'si')} පසු`
          : 'සඳහන් නැත'
      }`
    );

    const tr = best.transfers[idx];
    if (tr) {
      lines.push('');
      lines.push('🔄 BUS TRANSFER');
      lines.push(`• මාරු වන ස්ථානය: ${tr.hubTownSi} (${tr.hubTownEn})`);
      if (tr.transferWalkNoteSi) {
        lines.push(`• මාරුවීම් උපදෙස්: ${tr.transferWalkNoteSi}`);
      }
      lines.push(
        `• පැමිණෙන වේලාව: ${
          tr.firstBusArrivalTime24h
            ? `${tr.firstBusArrivalTime24h} (${tr.isFirstBusArrivalEstimated ? 'ඇස්තමේන්තුගත' : 'නිශ්චිත'})`
            : 'සඳහන් නැත'
        }`
      );
      lines.push(
        `• ඊළඟ බසය පිටත්වන වේලාව: ${
          tr.nextBusDepartureTime24h
            ? `${tr.nextBusDepartureTime24h} (නිශ්චිත)`
            : 'සඳහන් නැත (නිරන්තර සේවාව / කාලසටහන් මත)'
        }`
      );
      lines.push(
        `• බලා සිටින කාලය: ${
          tr.waitingMinutes !== null
            ? `${formatDurationCompact(tr.waitingMinutes, 'si')} (${tr.isWaitingEstimated ? 'ඇස්තමේන්තුගත' : 'නිශ්චිත'})`
            : 'නිශ්චිත නැත (කාලසටහන් මත රඳා පවතී)'
        }`
      );
      lines.push(`• ඊළඟ බසය ලබාගැනීමේ පහසුව: ${tr.easeTextSi}`);
    }
  });

  lines.push('');
  lines.push(
    `⏱️ මුළු ගමන් කාලය: ${
      best.totalJourneyMinutes !== null
        ? `${formatDurationCompact(best.totalJourneyMinutes, 'si')} (${best.isTotalTimeEstimated ? 'ඇස්තමේන්තුගත' : 'නිශ්චිත'})`
        : 'සඳහන් නැත'
    }`
  );
  lines.push(
    `⏳ මුළු බලා සිටීමේ කාලය: ${
      best.transfersCount === 0
        ? 'විනාඩි 0 (සෘජු බස් සේවාව)'
        : best.totalWaitingMinutes !== null
        ? `${formatDurationCompact(best.totalWaitingMinutes, 'si')} (${best.transfers.some((t) => t.isWaitingEstimated) ? 'ඇස්තමේන්තුගත' : 'නිශ්චිත'})`
        : 'කාලසටහන් මත රඳා පවතී (නිශ්චිත නැත)'
    }`
  );
  lines.push(
    `📏 මුළු ගමන් දුර: ${
      best.totalDistanceKm !== null
        ? `${best.totalDistanceKm} km`
        : 'සඳහන් නැත'
    }`
  );

  const allGreenAlts = [...plan.alternativeOptions, ...plan.extraOptions];
  if (allGreenAlts.length > 0) {
    lines.push('');
    lines.push('🟢 OTHER ALTERNATIVES');
    allGreenAlts.forEach((alt) => {
      const code = String(alt.rank).padStart(2, '0');
      lines.push('');
      lines.push(`🟢 OPTION ${code}`);
      lines.push(`• ගමන් මාර්ගය: ${alt.pathTowns.map((p) => p.townSi).join(' → ')}`);
      lines.push(`• භාවිත කරන රූට්: ${alt.legs.map((l) => l.routeNumber).join(' + ')}`);
      lines.push(`• බස් මාරු කිරීම්: ${alt.transfersCount}`);
      lines.push(
        `• මුළු ගමන් කාලය: ${
          alt.totalJourneyMinutes !== null
            ? `${formatDurationCompact(alt.totalJourneyMinutes, 'si')}${alt.isTotalTimeEstimated ? ' (ඇස්තමේන්තුගත)' : ''}`
            : 'සඳහන් නැත'
        }`
      );
      lines.push(
        `• බලා සිටීමේ කාලය: ${
          alt.transfersCount === 0
            ? 'විනාඩි 0'
            : alt.totalWaitingMinutes !== null
            ? `${formatDurationCompact(alt.totalWaitingMinutes, 'si')}${alt.transfers.some((t) => t.isWaitingEstimated) ? ' (ඇස්තමේන්තුගත)' : ''}`
            : 'කාලසටහන් මත රඳා පවතී'
        }`
      );
    });
  }

  lines.push('');
  lines.push('🔴 FINAL RECOMMENDATION');
  lines.push(language === 'en' ? plan.finalRecommendationEn : plan.finalRecommendationSi);

  return lines.join('\n');
}
