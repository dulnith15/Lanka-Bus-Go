import {
  AppDatabaseState,
  BusRouteRecord,
  BusTimetableRecord,
  PdfDuplicateIssue,
  PdfSourceFileRecord,
  VerificationStatus
} from '../types/database';
import { RAW_PDF_RECORDS, buildInitialPdfDatabase } from '../data/initialPdfDatabase';
import { buildDirectionRecordsForRoute, normalizeTownName } from './directionBuilder';
import { buildLocationRelationalSnapshot } from './locationDiscoveryEngine';

export interface PdfIntegrityAuditResult {
  intact: boolean;
  totalExpectedRecords: number;
  totalCurrentRoutes: number;
  totalConfirmedStops: number;
  totalDirections: number;
  routesWithFare: number;
  routesWithTimetable: number;
  routesWithDistance: number;
  missingRecordNumbers: string[];
  duplicateIssues: PdfDuplicateIssue[];
  discrepancies: string[];
}

export function detectPdfDuplicates(routes: BusRouteRecord[]): PdfDuplicateIssue[] {
  const issues: PdfDuplicateIssue[] = [];

  // 1. Check duplicate record numbers (e.g., two routes sharing "054")
  const byRecordNumber = new Map<string, BusRouteRecord[]>();
  for (const r of routes) {
    const key = r.recordNumber.trim();
    const list = byRecordNumber.get(key) || [];
    list.push(r);
    byRecordNumber.set(key, list);
  }

  for (const [recNo, list] of byRecordNumber.entries()) {
    if (list.length > 1) {
      issues.push({
        id: `DUP_REC_${recNo}`,
        type: 'DUPLICATE_RECORD_NUMBER',
        recordNumbers: list.map((x) => x.recordNumber),
        routeNumber: list[0].routeNumber,
        summary: `Duplicate record number #${recNo} found across ${list.length} records.`
      });
    }
  }

  // 2. Check exact route signature duplicates (same routeNumber + origin + destination + operator)
  const bySignature = new Map<string, BusRouteRecord[]>();
  for (const r of routes) {
    const sig = [
      r.routeNumber.trim().toUpperCase(),
      normalizeTownName(r.originEn || r.originSi),
      normalizeTownName(r.destinationEn || r.destinationSi),
      r.operatorName.trim().toUpperCase()
    ].join('|');
    const list = bySignature.get(sig) || [];
    list.push(r);
    bySignature.set(sig, list);
  }

  for (const [sig, list] of bySignature.entries()) {
    if (list.length > 1) {
      issues.push({
        id: `DUP_SIG_${list.map((x) => x.recordNumber).join('_')}`,
        type: 'DUPLICATE_ROUTE_SIGNATURE',
        recordNumbers: list.map((x) => x.recordNumber),
        routeNumber: list[0].routeNumber,
        summary: `Exact duplicate route signature (${sig.replace(/\|/g, ' · ')}) on records #${list
          .map((x) => x.recordNumber)
          .join(', #')}.`
      });
    }
  }

  return issues;
}

