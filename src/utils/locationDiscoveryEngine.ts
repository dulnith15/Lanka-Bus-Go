import {
  AppDatabaseState,
  BusRouteRecord,
  DirectionBucket,
  DirectionStopRecord,
  LocationDetectionResponse,
  LocationRecord,
  LocationRouteMappingRecord,
  NearbyBusStopSummary,
  RouteDirectionRecord,
  RouteStopRecord
} from '../types/database';
import { calculateDistanceKm } from '../data/sriLankaTowns';
import { buildMasterConfirmedStops, buildMasterLocations } from '../data/sriLankaLocations';
import {
  buildDirectionRecordsForRoute,
  matchesTown,
  normalizeTownName,
  parseDepartureTimeToMinutes
} from './directionBuilder';

const COLOMBO_COORDS = { lat: 6.9344, lng: 79.8428 };

// Western metro hubs situated directly on approaches into Colombo Fort / Pettah
const COLOMBO_APPROACH_HUBS = [
  'colombo',
  'pettah',
  'fort',
  'colombo fort',
  'makumbura multimodal hub',
  'makumbura',
  'kottawa',
  'maharagama',
  'dehiwala',
  'wellawatta',
  'kollupitiya',
  'kadawatha',
  'kaduwela',
  'peliyagoda',
  'battaramulla'
];

/**
 * Searches all known Sri Lankan LOCATIONS (cities, towns, villages, junctions, confirmed stops)
 * in Sinhala, English, and spelling/alternative variants.
 */
export function searchLocations(
  query: string,
  allStops: RouteStopRecord[]
): LocationRecord[] {
  const master = buildMasterLocations(allStops);
  const qRaw = query.trim();
  if (!qRaw) {
    // Prioritize Kumarakanda & popular coastal/interprovincial hubs at the top of default suggestions
    const featuredOrder = [
      'Kumarakanda',
      'Hikkaduwa',
      'Dodanduwa',
      'Colombo',
      'Galle',
      'Matara',
      'Akuressa',
      'Deniyaya',
      'Kandy',
      'Kurunegala',
      'Ja-Ela'
    ];
    return [...master]
      .sort((a, b) => {
        const idxA = featuredOrder.indexOf(a.nameEn);
        const idxB = featuredOrder.indexOf(b.nameEn);
        if (idxA !== -1 && idxB !== -1) return idxA - idxB;
        if (idxA !== -1) return -1;
        if (idxB !== -1) return 1;
        return (b.nearby_bus_stops[0]?.servingRoutesCount || 0) - (a.nearby_bus_stops[0]?.servingRoutesCount || 0);
      })
      .slice(0, 12);
  }

  const qNorm = normalizeTownName(qRaw);
  const qCompact = qNorm.replace(/\s+/g, '');

  const scored: { loc: LocationRecord; score: number }[] = [];

  for (const loc of master) {
    let score = 0;
    const enNorm = normalizeTownName(loc.nameEn);
    const enCompact = enNorm.replace(/\s+/g, '');

    if (enNorm === qNorm || loc.nameSi === qRaw || enCompact === qCompact) {
      score = 100;
    } else if (loc.alternative_names.some((alt) => normalizeTownName(alt) === qNorm || alt.trim() === qRaw)) {
      score = 95;
    } else if (matchesTown(loc.nameSi, loc.nameEn, qRaw)) {
      score = 85;
    } else if (loc.alternative_names.some((alt) => matchesTown(alt, alt, qRaw))) {
      score = 80;
    } else if (
      enCompact.includes(qCompact) ||
      loc.nameSi.includes(qRaw) ||
      loc.alternative_names.some((alt) => normalizeTownName(alt).includes(qNorm) || alt.includes(qRaw))
    ) {
      score = 65;
    }

    if (score > 0) {
      // Slight tie-breaker for villages/confirmed hubs
      scored.push({ loc, score });
    }
  }

  return scored
    .sort((a, b) => b.score - a.score || a.loc.nameEn.localeCompare(b.loc.nameEn))
    .map((s) => s.loc)
    .slice(0, 15);
}

