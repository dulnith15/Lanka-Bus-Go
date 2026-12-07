import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArchiveRestore,
  ArrowRight,
  Bus,
  CheckCircle2,
  Clock,
  CopyCheck,
  Database,
  DollarSign,
  Edit2,
  FileCheck2,
  FileUp,
  History,
  Info,
  MapPin,
  Navigation,
  Phone,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck
} from 'lucide-react';
import {
  AppDatabaseState,
  BusRouteRecord,
  DatabaseBackupSnapshot,
  DatabaseHealthMetricKey,
  RouteTrafficLightStatus,
  ValidationTagStatus
} from '../types/database';
import {
  computeDatabaseHealthReport,
  getRouteTrafficLightStatus
} from '../utils/databaseHealthEngine';
import {
  createDatabaseBackupSnapshot,
  getStoredBackupSnapshots,
  restoreDatabaseBackupSnapshot
} from '../utils/dbStorage';

interface DatabaseHealthPanelProps {
  databaseState: AppDatabaseState;
  language: 'si' | 'en';
  onEditRoute: (route: BusRouteRecord) => void;
  onUpdateTimetable: (route: BusRouteRecord) => void;
  onViewRouteMap: (route: BusRouteRecord) => void;
  onOpenSection: (section: 'routes' | 'smartEntry' | 'pdfAudit') => void;
  onOpenSmartImport: () => void;
  onUpdateDatabaseState: (nextState: AppDatabaseState, toastMsg?: string) => void;
}

const VALIDATION_BADGE_STYLE: Record<ValidationTagStatus, string> = {
  Complete:
    'bg-emerald-50 dark:bg-[#00E676]/15 text-emerald-700 dark:text-[#00E676] border-emerald-200 dark:border-[#00E676]/35',
  'Partially Available':
    'bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800',
  'Missing Information':
    'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800',
  'Needs Verification':
    'bg-orange-50 dark:bg-orange-950/40 text-orange-700 dark:text-orange-300 border-orange-200 dark:border-orange-800',
  'Conflicting Information':
    'bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800'
};