export function verifyPdfOnlyIntegrity(state: AppDatabaseState): PdfIntegrityAuditResult {
  const baseline = buildInitialPdfDatabase();
  const baselineByRec = new Map(baseline.routes.map((r) => [r.recordNumber, r]));
  const currentByRec = new Map(state.routes.map((r) => [r.recordNumber, r]));

  const missingRecordNumbers: string[] = [];
  const discrepancies: string[] = [];

  for (const raw of RAW_PDF_RECORDS) {
    const cur = currentByRec.get(raw.recordNumber);
    const base = baselineByRec.get(raw.recordNumber);
    if (!cur) {
      missingRecordNumbers.push(raw.recordNumber);
      continue;
    }
    if (!base) continue;

    if (cur.originSi !== base.originSi || cur.destinationSi !== base.destinationSi) {
      discrepancies.push(`#${raw.recordNumber}: Origin/Destination modified from source.`);
    }
    if ((cur.fareLkr ?? null) !== (base.fareLkr ?? null)) {
      discrepancies.push(`#${raw.recordNumber}: Fare changed from original (${base.fareLkr ?? 'Unrecorded'}).`);
    }
    if ((cur.timetables?.length || 0) !== (base.timetables?.length || 0)) {
      discrepancies.push(`#${raw.recordNumber}: Timetable entry count differs from source.`);
    }
    if (cur.stopsCount !== base.stopsCount) {
      discrepancies.push(`#${raw.recordNumber}: Stop sequence length differs (${cur.stopsCount} vs ${base.stopsCount}).`);
    }
  }

  const duplicateIssues = detectPdfDuplicates(state.routes);
  const totalDirections = state.routes.reduce((sum, r) => {
    const dirs =
      r.directionRecords && r.directionRecords.length > 0
        ? r.directionRecords
        : buildDirectionRecordsForRoute(r, state.stops);
    return sum + dirs.length;
  }, 0);

  return {
    intact:
      missingRecordNumbers.length === 0 &&
      discrepancies.length === 0 &&
      duplicateIssues.length === 0,
    totalExpectedRecords: RAW_PDF_RECORDS.length,
    totalCurrentRoutes: state.routes.length,
    totalConfirmedStops: state.stops.length,
    totalDirections,
    routesWithFare: state.routes.filter((r) => r.fareLkr !== null && r.fareLkr !== undefined).length,
    routesWithTimetable: state.routes.filter((r) => (r.timetables?.length || 0) > 0).length,
    routesWithDistance: state.routes.filter((r) => r.distanceKm !== null && r.distanceKm !== undefined).length,
    missingRecordNumbers,
    duplicateIssues,
    discrepancies
  };
}