/**
 * Resolves map-picked coordinates into a structured LocationRecord
 * populated with nearby confirmed BUS_STOPS.
 */
export function resolveLocationFromCoordinates(
  latitude: number,
  longitude: number,
  allStops: RouteStopRecord[],
  customNameSi?: string,
  customNameEn?: string
): LocationRecord {
  const confirmedStops = buildMasterConfirmedStops(allStops);
  const withDist: NearbyBusStopSummary[] = confirmedStops
    .map((cs) => ({
      ...cs,
      distanceKm: calculateDistanceKm(latitude, longitude, cs.latitude, cs.longitude)
    }))
    .sort((a, b) => a.distanceKm - b.distanceKm);

  const master = buildMasterLocations(allStops);
  // Check if selected coordinate is within 0.6 km of an existing named location (e.g. Kumarakanda)
  let closestKnown: LocationRecord | null = null;
  let closestKnownDist = 0.6;
  for (const m of master) {
    const d = calculateDistanceKm(latitude, longitude, m.latitude, m.longitude);
    if (d <= closestKnownDist) {
      closestKnownDist = d;
      closestKnown = m;
    }
  }

  if (closestKnown && !customNameEn && !customNameSi) {
    return closestKnown;
  }

  const nearestStop = withDist[0];
  const labelEn =
    customNameEn ||
    (nearestStop
      ? `Map Point near ${nearestStop.townEn} (${latitude.toFixed(4)}, ${longitude.toFixed(4)})`
      : `Map Location (${latitude.toFixed(4)}, ${longitude.toFixed(4)})`);
  const labelSi =
    customNameSi ||
    (nearestStop
      ? `${nearestStop.townSi} අසල තෝරාගත් ස්ථානය`
      : `තෝරාගත් ස්ථානය (${latitude.toFixed(4)}, ${longitude.toFixed(4)})`);

  return {
    location_id: `LOC_PIN_${latitude.toFixed(4)}_${longitude.toFixed(4)}`,
    location_name: `${labelSi} (${labelEn})`,
    nameSi: labelSi,
    nameEn: labelEn,
    latitude,
    longitude,
    alternative_names: [labelEn, labelSi],
    nearby_bus_stops: withDist.slice(0, 10),
    location_type: 'JUNCTION',
    district: nearestStop ? undefined : undefined
  };
}

/**
 * Classifies a boardable direction record starting at `boardingIdx` into:
 * - 'TOWARDS_COLOMBO': Travelling toward Colombo / Colombo metro gateways
 * - 'OPPOSITE_DIRECTION': Travelling away from Colombo (or along provincial corridors away from Colombo)
 */
export function classifyDirectionBucket(
  stops: DirectionStopRecord[],
  boardingIdx: number
): DirectionBucket {
  if (boardingIdx < 0 || boardingIdx >= stops.length - 1) {
    return 'OPPOSITE_DIRECTION';
  }

  const boardingStop = stops[boardingIdx];
  const downstreamStops = stops.slice(boardingIdx + 1);

  // 1. Direct Colombo downstream stop check
  const hitsColombo = downstreamStops.some((s) => matchesTown(s.townSi, s.townEn, 'Colombo'));
  if (hitsColombo) {
    return 'TOWARDS_COLOMBO';
  }

  // 2. If boarding itself IS Colombo -> any departure is outward (Opposite Direction / Outstation)
  if (matchesTown(boardingStop.townSi, boardingStop.townEn, 'Colombo')) {
    return 'OPPOSITE_DIRECTION';
  }

  // 3. Check if bus is heading toward major Colombo gateway hubs (Makumbura, Kaduwela, Maharagama, Panadura)
  const hitsGatewayHub = downstreamStops.some((s) =>
    COLOMBO_APPROACH_HUBS.some((h) => normalizeTownName(s.townEn) === h)
  );
  if (hitsGatewayHub) {
    const distBoardingToColombo = calculateDistanceKm(
      boardingStop.latitude,
      boardingStop.longitude,
      COLOMBO_COORDS.lat,
      COLOMBO_COORDS.lng
    );
    const minDownstreamToColombo = Math.min(
      ...downstreamStops.map((s) =>
        calculateDistanceKm(s.latitude, s.longitude, COLOMBO_COORDS.lat, COLOMBO_COORDS.lng)
      )
    );
    if (minDownstreamToColombo < distBoardingToColombo) {
      return 'TOWARDS_COLOMBO';
    }
  }

  // 4. For coastal/interprovincial routes that do not reach Colombo directly (e.g. Galle -> Colombo direction partial or vice-versa):
  // If downstream terminal is strictly much closer to Colombo than upstream origin AND downstream distance to Colombo < boarding distance to Colombo by >= 15km along an A1/A2/A3/A4 trunk heading to Western Province:
  const lastStop = stops[stops.length - 1];
  const distBoardingToColombo = calculateDistanceKm(
    boardingStop.latitude,
    boardingStop.longitude,
    COLOMBO_COORDS.lat,
    COLOMBO_COORDS.lng
  );
  const distDestToColombo = calculateDistanceKm(
    lastStop.latitude,
    lastStop.longitude,
    COLOMBO_COORDS.lat,
    COLOMBO_COORDS.lng
  );

  // Only classify as Towards Colombo if destination terminates near Colombo/Western hub (< 38km from Colombo Fort)
  if (distDestToColombo <= 38 && distDestToColombo < distBoardingToColombo) {
    return 'TOWARDS_COLOMBO';
  }

  return 'OPPOSITE_DIRECTION';
}