export function DatabaseHealthPanel({
  databaseState,
  language,
  onEditRoute,
  onUpdateTimetable,
  onViewRouteMap,
  onOpenSection,
  onOpenSmartImport,
  onUpdateDatabaseState
}: DatabaseHealthPanelProps) {
  const [selectedMetric, setSelectedMetric] = useState<DatabaseHealthMetricKey>(
    'requiringVerification'
  );
  const [filterText, setFilterText] = useState('');
  const [trafficFilter, setTrafficFilter] = useState<'ALL' | RouteTrafficLightStatus>('ALL');
  const [backups, setBackups] = useState<DatabaseBackupSnapshot[]>(() =>
    getStoredBackupSnapshots()
  );
  const [confirmRestoreId, setConfirmRestoreId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const healthReport = useMemo(
    () => computeDatabaseHealthReport(databaseState),
    [databaseState]
  );

  const trafficCounts = useMemo(() => {
    const counts = { RED: 0, YELLOW: 0, GREEN: 0 };
    for (const r of databaseState.routes) {
      const { tier } = getRouteTrafficLightStatus(r);
      counts[tier]++;
    }
    return counts;
  }, [databaseState.routes]);

  const activeMetricRoutes = useMemo(() => {
    let baseList: BusRouteRecord[];
    if (trafficFilter !== 'ALL') {
      baseList = databaseState.routes.filter(
        (r) => getRouteTrafficLightStatus(r).tier === trafficFilter
      );
    } else if (selectedMetric === 'totalRoutes') {
      baseList = databaseState.routes;
    } else {
      baseList = healthReport.lists[selectedMetric] || [];
    }

    const q = filterText.trim().toLowerCase();
    if (!q) return baseList;

    return baseList.filter((r) => {
      return (
        (r.lbgId || '').toLowerCase().includes(q) ||
        r.recordNumber.toLowerCase().includes(q) ||
        r.routeNumber.toLowerCase().includes(q) ||
        r.originEn.toLowerCase().includes(q) ||
        r.originSi.includes(filterText.trim()) ||
        r.destinationEn.toLowerCase().includes(q) ||
        r.destinationSi.includes(filterText.trim()) ||
        r.operatorName.toLowerCase().includes(q) ||
        (r.validationStatus || '').toLowerCase().includes(q)
      );
    });
  }, [databaseState.routes, filterText, healthReport.lists, selectedMetric, trafficFilter]);

  const handleCreateManualBackup = () => {
    const snap = createDatabaseBackupSnapshot(
      databaseState,
      `Manual Admin Snapshot (${databaseState.routes.length} routes)`
    );
    setBackups(getStoredBackupSnapshots());
    setStatusMessage(
      `Backup snapshot created (${snap.routeCount} routes · Next ID ${snap.nextLbgId}).`
    );
  };

  const handleConfirmRestore = (backupId: string) => {
    const res = restoreDatabaseBackupSnapshot(backupId);
    setConfirmRestoreId(null);
    if (res.success && res.state) {
      setBackups(getStoredBackupSnapshots());
      setStatusMessage(`Snapshot restored cleanly (${res.state.routes.length} routes).`);
      onUpdateDatabaseState(
        res.state,
        `Database restored from snapshot (${res.state.routes.length} routes)`
      );
    } else {
      setStatusMessage(res.error || 'Failed to restore snapshot.');
    }
  };

  const metricCards: {
    key: DatabaseHealthMetricKey;
    label: string;
    value: number;
    tone: string;
    icon: React.ReactNode;
    subtitle: string;
  }[] = [
    {
      key: 'totalRoutes',
      label: 'Total Bus Routes',
      value: healthReport.counts.totalRoutes,
      tone: 'text-slate-900 dark:text-[#F2F7F4]',
      icon: <Bus className="w-4 h-4 text-emerald-600 dark:text-[#00E676]" />,
      subtitle: `Includes LBG-001–LBG-034 & LBG-047–LBG-176 · Next ${healthReport.nextSequentialLbgId}`
    },
    {
      key: 'completeRoutes',
      label: 'Complete Routes',
      value: healthReport.counts.completeRoutes,
      tone: 'text-emerald-700 dark:text-[#00E676]',
      icon: <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-[#00E676]" />,
      subtitle: `${healthReport.counts.partiallyAvailable} Partially Available`
    },
    {
      key: 'missingTimetables',
      label: 'Missing Timetables',
      value: healthReport.counts.missingTimetables,
      tone: 'text-amber-600 dark:text-amber-300',
      icon: <Clock className="w-4 h-4 text-amber-500" />,
      subtitle: 'No departure/arrival schedule yet'
    },
    {
      key: 'missingStops',
      label: 'Missing Bus Stops',
      value: healthReport.counts.missingStops,
      tone: 'text-amber-600 dark:text-amber-300',
      icon: <MapPin className="w-4 h-4 text-amber-500" />,
      subtitle: 'Partial or unverified intermediate stops'
    },
    {
      key: 'missingFares',
      label: 'Missing Fare Info',
      value: healthReport.counts.missingFares,
      tone: 'text-slate-800 dark:text-[#C5D8CD]',
      icon: <DollarSign className="w-4 h-4 text-slate-500 dark:text-[#8FA899]" />,
      subtitle: 'Official LKR fare not in source'
    },
    {
      key: 'missingContacts',
      label: 'Missing Contact Info',
      value: healthReport.counts.missingContacts,
      tone: 'text-slate-800 dark:text-[#C5D8CD]',
      icon: <Phone className="w-4 h-4 text-slate-500 dark:text-[#8FA899]" />,
      subtitle: 'Depot / conductor / owner contact absent'
    },
    {
      key: 'potentialDuplicates',
      label: 'Potential Duplicates',
      value: healthReport.counts.potentialDuplicates,
      tone:
        healthReport.counts.potentialDuplicates > 0
          ? 'text-orange-600 dark:text-orange-300'
          : 'text-emerald-700 dark:text-[#00E676]',
      icon: <CopyCheck className="w-4 h-4 text-emerald-600 dark:text-[#00E676]" />,
      subtitle: `${healthReport.relatedSharedRoutePairs.length} shared route no. protected`
    },
    {
      key: 'conflictingTimetables',
      label: 'Conflicting Timetables',
      value: healthReport.counts.conflictingTimetables,
      tone:
        healthReport.counts.conflictingTimetables > 0
          ? 'text-red-600 dark:text-red-400'
          : 'text-emerald-700 dark:text-[#00E676]',
      icon: <AlertTriangle className="w-4 h-4 text-red-500" />,
      subtitle: 'Ambiguous times or stop/route mismatches'
    },
    {
      key: 'requiringVerification',
      label: 'Requiring Verification',
      value: healthReport.counts.requiringVerification,
      tone: 'text-orange-600 dark:text-orange-300',
      icon: <ShieldAlert className="w-4 h-4 text-orange-500" />,
      subtitle: 'Needs Admin schedule or field review'
    }
  ];

  const selectedMetricLabel =
    metricCards.find((m) => m.key === selectedMetric)?.label || 'Selected Routes';

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header + Completeness Rule + Backup Controls */}
      <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#0B110E] border border-slate-200 dark:border-[#1B2B21] shadow-sm space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-[#00E676]" />
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-[#F2F7F4]">
                {language === 'si'
                  ? 'දත්ත සමුදා සෞඛ්‍ය පරීක්ෂාව සහ වලංගුකරණය'
                  : 'Database Health Check & Continuation Audit'}
              </h2>
              <span className="px-2 py-0.5 rounded font-mono text-[11px] font-bold bg-emerald-50 dark:bg-[#00E676]/15 text-emerald-700 dark:text-[#00E676] border border-emerald-200 dark:border-[#00E676]/35">
                Next ID: {healthReport.nextSequentialLbgId}
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-[#8FA899] mt-1">
              Validates every route without fabricating missing fares, timetables, stops, or contacts. Click any metric card below to inspect and edit affected records.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCreateManualBackup}
              className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-[#111A15] border border-slate-200 dark:border-[#1E3126] text-slate-800 dark:text-[#F2F7F4] text-xs font-bold flex items-center gap-1.5 hover:border-emerald-500 dark:hover:border-[#00E676]"
            >
              <Database className="w-3.5 h-3.5 text-emerald-600 dark:text-[#00E676]" />
              <span>Create Backup Snapshot</span>
            </button>
            <button
              type="button"
              onClick={onOpenSmartImport}
              className="px-3 py-2 rounded-xl bg-emerald-600 dark:bg-[#00E676] text-white dark:text-[#04140A] text-xs font-extrabold flex items-center gap-1.5 hover:bg-emerald-700 dark:hover:bg-[#33EB91]"
            >
              <FileUp className="w-3.5 h-3.5" />
              <span>Import PDF / TXT</span>
            </button>
          </div>
        </div>

        {/* Strict Completeness Definition Callout */}
        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#111A15] border border-slate-200 dark:border-[#1E3126] flex items-start gap-2.5 text-xs text-slate-700 dark:text-[#C5D8CD]">
          <Info className="w-4 h-4 text-emerald-600 dark:text-[#00E676] shrink-0 mt-0.5" />
          <div>
            <span className="font-bold text-slate-900 dark:text-[#F2F7F4]">
              Strict Completeness Rule:{' '}
            </span>
            <span>{healthReport.completenessRuleDescription}</span>
          </div>
        </div>

        {statusMessage && (
          <div className="p-3 rounded-xl bg-emerald-50 dark:bg-[#00E676]/12 border border-emerald-200 dark:border-[#00E676]/35 text-xs font-semibold text-emerald-800 dark:text-[#00E676] flex items-center justify-between gap-2">
            <span>{statusMessage}</span>
            <button
              type="button"
              onClick={() => setStatusMessage(null)}
              className="text-[11px] font-bold underline"
            >
              Dismiss
            </button>
          </div>
        )}
      </div>

      {/* 9-Metric Clickable Health Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {metricCards.map((card) => {
          const isActive = selectedMetric === card.key;
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => {
                setTrafficFilter('ALL');
                setSelectedMetric(card.key);
              }}
              className={`text-left p-4 rounded-2xl border transition-all ${
                isActive && trafficFilter === 'ALL'
                  ? 'bg-emerald-50/60 dark:bg-[#111A15] border-emerald-500 dark:border-[#00E676] ring-1 ring-emerald-500/40 dark:ring-[#00E676]/40'
                  : 'bg-white dark:bg-[#0B110E] border-slate-200 dark:border-[#1B2B21] hover:border-slate-300 dark:hover:border-[#2A4234]'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-[#8FA899]">
                  {card.label}
                </span>
                <div className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-[#17251D] flex items-center justify-center">
                  {card.icon}
                </div>
              </div>
              <div className={`text-3xl font-extrabold font-mono tabular-nums mt-2 ${card.tone}`}>
                {card.value}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-[#8FA899] mt-1">
                {card.subtitle}
              </div>
            </button>
          );
        })}
      </div>

      {/* Traffic Light Validation Strip (RED / YELLOW / GREEN) */}
      <div className="p-4 rounded-2xl bg-white dark:bg-[#0B110E] border border-slate-200 dark:border-[#1B2B21] shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs font-extrabold text-slate-900 dark:text-[#F2F7F4]">
          Automated Route Validation Status (Traffic Light Filter):
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setTrafficFilter('ALL')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
              trafficFilter === 'ALL'
                ? 'bg-slate-900 dark:bg-[#00E676] text-white dark:text-[#04140A] border-transparent'
                : 'bg-slate-50 dark:bg-[#111A15] text-slate-700 dark:text-[#C5D8CD] border-slate-200 dark:border-[#1E3126]'
            }`}
          >
            By Metric (
            {selectedMetric === 'totalRoutes'
              ? databaseState.routes.length
              : healthReport.lists[selectedMetric].length}
            )
          </button>
          <button
            type="button"
            onClick={() => setTrafficFilter('RED')}
            className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border flex items-center gap-1.5 transition-colors ${
              trafficFilter === 'RED'
                ? 'bg-red-600 text-white border-red-600'
                : 'bg-red-50 dark:bg-red-950/35 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800/60'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-current" />
            <span>RED: Unclear / Needs Verification ({trafficCounts.RED})</span>
          </button>
          <button
            type="button"
            onClick={() => setTrafficFilter('YELLOW')}
            className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border flex items-center gap-1.5 transition-colors ${
              trafficFilter === 'YELLOW'
                ? 'bg-amber-500 text-slate-950 border-amber-500'
                : 'bg-amber-50 dark:bg-amber-950/35 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800/60'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-current" />
            <span>YELLOW: Incomplete ({trafficCounts.YELLOW})</span>
          </button>
          <button
            type="button"
            onClick={() => setTrafficFilter('GREEN')}
            className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border flex items-center gap-1.5 transition-colors ${
              trafficFilter === 'GREEN'
                ? 'bg-emerald-600 text-white border-emerald-600'
                : 'bg-emerald-50 dark:bg-[#00E676]/15 text-emerald-700 dark:text-[#00E676] border-emerald-200 dark:border-[#00E676]/40'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-current" />
            <span>GREEN: Verified ({trafficCounts.GREEN})</span>
          </button>
        </div>
      </div>

      {/* Filtered Drill-Down Action List */}
      <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#0B110E] border border-slate-200 dark:border-[#1B2B21] shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-[#F2F7F4] flex items-center gap-2">
              <span>
                {trafficFilter !== 'ALL'
                  ? trafficFilter === 'RED'
                    ? 'RED: Unclear / Conflicting Routes'
                    : trafficFilter === 'YELLOW'
                    ? 'YELLOW: Incomplete Routes'
                    : 'GREEN: Verified Routes'
                  : selectedMetricLabel}
              </span>
              <span className="px-2 py-0.5 rounded font-mono text-[11px] font-bold bg-slate-100 dark:bg-[#111A15] text-slate-700 dark:text-[#00E676]">
                {activeMetricRoutes.length} routes
              </span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-[#8FA899]">
              Direct route actions: edit details, update direction timetables, manage intermediate stops, or inspect geometry.
            </p>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 dark:text-[#8FA899] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              placeholder="Filter LBG-xxx, #record, route no., town..."
              className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-[#1E3126] bg-slate-50 dark:bg-[#111A15] text-xs outline-none focus:ring-2 focus:ring-emerald-600 dark:focus:ring-[#00E676]"
            />
          </div>
        </div>

        {activeMetricRoutes.length === 0 ? (
          <div className="p-8 rounded-xl border border-dashed border-slate-200 dark:border-[#1E3126] text-center text-xs text-slate-500 dark:text-[#8FA899]">
            No routes match this health filter.
          </div>
        ) : (
          <div className="space-y-3 max-h-[540px] overflow-y-auto pr-1">
            {activeMetricRoutes.map((route) => {
              const status: ValidationTagStatus = route.validationStatus || 'Complete';
              const traffic = getRouteTrafficLightStatus(route);
              const issues = route.validationIssues || [];
              const rowAccent =
                traffic.tier === 'RED'
                  ? 'border-red-300 dark:border-red-800/70 bg-red-50/40 dark:bg-red-950/20'
                  : traffic.tier === 'YELLOW'
                  ? 'border-amber-300 dark:border-amber-800/60 bg-amber-50/35 dark:bg-amber-950/15'
                  : 'border-emerald-300 dark:border-[#00E676]/35 bg-emerald-50/30 dark:bg-[#111A15]';
              const tierPill =
                traffic.tier === 'RED'
                  ? 'bg-red-600 text-white'
                  : traffic.tier === 'YELLOW'
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-emerald-600 text-white';

              return (
                <div
                  key={route.id}
                  className={`p-4 rounded-xl border space-y-2.5 ${rowAccent}`}
                >
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-extrabold tracking-wider ${tierPill}`}
                      >
                        {traffic.tier}
                      </span>
                      {route.lbgId && (
                        <span className="px-2 py-0.5 rounded font-mono text-[10px] font-extrabold bg-emerald-600/15 dark:bg-[#00E676]/15 text-emerald-700 dark:text-[#00E676] border border-emerald-500/30 dark:border-[#00E676]/35">
                          {route.lbgId}
                        </span>
                      )}
                      <span className="font-mono text-[11px] font-bold text-slate-500 dark:text-[#8FA899]">
                        #{route.recordNumber}
                      </span>
                      <span className="px-2 py-0.5 rounded font-mono font-extrabold text-[11px] bg-white dark:bg-[#0B110E] text-slate-900 dark:text-[#F2F7F4] border border-slate-200 dark:border-[#1B2B21]">
                        Route {route.routeNumber}
                      </span>
                      <span className="text-xs font-extrabold text-slate-900 dark:text-[#F2F7F4] flex items-center gap-1">
                        <span>{language === 'si' ? route.originSi : route.originEn}</span>
                        <ArrowRight className="w-3 h-3 text-emerald-600 dark:text-[#00E676]" />
                        <span>{language === 'si' ? route.destinationSi : route.destinationEn}</span>
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded border text-[10px] font-bold ${VALIDATION_BADGE_STYLE[status]}`}
                      >
                        {status}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onEditRoute(route)}
                        className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#0B110E] border border-slate-200 dark:border-[#1E3126] text-[11px] font-bold text-slate-800 dark:text-[#F2F7F4] flex items-center gap-1 hover:border-emerald-500 dark:hover:border-[#00E676]"
                      >
                        <Edit2 className="w-3 h-3 text-emerald-600 dark:text-[#00E676]" />
                        <span>Edit Route</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onUpdateTimetable(route)}
                        className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#0B110E] border border-slate-200 dark:border-[#1E3126] text-[11px] font-bold text-slate-800 dark:text-[#F2F7F4] flex items-center gap-1 hover:border-emerald-500 dark:hover:border-[#00E676]"
                      >
                        <Clock className="w-3 h-3 text-emerald-600 dark:text-[#00E676]" />
                        <span>Update Timetable</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onEditRoute(route)}
                        className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#0B110E] border border-slate-200 dark:border-[#1E3126] text-[11px] font-bold text-slate-800 dark:text-[#F2F7F4] flex items-center gap-1 hover:border-emerald-500 dark:hover:border-[#00E676]"
                      >
                        <MapPin className="w-3 h-3 text-emerald-600 dark:text-[#00E676]" />
                        <span>Manage Stops ({route.stopsCount})</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onViewRouteMap(route)}
                        className="p-1.5 rounded-lg bg-emerald-50 dark:bg-[#0B110E] border border-emerald-200 dark:border-[#1E3126] text-emerald-700 dark:text-[#00E676]"
                        title="View on Road Map"
                      >
                        <Navigation className="w-3 h-3" />
                      </button>
                    </div>
                  </div>

                  {/* Metadata summary row */}
                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600 dark:text-[#8FA899]">
                    <span>
                      Operator: <strong className="text-slate-800 dark:text-[#C5D8CD]">{route.depotName || route.operatorName}</strong> ({route.operatorType})
                    </span>
                    <span>·</span>
                    <span>
                      Fare:{' '}
                      <strong className="font-mono">
                        {route.fareLkr !== null && route.fareLkr !== undefined
                          ? `Rs. ${route.fareLkr}`
                          : 'Not Provided'}
                      </strong>
                    </span>
                    <span>·</span>
                    <span>
                      Timetables: <strong className="font-mono">{route.timetables?.length || 0} dir</strong>
                    </span>
                    {route.returnTownsSi && route.returnTownsSi.length > 0 && (
                      <>
                        <span>·</span>
                        <span className="text-sky-700 dark:text-sky-300 font-semibold">
                          Asymmetric Return Stops ({route.returnTownsSi.length})
                        </span>
                      </>
                    )}
                  </div>

                  {/* Depot Breaks & Service Conditions */}
                  {((route.depotBreaks && route.depotBreaks.length > 0) ||
                    (route.serviceConditions && route.serviceConditions.length > 0)) && (
                    <div className="flex flex-wrap gap-1.5">
                      {(route.depotBreaks || []).map((b, i) => (
                        <span
                          key={`brk_${i}`}
                          className="px-2 py-0.5 rounded bg-slate-200/70 dark:bg-[#17251D] text-[10px] font-semibold text-slate-700 dark:text-[#C5D8CD]"
                        >
                          Depot Break: {b}
                        </span>
                      ))}
                      {(route.serviceConditions || []).map((c, i) => (
                        <span
                          key={`cond_${i}`}
                          className="px-2 py-0.5 rounded bg-amber-500/10 border border-amber-500/30 text-[10px] font-semibold text-amber-800 dark:text-amber-300"
                        >
                          Condition: {c}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Validation Issues */}
                  {issues.length > 0 && (
                    <div className="space-y-1 pt-1 border-t border-slate-200/70 dark:border-[#1B2B21]">
                      {issues.map((issue, idx) => (
                        <div
                          key={`${route.id}_issue_${idx}`}
                          className="text-[11px] flex items-start gap-2 text-slate-700 dark:text-[#C5D8CD]"
                        >
                          <span className="font-mono text-[10px] font-bold px-1.5 py-0.2 rounded bg-white dark:bg-[#0B110E] border border-slate-200 dark:border-[#1E3126] shrink-0">
                            {issue.category}
                          </span>
                          <span>{issue.message}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Shared Route Number Safeguard + Duplicate Detection */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="p-5 rounded-2xl bg-white dark:bg-[#0B110E] border border-slate-200 dark:border-[#1B2B21] shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-[#00E676]" />
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-[#F2F7F4]">
                Shared Route Number Safeguards
              </h3>
            </div>
            <span className="px-2 py-0.5 rounded font-mono text-[10px] font-bold bg-emerald-50 dark:bg-[#00E676]/15 text-emerald-700 dark:text-[#00E676]">
              {healthReport.relatedSharedRoutePairs.length} Protected Pairs
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-[#8FA899]">
            Distinct bus services sharing a route number (such as Route 48 or SLTB Walapane Route 21) are never auto-merged.
          </p>

          <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
            {healthReport.relatedSharedRoutePairs.length === 0 ? (
              <div className="text-xs text-slate-500 dark:text-[#8FA899] py-4">
                No shared-route-number collisions flagged.
              </div>
            ) : (
              healthReport.relatedSharedRoutePairs.map((pair) => (
                <div
                  key={pair.id}
                  className="p-3 rounded-xl bg-slate-50 dark:bg-[#111A15] border border-slate-200 dark:border-[#1E3126] space-y-1.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-extrabold text-amber-700 dark:text-amber-300">
                      DO NOT AUTO-MERGE · Shared Token: {pair.sharedTokens.join(', ')}
                    </span>
                  </div>
                  <div className="font-semibold text-slate-900 dark:text-[#F2F7F4]">
                    1) {pair.routeALabel}
                  </div>
                  <div className="font-semibold text-slate-900 dark:text-[#F2F7F4]">
                    2) {pair.routeBLabel}
                  </div>
                  <div className="text-[11px] text-slate-600 dark:text-[#8FA899]">{pair.reason}</div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* True Duplicate Candidates + Quick Admin Workflows */}
        <div className="p-5 rounded-2xl bg-white dark:bg-[#0B110E] border border-slate-200 dark:border-[#1B2B21] shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CopyCheck className="w-4 h-4 text-emerald-600 dark:text-[#00E676]" />
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-[#F2F7F4]">
                Duplicate Candidate Watch & Workflows
              </h3>
            </div>
            <span className="px-2 py-0.5 rounded font-mono text-[10px] font-bold bg-slate-100 dark:bg-[#111A15] text-slate-700 dark:text-[#00E676]">
              {healthReport.duplicatePairs.length} Candidates
            </span>
          </div>

          {healthReport.duplicatePairs.length === 0 ? (
            <div className="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-[#111A15] border border-emerald-200 dark:border-[#00E676]/30 text-xs text-emerald-800 dark:text-[#00E676] flex items-center gap-2">
              <FileCheck2 className="w-4 h-4 shrink-0" />
              <span>Zero multi-signal duplicate route collisions detected across {healthReport.counts.totalRoutes} routes.</span>
            </div>
          ) : (
            <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
              {healthReport.duplicatePairs.map((pair) => (
                <div
                  key={pair.id}
                  className="p-3 rounded-xl bg-orange-50/70 dark:bg-orange-950/30 border border-orange-200 dark:border-orange-800 text-xs space-y-1"
                >
                  <div className="font-semibold text-slate-900 dark:text-[#F2F7F4]">
                    {pair.routeALabel} ↔ {pair.routeBLabel}
                  </div>
                  <div className="text-[11px] text-orange-800 dark:text-orange-300">{pair.reason}</div>
                </div>
              ))}
            </div>
          )}

          {/* Direct Admin Navigation Actions */}
          <div className="pt-2 border-t border-slate-100 dark:border-[#1B2B21]">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-[#8FA899] mb-2">
              Database Management Shortcuts
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onOpenSection('routes')}
                className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-[#111A15] border border-slate-200 dark:border-[#1E3126] text-xs font-bold text-slate-800 dark:text-[#F2F7F4] hover:border-emerald-500 dark:hover:border-[#00E676]"
              >
                Search / Edit Routes
              </button>
              <button
                type="button"
                onClick={onOpenSmartImport}
                className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-[#111A15] border border-slate-200 dark:border-[#1E3126] text-xs font-bold text-slate-800 dark:text-[#F2F7F4] hover:border-emerald-500 dark:hover:border-[#00E676]"
              >
                Import PDF / TXT
              </button>
              <button
                type="button"
                onClick={() => onOpenSection('pdfAudit')}
                className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-[#111A15] border border-slate-200 dark:border-[#1E3126] text-xs font-bold text-slate-800 dark:text-[#F2F7F4] hover:border-emerald-500 dark:hover:border-[#00E676]"
              >
                Duplicate Detection & Source Audit
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Automatic Backups & Internal Update History */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="p-5 rounded-2xl bg-white dark:bg-[#0B110E] border border-slate-200 dark:border-[#1B2B21] shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ArchiveRestore className="w-4 h-4 text-emerald-600 dark:text-[#00E676]" />
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-[#F2F7F4]">
                Automatic Backup Snapshots ({backups.length})
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setBackups(getStoredBackupSnapshots())}
              className="p-1.5 rounded-lg bg-slate-100 dark:bg-[#111A15] text-slate-600 dark:text-[#8FA899] hover:text-emerald-600"
              title="Refresh Snapshots"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </div>
          <p className="text-xs text-slate-500 dark:text-[#8FA899]">
            Automatic snapshots are saved before resets, Smart Merge commits, and master record edits.
          </p>

          <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
            {backups.length === 0 ? (
              <div className="text-xs text-slate-500 dark:text-[#8FA899] py-4">
                No snapshots created yet. Click “Create Backup Snapshot” above anytime.
              </div>
            ) : (
              backups.map((snap) => (
                <div
                  key={snap.id}
                  className="p-3 rounded-xl bg-slate-50 dark:bg-[#111A15] border border-slate-200 dark:border-[#1E3126] flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <div className="font-bold text-slate-900 dark:text-[#F2F7F4]">{snap.reason}</div>
                    <div className="text-[11px] font-mono text-slate-500 dark:text-[#8FA899]">
                      {snap.routeCount} routes · {snap.stopCount} stops · Next {snap.nextLbgId} ·{' '}
                      {new Date(snap.createdAt).toLocaleString()}
                    </div>
                  </div>
                  {confirmRestoreId === snap.id ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleConfirmRestore(snap.id)}
                        className="px-2.5 py-1 rounded-lg bg-amber-600 text-white text-[11px] font-bold"
                      >
                        Confirm Restore
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmRestoreId(null)}
                        className="px-2 py-1 rounded-lg bg-slate-200 dark:bg-[#1B2B21] text-slate-700 dark:text-[#C5D8CD] text-[11px]"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmRestoreId(snap.id)}
                      className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#0B110E] border border-slate-200 dark:border-[#1E3126] text-[11px] font-bold text-slate-800 dark:text-[#F2F7F4] hover:border-amber-500"
                    >
                      Restore
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-[#0B110E] border border-slate-200 dark:border-[#1B2B21] shadow-sm space-y-3">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-emerald-600 dark:text-[#00E676]" />
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-[#F2F7F4]">
              Internal Update History (Admin-Only)
            </h3>
          </div>
          <p className="text-xs text-slate-500 dark:text-[#8FA899]">
            Tracks every route addition, Smart Merge update, duplicate protection, and database reset.
          </p>

          <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
            {(databaseState.pdfUpdateHistory || []).slice(0, 15).map((entry) => (
              <div
                key={entry.id}
                className="p-3 rounded-xl bg-slate-50 dark:bg-[#111A15] border border-slate-200 dark:border-[#1E3126] text-xs space-y-0.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] font-extrabold px-1.5 py-0.2 rounded bg-white dark:bg-[#0B110E] border border-slate-200 dark:border-[#1E3126] text-emerald-700 dark:text-[#00E676]">
                    {entry.action} · {entry.recordId}
                  </span>
                  <span className="text-[10px] font-mono text-slate-400 dark:text-[#6B8575]">
                    {new Date(entry.timestamp).toLocaleString()}
                  </span>
                </div>
                <div className="text-slate-700 dark:text-[#C5D8CD]">{entry.summary}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
