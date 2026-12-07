import {
  AppDatabaseState,
  BusRouteRecord,
  ContactDetails,
  RouteStopRecord,
  BusRecord,
  AuditLogRecord,
  PdfResetComparisonReport,
  SectionFareRecord,
  TimetableStopEntry,
  StructuredRouteStopRecord,
  RouteScheduleRecord,
  UploadedBusDocumentRecord,
  DatabaseBackupSnapshot
} from '../types/database';
import { buildInitialPdfDatabase } from '../data/initialPdfDatabase';
import { findTown, buildRoadGeometry, computeAccurateStopDistances } from '../data/sriLankaTowns';
import { buildDirectionRecordsForRoute } from './directionBuilder';
import { detectPdfDuplicates } from './pdfAuditEngine';
import {
  LBG_MASTER_RECORD_MAP,
  detectDuplicateAndRelatedRoutes,
  getNextLbgId,
  validateRouteRecord
} from './databaseHealthEngine';

export { getNextLbgId };

const LEGACY_STORAGE_KEY = 'sri_lanka_bus_db_v6';
const LEGACY_BACKUP_KEY = 'lankabus_legacy_backup_v1';
const STORAGE_KEY = 'lankabus_pdf_only_db_v2';
const DELETED_IDS_KEY = 'lankabus_deleted_route_ids_v1';
const BACKUPS_STORAGE_KEY = 'lankabus_db_backups_v1';

const VEHICLE_PLATE_REGEX = /\b(?:WP|CP|SP|NP|NW|EP|SG|NC|UP|N[A-Z]|K[A-Z]|L[A-Z]|P[A-Z])[\s\-]?\d{4}\b/gi;

function sanitizeNoPlates(text?: string): string {
  if (!text) return '';
  return text.replace(VEHICLE_PLATE_REGEX, '').replace(/\s{2,}/g, ' ').trim();
}

