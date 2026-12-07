import {
  AppDatabaseState,
  BugMonitorCategory,
  BugMonitorSeverity,
  BugMonitorStatus,
  BugMonitorSummaryStats,
  BugReportRecord
} from '../types/database';
import { getAdminAuthHeaders } from './adminAuth';
import {
  detectDuplicateAndRelatedRoutes,
  normalizeRouteTokens,
  validateRouteRecord
} from './databaseHealthEngine';
import { matchesTown, parseSingleTimeTokenToMinutes } from './directionBuilder';
import { findMatchingRoutes } from './routeMatcher';
import { buildSmartJourneyPlan } from './smartJourneyPlanner';

const BUG_MONITOR_STORAGE_KEY = 'lankabus_bug_monitor_v1';

interface DiagnosticFinding {
  rootCauseSignature: string;
  title: string;
  details: string;
  category: BugMonitorCategory;
  severity: BugMonitorSeverity;
  affectedFeature: string;
  affectedRouteId?: string;
  affectedRouteLabel?: string;
}

export function getStoredBugReports(): BugReportRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(BUG_MONITOR_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? (parsed as BugReportRecord[]) : [];
  } catch {
    return [];
  }
}

export function saveBugReports(bugs: BugReportRecord[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(BUG_MONITOR_STORAGE_KEY, JSON.stringify(bugs.slice(0, 500)));
  } catch {
    // ignore storage quota errors
  }
}

export async function fetchBugReportsAdmin(): Promise<BugReportRecord[]> {
  try {
    const res = await fetch('/api/admin/bugs', {
      credentials: 'include',
      headers: getAdminAuthHeaders(),
      cache: 'no-store'
    });
    if (!res.ok) return getStoredBugReports();
    const data = await res.json();
    if (data?.success && Array.isArray(data.bugs)) {
      const serverBugs = data.bugs as BugReportRecord[];
      const localBugs = getStoredBugReports();
      const bySig = new Map<string, BugReportRecord>();
      for (const b of serverBugs) bySig.set(b.rootCauseSignature, b);
      for (const b of localBugs) {
        const existing = bySig.get(b.rootCauseSignature);
        if (
          !existing ||
          new Date(b.updatedAt).getTime() > new Date(existing.updatedAt).getTime()
        ) {
          bySig.set(b.rootCauseSignature, b);
        }
      }
      const merged = Array.from(bySig.values());
      saveBugReports(merged);
      return merged;
    }
    return getStoredBugReports();
  } catch {
    return getStoredBugReports();
  }
}

export async function syncBugReportsAdmin(bugs: BugReportRecord[]): Promise<void> {
  saveBugReports(bugs);
  try {
    await fetch('/api/admin/bugs', {
      method: 'PUT',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...getAdminAuthHeaders()
      },
      body: JSON.stringify({ bugs: bugs.slice(0, 500) })
    });
  } catch {
    // offline/non-admin callers gracefully retain localStorage state
  }
}