export interface DetectLocationOptions {
  radiusKm: number; // 0 = exact stop name match only; >0 = Haversine radius to confirmed BUS_STOPS
  categoryFilter?: string;
  routeFilter?: string;
}

/**
 * Core Intelligent Location-Based Bus Detection Engine (100% PDF/TXT Grounded).
 *
 * CRITICAL GUARANTEES:
 * 1. Matches ONLY confirmed stopping points stored in ROUTE_STOPS / BUS_STOPS.
 * 2. NEVER displays a bus merely because its roadGeometry polyline passes near the location.
 * 3. Separates matched directions strictly into TOWARDS_COLOMBO vs OPPOSITE_DIRECTION.
 * 4. Never fabricates departure times ("Time Not Available" when unrecorded).
 */
export function detectBusesForLocation(
  location: LocationRecord,
  routes: BusRouteRecord[],
  allStops: RouteStopRecord[],
  options: DetectLocationOptions
): LocationDetectionResponse {
  const { radiusKm, categoryFilter = 'ALL', routeFilter = '' } = options;

  const confirmedStops = buildMasterConfirmedStops(allStops);

  // Step 1: Identify confirmed BUS_STOPS matching location directly OR within configurable radiusKm
  const nearbyConfirmedStops: NearbyBusStopSummary[] = confirmedStops
    .map((cs) => ({
      ...cs,
      distanceKm: calculateDistanceKm(location.latitude, location.longitude, cs.latitude, cs.longitude)
    }))
    .filter((cs) => {
      const exactName = matchesTown(cs.townSi, cs.townEn, location.nameEn) || matchesTown(cs.townSi, cs.townEn, location.nameSi);
      if (exactName) return true;
      if (radiusKm <= 0) return false;
      return cs.distanceKm <= radiusKm;
    })
    .sort((a, b) => a.distanceKm - b.distanceKm);

  // Step 2: Scan entire bus route database & independent FORWARD/REVERSE directions
  const allMatches: LocationRouteMappingRecord[] = [];
  const seenDirKeys = new Set<string>();
  let excludedNonStoppingCount = 0;

  const rFilterNorm = routeFilter.trim().toLowerCase();

  for (const route of routes) {
    if (categoryFilter !== 'ALL' && route.category !== categoryFilter) continue;
    if (
      rFilterNorm &&
      !route.routeNumber.toLowerCase().includes(rFilterNorm) &&
      !route.recordNumber.toLowerCase().includes(rFilterNorm) &&
      !route.operatorName.toLowerCase().includes(rFilterNorm)
    ) {
      continue;
    }

    const directions: RouteDirectionRecord[] =
      route.directionRecords && route.directionRecords.length > 0
        ? route.directionRecords
        : buildDirectionRecordsForRoute(route, allStops);

    let routeMatchedAnyStop = false;

    for (const dir of directions) {
      const orderedStops = dir.stops;
      if (orderedStops.length < 2) continue;

      const dedupeKey = `${route.id}|${dir.direction_id}`;
      if (seenDirKeys.has(dedupeKey)) continue;

      // Find closest confirmed boardable stop in orderedStops (exclude final terminal where bus ends)
      let bestStopIdx = -1;
      let bestDist = Infinity;
      let bestIsExact = false;

      for (let i = 0; i < orderedStops.length - 1; i++) {
        const st = orderedStops[i];
        const exactByName =
          matchesTown(st.townSi, st.townEn, location.nameEn) ||
          matchesTown(st.townSi, st.townEn, location.nameSi);

        const distKm = calculateDistanceKm(
          location.latitude,
          location.longitude,
          st.latitude,
          st.longitude
        );

        const qualifies = exactByName || (radiusKm > 0 && distKm <= radiusKm);
        if (!qualifies) continue;

        // Pick closest stop (prefer exact name match, then smallest Haversine distance)
        if (
          bestStopIdx === -1 ||
          (exactByName && !bestIsExact) ||
          (exactByName === bestIsExact && distKm < bestDist)
        ) {
          bestStopIdx = i;
          bestDist = exactByName && distKm < 0.2 ? 0 : distKm;
          bestIsExact = exactByName;
        }
      }

      if (bestStopIdx === -1) continue;

      routeMatchedAnyStop = true;
      seenDirKeys.add(dedupeKey);

      const boardingStop = orderedStops[bestStopIdx];
      const bucket = classifyDirectionBucket(orderedStops, bestStopIdx);

      allMatches.push({
        mapping_id: `MAP_${location.location_id}_${dir.direction_id}`,
        location_id: location.location_id,
        route,
        direction: dir,
        direction_bucket: bucket,
        confirmed_stop_id: `${route.id}_STOP_${boardingStop.stop_sequence}`,
        confirmed_stop_name_si: boardingStop.townSi,
        confirmed_stop_name_en: boardingStop.townEn,
        confirmed_stop_lat: boardingStop.latitude,
        confirmed_stop_lng: boardingStop.longitude,
        distance_km_from_location: Math.round(bestDist * 10) / 10,
        is_exact_stop_match: bestIsExact,
        boarding_stop_sequence: boardingStop.stop_sequence,
        departure_time: boardingStop.departure_time, // Strict DB value or null
        service_category: route.category,
        fare_lkr: route.fareLkr ?? null
      });
    }

    // Track excluded express/skip-stop routes whose polyline runs near `location` WITHOUT stopping!
    if (!routeMatchedAnyStop && route.roadGeometry && route.roadGeometry.length > 0) {
      const effectiveRadius = Math.max(radiusKm, 2);
      const passesNearRoad = route.roadGeometry.some(
        ([lat, lng]) => calculateDistanceKm(location.latitude, location.longitude, lat, lng) <= effectiveRadius
      );
      if (passesNearRoad) {
        excludedNonStoppingCount++;
      }
    }
  }

  // Sort results: Closest boarding stop first, then chronological departure times (00:00 -> 23:59), then routeNumber
  const sortMappings = (a: LocationRouteMappingRecord, b: LocationRouteMappingRecord) => {
    if (a.is_exact_stop_match !== b.is_exact_stop_match) {
      return a.is_exact_stop_match ? -1 : 1;
    }
    if (Math.abs(a.distance_km_from_location - b.distance_km_from_location) >= 0.2) {
      return a.distance_km_from_location - b.distance_km_from_location;
    }
    const minA = parseDepartureTimeToMinutes(a.departure_time);
    const minB = parseDepartureTimeToMinutes(b.departure_time);
    if (minA !== null && minB !== null && minA !== minB) return minA - minB;
    if (minA !== null && minB === null) return -1;
    if (minA === null && minB !== null) return 1;
    return a.route.routeNumber.localeCompare(b.route.routeNumber);
  };

  allMatches.sort(sortMappings);

  return {
    location,
    radiusKm,
    nearbyConfirmedStops,
    towardsColombo: allMatches.filter((m) => m.direction_bucket === 'TOWARDS_COLOMBO'),
    oppositeDirection: allMatches.filter((m) => m.direction_bucket === 'OPPOSITE_DIRECTION'),
    allMatches,
    excludedNonStoppingCount
  };
}