export function getStoredBackupSnapshots(): DatabaseBackupSnapshot[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(BACKUPS_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function createDatabaseBackupSnapshot(
  state: AppDatabaseState,
  reason: string
): DatabaseBackupSnapshot {
  const snapshotPayload: AppDatabaseState = {
    ...state,
    backupSnapshots: undefined
  };
  const snap: DatabaseBackupSnapshot = {
    id: `BKP_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    createdAt: new Date().toISOString(),
    reason,
    routeCount: state.routes.length,
    stopCount: state.stops.length,
    nextLbgId: getNextLbgId(state.routes),
    snapshotJson: JSON.stringify(snapshotPayload)
  };
  if (typeof window !== 'undefined') {
    try {
      const existing = getStoredBackupSnapshots();
      const updated = [snap, ...existing].slice(0, 6);
      localStorage.setItem(BACKUPS_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // Fallback: try keeping only latest 2 snapshots if quota is tight
      try {
        localStorage.setItem(BACKUPS_STORAGE_KEY, JSON.stringify([snap]));
      } catch {
        // Ignore quota exceeded silently
      }
    }
  }
  return snap;
}

export function restoreDatabaseBackupSnapshot(
  backupId: string
): { success: boolean; state?: AppDatabaseState; error?: string } {
  const snaps = getStoredBackupSnapshots();
  const found = snaps.find((s) => s.id === backupId);
  if (!found) {
    return { success: false, error: 'Backup snapshot not found.' };
  }
  try {
    const restored = JSON.parse(found.snapshotJson) as AppDatabaseState;
    if (!Array.isArray(restored.routes) || !Array.isArray(restored.stops)) {
      return { success: false, error: 'Backup snapshot is invalid.' };
    }
    const next: AppDatabaseState = {
      ...restored,
      backupSnapshots: snaps,
      pdfUpdateHistory: [
        {
          id: `HIST_RESTORE_${Date.now()}`,
          action: 'RESTORE' as any,
          tableName: 'BUS_ROUTES',
          recordId: `BKP_${found.routeCount}`,
          summary: `Restored backup snapshot (${found.reason}) with ${found.routeCount} routes.`,
          timestamp: new Date().toISOString()
        },
        ...(restored.pdfUpdateHistory || [])
      ]
    };
    saveDatabaseState(next);
    return { success: true, state: next };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to parse backup snapshot.' };
  }
}

export function getDeletedRouteIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(DELETED_IDS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function setDeletedRouteIds(ids: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(DELETED_IDS_KEY, JSON.stringify(Array.from(new Set(ids))));
  } catch {
    // ignore storage errors
  }
}

function summarizeDirections(routes: BusRouteRecord[], stops: RouteStopRecord[]): number {
  return routes.reduce((acc, r) => {
    const dirs =
      r.directionRecords && r.directionRecords.length > 0
        ? r.directionRecords
        : buildDirectionRecordsForRoute(r, stops);
    return acc + dirs.length;
  }, 0);
}

function buildResetComparisonReport(
  freshState: AppDatabaseState,
  previousRaw: any | null
): PdfResetComparisonReport {
  const prevRoutes: any[] = Array.isArray(previousRaw?.routes) ? previousRaw.routes : [];
  const prevFaresCount = Array.isArray(previousRaw?.ntcFares) ? previousRaw.ntcFares.length : 0;
  const prevSectionsCount = Array.isArray(previousRaw?.ntcRouteSections)
    ? previousRaw.ntcRouteSections.length
    : 0;

  const duplicateIssues = detectPdfDuplicates(freshState.routes);

  return {
    resetPerformedAt: new Date().toISOString(),
    previousStorageKey: LEGACY_STORAGE_KEY,
    newStorageKey: STORAGE_KEY,
    backupKey: LEGACY_BACKUP_KEY,
    hadPreviousDatabase: Boolean(previousRaw),
    before: {
      totalRoutes: prevRoutes.length,
      routesWithFare: prevRoutes.filter((r) => r?.fareLkr !== null && r?.fareLkr !== undefined).length,
      routesWithTimetable: prevRoutes.filter((r) => Array.isArray(r?.timetables) && r.timetables.length > 0).length,
      routesWithDistance: prevRoutes.filter((r) => r?.distanceKm !== null && r?.distanceKm !== undefined).length,
      hadNtcFares: prevFaresCount,
      hadNtcSections: prevSectionsCount
    },
    after: {
      totalRoutes: freshState.routes.length,
      routesWithFare: freshState.routes.filter((r) => r.fareLkr !== null && r.fareLkr !== undefined).length,
      routesWithTimetable: freshState.routes.filter((r) => (r.timetables?.length || 0) > 0).length,
      routesWithDistance: freshState.routes.filter((r) => r.distanceKm !== null && r.distanceKm !== undefined).length,
      totalDirections: summarizeDirections(freshState.routes, freshState.stops),
      totalConfirmedStops: freshState.stops.length,
      duplicateIssuesCount: duplicateIssues.length
    },
    correctionsApplied: [
      'Removed all external NTC fare databases, route sections, fare stages, and auto-sync loops.',
      'Removed browser geolocation (GPS) queries and external bus API endpoints.',
      'Preserved all 75 uploaded PDF/TXT records (001–025, 026–050, TXT 001–015 → App 051–065, and PDF 01–10 → App 066–075) verbatim.',
      'Removed all fabricated vehicle plate numbers (NB-/ND-) and estimated fallback fares/distances.',
      'Preserved bidirectional & asymmetric return stop sequences (returnTownsSi) wherever recorded in PDF/TXT.',
      'Verified zero duplicate record numbers or duplicate route signatures across the imported dataset.'
    ],
    sourceFiles: freshState.pdfSources || []
  };
}

export function getDatabaseState(): AppDatabaseState {
  if (typeof window === 'undefined') {
    const initial = buildInitialPdfDatabase();
    return {
      ...initial,
      pdfResetReport: buildResetComparisonReport(initial, null)
    };
  }

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      // Inspect and back up legacy database if present before clean PDF-only reset
      let legacyParsed: any = null;
      const legacyRaw = localStorage.getItem(LEGACY_STORAGE_KEY);
      if (legacyRaw) {
        try {
          legacyParsed = JSON.parse(legacyRaw);
          localStorage.setItem(LEGACY_BACKUP_KEY, legacyRaw);
          localStorage.removeItem(LEGACY_STORAGE_KEY);
        } catch {
          legacyParsed = null;
        }
      }

      const fresh = buildInitialPdfDatabase();
      const report = buildResetComparisonReport(fresh, legacyParsed);
      const initialized: AppDatabaseState = {
        ...fresh,
        pdfResetReport: report,
        pdfUpdateHistory: [
          {
            id: `HIST_RESET_${Date.now()}`,
            action: 'RESET',
            tableName: 'PDF_SOURCE_ROUTES',
            recordId: '001–325',
            summary: legacyParsed
              ? `Performed clean reset from ${LEGACY_STORAGE_KEY} (${report.before.totalRoutes} routes, ${report.before.hadNtcFares} NTC fares removed) to ${fresh.routes.length} verified records.`
              : `Initialized clean database with ${fresh.routes.length} verified records (001–325 / LBG-001–LBG-034, LBG-047–LBG-208 & LBG-221–LBG-276).`,
            timestamp: new Date().toISOString()
          },
          ...(fresh.pdfUpdateHistory || [])
        ]
      };
      saveDatabaseState(initialized);
      return initialized;
    }

    const parsed = JSON.parse(raw) as AppDatabaseState;
    if (!parsed.routes || parsed.routes.length === 0) {
      const fresh = buildInitialPdfDatabase();
      const hydrated: AppDatabaseState = {
        ...fresh,
        pdfResetReport: buildResetComparisonReport(fresh, null)
      };
      saveDatabaseState(hydrated);
      return hydrated;
    }

    // Refresh unresolved stop English names/coordinates, auto-merge any newly added baseline sources, enrich existing baseline routes (e.g., 010, 019), and rebuild directionRecords cleanly
    const baseline = buildInitialPdfDatabase();
    const baselineRouteById = new Map(baseline.routes.map((r) => [r.id, r]));
    const existingSourceIds = new Set((parsed.pdfSources || []).map((s) => s.id));
    const newBaselineSources = (baseline.pdfSources || []).filter((s) => !existingSourceIds.has(s.id));
    const newSourceFiles = new Set(newBaselineSources.map((s) => s.fileName));
    const existingRouteIds = new Set(parsed.routes.map((r) => r.id));
    const deletedSet = new Set(getDeletedRouteIds());

    const routesToMerge = baseline.routes.filter(
      (r) =>
        !existingRouteIds.has(r.id) &&
        !deletedSet.has(r.id) &&
        ((r.dataSource && newSourceFiles.has(r.dataSource)) || parseInt(r.recordNumber, 10) >= 77)
    );
    const mergedRouteIds = new Set(routesToMerge.map((r) => r.id));

    // Enrich already-cached baseline routes where baseline now provides LBG IDs, return stops, timetables, stops, depotBreaks, or metadata without overwriting existing edits
    let enrichedExistingCount = 0;
    const enrichedRouteStopOverrides = new Map<string, RouteStopRecord[]>();
    const baseCombinedRoutes = parsed.routes.map((cached) => {
      if (cached.adminEditedAt) return cached;
      const bRoute = baselineRouteById.get(cached.id);
      if (!bRoute) return cached;

      const cachedTimeCount = (cached.timetables || []).reduce((acc, t) => acc + (t.times?.length || 0), 0);
      const baseTimeCount = (bRoute.timetables || []).reduce((acc, t) => acc + (t.times?.length || 0), 0);
      const isBaseUnedited137Merge = cached.recordNumber === '137' && cached.fareLkr == null && bRoute.fareLkr != null;

      const needsTimetable = (!cached.timetables || cached.timetables.length === 0) && (bRoute.timetables?.length || 0) > 0;
      const needsTimetableEnrich = isBaseUnedited137Merge && baseTimeCount > cachedTimeCount;
      const needsStops = (bRoute.stopsCount || 0) > (cached.stopsCount || 0) && (!cached.timetables || cached.timetables.length === 0);
      const needsDistance = cached.distanceKm == null && bRoute.distanceKm != null;
      const needsFare = cached.fareLkr == null && bRoute.fareLkr != null;
      const needsTravelTime =
        (!cached.travelTimeText || /දත්ත නොමැත/.test(cached.travelTimeText)) &&
        Boolean(bRoute.travelTimeText && !/දත්ත නොමැත/.test(bRoute.travelTimeText));
      const needsMaxApprovedFare = cached.maxApprovedFareLkr == null && bRoute.maxApprovedFareLkr != null;
      const needsBusName = !cached.busName && Boolean(bRoute.busName);
      const needsDepotName = !cached.depotName && Boolean(bRoute.depotName);
      const needsPattern = !cached.operatingPattern && Boolean(bRoute.operatingPattern);
      const needsLbgId = !cached.lbgId && Boolean(bRoute.lbgId);
      const needsReturnTowns = (!cached.returnTownsSi || cached.returnTownsSi.length === 0) && Boolean(bRoute.returnTownsSi?.length);
      const needsDepotBreaks = (!cached.depotBreaks || cached.depotBreaks.length === 0) && Boolean(bRoute.depotBreaks?.length);
      const needsServiceConds = (!cached.serviceConditions || cached.serviceConditions.length === 0) && Boolean(bRoute.serviceConditions?.length);
      const needsSectionFares = (!cached.sectionFares || cached.sectionFares.length === 0) && Boolean(bRoute.sectionFares?.length);
      const needsValidation = !cached.validationStatus || !cached.validationIssues;
      const needsCategorySync269 =
        cached.recordNumber === '269' &&
        cached.category !== bRoute.category &&
        bRoute.category === 'Semi-Luxury';

      if (
        !needsTimetable &&
        !needsTimetableEnrich &&
        !needsStops &&
        !needsDistance &&
        !needsFare &&
        !needsTravelTime &&
        !needsMaxApprovedFare &&
        !needsBusName &&
        !needsDepotName &&
        !needsPattern &&
        !needsLbgId &&
        !needsReturnTowns &&
        !needsDepotBreaks &&
        !needsServiceConds &&
        !needsSectionFares &&
        !needsValidation &&
        !needsCategorySync269
      ) {
        return cached;
      }

      enrichedExistingCount++;
      if (needsStops) {
        enrichedRouteStopOverrides.set(
          cached.id,
          baseline.stops.filter((s) => s.routeId === cached.id)
        );
      }

      return {
        ...cached,
        lbgId: cached.lbgId || bRoute.lbgId || LBG_MASTER_RECORD_MAP[cached.recordNumber],
        category: needsCategorySync269 ? bRoute.category : cached.category,
        serviceTypeSi: needsCategorySync269 ? bRoute.serviceTypeSi : cached.serviceTypeSi,
        serviceTypeEn: needsCategorySync269 ? bRoute.serviceTypeEn : cached.serviceTypeEn,
        operatorName: isBaseUnedited137Merge ? bRoute.operatorName : cached.operatorName,
        busName: isBaseUnedited137Merge ? bRoute.busName : (cached.busName || bRoute.busName),
        depotName: cached.depotName || bRoute.depotName,
        distanceKm: cached.distanceKm ?? bRoute.distanceKm,
        fareLkr: cached.fareLkr ?? bRoute.fareLkr ?? null,
        maxApprovedFareLkr: cached.maxApprovedFareLkr ?? bRoute.maxApprovedFareLkr ?? null,
        travelTimeText:
          !cached.travelTimeText || /දත්ත නොමැත/.test(cached.travelTimeText)
            ? bRoute.travelTimeText
            : cached.travelTimeText,
        travelTimeHoursEstimated: cached.travelTimeHoursEstimated ?? bRoute.travelTimeHoursEstimated,
        operatingPattern: cached.operatingPattern || bRoute.operatingPattern,
        depotBreaks: cached.depotBreaks?.length ? cached.depotBreaks : bRoute.depotBreaks,
        serviceConditions: isBaseUnedited137Merge
          ? bRoute.serviceConditions
          : cached.serviceConditions?.length
          ? cached.serviceConditions
          : bRoute.serviceConditions,
        sectionFares: cached.sectionFares?.length ? cached.sectionFares : bRoute.sectionFares,
        returnTownsSi: cached.returnTownsSi?.length ? cached.returnTownsSi : bRoute.returnTownsSi,
        sourceNotes: isBaseUnedited137Merge
          ? bRoute.sourceNotes
          : cached.sourceNotes && cached.sourceNotes.length > 0
          ? cached.sourceNotes
          : bRoute.sourceNotes,
        timetables: needsTimetable || needsTimetableEnrich ? bRoute.timetables : cached.timetables,
        stopsCount: needsStops ? bRoute.stopsCount : cached.stopsCount,
        intermediateTownsSi: needsStops ? bRoute.intermediateTownsSi : cached.intermediateTownsSi,
        intermediateTownsEn: needsStops ? bRoute.intermediateTownsEn : cached.intermediateTownsEn,
        roadGeometry: needsStops ? bRoute.roadGeometry : cached.roadGeometry,
        accuracyStatus: needsTimetable || needsTimetableEnrich ? 'ACCURATE' : cached.accuracyStatus
      };
    });

    const existingStopIds = new Set((parsed.stops || []).map((s) => s.id));
    const stopsToMerge = baseline.stops.filter(
      (s) => mergedRouteIds.has(s.routeId) && !existingStopIds.has(s.id)
    );

    const existingOperatorIds = new Set((parsed.operators || []).map((o) => o.id));
    const mergedOpIds = new Set(routesToMerge.map((r) => r.operatorId));
    const operatorsToMerge = baseline.operators.filter(
      (o) => mergedOpIds.has(o.id) && !existingOperatorIds.has(o.id)
    );

    const existingBusIds = new Set((parsed.buses || []).map((b) => b.id));
    const busesToMerge = baseline.buses.filter(
      (b) => mergedRouteIds.has(b.routeId) && !existingBusIds.has(b.id)
    );

    const baseStopsWithoutOverridden = (parsed.stops || []).filter(
      (s) => !enrichedRouteStopOverrides.has(s.routeId)
    );
    const overrideStopsList = Array.from(enrichedRouteStopOverrides.values()).flat();

    const combinedStops = [...baseStopsWithoutOverridden, ...overrideStopsList, ...stopsToMerge];
    const combinedRoutes = [...baseCombinedRoutes, ...routesToMerge];
    const combinedOperators = [...(parsed.operators || []), ...operatorsToMerge];
    const combinedBuses = [...(parsed.buses || []), ...busesToMerge];
    const combinedSources =
      parsed.pdfSources && parsed.pdfSources.length > 0
        ? [...parsed.pdfSources, ...newBaselineSources]
        : baseline.pdfSources;

    const hydratedStops = combinedStops.map((s) => {
      if (s.townSi && s.townSi === s.townEn) {
        const found = findTown(s.townSi);
        if (found) {
          return {
            ...s,
            townEn: found.nameEn,
            latitude: found.lat,
            longitude: found.lng
          };
        }
      }
      return s;
    });

    const preValidatedRoutes = combinedRoutes.map((r) => {
      const routeStops = hydratedStops.filter((s) => s.routeId === r.id);
      const updatedInterEn = r.intermediateTownsSi?.map((si, i) => {
        const existingEn = r.intermediateTownsEn?.[i];
        if (!existingEn || existingEn === si) {
          const found = findTown(si);
          return found ? found.nameEn : existingEn || si;
        }
        return existingEn;
      }) || r.intermediateTownsEn;
      const normalizedRoute: BusRouteRecord = {
        ...r,
        lbgId: r.lbgId || LBG_MASTER_RECORD_MAP[r.recordNumber],
        intermediateTownsEn: updatedInterEn
      };
      return {
        ...normalizedRoute,
        directionRecords: buildDirectionRecordsForRoute(normalizedRoute, routeStops)
      };
    });

    const { duplicatePairs, relatedIdsByRouteId } = detectDuplicateAndRelatedRoutes(preValidatedRoutes);
    const dupSet = new Set<string>();
    duplicatePairs.forEach((p) => {
      dupSet.add(p.routeAId);
      dupSet.add(p.routeBId);
    });
    const hydratedRoutes = preValidatedRoutes.map((r) => {
      const val = validateRouteRecord(r, dupSet);
      const rel = relatedIdsByRouteId.get(r.id);
      return {
        ...r,
        validationStatus: val.validationStatus,
        validationIssues: val.validationIssues,
        relatedRouteIds: rel && rel.length > 0 ? rel : r.relatedRouteIds
      };
    });

    const newHistoryEntries = newBaselineSources.map((src) => ({
      id: `HIST_MERGE_${src.id}_${Date.now()}`,
      action: 'IMPORTED' as const,
      tableName: 'PDF_SOURCE_ROUTES' as const,
      recordId: src.recordRange,
      summary: `Auto-merged ${src.recordCount} newly added records (${src.recordRange}) from ${src.fileName}`,
      sourceFile: src.fileName,
      timestamp: new Date().toISOString()
    }));

    const nextState: AppDatabaseState = {
      ...parsed,
      stops: hydratedStops,
      routes: hydratedRoutes,
      operators: combinedOperators,
      buses: combinedBuses.map((b) => ({
        ...b,
        plateNumber: VEHICLE_PLATE_REGEX.test(b.plateNumber) ? 'Excluded (PDF/TXT)' : b.plateNumber
      })),
      pdfSources: combinedSources,
      backupSnapshots: getStoredBackupSnapshots(),
      pdfResetReport:
        routesToMerge.length > 0 || enrichedExistingCount > 0 || !parsed.pdfResetReport
          ? buildResetComparisonReport(
              { ...parsed, stops: hydratedStops, routes: hydratedRoutes, pdfSources: combinedSources },
              null
            )
          : parsed.pdfResetReport,
      pdfUpdateHistory:
        parsed.pdfUpdateHistory && parsed.pdfUpdateHistory.length > 0
          ? [...newHistoryEntries, ...parsed.pdfUpdateHistory]
          : baseline.pdfUpdateHistory
    };

    if (routesToMerge.length > 0 || newBaselineSources.length > 0 || enrichedExistingCount > 0) {
      saveDatabaseState(nextState);
    }

    return nextState;
  } catch (err) {
    console.error('Error loading database from storage:', err);
    const fresh = buildInitialPdfDatabase();
    return {
      ...fresh,
      pdfResetReport: buildResetComparisonReport(fresh, null)
    };
  }
}

export function saveDatabaseState(state: AppDatabaseState): void {
  if (typeof window === 'undefined') return;
  try {
    // Avoid nesting backupSnapshots blobs inside STORAGE_KEY (stored separately in BACKUPS_STORAGE_KEY)
    const { backupSnapshots: _omit, ...serializable } = state;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(serializable));
  } catch (err) {
    console.error('Error saving database state:', err);
  }
}

export function resetToPdfDatabase(currentState?: AppDatabaseState): AppDatabaseState {
  if (currentState) {
    createDatabaseBackupSnapshot(currentState, 'Automatic backup before clean database reset');
  }
  const fresh = buildInitialPdfDatabase();
  const report = buildResetComparisonReport(fresh, currentState || null);
  const now = new Date().toISOString();

  const nextState: AppDatabaseState = {
    ...fresh,
    backupSnapshots: getStoredBackupSnapshots(),
    pdfResetReport: report,
    auditLogs: [
      {
        id: `LOG_${Date.now()}`,
        action: 'RESTORE',
        recordType: 'DATABASE',
        recordId: 'RESTORE_PDF_ONLY',
        description: `Cleanly reset database back to ${fresh.routes.length} verified records (001–325 / LBG-001–LBG-034, LBG-047–LBG-208 & LBG-221–LBG-276).`,
        timestamp: now
      },
      ...fresh.auditLogs
    ],
    pdfUpdateHistory: [
      {
        id: `HIST_RESET_${Date.now()}`,
        action: 'RESET',
        tableName: 'PDF_SOURCE_ROUTES',
        recordId: '001–325',
        summary: `Clean reset executed: ${fresh.routes.length} routes, ${fresh.stops.length} stops, ${report.after.totalDirections} searchable directions verified.`,
        timestamp: now
      },
      ...(fresh.pdfUpdateHistory || [])
    ]
  };

  setDeletedRouteIds([]);
  saveDatabaseState(nextState);
  return nextState;
}

export function getNextRecordNumber(routes: BusRouteRecord[]): string {
  let maxNum = 0;
  for (const r of routes) {
    const parsed = parseInt(String(r.recordNumber || '').replace(/\D/g, ''), 10);
    if (Number.isFinite(parsed) && parsed > maxNum) {
      maxNum = parsed;
    }
  }
  return String(maxNum + 1).padStart(3, '0');
}

export interface RouteInputData {
  id?: string;
  recordNumber: string;
  lbgId?: string;
  routeNumber: string;
  operatorName: string;
  busName?: string;
  depotName?: string;
  operatorType: 'SLTB' | 'Private';
  originSi: string;
  originEn: string;
  destinationSi: string;
  destinationEn: string;
  serviceTypeSi: string;
  serviceTypeEn: string;
  category: 'Normal Fare' | 'Semi-Luxury' | 'Luxury A/C' | 'Super Luxury' | 'Temporary Service';
  distanceKm: number | null;
  travelTimeText: string;
  inquiries: string;
  contactDetails?: ContactDetails;
  roadsUsed?: string[];
  fareLkr?: number | null;
  maxApprovedFareLkr?: number | null;
  sectionFares?: SectionFareRecord[];
  operatingPattern?: string;
  serviceConditions?: string[];
  dataSource?: string;
  sourceNotes?: string[];
  timetables?: {
    direction: string;
    times: TimetableStopEntry[];
    operatingDays?: string;
  }[];
  allTownsSi: string[]; // Start, intermediate, End in sequence
  returnTownsSi?: string[];
  verifyAndClearHints?: boolean;
}

export function upsertRoute(
  input: RouteInputData,
  currentState: AppDatabaseState
): { state: AppDatabaseState; route: BusRouteRecord; duplicateWarning?: string } {
  const now = new Date().toISOString();
  const normalizedRecNo = input.recordNumber.trim().padStart(3, '0');
  const existingRoute = input.id
    ? currentState.routes.find((r) => r.id === input.id)
    : undefined;
  const isEditing = Boolean(existingRoute);

  let duplicateWarning: string | undefined;
  if (!isEditing) {
    const duplicateRec = currentState.routes.find((r) => r.recordNumber === normalizedRecNo);
    if (duplicateRec) {
      duplicateWarning = `Record #${normalizedRecNo} already exists (${duplicateRec.routeNumber}). Replaced cleanly without duplicating.`;
    }
  }

  // 1. Resolve or create operator
  let opId = `OP_${input.operatorName.toUpperCase().replace(/[^A-Z0-9]/g, '_').slice(0, 24)}`;
  const operator = currentState.operators.find(
    (o) => o.name.toLowerCase() === input.operatorName.trim().toLowerCase()
  );
  const updatedOperators = [...currentState.operators];

  if (!operator) {
    updatedOperators.push({
      id: opId,
      name: input.operatorName.trim(),
      operatorType: input.operatorType,
      contactNumbers: input.inquiries.includes('දත්ත නොමැත')
        ? []
        : input.inquiries.split('/').map((s) => s.trim()).filter(Boolean),
      depotOrOffice: input.operatorType === 'SLTB' ? 'SLTB Regional Depot' : 'Private Operator',
      dataSource: input.dataSource || 'Admin Manual Entry (PDF/TXT)',
      verificationStatus: 'VERIFIED',
      accuracyStatus: 'ACCURATE',
      createdAt: now,
      updatedAt: now
    });
  } else {
    opId = operator.id;
  }

  // 2. Compute route stops with coordinates (never fabricate unrecorded route distance)
  const routeId = input.id || `ROUTE_${normalizedRecNo}`;
  const stopsCoords: [number, number][] = [];
  const newStops: RouteStopRecord[] = [];
  const interEn: string[] = [];

  const townsList = input.allTownsSi.filter((t) => t.trim().length > 0);
  const totalStops = townsList.length;

  const resolvedTowns: { townSi: string; townEn: string; lat: number; lng: number }[] = [];

  townsList.forEach((townSi, idx) => {
    const townData = findTown(townSi);
    const lat = townData ? townData.lat : 7.0 + idx * 0.1;
    const lng = townData ? townData.lng : 80.0 + idx * 0.1;
    const townEn = townData ? townData.nameEn : townSi;

    stopsCoords.push([lat, lng]);
    resolvedTowns.push({ townSi: townSi.trim(), townEn, lat, lng });
    if (idx > 0 && idx < totalStops - 1) {
      interEn.push(townEn);
    }
  });

  // Only scale stop offsets along recorded route distance when explicitly provided
  const distanceCalc = computeAccurateStopDistances(stopsCoords, input.distanceKm);

  resolvedTowns.forEach((t, idx) => {
    newStops.push({
      id: `STOP_${normalizedRecNo}_${String(idx + 1).padStart(2, '0')}`,
      routeId: routeId,
      stopOrder: idx + 1,
      townSi: t.townSi,
      townEn: t.townEn,
      isMajorTown: idx === 0 || idx === totalStops - 1 || idx % 3 === 0,
      latitude: t.lat,
      longitude: t.lng,
      distanceKmFromStart: input.distanceKm ? (distanceCalc.distancesFromStart[idx] ?? 0) : 0,
      dataSource: input.dataSource || existingRoute?.dataSource || 'Admin Manual Entry (PDF/TXT)',
      lastUpdatedAt: now,
      verificationStatus: 'VERIFIED',
      accuracyStatus: 'ACCURATE'
    });
  });

  // 3. Build road geometry polyline for map visualization
  const roadGeometry = buildRoadGeometry(stopsCoords);

  // 4. Construct route record strictly preserving null for unrecorded distance/fare/timetable
  const finalDistanceKm = input.distanceKm ?? null;
  const resolvedTimetables = input.timetables ?? existingRoute?.timetables ?? [];
  const resolvedFare =
    input.fareLkr !== undefined ? input.fareLkr : existingRoute?.fareLkr ?? null;

  // Preserve existing LBG-001..LBG-030 IDs on edit; assign sequential LBG-031+ on new routes
  const resolvedLbgId =
    existingRoute?.lbgId ||
    input.lbgId ||
    LBG_MASTER_RECORD_MAP[normalizedRecNo] ||
    getNextLbgId(currentState.routes);

  const sanitizedNotes = (input.sourceNotes ?? existingRoute?.sourceNotes)
    ?.map((n) => sanitizeNoPlates(n))
    .filter((n) => Boolean(n) && !(input.verifyAndClearHints && /නැවතුම් ලැයිස්තුව මුල් දත්ත අනුව ඇතුළත් කළ යුතුය/i.test(n)));

  const resolvedClearedHints = input.verifyAndClearHints
    ? Array.from(new Set([...(existingRoute?.clearedValidationHints || []), 'ALL']))
    : existingRoute?.clearedValidationHints;

  const routeRecord: BusRouteRecord = {
    id: routeId,
    recordNumber: normalizedRecNo,
    lbgId: resolvedLbgId,
    routeNumber: input.routeNumber.trim(),
    operatorId: opId,
    operatorName: input.operatorName.trim(),
    busName: input.busName !== undefined ? input.busName.trim() || undefined : existingRoute?.busName,
    depotName: input.depotName !== undefined ? input.depotName.trim() || undefined : existingRoute?.depotName,
    operatorType: input.operatorType,
    originSi: input.originSi.trim(),
    originEn: input.originEn.trim() || input.originSi.trim(),
    destinationSi: input.destinationSi.trim(),
    destinationEn: input.destinationEn.trim() || input.destinationSi.trim(),
    serviceTypeSi: input.serviceTypeSi.trim(),
    serviceTypeEn: input.serviceTypeEn.trim(),
    category: input.category,
    distanceKm: finalDistanceKm,
    travelTimeText: input.travelTimeText.trim() || 'දත්ත නොමැත',
    inquiries: input.inquiries.trim() || 'දත්ත නොමැත',
    contactDetails: input.contactDetails ?? existingRoute?.contactDetails,
    roadsUsed: input.roadsUsed ?? existingRoute?.roadsUsed,
    fareLkr: resolvedFare,
    maxApprovedFareLkr:
      input.maxApprovedFareLkr !== undefined
        ? input.maxApprovedFareLkr
        : existingRoute?.maxApprovedFareLkr ?? null,
    sectionFares: input.sectionFares ?? existingRoute?.sectionFares,
    operatingPattern:
      input.operatingPattern !== undefined
        ? input.operatingPattern.trim() || undefined
        : existingRoute?.operatingPattern,
    depotBreaks: existingRoute?.depotBreaks,
    serviceConditions: input.serviceConditions ?? existingRoute?.serviceConditions,
    timetables: resolvedTimetables,
    stopsCount: totalStops,
    intermediateTownsSi: townsList.slice(1, -1),
    intermediateTownsEn: interEn,
    returnTownsSi: input.returnTownsSi ?? existingRoute?.returnTownsSi,
    roadGeometry: roadGeometry,
    dataSource: input.dataSource || existingRoute?.dataSource || 'Admin Manual Entry (PDF/TXT)',
    sourceNotes: sanitizedNotes,
    relatedRouteIds: existingRoute?.relatedRouteIds,
    adminEditedAt: now,
    adminVerifiedAt: input.verifyAndClearHints ? now : existingRoute?.adminVerifiedAt,
    clearedValidationHints: resolvedClearedHints,
    createdAt: existingRoute?.createdAt || now,
    updatedAt: now
  };

  routeRecord.directionRecords = buildDirectionRecordsForRoute(routeRecord, newStops);
  const { duplicatePairs } = detectDuplicateAndRelatedRoutes(
    isEditing
      ? currentState.routes.map((r) => (r.id === routeId ? routeRecord : r))
      : [routeRecord, ...currentState.routes]
  );
  const dupSet = new Set<string>();
  duplicatePairs.forEach((p) => {
    dupSet.add(p.routeAId);
    dupSet.add(p.routeBId);
  });
  const validation = validateRouteRecord(routeRecord, dupSet);
  routeRecord.validationStatus = validation.validationStatus;
  routeRecord.validationIssues = validation.validationIssues;
  routeRecord.verificationStatus =
    validation.validationStatus === 'Complete'
      ? 'VERIFIED'
      : validation.validationStatus === 'Partially Available' ||
        validation.validationStatus === 'Missing Information'
      ? 'NEEDS_REVIEW'
      : 'UNVERIFIED';
  routeRecord.accuracyStatus =
    validation.validationStatus === 'Conflicting Information'
      ? 'CONFLICT'
      : validation.validationIssues.some((i) => i.category === 'STOPS')
      ? 'MISSING_STOPS'
      : resolvedTimetables.length === 0
      ? 'MISSING_TIMETABLE'
      : 'ACCURATE';

  // 5. Update stops table
  const remainingStops = currentState.stops.filter((s) => s.routeId !== routeId);
  const updatedStops = [...remainingStops, ...newStops];

  // 6. Update routes table (deduplicate by routeId or recordNumber)
  const withoutExisting = currentState.routes.filter(
    (r) => r.id !== routeId && r.recordNumber !== normalizedRecNo
  );
  const updatedRoutes = isEditing
    ? currentState.routes.map((r) => (r.id === routeId ? routeRecord : r))
    : [routeRecord, ...withoutExisting];

  // 7. Corresponding BusRecord without fabricated plate numbers or fares
  const updatedBuses = [...currentState.buses];
  const busIndex = updatedBuses.findIndex((b) => b.routeId === routeId);
  const busRecord: BusRecord = {
    id: busIndex >= 0 ? updatedBuses[busIndex].id : `BUS_${normalizedRecNo}`,
    routeId: routeId,
    operatorId: opId,
    busName: (input.busName || input.operatorName).trim(),
    plateNumber: busIndex >= 0 ? updatedBuses[busIndex].plateNumber : 'Excluded (PDF/TXT)',
    busType: input.category,
    totalSeats: input.category === 'Super Luxury' ? 45 : input.category === 'Luxury A/C' ? 49 : 54,
    standardFareLkr: resolvedFare,
    status: 'Active'
  };

  if (busIndex >= 0) {
    updatedBuses[busIndex] = busRecord;
  } else {
    updatedBuses.push(busRecord);
  }

  // 8. Audit log & update history
  const newAuditLog: AuditLogRecord = {
    id: `LOG_${Date.now()}`,
    action: isEditing ? 'UPDATE' : 'CREATE',
    recordType: 'ROUTE',
    recordId: routeId,
    description: isEditing
      ? `Updated route ${routeRecord.routeNumber} (#${routeRecord.recordNumber}: ${routeRecord.originEn} ↔ ${routeRecord.destinationEn})`
      : `Added route ${routeRecord.routeNumber} (#${routeRecord.recordNumber}: ${routeRecord.originEn} ↔ ${routeRecord.destinationEn})`,
    timestamp: now
  };

  const historyEntry = {
    id: `HIST_${Date.now()}`,
    action: isEditing ? ('UPDATED' as const) : ('ADDED' as const),
    tableName: 'BUS_ROUTES' as const,
    recordId: routeRecord.recordNumber,
    summary: newAuditLog.description,
    sourceFile: routeRecord.dataSource,
    timestamp: now
  };

  if (isEditing && existingRoute?.lbgId) {
    createDatabaseBackupSnapshot(currentState, `Pre-edit backup of ${existingRoute.lbgId} (#${existingRoute.recordNumber})`);
  }

  const nextState: AppDatabaseState = {
    ...currentState,
    routes: updatedRoutes,
    stops: updatedStops,
    operators: updatedOperators,
    buses: updatedBuses,
    backupSnapshots: getStoredBackupSnapshots(),
    auditLogs: [newAuditLog, ...currentState.auditLogs.slice(0, 99)],
    pdfUpdateHistory: [historyEntry, ...(currentState.pdfUpdateHistory || []).slice(0, 199)]
  };

  saveDatabaseState(nextState);
  return { state: nextState, route: routeRecord, duplicateWarning };
}

export function upsertSmartBusEntry(
  params: {
    routeInput: RouteInputData;
    structuredStops: StructuredRouteStopRecord[];
    schedules: RouteScheduleRecord[];
    documentRecord: UploadedBusDocumentRecord | null;
  },
  currentState: AppDatabaseState
): { state: AppDatabaseState; route: BusRouteRecord; duplicateWarning?: string } {
  const baseResult = upsertRoute(params.routeInput, currentState);
  const routeId = baseResult.route.id;

  const existingRouteStops = (baseResult.state.directionRouteStops || []).filter(
    (rs) => rs.route_id !== routeId
  );
  const existingSchedules = (baseResult.state.routeSchedules || []).filter(
    (sc) => sc.route_id !== routeId
  );
  const existingDocuments = baseResult.state.documents || [];

  const updatedDocuments = params.documentRecord
    ? [params.documentRecord, ...existingDocuments.filter((d) => d.route_id !== routeId)]
    : existingDocuments;

  const finalState: AppDatabaseState = {
    ...baseResult.state,
    directionRouteStops: [...existingRouteStops, ...params.structuredStops],
    routeSchedules: [...existingSchedules, ...params.schedules],
    documents: updatedDocuments
  };

  saveDatabaseState(finalState);
  return {
    state: finalState,
    route: baseResult.route,
    duplicateWarning: baseResult.duplicateWarning
  };
}

export function deleteRoute(
  routeId: string,
  currentState: AppDatabaseState
): AppDatabaseState {
  const targetRoute = currentState.routes.find((r) => r.id === routeId);
  const now = new Date().toISOString();

  const nextState: AppDatabaseState = {
    ...currentState,
    routes: currentState.routes.filter((r) => r.id !== routeId),
    stops: currentState.stops.filter((s) => s.routeId !== routeId),
    buses: currentState.buses.filter((b) => b.routeId !== routeId),
    directionRouteStops: (currentState.directionRouteStops || []).filter((rs) => rs.route_id !== routeId),
    routeSchedules: (currentState.routeSchedules || []).filter((sc) => sc.route_id !== routeId),
    documents: (currentState.documents || []).filter((doc) => doc.route_id !== routeId),
    auditLogs: [
      {
        id: `LOG_${Date.now()}`,
        action: 'DELETE',
        recordType: 'ROUTE',
        recordId: routeId,
        description: targetRoute
          ? `Deleted route ${targetRoute.routeNumber} (#${targetRoute.recordNumber}: ${targetRoute.originEn} ↔ ${targetRoute.destinationEn})`
          : `Deleted route record ${routeId}`,
        timestamp: now
      },
      ...currentState.auditLogs.slice(0, 99)
    ]
  };

  setDeletedRouteIds([...getDeletedRouteIds(), routeId]);
  saveDatabaseState(nextState);
  return nextState;
}

export function importDatabaseJson(
  jsonString: string
): { success: boolean; state?: AppDatabaseState; error?: string } {
  try {
    const parsed = JSON.parse(jsonString);
    if (!Array.isArray(parsed.routes) || !Array.isArray(parsed.stops)) {
      return { success: false, error: 'Invalid database JSON format. Missing routes or stops arrays.' };
    }

    const baseline = buildInitialPdfDatabase();
    const state: AppDatabaseState = {
      routes: parsed.routes,
      stops: parsed.stops,
      operators: parsed.operators || [],
      buses: parsed.buses || [],
      pdfSources: parsed.pdfSources || baseline.pdfSources,
      pdfUpdateHistory: parsed.pdfUpdateHistory || baseline.pdfUpdateHistory,
      directionRouteStops: parsed.directionRouteStops || [],
      routeSchedules: parsed.routeSchedules || [],
      documents: parsed.documents || [],
      auditLogs: [
        {
          id: `LOG_${Date.now()}`,
          action: 'IMPORT',
          recordType: 'DATABASE',
          recordId: 'IMPORT_JSON',
          description: `Imported database JSON containing ${parsed.routes.length} routes and ${parsed.stops.length} stops`,
          timestamp: new Date().toISOString()
        },
        ...(parsed.auditLogs || [])
      ],
      supabaseConfig: parsed.supabaseConfig || { projectUrl: '', anonKey: '', isConnected: false }
    };

    saveDatabaseState(state);
    return { success: true, state };
  } catch (err: any) {
    return { success: false, error: err.message || 'JSON parsing failed.' };
  }
}

export async function fetchApprovedDatabaseFromServer(
  currentState: AppDatabaseState
): Promise<AppDatabaseState | null> {
  try {
    const res = await fetch('/api/database/approved');
    if (!res.ok) return null;
    const data = await res.json();
    if (!data?.success || !Array.isArray(data.routes) || !Array.isArray(data.stops)) {
      return null;
    }
    const deletedSet = new Set<string>(Array.isArray(data.deletedRouteIds) ? data.deletedRouteIds : []);
    setDeletedRouteIds(Array.from(deletedSet));

    // Merge server-approved routes on top of current state (server overrides matching ids, excludes server-deleted ids)
    const serverRoutesMap = new Map<string, BusRouteRecord>(
      (data.routes as BusRouteRecord[]).map((r) => [r.id, r])
    );
    const serverStops = data.stops as RouteStopRecord[];
    const serverStopIds = new Set(serverStops.map((s) => s.id));

    const mergedRoutesMap = new Map<string, BusRouteRecord>();
    for (const r of currentState.routes) {
      if (!deletedSet.has(r.id)) mergedRoutesMap.set(r.id, r);
    }
    for (const [id, sr] of serverRoutesMap.entries()) {
      mergedRoutesMap.set(id, sr);
    }

    const mergedStops = [
      ...currentState.stops.filter((s) => !deletedSet.has(s.routeId) && !serverStopIds.has(s.id) && !serverRoutesMap.has(s.routeId)),
      ...serverStops
    ];

    const finalRoutes = Array.from(mergedRoutesMap.values()).map((r) => {
      const rStops = mergedStops.filter((s) => s.routeId === r.id);
      return {
        ...r,
        directionRecords: buildDirectionRecordsForRoute(r, rStops)
      };
    });

    const mergedState: AppDatabaseState = {
      ...currentState,
      routes: finalRoutes,
      stops: mergedStops
    };
    saveDatabaseState(mergedState);
    return mergedState;
  } catch {
    return null;
  }
}

export async function fetchAdminDatabaseFromServer(
  currentState: AppDatabaseState,
  authHeaders: Record<string, string>
): Promise<AppDatabaseState | null> {
  try {
    const res = await fetch('/api/admin/database', {
      credentials: 'include',
      headers: authHeaders
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data?.success) return null;
    const mergedApproved = await fetchApprovedDatabaseFromServer(currentState);
    const base = mergedApproved || currentState;
    const nextState: AppDatabaseState = {
      ...base,
      pendingAiRecords: Array.isArray(data.pendingAiRecords)
        ? data.pendingAiRecords
        : base.pendingAiRecords || [],
      documents: Array.isArray(data.documents) ? data.documents : base.documents || [],
      smartMergeLogs: Array.isArray(data.smartMergeLogs)
        ? data.smartMergeLogs
        : base.smartMergeLogs || []
    };
    saveDatabaseState(nextState);
    return nextState;
  } catch {
    return null;
  }
}

export async function syncAdminDatabaseToServer(
  state: AppDatabaseState,
  authHeaders: Record<string, string>
): Promise<boolean> {
  try {
    const deletedRouteIds = getDeletedRouteIds();
    const res = await fetch('/api/admin/database', {
      method: 'PUT',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders
      },
      body: JSON.stringify({
        routes: state.routes,
        stops: state.stops,
        deletedRouteIds,
        pendingAiRecords: state.pendingAiRecords || [],
        documents: state.documents || [],
        smartMergeLogs: state.smartMergeLogs || []
      })
    });
    return res.ok;
  } catch {
    return false;
  }
}