export function buildPdfRelationalSnapshot(state: AppDatabaseState) {
  const defaultSource = 'User Uploaded PDF/TXT Archive (001–075)';

  // 1. BUS_ROUTES
  const BUS_ROUTES = state.routes.map((r) => ({
    id: r.id,
    recordNumber: r.recordNumber,
    routeNumber: r.routeNumber,
    operatorId: r.operatorId,
    originSi: r.originSi,
    originEn: r.originEn,
    destinationSi: r.destinationSi,
    destinationEn: r.destinationEn,
    category: r.category,
    distanceKm: r.distanceKm,
    travelTimeText: r.travelTimeText,
    fareLkr: r.fareLkr ?? null,
    dataSource: r.dataSource || defaultSource,
    lastUpdatedAt: r.updatedAt,
    verificationStatus: (r.verificationStatus || 'VERIFIED') as VerificationStatus,
    accuracyStatus:
      r.accuracyStatus || (r.timetables && r.timetables.length > 0 ? 'ACCURATE' : 'MISSING_TIMETABLE')
  }));

  // 2. BUS_STOPS (Deduplicated master stops directory strictly from confirmed stops)
  const stopMasterMap = new Map<
    string,
    {
      id: string;
      townSi: string;
      townEn: string;
      latitude: number;
      longitude: number;
      dataSource: string;
      lastUpdatedAt: string;
      verificationStatus: VerificationStatus;
      accuracyStatus: string;
    }
  >();

  for (const s of state.stops) {
    const key = s.townEn.toLowerCase().trim() || s.townSi.trim();
    if (!stopMasterMap.has(key)) {
      stopMasterMap.set(key, {
        id: `MASTER_${key.replace(/[^a-z0-9]/gi, '_').toUpperCase()}`,
        townSi: s.townSi,
        townEn: s.townEn,
        latitude: s.latitude,
        longitude: s.longitude,
        dataSource: s.dataSource || defaultSource,
        lastUpdatedAt: s.lastUpdatedAt || new Date().toISOString(),
        verificationStatus: s.verificationStatus || 'VERIFIED',
        accuracyStatus: s.accuracyStatus || 'ACCURATE'
      });
    }
  }
  const BUS_STOPS = [...stopMasterMap.values()];

  // 3. ROUTE_STOPS
  const ROUTE_STOPS = state.stops.map((s) => ({
    id: s.id,
    routeId: s.routeId,
    stopOrder: s.stopOrder,
    townSi: s.townSi,
    townEn: s.townEn,
    distanceKmFromStart: s.distanceKmFromStart,
    dataSource: s.dataSource || defaultSource,
    lastUpdatedAt: s.lastUpdatedAt || new Date().toISOString(),
    verificationStatus: s.verificationStatus || 'VERIFIED',
    accuracyStatus: s.accuracyStatus || 'ACCURATE'
  }));

  // 4. BUS_TIMETABLES (100% verbatim from uploaded files)
  const BUS_TIMETABLES: BusTimetableRecord[] = [];
  for (const r of state.routes) {
    if (r.timetables && r.timetables.length > 0) {
      r.timetables.forEach((tt, idx) => {
        BUS_TIMETABLES.push({
          id: `TT_${r.id}_${idx + 1}`,
          routeId: r.id,
          routeNumber: r.routeNumber,
          direction: tt.direction,
          firstDeparture: tt.times[0]?.time || null,
          lastDeparture: tt.times[tt.times.length - 1]?.time || null,
          departureTimes: tt.times,
          operatingDays: tt.operatingDays || 'Daily',
          hasVerifiedTimes: tt.times.length > 0,
          dataSource: r.dataSource || defaultSource,
          lastUpdatedAt: r.updatedAt,
          verificationStatus: r.verificationStatus || 'VERIFIED',
          accuracyStatus: tt.times.length > 0 ? 'ACCURATE' : 'MISSING_TIMETABLE'
        });
      });
    } else {
      BUS_TIMETABLES.push({
        id: `TT_${r.id}_NONE`,
        routeId: r.id,
        routeNumber: r.routeNumber,
        direction: `${r.originEn} ↔ ${r.destinationEn}`,
        firstDeparture: null,
        lastDeparture: null,
        departureTimes: [],
        operatingDays: 'Not Recorded in PDF',
        hasVerifiedTimes: false,
        dataSource: r.dataSource || defaultSource,
        lastUpdatedAt: r.updatedAt,
        verificationStatus: r.verificationStatus || 'VERIFIED',
        accuracyStatus: 'MISSING_TIMETABLE'
      });
    }
  }

  // 5. BUS_OPERATORS
  const BUS_OPERATORS = state.operators.map((op) => ({
    ...op,
    dataSource: op.dataSource || defaultSource,
    lastUpdatedAt: op.updatedAt,
    verificationStatus: op.verificationStatus || ('VERIFIED' as VerificationStatus),
    accuracyStatus: op.accuracyStatus || 'ACCURATE'
  }));

  // 6. DATA_SOURCES (Strict 3 uploaded PDF/TXT files)
  const DATA_SOURCES: PdfSourceFileRecord[] =
    state.pdfSources && state.pdfSources.length > 0
      ? state.pdfSources
      : buildInitialPdfDatabase().pdfSources || [];

  // 7. Location & Direction relational tables (BUS_DIRECTIONS, LOCATIONS, LOCATION_ROUTE_MAPPING)
  const locationRelational = buildLocationRelationalSnapshot(state);

  return {
    BUS_ROUTES,
    BUS_STOPS,
    ROUTE_STOPS,
    BUS_TIMETABLES,
    BUS_OPERATORS,
    BUS_DIRECTIONS: locationRelational.BUS_DIRECTIONS,
    LOCATIONS: locationRelational.LOCATIONS,
    LOCATION_ROUTE_MAPPING: locationRelational.LOCATION_ROUTE_MAPPING,
    DATA_SOURCES,
    DATA_UPDATE_HISTORY: state.pdfUpdateHistory || []
  };
}
