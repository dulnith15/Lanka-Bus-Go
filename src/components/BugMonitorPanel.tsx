import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Bug,
  CheckCircle2,
  Clock,
  Edit2,
  Play,
  RefreshCw,
  Search,
  ShieldAlert,
  Wrench
} from 'lucide-react';
import {
  AppDatabaseState,
  BugMonitorCategory,
  BugMonitorSeverity,
  BugMonitorStatus,
  BugReportRecord,
  BusRouteRecord
} from '../types/database';
import {
  computeBugMonitorStats,
  runFullBugDiagnosticScan,
  syncBugReportsAdmin,
  updateBugReportStatus
} from '../utils/bugMonitorEngine';

interface BugMonitorPanelProps {
  databaseState: AppDatabaseState;
  bugs: BugReportRecord[];
  language: 'si' | 'en';
  onBugsChange: (nextBugs: BugReportRecord[], toastMsg?: string) => void;
  onEditRoute: (route: BusRouteRecord) => void;
}

const SEVERITY_BADGE: Record<BugMonitorSeverity, string> = {
  CRITICAL:
    'bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300 border-red-300 dark:border-red-700/60',
  HIGH: 'bg-orange-50 dark:bg-orange-950/45 text-orange-700 dark:text-orange-300 border-orange-300 dark:border-orange-700/60',
  MEDIUM:
    'bg-amber-50 dark:bg-amber-950/45 text-amber-700 dark:text-amber-300 border-amber-300 dark:border-amber-700/60',
  LOW: 'bg-sky-50 dark:bg-sky-950/45 text-sky-700 dark:text-sky-300 border-sky-300 dark:border-sky-700/60'
};

const STATUS_BADGE: Record<BugMonitorStatus, string> = {
  PENDING:
    'bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800',
  INVESTIGATING:
    'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800',
  RESOLVED:
    'bg-emerald-50 dark:bg-[#00E676]/15 text-emerald-700 dark:text-[#00E676] border-emerald-200 dark:border-[#00E676]/40'
};