export function recordRuntimeBug(input: {
  rootCauseSignature: string;
  title: string;
  details: string;
  category: BugMonitorCategory;
  severity: BugMonitorSeverity;
  affectedFeature: string;
  affectedRouteId?: string;
  affectedRouteLabel?: string;
}): BugReportRecord[] {
  const nowIso = new Date().toISOString();
  const existingList = getStoredBugReports();
  const idx = existingList.findIndex(
    (b) => b.rootCauseSignature === input.rootCauseSignature
  );

  let updatedList: BugReportRecord[];
  if (idx >= 0) {
    const prev = existingList[idx];
    const nextItem: BugReportRecord = {
      ...prev,
      title: input.title,
      details: input.details,
      severity: input.severity,
      category: input.category,
      affectedFeature: input.affectedFeature,
      affectedRouteId: input.affectedRouteId || prev.affectedRouteId,
      affectedRouteLabel: input.affectedRouteLabel || prev.affectedRouteLabel,
      lastSeenAt: nowIso,
      updatedAt: nowIso,
      status: prev.status === 'RESOLVED' ? 'PENDING' : prev.status,
      isLiveFailing: true,
      occurrenceCount: (prev.occurrenceCount || 1) + 1
    };
    updatedList = existingList.map((b, i) => (i === idx ? nextItem : b));
  } else {
    const newItem: BugReportRecord = {
      id: `BUG_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      rootCauseSignature: input.rootCauseSignature,
      title: input.title,
      details: input.details,
      category: input.category,
      severity: input.severity,
      affectedFeature: input.affectedFeature,
      affectedRouteId: input.affectedRouteId,
      affectedRouteLabel: input.affectedRouteLabel,
      detectedAt: nowIso,
      lastSeenAt: nowIso,
      updatedAt: nowIso,
      status: 'PENDING',
      occurrenceCount: 1,
      isLiveFailing: true
    };
    updatedList = [newItem, ...existingList];
  }

  saveBugReports(updatedList);
  return updatedList;
}

export function runFullBugDiagnosticScan(state: AppDatabaseState): BugReportRecord[] {
  const routes = state.routes || [];
  const stops = state.stops || [];
  const routeIdSet = new Set(routes.map((r) => r.id));
  const findings: DiagnosticFinding[] = [];

  // 1. Search town prefix isolation check (prevent Gallegama->Galle, Matarawa->Matara, Pus Ella->Ella)
  try {
    const prefixViolations: string[] = [];
    if (matchesTown('ගල්ලේගම', 'Gallegama', 'Galle')) prefixViolations.push('Gallegama matched Galle');
    if (matchesTown('මාතරව', 'Matarawa', 'Matara')) prefixViolations.push('Matarawa matched Matara');
    if (matchesTown('පුස්ඇල්ල', 'Pus Ella', 'Ella')) prefixViolations.push('Pus Ella matched Ella');
    if (!matchesTown('ගාල්ල', 'Galle', 'Galle Southern')) {
      prefixViolations.push('Disambiguated query "Galle Southern" failed to match Galle');
    }
    if (!matchesTown('මහනුවර', 'Kandy', 'Mahanuwara')) {
      prefixViolations.push('Alias query "Mahanuwara" failed to match Kandy');
    }

    if (prefixViolations.length > 0) {
      findings.push({
        rootCauseSignature: 'SEARCH_TOWN_PREFIX_COLLISION',
        title: 'Town Search Prefix & Alias Matching Failure',
        details: `Town matcher produced ${prefixViolations.length} incorrect matches: ${prefixViolations.join('; ')}.`,
        category: 'SEARCH',
        severity: 'CRITICAL',
        affectedFeature: 'Passenger Search (Origin / Destination Matching)'
      });
    }
  } catch (err: any) {
    findings.push({
      rootCauseSignature: 'SEARCH_TOWN_MATCHER_CRASH',
      title: 'Town Matching Engine Exception',
      details: err?.message || 'Unknown error in matchesTown diagnostic.',
      category: 'SEARCH',
      severity: 'CRITICAL',
      affectedFeature: 'Passenger Search (Origin / Destination Matching)'
    });
  }

  // 2. Route Number Search Isolation Check (routeNumberQuery "3" must not match #032 recordNumber)
  try {
    const route3Matches = findMatchingRoutes(routes, stops, { routeNumberQuery: '3' });
    const badRoute3 = route3Matches.filter((m) => {
      const tokens = normalizeRouteTokens(m.route.routeNumber);
      const compact = m.route.routeNumber.toLowerCase().replace(/\s+/g, '');
      return !tokens.includes('3') && !tokens.includes('03') && !compact.includes('3');
    });
    if (badRoute3.length > 0) {
      findings.push({
        rootCauseSignature: 'SEARCH_ROUTE_NUMBER_RECORD_COLLISION',
        title: 'Route Number Search Returning Unrelated Record Numbers',
        details: `Searching Route "3" matched ${badRoute3.length} unrelated route(s): ${badRoute3
          .slice(0, 4)
          .map((m) => `#${m.route.recordNumber} (${m.route.routeNumber})`)
          .join(', ')}.`,
        category: 'SEARCH',
        severity: 'HIGH',
        affectedFeature: 'Filter by Route Number'
      });
    }
  } catch (err: any) {
    findings.push({
      rootCauseSignature: 'SEARCH_ROUTE_NUMBER_CRASH',
      title: 'Route Number Search Engine Exception',
      details: err?.message || 'findMatchingRoutes threw while testing route number search.',
      category: 'SEARCH',
      severity: 'CRITICAL',
      affectedFeature: 'Filter by Route Number'
    });
  }

  // 3. Core Corridor & Alternative Journey Planner Checks
  try {
    const kandyMatches = findMatchingRoutes(routes, stops, {
      fromQuery: 'Colombo',
      toQuery: 'Kandy'
    });
    if (kandyMatches.length === 0) {
      findings.push({
        rootCauseSignature: 'SEARCH_MISSING_COLOMBO_KANDY_DIRECT',
        title: 'Core Direct Corridor Search Returned Zero Results (Colombo → Kandy)',
        details: 'Expected verified direct services between Colombo and Kandy, but search returned 0 routes.',
        category: 'SEARCH',
        severity: 'CRITICAL',
        affectedFeature: 'Direct Bus Detection'
      });
    }

    // Duplicate direction-result check within findMatchingRoutes
    const mataraMatches = findMatchingRoutes(routes, stops, {
      fromQuery: 'Matara',
      toQuery: 'Colombo'
    });
    const seenResultKeys = new Set<string>();
    const dupMatchKeys: string[] = [];
    for (const m of mataraMatches) {
      const k = `${m.route.id}|${m.matchedDirection.direction_id}`;
      if (seenResultKeys.has(k)) dupMatchKeys.push(k);
      seenResultKeys.add(k);
    }
    if (dupMatchKeys.length > 0) {
      findings.push({
        rootCauseSignature: 'SEARCH_DUPLICATE_MATCH_RESULTS',
        title: 'Duplicate Search Results Returned for Identical Route Direction',
        details: `Duplicate result keys detected on Matara → Colombo query: ${dupMatchKeys.slice(0, 4).join(', ')}.`,
        category: 'SEARCH',
        severity: 'HIGH',
        affectedFeature: 'Search Deduplication'
      });
    }

    // Hybrid Normal + Colombo Urban transfer check
    const hybridPlan = buildSmartJourneyPlan(routes, stops, {
      origin: 'Galle',
      destination: 'Nawala Open University'
    });
    if (!hybridPlan.bestOption && hybridPlan.alternativeOptions.length === 0) {
      findings.push({
        rootCauseSignature: 'SEARCH_HYBRID_URBAN_TRANSFER_MISSING',
        title: 'Alternative Journey Suggestion Failure (Galle → Nawala Open University)',
        details: 'Smart Journey Planner failed to connect Normal Bus services with Colombo Urban Services.',
        category: 'SEARCH',
        severity: 'HIGH',
        affectedFeature: 'Smart Alternative Bus Finder & Colombo Urban Integration'
      });
    }
  } catch (err: any) {
    findings.push({
      rootCauseSignature: 'SEARCH_ENGINE_RUNTIME_CRASH',
      title: 'Search / Smart Journey Planner Execution Error',
      details: err?.message || 'Unexpected exception in search or journey planner pipeline.',
      category: 'SEARCH',
      severity: 'CRITICAL',
      affectedFeature: 'Smart Journey Planner'
    });
  }

  // 4. Database Duplicate Candidate & Sync Integrity Checks
  const { duplicatePairs } = detectDuplicateAndRelatedRoutes(routes);
  const dupIds = new Set<string>();
  for (const p of duplicatePairs) {
    dupIds.add(p.routeAId);
    dupIds.add(p.routeBId);
  }
  for (const pair of duplicatePairs) {
    findings.push({
      rootCauseSignature: `DB_DUPLICATE_CANDIDATE_${pair.routeAId}_${pair.routeBId}`,
      title: `Potential Duplicate Route Pair Detected (${pair.sharedTokens.join(', ') || 'Corridor Match'})`,
      details: `${pair.routeALabel} vs ${pair.routeBLabel} — ${pair.reason}`,
      category: 'DATABASE',
      severity: 'MEDIUM',
      affectedFeature: 'Database Duplicate Protection',
      affectedRouteId: pair.routeAId,
      affectedRouteLabel: pair.routeALabel
    });
  }

  // 5. Per-Route Validation: Missing/Placeholder Route Numbers, Direction Sync & Schedule Integrity
  const desyncedStopRoutes: string[] = [];
  const unresolvedCoordsRoutes: string[] = [];
  let unparseableTimeCount = 0;
  const unparseableRouteSamples: string[] = [];

  for (const r of routes) {
    const label = `${r.lbgId ? `${r.lbgId} · ` : ''}#${r.recordNumber} (${r.routeNumber}: ${r.originEn} ➔ ${r.destinationEn})`;

    // Placeholder / missing route number
    const cleanRn = (r.routeNumber || '').trim();
    if (!cleanRn || /^(?:n\/a|unknown|not provided|දත්ත නොමැත)$/i.test(cleanRn)) {
      findings.push({
        rootCauseSignature: `DB_MISSING_ROUTE_NUMBER_${r.id}`,
        title: `Missing Official Route Number on ${r.lbgId || `#${r.recordNumber}`}`,
        details: `${label} currently has placeholder route number "${cleanRn || 'empty'}" and needs Admin correction.`,
        category: 'DATABASE',
        severity: 'HIGH',
        affectedFeature: 'Route Validation & Identification',
        affectedRouteId: r.id,
        affectedRouteLabel: label
      });
    }

    // Missing or conflicting origin/destination
    if (
      !r.originEn?.trim() ||
      !r.destinationEn?.trim() ||
      /^(?:n\/a|unknown|not provided|දත්ත නොමැත)$/i.test(r.originEn.trim()) ||
      /^(?:n\/a|unknown|not provided|දත්ත නොමැත)$/i.test(r.destinationEn.trim())
    ) {
      findings.push({
        rootCauseSignature: `DB_INVALID_TERMINALS_${r.id}`,
        title: `Missing or Unclear Origin/Destination on ${r.lbgId || `#${r.recordNumber}`}`,
        details: `${label} is missing valid origin or destination labels.`,
        category: 'DATABASE',
        severity: 'CRITICAL',
        affectedFeature: 'Route Terminals & Search Indexing',
        affectedRouteId: r.id,
        affectedRouteLabel: label
      });
    }

    // Direction Records / Stops synchronization
    const routeStops = stops.filter((s) => s.routeId === r.id);
    const dirStopsLen = r.directionRecords?.[0]?.stops?.length || 0;
    if (
      !r.directionRecords ||
      r.directionRecords.length === 0 ||
      (routeStops.length > 0 && dirStopsLen !== routeStops.length)
    ) {
      desyncedStopRoutes.push(`${r.lbgId || `#${r.recordNumber}`}`);
    }

    // Fallback placeholder coordinates check (lat=7.0, lng=80.0)
    if (routeStops.some((s) => Math.abs(s.latitude - 7.0) < 0.001 && Math.abs(s.longitude - 80.0) < 0.001)) {
      unresolvedCoordsRoutes.push(`${r.lbgId || `#${r.recordNumber}`}`);
    }

    // Timetable validation
    const val = validateRouteRecord(r, dupIds);
    const conflictIssue = val.validationIssues.find(
      (i) => i.category === 'SCHEDULE_CONFLICT' || i.status === 'Conflicting Information'
    );
    if (conflictIssue) {
      findings.push({
        rootCauseSignature: `TIMETABLE_CONFLICT_${r.id}`,
        title: `Timetable Conflict on ${r.lbgId || `#${r.recordNumber}`} (Route ${r.routeNumber})`,
        details: conflictIssue.message,
        category: 'TIMETABLE',
        severity: 'HIGH',
        affectedFeature: 'Timetable Validation & Schedule Board',
        affectedRouteId: r.id,
        affectedRouteLabel: label
      });
    }

    for (const tt of r.timetables || []) {
      for (const entry of tt.times || []) {
        const rawTime = (entry.time || '').trim();
        if (!rawTime || /දත්ත නොමැත|unknown|n\/a|vary|varies/i.test(rawTime)) continue;
        const tokens =
          /\(arr\)|\(dep\)/i.test(rawTime)
            ? [rawTime]
            : rawTime.split(/\s*[\/,]\s*/).filter(Boolean);
        const hasAnyValid = tokens.some((tok) => parseSingleTimeTokenToMinutes(tok) !== null);
        if (!hasAnyValid) {
          unparseableTimeCount++;
          if (unparseableRouteSamples.length < 5) {
            unparseableRouteSamples.push(`${r.lbgId || `#${r.recordNumber}`}: "${rawTime}"`);
          }
        }
      }
    }
  }

  if (desyncedStopRoutes.length > 0) {
    findings.push({
      rootCauseSignature: 'SYNC_DIRECTION_STOPS_MISMATCH',
      title: 'Direction Index Desynchronized from Route Stops Table',
      details: `${desyncedStopRoutes.length} route(s) have stale directionRecords relative to stops (${desyncedStopRoutes.slice(0, 6).join(', ')}).`,
      category: 'SYNC',
      severity: 'HIGH',
      affectedFeature: 'Database Direction Synchronization'
    });
  }

  if (unresolvedCoordsRoutes.length > 0) {
    findings.push({
      rootCauseSignature: 'DB_UNRESOLVED_STOP_COORDINATES',
      title: 'Stops Missing Verified Sri Lankan Coordinates',
      details: `${unresolvedCoordsRoutes.length} route(s) contain placeholder fallback coordinates (7.0, 80.0): ${unresolvedCoordsRoutes.slice(0, 8).join(', ')}.`,
      category: 'DATABASE',
      severity: 'LOW',
      affectedFeature: 'Route Map Polyline & Stop Lookup'
    });
  }

  if (unparseableTimeCount > 0) {
    findings.push({
      rootCauseSignature: 'TIMETABLE_UNPARSEABLE_ENTRIES',
      title: 'Unparseable Timetable Time Entries Detected',
      details: `${unparseableTimeCount} timetable time cell(s) could not be parsed into 24h schedule minutes (${unparseableRouteSamples.join('; ')}).`,
      category: 'TIMETABLE',
      severity: 'MEDIUM',
      affectedFeature: 'Chronological Departure Schedule'
    });
  }

  // 6. Orphan stops check
  const orphanStops = stops.filter((s) => !routeIdSet.has(s.routeId));
  if (orphanStops.length > 0) {
    findings.push({
      rootCauseSignature: 'DB_ORPHAN_STOPS',
      title: 'Orphaned Stop Records Found in Database',
      details: `${orphanStops.length} stop record(s) reference missing route IDs.`,
      category: 'DATABASE',
      severity: 'MEDIUM',
      affectedFeature: 'Database Referential Integrity'
    });
  }

  // 7. Mobile viewport horizontal overflow check (when running in browser)
  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    if (
      window.innerWidth < 768 &&
      document.documentElement.scrollWidth > window.innerWidth + 4
    ) {
      findings.push({
        rootCauseSignature: 'MOBILE_UI_HORIZONTAL_OVERFLOW',
        title: 'Mobile Layout Horizontal Overflow Detected',
        details: `Document scrollWidth (${document.documentElement.scrollWidth}px) exceeds viewport width (${window.innerWidth}px).`,
        category: 'MOBILE_UI',
        severity: 'MEDIUM',
        affectedFeature: 'Mobile Responsive Interface'
      });
    }
  }

  // Reconcile new diagnostic scan findings against stored bugs safely (never fake resolution)
  const nowIso = new Date().toISOString();
  const existing = getStoredBugReports();
  const bySig = new Map<string, BugReportRecord>();
  for (const b of existing) {
    bySig.set(b.rootCauseSignature, b);
  }

  const activeFindingSigs = new Set<string>();
  const reconciled: BugReportRecord[] = [];

  for (const f of findings) {
    activeFindingSigs.add(f.rootCauseSignature);
    const prev = bySig.get(f.rootCauseSignature);
    if (prev) {
      reconciled.push({
        ...prev,
        title: f.title,
        details: f.details,
        category: f.category,
        severity: f.severity,
        affectedFeature: f.affectedFeature,
        affectedRouteId: f.affectedRouteId,
        affectedRouteLabel: f.affectedRouteLabel,
        lastSeenAt: nowIso,
        updatedAt: nowIso,
        // Never allow resolved status to remain if the diagnostic check is still failing
        status: prev.status === 'RESOLVED' ? 'PENDING' : prev.status,
        isLiveFailing: true,
        occurrenceCount: (prev.occurrenceCount || 1) + 1
      });
    } else {
      reconciled.push({
        id: `BUG_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        rootCauseSignature: f.rootCauseSignature,
        title: f.title,
        details: f.details,
        category: f.category,
        severity: f.severity,
        affectedFeature: f.affectedFeature,
        affectedRouteId: f.affectedRouteId,
        affectedRouteLabel: f.affectedRouteLabel,
        detectedAt: nowIso,
        lastSeenAt: nowIso,
        updatedAt: nowIso,
        status: 'PENDING',
        occurrenceCount: 1,
        isLiveFailing: true
      });
    }
  }

  // Retain historical / runtime bugs; auto-resolve diagnostic findings that now genuinely pass
  for (const prev of existing) {
    if (!activeFindingSigs.has(prev.rootCauseSignature)) {
      const isDiagnosticControlled =
        prev.rootCauseSignature.startsWith('SEARCH_') ||
        prev.rootCauseSignature.startsWith('DB_') ||
        prev.rootCauseSignature.startsWith('TIMETABLE_') ||
        prev.rootCauseSignature.startsWith('SYNC_') ||
        prev.rootCauseSignature.startsWith('MOBILE_UI_');

      if (isDiagnosticControlled && prev.status !== 'RESOLVED') {
        reconciled.push({
          ...prev,
          isLiveFailing: false,
          status: 'RESOLVED',
          resolvedAt: nowIso,
          updatedAt: nowIso,
          resolutionNote:
            prev.resolutionNote || 'Verified resolved by automated diagnostic scan.'
        });
      } else {
        reconciled.push({
          ...prev,
          isLiveFailing: prev.status === 'RESOLVED' ? false : prev.isLiveFailing
        });
      }
    }
  }

  // Sort Pending/Critical first, then newest
  const sevWeight: Record<BugMonitorSeverity, number> = {
    CRITICAL: 0,
    HIGH: 1,
    MEDIUM: 2,
    LOW: 3
  };
  reconciled.sort((a, b) => {
    const aOpen = a.status !== 'RESOLVED' ? 0 : 1;
    const bOpen = b.status !== 'RESOLVED' ? 0 : 1;
    if (aOpen !== bOpen) return aOpen - bOpen;
    if (sevWeight[a.severity] !== sevWeight[b.severity]) {
      return sevWeight[a.severity] - sevWeight[b.severity];
    }
    return new Date(b.lastSeenAt).getTime() - new Date(a.lastSeenAt).getTime();
  });

  saveBugReports(reconciled);
  return reconciled;
}

export function updateBugReportStatus(
  bugId: string,
  status: BugMonitorStatus,
  resolutionNote?: string
): BugReportRecord[] {
  const nowIso = new Date().toISOString();
  const list = getStoredBugReports();
  const updated = list.map((b) => {
    if (b.id !== bugId) return b;
    return {
      ...b,
      status,
      updatedAt: nowIso,
      resolutionNote:
        resolutionNote !== undefined ? resolutionNote : b.resolutionNote,
      resolvedAt: status === 'RESOLVED' ? nowIso : undefined,
      isLiveFailing: status === 'RESOLVED' ? false : b.isLiveFailing
    };
  });
  saveBugReports(updated);
  return updated;
}

export function computeBugMonitorStats(bugs: BugReportRecord[]): BugMonitorSummaryStats {
  return {
    totalDetected: bugs.length,
    criticalErrors: bugs.filter((b) => b.severity === 'CRITICAL' && b.status !== 'RESOLVED').length,
    searchErrors: bugs.filter((b) => b.category === 'SEARCH' && b.status !== 'RESOLVED').length,
    databaseErrors: bugs.filter(
      (b) => (b.category === 'DATABASE' || b.category === 'SYNC') && b.status !== 'RESOLVED'
    ).length,
    resolvedBugs: bugs.filter((b) => b.status === 'RESOLVED').length,
    pendingBugs: bugs.filter((b) => b.status !== 'RESOLVED').length
  };
}