/**
 * Generates normalized records across PDF-grounded relational tables:
 * LOCATIONS, BUS_DIRECTIONS, LOCATION_ROUTE_MAPPING.
 */
export function buildLocationRelationalSnapshot(state: AppDatabaseState) {
  const LOCATIONS = buildMasterLocations(state.stops);

  const BUS_DIRECTIONS: RouteDirectionRecord[] = [];
  for (const r of state.routes) {
    const dirs =
      r.directionRecords && r.directionRecords.length > 0
        ? r.directionRecords
        : buildDirectionRecordsForRoute(r, state.stops);
    BUS_DIRECTIONS.push(...dirs);
  }

  // Index location lookup by normalized English town name
  const locationIdByEn = new Map<string, { id: string; nameEn: string }>();
  for (const l of LOCATIONS) {
    locationIdByEn.set(normalizeTownName(l.nameEn), { id: l.location_id, nameEn: l.nameEn });
  }

  const LOCATION_ROUTE_MAPPING: {
    mapping_id: string;
    location_id: string;
    location_name: string;
    route_id: string;
    route_number: string;
    direction_id: string;
    direction_bucket: DirectionBucket;
    confirmed_stop_en: string;
    distance_km: number;
    departure_time: string | null;
  }[] = [];

  const seenMapIds = new Set<string>();

  // 1. Direct confirmed-stop mappings from all BUS_DIRECTIONS
  for (const r of state.routes) {
    const dirs =
      r.directionRecords && r.directionRecords.length > 0
        ? r.directionRecords
        : buildDirectionRecordsForRoute(r, state.stops);

    for (const dir of dirs) {
      for (let i = 0; i < dir.stops.length - 1; i++) {
        const st = dir.stops[i];
        const locMeta = locationIdByEn.get(normalizeTownName(st.townEn));
        if (!locMeta) continue;
        const mapId = `MAP_${locMeta.id}_${dir.direction_id}`;
        if (seenMapIds.has(mapId)) continue;
        seenMapIds.add(mapId);

        LOCATION_ROUTE_MAPPING.push({
          mapping_id: mapId,
          location_id: locMeta.id,
          location_name: locMeta.nameEn,
          route_id: r.id,
          route_number: r.routeNumber,
          direction_id: dir.direction_id,
          direction_bucket: classifyDirectionBucket(dir.stops, i),
          confirmed_stop_en: st.townEn,
          distance_km: 0,
          departure_time: st.departure_time
        });
      }
    }
  }

  // 2. Proximity village mappings (e.g., Kumarakanda 5 km radius via confirmed Dodanduwa/Rathgama/Hikkaduwa)
  const kumLoc = LOCATIONS.find((l) => l.location_id === 'LOC_KUMARAKANDA');
  if (kumLoc) {
    const det = detectBusesForLocation(kumLoc, state.routes, state.stops, {
      radiusKm: 5
    });
    for (const m of det.allMatches) {
      if (seenMapIds.has(m.mapping_id)) continue;
      seenMapIds.add(m.mapping_id);
      LOCATION_ROUTE_MAPPING.push({
        mapping_id: m.mapping_id,
        location_id: kumLoc.location_id,
        location_name: kumLoc.nameEn,
        route_id: m.route.id,
        route_number: m.route.routeNumber,
        direction_id: m.direction.direction_id,
        direction_bucket: m.direction_bucket,
        confirmed_stop_en: m.confirmed_stop_name_en,
        distance_km: m.distance_km_from_location,
        departure_time: m.departure_time
      });
    }
  }

  return {
    LOCATIONS,
    BUS_DIRECTIONS,
    LOCATION_ROUTE_MAPPING
  };
}