export function BugMonitorPanel({
  databaseState,
  bugs,
  language,
  onBugsChange,
  onEditRoute
}: BugMonitorPanelProps) {
  const [statusFilter, setStatusFilter] = useState<'ALL' | BugMonitorStatus>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | BugMonitorCategory>('ALL');
  const [severityFilter, setSeverityFilter] = useState<'ALL' | BugMonitorSeverity>('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [isScanning, setIsScanning] = useState(false);

  const stats = useMemo(() => computeBugMonitorStats(bugs), [bugs]);

  const filteredBugs = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return bugs.filter((b) => {
      if (statusFilter !== 'ALL' && b.status !== statusFilter) return false;
      if (categoryFilter !== 'ALL' && b.category !== categoryFilter) return false;
      if (severityFilter !== 'ALL' && b.severity !== severityFilter) return false;
      if (q) {
        return (
          b.title.toLowerCase().includes(q) ||
          b.details.toLowerCase().includes(q) ||
          b.affectedFeature.toLowerCase().includes(q) ||
          (b.affectedRouteLabel || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [bugs, categoryFilter, searchTerm, severityFilter, statusFilter]);

  const handleRunDiagnosticScan = async () => {
    setIsScanning(true);
    try {
      const updated = runFullBugDiagnosticScan(databaseState);
      await syncBugReportsAdmin(updated);
      const nextStats = computeBugMonitorStats(updated);
      onBugsChange(
        updated,
        language === 'si'
          ? `දෝෂ පරීක්ෂාව අවසන්: විසඳීමට ඇති දෝෂ ${nextStats.pendingBugs}`
          : `Diagnostic scan complete: ${nextStats.pendingBugs} pending bug(s), ${nextStats.resolvedBugs} resolved.`
      );
    } finally {
      setIsScanning(false);
    }
  };

  const handleStatusChange = async (bug: BugReportRecord, nextStatus: BugMonitorStatus) => {
    if (nextStatus === 'RESOLVED' && bug.isLiveFailing) {
      // Allow saving note, then immediately re-run scan or warn if still failing
      const note =
        (noteDrafts[bug.id] ?? bug.resolutionNote ?? '').trim() ||
        'Marked resolved pending live verification';
      updateBugReportStatus(bug.id, 'RESOLVED', note);
      const rechecked = runFullBugDiagnosticScan(databaseState);
      await syncBugReportsAdmin(rechecked);
      const stillFailing = rechecked.find((b) => b.id === bug.id)?.status !== 'RESOLVED';
      onBugsChange(
        rechecked,
        stillFailing
          ? 'Diagnostic check still fails — bug automatically reopened as PENDING until fixed.'
          : 'Bug verified resolved!'
      );
      return;
    }

    const note = noteDrafts[bug.id] ?? bug.resolutionNote;
    const updated = updateBugReportStatus(bug.id, nextStatus, note);
    await syncBugReportsAdmin(updated);
    onBugsChange(updated, `Bug status updated to ${nextStatus}.`);
  };

  const routeMap = useMemo(
    () => new Map(databaseState.routes.map((r) => [r.id, r])),
    [databaseState.routes]
  );

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header */}
      <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#0B110E] border border-slate-200 dark:border-[#1B2B21] shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Bug className="w-5 h-5 text-emerald-600 dark:text-[#00E676]" />
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-[#F2F7F4]">
              {language === 'si'
                ? 'උසස් දෝෂ හඳුනාගැනීම සහ සෙවුම් නිරීක්ෂකය (Bug Monitor)'
                : 'Advanced Bug Monitor & Search Diagnostic Engine'}
            </h2>
          </div>
          <p className="text-xs text-slate-600 dark:text-[#8FA899] mt-1">
            Monitors origin/destination matching, route number filtering, intermediate stop matching, timetable parsing, database sync, and runtime exceptions. Resolved issues automatically reopen if a diagnostic check still fails.
          </p>
        </div>

        <button
          type="button"
          disabled={isScanning}
          onClick={() => void handleRunDiagnosticScan()}
          className="px-4 py-2.5 rounded-xl bg-emerald-600 dark:bg-[#00E676] hover:bg-emerald-700 dark:hover:bg-[#33EB91] text-white dark:text-[#04140A] text-xs font-extrabold flex items-center gap-2 shadow-md transition-colors disabled:opacity-60 shrink-0"
        >
          {isScanning ? (
            <RefreshCw className="w-4 h-4 animate-spin" />
          ) : (
            <Play className="w-4 h-4" />
          )}
          <span>{isScanning ? 'Scanning System...' : 'Run Full Diagnostic Scan'}</span>
        </button>
      </div>

      {/* 6 KPI Metric Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
        <div className="p-4 rounded-2xl bg-white dark:bg-[#0B110E] border border-slate-200 dark:border-[#1B2B21] shadow-sm">
          <div className="text-[11px] font-bold uppercase text-slate-500 dark:text-[#8FA899]">
            Total Detected Bugs
          </div>
          <div className="text-2xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-[#F2F7F4] mt-1">
            {stats.totalDetected}
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-[#0B110E] border border-red-200 dark:border-red-900/50 shadow-sm">
          <div className="text-[11px] font-bold uppercase text-red-600 dark:text-red-400">
            Critical Errors
          </div>
          <div className="text-2xl font-extrabold font-mono tabular-nums text-red-600 dark:text-red-400 mt-1">
            {stats.criticalErrors}
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-[#0B110E] border border-slate-200 dark:border-[#1B2B21] shadow-sm">
          <div className="text-[11px] font-bold uppercase text-orange-600 dark:text-orange-300">
            Search Errors
          </div>
          <div className="text-2xl font-extrabold font-mono tabular-nums text-orange-600 dark:text-orange-300 mt-1">
            {stats.searchErrors}
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-[#0B110E] border border-slate-200 dark:border-[#1B2B21] shadow-sm">
          <div className="text-[11px] font-bold uppercase text-amber-600 dark:text-amber-300">
            Database Errors
          </div>
          <div className="text-2xl font-extrabold font-mono tabular-nums text-amber-600 dark:text-amber-300 mt-1">
            {stats.databaseErrors}
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-[#0B110E] border border-emerald-200 dark:border-[#00E676]/30 shadow-sm">
          <div className="text-[11px] font-bold uppercase text-emerald-700 dark:text-[#00E676]">
            Resolved Bugs
          </div>
          <div className="text-2xl font-extrabold font-mono tabular-nums text-emerald-700 dark:text-[#00E676] mt-1">
            {stats.resolvedBugs}
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-[#0B110E] border border-slate-200 dark:border-[#1B2B21] shadow-sm">
          <div className="text-[11px] font-bold uppercase text-rose-600 dark:text-rose-300">
            Pending Bugs
          </div>
          <div className="text-2xl font-extrabold font-mono tabular-nums text-rose-600 dark:text-rose-300 mt-1">
            {stats.pendingBugs}
          </div>
        </div>
      </div>

      {/* Filters & Bug Log List */}
      <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#0B110E] border border-slate-200 dark:border-[#1B2B21] shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1 md:max-w-sm">
            <Search className="w-4 h-4 text-slate-400 dark:text-[#8FA899] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search bug details, affected feature, route..."
              className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-[#1E3126] bg-slate-50 dark:bg-[#111A15] text-xs outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-[#1E3126] bg-white dark:bg-[#111A15] text-xs font-semibold outline-none"
            >
              <option value="ALL">All Statuses</option>
              <option value="PENDING">Pending</option>
              <option value="INVESTIGATING">Investigating</option>
              <option value="RESOLVED">Resolved</option>
            </select>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as any)}
              className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-[#1E3126] bg-white dark:bg-[#111A15] text-xs font-semibold outline-none"
            >
              <option value="ALL">All Categories</option>
              <option value="SEARCH">Search</option>
              <option value="DATABASE">Database</option>
              <option value="TIMETABLE">Timetable</option>
              <option value="SYNC">Sync</option>
              <option value="MOBILE_UI">Mobile UI</option>
              <option value="RUNTIME">Runtime</option>
            </select>

            <select
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value as any)}
              className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-[#1E3126] bg-white dark:bg-[#111A15] text-xs font-semibold outline-none"
            >
              <option value="ALL">All Severities</option>
              <option value="CRITICAL">Critical</option>
              <option value="HIGH">High</option>
              <option value="MEDIUM">Medium</option>
              <option value="LOW">Low</option>
            </select>
          </div>
        </div>

        {filteredBugs.length === 0 ? (
          <div className="p-8 rounded-xl border border-dashed border-slate-200 dark:border-[#1E3126] text-center space-y-2">
            <CheckCircle2 className="w-8 h-8 text-emerald-500 dark:text-[#00E676] mx-auto" />
            <div className="text-sm font-bold text-slate-900 dark:text-[#F2F7F4]">
              No matching bug reports found
            </div>
            <p className="text-xs text-slate-500 dark:text-[#8FA899]">
              Click “Run Full Diagnostic Scan” above to audit search matching, route numbers, timetables, and database sync.
            </p>
          </div>
        ) : (
          <div className="space-y-3 max-h-[600px] overflow-y-auto pr-1">
            {filteredBugs.map((bug) => {
              const linkedRoute = bug.affectedRouteId
                ? routeMap.get(bug.affectedRouteId)
                : undefined;

              return (
                <div
                  key={bug.id}
                  className="p-4 rounded-xl bg-slate-50 dark:bg-[#111A15] border border-slate-200 dark:border-[#1E3126] space-y-3"
                >
                  <div className="flex flex-col md:flex-row md:items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`px-2 py-0.5 rounded border text-[10px] font-extrabold ${SEVERITY_BADGE[bug.severity]}`}
                        >
                          {bug.severity}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-slate-200/80 dark:bg-[#17251D] text-slate-700 dark:text-[#C5D8CD] font-mono text-[10px] font-bold">
                          {bug.category}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded border text-[10px] font-bold ${STATUS_BADGE[bug.status]}`}
                        >
                          {bug.status}
                        </span>
                        {bug.isLiveFailing && (
                          <span className="px-2 py-0.5 rounded bg-red-600 text-white text-[10px] font-extrabold flex items-center gap-1">
                            <ShieldAlert className="w-3 h-3" />
                            <span>LIVE FAILING</span>
                          </span>
                        )}
                        <span className="text-[10px] font-mono text-slate-500 dark:text-[#8FA899]">
                          Seen {bug.occurrenceCount}x
                        </span>
                      </div>

                      <h4 className="text-sm font-extrabold text-slate-900 dark:text-[#F2F7F4]">
                        {bug.title}
                      </h4>
                      <p className="text-xs text-slate-700 dark:text-[#C5D8CD] leading-relaxed">
                        {bug.details}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      {linkedRoute && (
                        <button
                          type="button"
                          onClick={() => onEditRoute(linkedRoute)}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 dark:bg-[#00E676] text-white dark:text-[#04140A] text-[11px] font-extrabold flex items-center gap-1 hover:opacity-90"
                        >
                          <Edit2 className="w-3 h-3" />
                          <span>Fix Affected Route</span>
                        </button>
                      )}
                      {bug.status !== 'INVESTIGATING' && bug.status !== 'RESOLVED' && (
                        <button
                          type="button"
                          onClick={() => void handleStatusChange(bug, 'INVESTIGATING')}
                          className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#0B110E] border border-slate-200 dark:border-[#1E3126] text-[11px] font-bold text-amber-600 dark:text-amber-300 flex items-center gap-1"
                        >
                          <Wrench className="w-3 h-3" />
                          <span>Investigate</span>
                        </button>
                      )}
                      {bug.status !== 'RESOLVED' ? (
                        <button
                          type="button"
                          onClick={() => void handleStatusChange(bug, 'RESOLVED')}
                          className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#0B110E] border border-emerald-300 dark:border-[#00E676]/40 text-[11px] font-bold text-emerald-700 dark:text-[#00E676] flex items-center gap-1"
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Verify & Resolve</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void handleStatusChange(bug, 'PENDING')}
                          className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#0B110E] border border-slate-200 dark:border-[#1E3126] text-[11px] font-bold text-slate-700 dark:text-[#C5D8CD]"
                        >
                          Reopen
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Metadata & Resolution Note */}
                  <div className="pt-2 border-t border-slate-200/70 dark:border-[#1B2B21] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-[#8FA899]">
                    <div className="flex flex-wrap items-center gap-3">
                      <span>
                        Feature: <strong className="text-slate-700 dark:text-[#C5D8CD]">{bug.affectedFeature}</strong>
                      </span>
                      {bug.affectedRouteLabel && (
                        <span>
                          Route: <strong className="font-mono text-slate-700 dark:text-[#C5D8CD]">{bug.affectedRouteLabel}</strong>
                        </span>
                      )}
                      <span className="flex items-center gap-1 font-mono">
                        <Clock className="w-3 h-3" />
                        Detected: {new Date(bug.detectedAt).toLocaleString()} · Last seen:{' '}
                        {new Date(bug.lastSeenAt).toLocaleString()}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={noteDrafts[bug.id] ?? bug.resolutionNote ?? ''}
                      onChange={(e) =>
                        setNoteDrafts((prev) => ({ ...prev, [bug.id]: e.target.value }))
                      }
                      placeholder="Add Admin fix / resolution note..."
                      className="flex-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#1B2B21] bg-white dark:bg-[#0B110E] text-xs outline-none"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
