import React, { useMemo, useState } from 'react';
import { AppDatabaseState, DataTableName } from '../types/database';
import { resetToPdfDatabase } from '../utils/dbStorage';
import {
  buildPdfRelationalSnapshot,
  detectPdfDuplicates,
  verifyPdfOnlyIntegrity
} from '../utils/pdfAuditEngine';
import {
  FileText,
  ShieldCheck,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Database,
  Download,
  Plus,
  Copy,
  Layers,
  Clock
} from 'lucide-react';

interface PdfDatabaseAuditPanelProps {
  databaseState: AppDatabaseState;
  language: 'si' | 'en';
  onUpdateDatabaseState: (nextState: AppDatabaseState, toastMsg?: string) => void;
  onAddRoute: () => void;
}

export function PdfDatabaseAuditPanel({
  databaseState,
  language,
  onUpdateDatabaseState,
  onAddRoute
}: PdfDatabaseAuditPanelProps) {
  const [selectedTable, setSelectedTable] = useState<DataTableName>('BUS_ROUTES');
  const [confirmReset, setConfirmReset] = useState(false);

  const audit = useMemo(() => verifyPdfOnlyIntegrity(databaseState), [databaseState]);
  const duplicates = useMemo(() => detectPdfDuplicates(databaseState.routes), [databaseState.routes]);
  const snapshot = useMemo(() => buildPdfRelationalSnapshot(databaseState), [databaseState]);
  const report = databaseState.pdfResetReport;

  const handleCleanReset = () => {
    const fresh = resetToPdfDatabase(databaseState);
    setConfirmReset(false);
    onUpdateDatabaseState(
      fresh,
      language === 'si'
        ? 'මුල් PDF/TXT වාර්තා 75 වෙත දත්ත සමුදාය සම්පූර්ණයෙන්ම යළි පිහිටුවන ලදී.'
        : 'Clean PDF/TXT-only reset completed (75 verbatim records restored).'
    );
  };

  const tableRows = useMemo(() => {
    switch (selectedTable) {
      case 'BUS_ROUTES':
        return snapshot.BUS_ROUTES.map((r) => ({
          Record: `#${r.recordNumber}`,
          Route: r.routeNumber,
          RoutePair: `${r.originEn} -> ${r.destinationEn}`,
          Category: r.category,
          DistanceKm: r.distanceKm ?? 'Not Recorded',
          FareLkr: r.fareLkr !== null ? `LKR ${r.fareLkr}` : 'Not Recorded',
          Source: r.dataSource
        }));
      case 'BUS_STOPS':
        return snapshot.BUS_STOPS.slice(0, 120).map((s) => ({
          StopId: s.id,
          Sinhala: s.townSi,
          English: s.townEn,
          Coords: `${s.latitude.toFixed(4)}, ${s.longitude.toFixed(4)}`,
          Source: s.dataSource
        }));
      case 'ROUTE_STOPS':
        return snapshot.ROUTE_STOPS.slice(0, 120).map((s) => ({
          RouteId: s.routeId,
          Order: s.stopOrder,
          Sinhala: s.townSi,
          English: s.townEn,
          KmFromStart: s.distanceKmFromStart || '—'
        }));
      case 'BUS_TIMETABLES':
        return snapshot.BUS_TIMETABLES.map((t) => ({
          Route: t.routeNumber,
          Direction: t.direction,
          FirstDep: t.firstDeparture || 'Not Recorded',
          LastDep: t.lastDeparture || 'Not Recorded',
          StopsTimed: t.departureTimes.length,
          Status: t.hasVerifiedTimes ? 'Verified Times' : 'No Timetable in PDF'
        }));
      case 'BUS_OPERATORS':
        return snapshot.BUS_OPERATORS.map((o) => ({
          Operator: o.name,
          Type: o.operatorType,
          Contacts: o.contactNumbers.join(' / ') || 'Not Recorded',
          Source: o.dataSource
        }));
      case 'BUS_DIRECTIONS':
        return snapshot.BUS_DIRECTIONS.slice(0, 120).map((d) => ({
          DirectionId: d.direction_id,
          Route: d.route_number,
          Type: d.direction_type,
          Origin: d.origin,
          Destination: d.destination,
          Stops: d.stops.length,
          HasTimetable: d.has_timetable ? 'Yes' : 'No'
        }));
      case 'LOCATIONS':
        return snapshot.LOCATIONS.slice(0, 120).map((l) => ({
          LocationId: l.location_id,
          Sinhala: l.nameSi,
          English: l.nameEn,
          Type: l.location_type,
          District: l.district || '—',
          NearbyStops: l.nearby_bus_stops.length
        }));
      case 'DATA_SOURCES':
      default:
        return snapshot.DATA_SOURCES.map((src) => ({
          File: src.fileName,
          Range: src.recordRange,
          Format: src.format,
          Records: src.recordCount,
          Directions: src.directionsCount,
          WithFares: src.routesWithFareCount,
          WithTimetables: src.routesWithTimetableCount
        }));
    }
  }, [selectedTable, snapshot]);

  const handleDownloadAuditJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      policy: 'STRICT_PDF_TXT_ONLY',
      audit,
      resetReport: report,
      sources: snapshot.DATA_SOURCES,
      updateHistory: snapshot.DATA_UPDATE_HISTORY
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lankabus_pdf_audit_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Top Policy & Action Banner */}
      <div className="p-5 sm:p-6 rounded-2xl bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 text-white border border-slate-800 shadow-lg">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-400">
              <ShieldCheck className="w-4 h-4" />
              <span>
                {language === 'si'
                  ? '100% පරිශීලක PDF / TXT දත්ත ප්‍රතිපත්තිය සක්‍රීයයි'
                  : '100% User PDF / TXT Strict Source Policy Active'}
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-white">
              {language === 'si'
                ? 'මූල PDF දත්ත විගණනය හා නැවත පිහිටුවීමේ වාර්තාව'
                : 'PDF/TXT Source Audit, Reset Comparison & Relational Inspector'}
            </h2>
            <p className="text-xs text-slate-300 max-w-2xl">
              {language === 'si'
                ? 'සියලු බස් මාර්ග, නැවතුම්, වේලාවන් සහ ගාස්තු ඔබ ලබාදුන් PDF සහ TXT ලේඛන 3න් පමණක් උපුටා ගෙන ඇත. NTC, බාහිර GPS හෝ අනුමාන දත්ත සම්පූර්ණයෙන්ම ඉවත් කර ඇත.'
                : 'All routes, stops, departure times, and fares come verbatim from your 3 uploaded PDF/TXT files. All external NTC tables, GPS queries, and fabricated values have been removed.'}
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap shrink-0">
            <button
              type="button"
              onClick={onAddRoute}
              className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5 transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>{language === 'si' ? 'PDF වාර්තාවක් එක්කරන්න' : 'Add PDF Route'}</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadAuditJson}
              className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold flex items-center gap-1.5 border border-white/15 transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>{language === 'si' ? 'විගණන JSON' : 'Export Audit'}</span>
            </button>

            {confirmReset ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleCleanReset}
                  className="px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold"
                >
                  {language === 'si' ? 'තහවුරු කර Reset කරන්න' : 'Confirm Clean Reset'}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="px-2.5 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold"
                >
                  ✕
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-extrabold flex items-center gap-1.5 transition-colors"
              >
                <RefreshCw className="w-4 h-4" />
                <span>{language === 'si' ? 'මුල් PDF වලට Reset කරන්න' : 'Re-Run Clean Reset'}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Integrity Status & Duplicate Check Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs">
          <div className="text-[11px] font-bold uppercase text-slate-500">PDF Records Preserved</div>
          <div className="text-2xl font-extrabold font-mono text-slate-900 dark:text-white mt-1">
            {audit.totalCurrentRoutes} / {audit.totalExpectedRecords}
          </div>
          <div className="text-xs text-emerald-600 dark:text-emerald-400 mt-1 flex items-center gap-1 font-semibold">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>{audit.intact ? '100% Verbatim Match' : 'Custom Admin Edits Active'}</span>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs">
          <div className="text-[11px] font-bold uppercase text-slate-500">Bidirectional Directions</div>
          <div className="text-2xl font-extrabold font-mono text-blue-600 dark:text-cyan-400 mt-1">
            {audit.totalDirections}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Forward & Reverse / Asymmetric Return
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs">
          <div className="text-[11px] font-bold uppercase text-slate-500">Timetables & Fares</div>
          <div className="text-2xl font-extrabold font-mono text-slate-900 dark:text-white mt-1">
            {audit.routesWithTimetable} / {audit.routesWithFare}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {audit.routesWithTimetable} timed · {audit.routesWithFare} with PDF fare
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs">
          <div className="text-[11px] font-bold uppercase text-slate-500">Duplicate Record Check</div>
          <div
            className={`text-2xl font-extrabold font-mono mt-1 ${
              duplicates.length === 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600'
            }`}
          >
            {duplicates.length} Issues
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {duplicates.length === 0 ? 'Zero duplicate record # or signatures' : duplicates[0].summary}
          </div>
        </div>
      </div>

      {/* Before vs After Reset Comparison Report */}
      {report && (
        <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Layers className="w-4 h-4 text-blue-600 dark:text-cyan-400" />
                <span>
                  {language === 'si'
                    ? 'පිරිසිදු නැවත පිහිටුවීමේ සැසඳුම් වාර්තාව (Before vs. After Reset)'
                    : 'Clean Database Reset Comparison Report (Before vs. After)'}
                </span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono">
                Active Storage: {report.newStorageKey} · Reset: {new Date(report.resetPerformedAt).toLocaleString()}
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-xs font-bold">
              NTC & GPS Removed
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Before Box */}
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-2 text-xs">
              <div className="font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider text-[11px]">
                Before Clean Reset ({report.previousStorageKey})
              </div>
              {report.hadPreviousDatabase ? (
                <div className="grid grid-cols-2 gap-2 font-mono">
                  <div>Routes: <strong>{report.before.totalRoutes}</strong></div>
                  <div>NTC Fares: <strong className="text-amber-600">{report.before.hadNtcFares}</strong></div>
                  <div>NTC Sections: <strong className="text-amber-600">{report.before.hadNtcSections}</strong></div>
                  <div>With PDF Fare: <strong>{report.before.routesWithFare}</strong></div>
                </div>
              ) : (
                <p className="text-slate-500 dark:text-slate-400">
                  No legacy storage detected — initialized directly from clean PDF/TXT archive.
                </p>
              )}
            </div>

            {/* After Box */}
            <div className="p-4 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/70 space-y-2 text-xs">
              <div className="font-bold text-emerald-800 dark:text-emerald-300 uppercase tracking-wider text-[11px]">
                After Clean Reset ({report.newStorageKey})
              </div>
              <div className="grid grid-cols-2 gap-2 font-mono text-slate-800 dark:text-slate-200">
                <div>PDF/TXT Routes: <strong>{report.after.totalRoutes}</strong></div>
                <div>Directions: <strong>{report.after.totalDirections}</strong></div>
                <div>Confirmed Stops: <strong>{report.after.totalConfirmedStops}</strong></div>
                <div>NTC Fares/GPS: <strong className="text-emerald-700 dark:text-emerald-400">0</strong></div>
              </div>
            </div>
          </div>

          <div className="space-y-1.5 text-xs">
            <div className="font-bold text-slate-700 dark:text-slate-300">Corrections & Policy Enforcement Applied:</div>
            <ul className="grid grid-cols-1 md:grid-cols-2 gap-1.5 text-slate-600 dark:text-slate-400">
              {report.correctionsApplied.map((c, idx) => (
                <li key={idx} className="flex items-start gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                  <span>{c}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* 3 Uploaded Source Files Summary */}
      <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs space-y-4">
        <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <FileText className="w-4 h-4 text-blue-600 dark:text-cyan-400" />
          <span>
            {language === 'si'
              ? 'භාවිතා වන මූලික ලේඛන 3 (Sole Authorized Sources)'
              : 'Authorized User-Provided Source Documents (Sole Database Sources)'}
          </span>
        </h3>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {snapshot.DATA_SOURCES.map((src) => (
            <div
              key={src.id}
              className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="px-2 py-0.5 rounded font-mono font-bold text-[10px] bg-blue-600 text-white">
                  {src.format} · {src.recordRange}
                </span>
                <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                  {src.status}
                </span>
              </div>
              <div className="text-xs font-bold text-slate-900 dark:text-white break-all font-mono">
                {src.fileName}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                {src.notes}
              </p>
              <div className="pt-2 border-t border-slate-200 dark:border-slate-700 grid grid-cols-2 gap-1 text-[11px] font-mono text-slate-700 dark:text-slate-300">
                <div>Records: <strong>{src.recordCount}</strong></div>
                <div>Directions: <strong>{src.directionsCount}</strong></div>
                <div>With Fare: <strong>{src.routesWithFareCount}</strong></div>
                <div>Timetables: <strong>{src.routesWithTimetableCount}</strong></div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Integrity Discrepancies Warning (if any) */}
      {(audit.missingRecordNumbers.length > 0 || audit.discrepancies.length > 0 || duplicates.length > 0) && (
        <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 space-y-2 text-xs">
          <div className="font-bold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4" />
            <span>Audit Notices ({audit.missingRecordNumbers.length + audit.discrepancies.length + duplicates.length})</span>
          </div>
          <ul className="list-disc pl-5 text-amber-800 dark:text-amber-200 space-y-1">
            {audit.missingRecordNumbers.map((rec) => (
              <li key={rec}>Missing original PDF/TXT record #{rec}</li>
            ))}
            {duplicates.map((dup) => (
              <li key={dup.id}>{dup.summary}</li>
            ))}
            {audit.discrepancies.slice(0, 10).map((d, i) => (
              <li key={i}>{d}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Normalized Relational Table Explorer */}
      <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Database className="w-4 h-4 text-blue-600 dark:text-cyan-400" />
              <span>{language === 'si' ? 'සම්බන්ධිත දත්ත වගු පරීක්ෂකය' : 'Normalized Relational Table Inspector'}</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Showing verified PDF/TXT rows across relational collections
            </p>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {(
              [
                'BUS_ROUTES',
                'BUS_DIRECTIONS',
                'BUS_TIMETABLES',
                'BUS_STOPS',
                'ROUTE_STOPS',
                'BUS_OPERATORS',
                'LOCATIONS',
                'DATA_SOURCES'
              ] as DataTableName[]
            ).map((tbl) => (
              <button
                key={tbl}
                type="button"
                onClick={() => setSelectedTable(tbl)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-mono font-bold transition-colors ${
                  selectedTable === tbl
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {tbl}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 max-h-96">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 uppercase text-[10px] font-bold sticky top-0">
              <tr>
                {tableRows[0] &&
                  Object.keys(tableRows[0]).map((col) => (
                    <th key={col} className="px-3 py-2.5 whitespace-nowrap">
                      {col}
                    </th>
                  ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {tableRows.map((row, rIdx) => (
                <tr key={rIdx} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  {Object.values(row).map((val, cIdx) => (
                    <td key={cIdx} className="px-3 py-2 font-mono text-[11px] text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {String(val)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Recent Update History */}
      {snapshot.DATA_UPDATE_HISTORY.length > 0 && (
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs space-y-3">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Clock className="w-4 h-4 text-slate-500" />
            <span>Recent PDF/TXT Database History</span>
          </h3>
          <div className="space-y-1.5 max-h-48 overflow-y-auto text-xs">
            {snapshot.DATA_UPDATE_HISTORY.slice(0, 10).map((h) => (
              <div
                key={h.id}
                className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <span className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 font-mono text-[10px] font-bold mr-2">
                    {h.action}
                  </span>
                  <span className="text-slate-700 dark:text-slate-300">{h.summary}</span>
                </div>
                <span className="text-[10px] font-mono text-slate-400 shrink-0">
                  {new Date(h.timestamp).toLocaleDateString()}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
