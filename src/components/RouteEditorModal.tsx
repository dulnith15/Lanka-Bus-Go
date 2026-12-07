import React, { useMemo, useState } from 'react';
import {
  BusRouteRecord,
  OperatorType,
  ServiceCategory,
  StopTimeType,
  TimetableStopEntry
} from '../types/database';
import { SRI_LANKA_TOWNS, findTown } from '../data/sriLankaTowns';
import { RouteInputData, getNextLbgId } from '../utils/dbStorage';
import {
  getRouteTrafficLightStatus,
  validateRouteRecord
} from '../utils/databaseHealthEngine';
import {
  AlertCircle,
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Bus,
  CheckCircle2,
  Clock,
  FileText,
  MapPin,
  Plus,
  Save,
  ShieldCheck,
  Trash2,
  X
} from 'lucide-react';

interface RouteEditorModalProps {
  initialRoute?: BusRouteRecord | null;
  existingRoutes?: BusRouteRecord[];
  existingRecordNumbers: string[];
  existingOperators: string[];
  language: 'si' | 'en';
  onClose: () => void;
  onSave: (data: RouteInputData) => void;
}

interface EditableTimetableGroup {
  direction: string;
  operatingDays: string;
  times: TimetableStopEntry[];
}

export function RouteEditorModal({
  initialRoute,
  existingRoutes = [],
  existingRecordNumbers,
  existingOperators,
  language,
  onClose,
  onSave
}: RouteEditorModalProps) {
  const isEditing = Boolean(initialRoute && initialRoute.id);

  const defaultRecordNumber = isEditing
    ? initialRoute!.recordNumber
    : String(
        Math.max(...existingRecordNumbers.map((n) => parseInt(n, 10) || 0), 0) + 1
      ).padStart(3, '0');

  const assignedLbgId = isEditing
    ? initialRoute?.lbgId || undefined
    : getNextLbgId(existingRoutes);

  // 1. Route Number & Identification
  const [recordNumber, setRecordNumber] = useState(defaultRecordNumber);
  const [routeNumber, setRouteNumber] = useState(initialRoute?.routeNumber || '');

  // 2. Starting Point & Destination
  const [originSi, setOriginSi] = useState(initialRoute?.originSi || '');
  const [originEn, setOriginEn] = useState(initialRoute?.originEn || '');
  const [destinationSi, setDestinationSi] = useState(initialRoute?.destinationSi || '');
  const [destinationEn, setDestinationEn] = useState(initialRoute?.destinationEn || '');

  // 4. Intermediate Bus Stops & Ordered Sequence
  const initialTowns = initialRoute
    ? [
        initialRoute.originSi || initialRoute.originEn,
        ...(initialRoute.intermediateTownsSi || []),
        initialRoute.destinationSi || initialRoute.destinationEn
      ]
    : ['', ''];
  const [towns, setTowns] = useState<string[]>(
    initialTowns.length >= 2 ? initialTowns : [initialTowns[0] || '', '']
  );
  const [newTownInput, setNewTownInput] = useState('');

  // 5. Timetable & Departure Times
  const [timetables, setTimetables] = useState<EditableTimetableGroup[]>(() => {
    if (initialRoute?.timetables && initialRoute.timetables.length > 0) {
      return initialRoute.timetables.map((tt) => ({
        direction: tt.direction || '',
        operatingDays: tt.operatingDays || initialRoute.operatingPattern || 'Daily',
        times: (tt.times || []).map((t) => ({
          stopName: t.stopName || '',
          time: t.time || '',
          timeType: t.timeType || 'DEPARTURE'
        }))
      }));
    }
    return [];
  });

  // 6. Bus Service Type & Operator
  const [category, setCategory] = useState<ServiceCategory>(
    initialRoute?.category || 'Normal Fare'
  );
  const [serviceTypeSi, setServiceTypeSi] = useState(
    initialRoute?.serviceTypeSi || 'සාමාන්‍ය ගාස්තු'
  );
  const [serviceTypeEn, setServiceTypeEn] = useState(
    initialRoute?.serviceTypeEn || 'Normal Fare Service'
  );
  const [operatorName, setOperatorName] = useState(initialRoute?.operatorName || '');
  const [operatorType, setOperatorType] = useState<OperatorType>(
    initialRoute?.operatorType || 'SLTB'
  );
  const [busName, setBusName] = useState(initialRoute?.busName || '');
  const [depotName, setDepotName] = useState(initialRoute?.depotName || '');

  // 7. Route Details & Descriptions
  const [distanceKm, setDistanceKm] = useState<string>(
    initialRoute?.distanceKm !== null && initialRoute?.distanceKm !== undefined
      ? String(initialRoute.distanceKm)
      : ''
  );
  const [fareLkrInput, setFareLkrInput] = useState<string>(
    initialRoute?.fareLkr !== null && initialRoute?.fareLkr !== undefined
      ? String(initialRoute.fareLkr)
      : ''
  );
  const [maxApprovedFareInput, setMaxApprovedFareInput] = useState<string>(
    initialRoute?.maxApprovedFareLkr !== null &&
      initialRoute?.maxApprovedFareLkr !== undefined
      ? String(initialRoute.maxApprovedFareLkr)
      : ''
  );
  const [travelTimeText, setTravelTimeText] = useState(
    initialRoute?.travelTimeText || 'දත්ත නොමැත'
  );
  const [inquiries, setInquiries] = useState(initialRoute?.inquiries || 'දත්ත නොමැත');
  const [operatingPattern, setOperatingPattern] = useState(
    initialRoute?.operatingPattern || 'Daily'
  );
  const [roadsUsedText, setRoadsUsedText] = useState(
    (initialRoute?.roadsUsed || []).join(', ')
  );
  const [serviceConditionsText, setServiceConditionsText] = useState(
    (initialRoute?.serviceConditions || []).join('\n')
  );
  const [sourceNotesText, setSourceNotesText] = useState(
    (initialRoute?.sourceNotes || []).join('\n')
  );
  const [dataSource, setDataSource] = useState(
    initialRoute?.dataSource || 'Admin Manual Entry (PDF/TXT)'
  );
  const [verifyAndClearHints, setVerifyAndClearHints] = useState<boolean>(
    Boolean(isEditing)
  );
  const [error, setError] = useState<string | null>(null);

  // Sync Origin / Destination inputs cleanly with stop 1 & last stop
  const handleOriginSiChange = (val: string) => {
    setOriginSi(val);
    setTowns((prev) => {
      const copy = [...prev];
      copy[0] = val;
      return copy;
    });
    const matched = findTown(val);
    if (matched && (!originEn || originEn === originSi)) {
      setOriginEn(matched.nameEn);
    }
  };

  const handleDestinationSiChange = (val: string) => {
    setDestinationSi(val);
    setTowns((prev) => {
      const copy = [...prev];
      copy[Math.max(1, copy.length - 1)] = val;
      return copy;
    });
    const matched = findTown(val);
    if (matched && (!destinationEn || destinationEn === destinationSi)) {
      setDestinationEn(matched.nameEn);
    }
  };

  const handleTownChange = (index: number, val: string) => {
    const updated = [...towns];
    updated[index] = val;
    setTowns(updated);

    if (index === 0) {
      setOriginSi(val);
      const t = findTown(val);
      if (t) setOriginEn(t.nameEn);
    } else if (index === updated.length - 1) {
      setDestinationSi(val);
      const t = findTown(val);
      if (t) setDestinationEn(t.nameEn);
    }
  };

  const handleAddTown = () => {
    const trimmed = newTownInput.trim();
    if (!trimmed) return;
    // Insert intermediate stop just before destination when destination is already populated
    if (towns.length >= 2 && towns[towns.length - 1].trim().length > 0) {
      const updated = [
        ...towns.slice(0, -1),
        trimmed,
        towns[towns.length - 1]
      ];
      setTowns(updated);
    } else {
      setTowns([...towns, trimmed]);
    }
    setNewTownInput('');
  };

  const handleRemoveTown = (index: number) => {
    if (towns.length <= 2) {
      setError(
        language === 'si'
          ? 'අවම වශයෙන් නගර 2ක් (ආරම්භය හා අවසානය) තිබිය යුතුය.'
          : 'At least 2 towns (origin and destination) are required.'
      );
      return;
    }
    const updated = towns.filter((_, i) => i !== index);
    setTowns(updated);
    setOriginSi(updated[0]);
    setDestinationSi(updated[updated.length - 1]);
  };

  const handleMoveTown = (index: number, direction: 'up' | 'down') => {
    const newIdx = direction === 'up' ? index - 1 : index + 1;
    if (newIdx < 0 || newIdx >= towns.length) return;
    const updated = [...towns];
    const temp = updated[index];
    updated[index] = updated[newIdx];
    updated[newIdx] = temp;
    setTowns(updated);
    setOriginSi(updated[0]);
    setDestinationSi(updated[updated.length - 1]);
  };

  // Timetable Editing Handlers
  const handleAddTimetableDirection = () => {
    const defaultFrom = originEn.trim() || originSi.trim() || 'Origin';
    const defaultTo = destinationEn.trim() || destinationSi.trim() || 'Destination';
    const dirLabel =
      timetables.length === 0
        ? `${defaultFrom} ➔ ${defaultTo}`
        : `${defaultTo} ➔ ${defaultFrom}`;
    setTimetables([
      ...timetables,
      {
        direction: dirLabel,
        operatingDays: operatingPattern.trim() || 'Daily',
        times: [
          {
            stopName:
              timetables.length === 0
                ? originSi.trim() || defaultFrom
                : destinationSi.trim() || defaultTo,
            time: '',
            timeType: 'DEPARTURE'
          }
        ]
      }
    ]);
  };

  const handleRemoveTimetableDirection = (dirIdx: number) => {
    setTimetables(timetables.filter((_, i) => i !== dirIdx));
  };

  const handleTimetableDirField = (
    dirIdx: number,
    field: 'direction' | 'operatingDays',
    val: string
  ) => {
    setTimetables(
      timetables.map((tt, i) => (i === dirIdx ? { ...tt, [field]: val } : tt))
    );
  };

  const handleAddTimeRow = (dirIdx: number) => {
    setTimetables(
      timetables.map((tt, i) =>
        i === dirIdx
          ? {
              ...tt,
              times: [
                ...tt.times,
                { stopName: '', time: '', timeType: 'DEPARTURE' as StopTimeType }
              ]
            }
          : tt
      )
    );
  };

  const handleTimeRowChange = (
    dirIdx: number,
    rowIdx: number,
    field: keyof TimetableStopEntry,
    val: string
  ) => {
    setTimetables(
      timetables.map((tt, i) => {
        if (i !== dirIdx) return tt;
        return {
          ...tt,
          times: tt.times.map((row, rIdx) =>
            rIdx === rowIdx ? { ...row, [field]: val } : row
          )
        };
      })
    );
  };

  const handleRemoveTimeRow = (dirIdx: number, rowIdx: number) => {
    setTimetables(
      timetables.map((tt, i) =>
        i === dirIdx
          ? { ...tt, times: tt.times.filter((_, rIdx) => rIdx !== rowIdx) }
          : tt
      )
    );
  };

  const handleCategorySelect = (nextCat: ServiceCategory) => {
    setCategory(nextCat);
    if (nextCat === 'Normal Fare') {
      setServiceTypeSi('සාමාන්‍ය ගාස්තු');
      setServiceTypeEn('Normal Fare Service');
    } else if (nextCat === 'Semi-Luxury') {
      setServiceTypeSi('අර්ධ සුඛෝපභෝගී');
      setServiceTypeEn('Semi-Luxury Service');
    } else if (nextCat === 'Luxury A/C') {
      setServiceTypeSi('වායුසමනය කළ සේවාව (A/C)');
      setServiceTypeEn('Luxury A/C Service');
    } else if (nextCat === 'Super Luxury') {
      setServiceTypeSi('අධි සුඛෝපභෝගී');
      setServiceTypeEn('Super Luxury Service');
    } else {
      setServiceTypeSi('තාවකාලික සේවාව');
      setServiceTypeEn('Temporary Service');
    }
  };

  // Live validation & traffic light preview as Admin edits any field
  const liveValidationPreview = useMemo(() => {
    const cleanTowns = towns.map((t) => t.trim()).filter(Boolean);
    const cleanTimetables = timetables
      .map((tt) => ({
        direction: tt.direction.trim(),
        operatingDays: tt.operatingDays.trim() || undefined,
        times: tt.times
          .filter((row) => row.stopName.trim() || row.time.trim())
          .map((row) => ({
            stopName: row.stopName.trim(),
            time: row.time.trim(),
            timeType: row.timeType || 'DEPARTURE'
          }))
      }))
      .filter((tt) => tt.direction && tt.times.length > 0);

    const distParsed = distanceKm.trim() ? parseFloat(distanceKm) : null;
    const fareParsed = fareLkrInput.trim() ? parseFloat(fareLkrInput) : null;
    const maxFareParsed = maxApprovedFareInput.trim()
      ? parseFloat(maxApprovedFareInput)
      : null;

    const draftRoute: BusRouteRecord = {
      id: initialRoute?.id || `ROUTE_${recordNumber.trim().padStart(3, '0')}`,
      recordNumber: recordNumber.trim().padStart(3, '0'),
      lbgId: assignedLbgId,
      routeNumber: routeNumber.trim(),
      operatorId: initialRoute?.operatorId || 'OP_DRAFT',
      operatorName: operatorName.trim(),
      busName: busName.trim() || undefined,
      depotName: depotName.trim() || undefined,
      operatorType,
      originSi: originSi.trim(),
      originEn: originEn.trim() || originSi.trim(),
      destinationSi: destinationSi.trim(),
      destinationEn: destinationEn.trim() || destinationSi.trim(),
      serviceTypeSi: serviceTypeSi.trim(),
      serviceTypeEn: serviceTypeEn.trim(),
      category,
      distanceKm: Number.isFinite(distParsed as number) ? distParsed : null,
      travelTimeText: travelTimeText.trim() || 'දත්ත නොමැත',
      inquiries: inquiries.trim() || 'දත්ත නොමැත',
      fareLkr: Number.isFinite(fareParsed as number) ? fareParsed : null,
      maxApprovedFareLkr: Number.isFinite(maxFareParsed as number) ? maxFareParsed : null,
      operatingPattern: operatingPattern.trim() || undefined,
      roadsUsed: roadsUsedText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      serviceConditions: serviceConditionsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
      sourceNotes: sourceNotesText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
      timetables: cleanTimetables,
      stopsCount: cleanTowns.length,
      intermediateTownsSi: cleanTowns.slice(1, -1),
      intermediateTownsEn: cleanTowns.slice(1, -1),
      adminVerifiedAt: verifyAndClearHints ? new Date().toISOString() : initialRoute?.adminVerifiedAt,
      clearedValidationHints: verifyAndClearHints
        ? Array.from(new Set([...(initialRoute?.clearedValidationHints || []), 'ALL']))
        : initialRoute?.clearedValidationHints,
      createdAt: initialRoute?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    const val = validateRouteRecord(draftRoute);
    const enrichedDraft: BusRouteRecord = {
      ...draftRoute,
      validationStatus: val.validationStatus,
      validationIssues: val.validationIssues
    };
    const traffic = getRouteTrafficLightStatus(enrichedDraft);
    return { val, traffic };
  }, [
    assignedLbgId,
    busName,
    category,
    depotName,
    destinationEn,
    destinationSi,
    distanceKm,
    fareLkrInput,
    initialRoute,
    inquiries,
    maxApprovedFareInput,
    operatingPattern,
    operatorName,
    operatorType,
    originEn,
    originSi,
    recordNumber,
    roadsUsedText,
    routeNumber,
    serviceConditionsText,
    serviceTypeEn,
    serviceTypeSi,
    sourceNotesText,
    timetables,
    towns,
    travelTimeText,
    verifyAndClearHints
  ]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!routeNumber.trim()) {
      setError(
        language === 'si' ? 'මාර්ග අංකය ඇතුළත් කරන්න.' : 'Route number is required.'
      );
      return;
    }
    if (!operatorName.trim()) {
      setError(
        language === 'si'
          ? 'ධාවකයාගේ / ඩිපෝවේ නම ඇතුළත් කරන්න.'
          : 'Operator or depot name is required.'
      );
      return;
    }

    const cleanTowns = towns.map((t) => t.trim()).filter(Boolean);
    if (cleanTowns.length < 2) {
      setError(
        language === 'si'
          ? 'වලංගු නගර 2ක්වත් (ආරම්භය හා අවසානය) ඇතුළත් කරන්න.'
          : 'Please enter at least 2 valid stop names.'
      );
      return;
    }

    const cleanTimetables = timetables
      .map((tt) => ({
        direction: tt.direction.trim(),
        operatingDays: tt.operatingDays.trim() || undefined,
        times: tt.times
          .filter((row) => row.stopName.trim() && row.time.trim())
          .map((row) => ({
            stopName: row.stopName.trim(),
            time: row.time.trim(),
            timeType: row.timeType || 'DEPARTURE'
          }))
      }))
      .filter((tt) => tt.direction && tt.times.length > 0);

    const distParsed = distanceKm.trim() ? parseFloat(distanceKm) : null;
    const fareParsed = fareLkrInput.trim() ? parseFloat(fareLkrInput) : null;
    const maxFareParsed = maxApprovedFareInput.trim()
      ? parseFloat(maxApprovedFareInput)
      : null;

    onSave({
      id: initialRoute?.id || undefined,
      recordNumber,
      lbgId: assignedLbgId,
      routeNumber,
      operatorName,
      busName,
      depotName,
      operatorType,
      originSi,
      originEn,
      destinationSi,
      destinationEn,
      serviceTypeSi,
      serviceTypeEn,
      category,
      distanceKm: Number.isFinite(distParsed as number) ? distParsed : null,
      fareLkr: Number.isFinite(fareParsed as number) ? fareParsed : null,
      maxApprovedFareLkr: Number.isFinite(maxFareParsed as number) ? maxFareParsed : null,
      operatingPattern: operatingPattern.trim() || undefined,
      roadsUsed: roadsUsedText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      serviceConditions: serviceConditionsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
      sourceNotes: sourceNotesText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
      dataSource: dataSource.trim() || 'Admin Manual Entry (PDF/TXT)',
      travelTimeText,
      inquiries,
      timetables: cleanTimetables,
      allTownsSi: cleanTowns,
      verifyAndClearHints
    });
  };

  const trafficTierStyle =
    liveValidationPreview.traffic.tier === 'GREEN'
      ? 'bg-emerald-50 dark:bg-emerald-950/35 border-emerald-300 dark:border-[#00E676]/45 text-emerald-900 dark:text-[#00E676]'
      : liveValidationPreview.traffic.tier === 'YELLOW'
      ? 'bg-amber-50 dark:bg-amber-950/35 border-amber-300 dark:border-amber-500/45 text-amber-900 dark:text-amber-300'
      : 'bg-red-50 dark:bg-red-950/40 border-red-300 dark:border-red-500/50 text-red-900 dark:text-red-300';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/75 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-4xl max-h-[94vh] bg-white dark:bg-[#0B110E] rounded-2xl shadow-2xl border border-slate-200 dark:border-[#1B2B21] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 sm:px-6 py-4 bg-slate-900 dark:bg-[#060B08] text-white flex items-center justify-between border-b border-slate-800 dark:border-[#1B2B21]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-600 dark:bg-[#00E676] flex items-center justify-center text-white dark:text-[#04140A] font-bold shrink-0">
              <Bus className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-lg font-bold text-white truncate">
                  {isEditing
                    ? language === 'si'
                      ? `මාර්ගය සංස්කරණය: ${initialRoute?.routeNumber}`
                      : `Edit & Verify Bus Route: ${initialRoute?.routeNumber}`
                    : language === 'si'
                    ? 'නව බස් මාර්ගයක් එක්කරන්න'
                    : 'Add New Bus Route'}
                </h2>
                {assignedLbgId && (
                  <span className="px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 font-mono text-[11px] font-bold">
                    {assignedLbgId}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-300">
                {language === 'si'
                  ? 'මාර්ග අංක, නැවතුම්, කාලසටහන්, සේවා වර්ගය සහ විස්තර සෘජුවම සංස්කරණය කරන්න'
                  : 'Edit route number, terminals, stops, timetables, service type & details with live auto-validation'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          {error && (
            <div className="p-3 bg-red-500/10 border border-red-500/35 rounded-xl text-red-600 dark:text-red-400 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Live Automated Route Validation Banner (RED / YELLOW / GREEN) */}
          <div className={`p-3.5 rounded-xl border text-xs space-y-2 ${trafficTierStyle}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-extrabold">
                {liveValidationPreview.traffic.tier === 'GREEN' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : liveValidationPreview.traffic.tier === 'YELLOW' ? (
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0" />
                )}
                <span>
                  {liveValidationPreview.traffic.tier === 'GREEN'
                    ? 'VERIFIED (GREEN)'
                    : liveValidationPreview.traffic.tier === 'YELLOW'
                    ? 'INCOMPLETE (YELLOW)'
                    : 'UNCLEAR / NEEDS VERIFICATION (RED)'}
                  {' · '}
                  {liveValidationPreview.val.validationStatus}
                </span>
              </div>

              {isEditing && (
                <label className="flex items-center gap-2 text-[11px] font-bold cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={verifyAndClearHints}
                    onChange={(e) => setVerifyAndClearHints(e.target.checked)}
                    className="rounded border-current"
                  />
                  <span>
                    {language === 'si'
                      ? 'සුරැකීමේදී සත්‍යාපිත ලෙස සලකුණු කරන්න'
                      : 'Verify & clear resolved baseline audit flags on save'}
                  </span>
                </label>
              )}
            </div>

            {liveValidationPreview.val.validationIssues.length > 0 ? (
              <ul className="list-disc pl-4 space-y-0.5 text-[11px]">
                {liveValidationPreview.val.validationIssues.map((iss, idx) => (
                  <li key={idx}>
                    <strong>[{iss.category}]</strong> {iss.message}
                  </li>
                ))}
              </ul>
            ) : (
              <div className="text-[11px] font-semibold">
                All required route checks pass. Saving will mark this route VERIFIED (GREEN).
              </div>
            )}
          </div>

          {/* 01. Route Number & Identification */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-[#00E676] mb-3 flex items-center gap-1.5">
              <span>01.</span>
              <span>{language === 'si' ? 'මාර්ග අංකය සහ හඳුනාගැනීම' : 'Route Number & Identification'}</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {language === 'si' ? 'ලේඛන අංකය (Index #)' : 'Record #'}
                </label>
                <input
                  type="text"
                  value={recordNumber}
                  onChange={(e) => setRecordNumber(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E3126] bg-slate-50 dark:bg-[#111A15] text-slate-900 dark:text-white text-xs font-mono font-bold focus:ring-2 focus:ring-emerald-600 outline-none"
                  required
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {language === 'si' ? 'නිල මාර්ග අංකය (Route Number)' : 'Official Route Number'}
                </label>
                <input
                  type="text"
                  value={routeNumber}
                  onChange={(e) => setRouteNumber(e.target.value)}
                  placeholder="e.g. 32/87, 03, 122, EX-01"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E3126] bg-white dark:bg-[#111A15] text-slate-900 dark:text-white text-xs font-mono font-bold focus:ring-2 focus:ring-emerald-600 outline-none"
                  required
                />
              </div>
            </div>
          </div>

          {/* 02. Starting Point & Destination */}
          <div className="border-t border-slate-200 dark:border-[#1B2B21] pt-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-[#00E676] mb-3 flex items-center gap-1.5">
              <span>02 & 03.</span>
              <span>{language === 'si' ? 'ආරම්භක ස්ථානය සහ ගමනාන්තය' : 'Starting Point & Destination'}</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {language === 'si' ? 'ආරම්භක ස්ථානය (සිංහල / English)' : 'Starting Point (Sinhala / English)'}
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={originSi}
                    onChange={(e) => handleOriginSiChange(e.target.value)}
                    placeholder="තංගල්ල"
                    className="px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E3126] bg-white dark:bg-[#111A15] text-xs outline-none"
                    required
                  />
                  <input
                    type="text"
                    value={originEn}
                    onChange={(e) => setOriginEn(e.target.value)}
                    placeholder="Tangalle"
                    className="px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E3126] bg-white dark:bg-[#111A15] text-xs outline-none"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {language === 'si' ? 'ගමනාන්තය (සිංහල / English)' : 'Destination (Sinhala / English)'}
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={destinationSi}
                    onChange={(e) => handleDestinationSiChange(e.target.value)}
                    placeholder="යාපනය"
                    className="px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E3126] bg-white dark:bg-[#111A15] text-xs outline-none"
                    required
                  />
                  <input
                    type="text"
                    value={destinationEn}
                    onChange={(e) => setDestinationEn(e.target.value)}
                    placeholder="Jaffna"
                    className="px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E3126] bg-white dark:bg-[#111A15] text-xs outline-none"
                    required
                  />
                </div>
              </div>
            </div>
          </div>

          {/* 04. Intermediate Bus Stops Sequence */}
          <div className="border-t border-slate-200 dark:border-[#1B2B21] pt-4">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-[#00E676] flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5" />
                <span>04.</span>
                <span>{language === 'si' ? 'අතරමැදි බස් නැවතුම් ලැයිස්තුව' : 'Intermediate Bus Stops Sequence'}</span>
              </h3>
              <span className="text-[11px] font-mono font-bold text-slate-500">
                {towns.length} {language === 'si' ? 'නැවතුම්' : 'stops'}
              </span>
            </div>

            <div className="flex gap-2 mb-3">
              <input
                type="text"
                list="sri-lanka-towns"
                value={newTownInput}
                onChange={(e) => setNewTownInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddTown();
                  }
                }}
                placeholder={
                  language === 'si'
                    ? 'නව අතරමැදි නැවතුමක් එක් කරන්න (උදා: මාතර, හලාවත)'
                    : 'Type intermediate stop name and click Add'
                }
                className="flex-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E3126] bg-white dark:bg-[#111A15] text-xs outline-none"
              />
              <datalist id="sri-lanka-towns">
                {Object.keys(SRI_LANKA_TOWNS).map((townName) => (
                  <option key={townName} value={townName}>
                    {SRI_LANKA_TOWNS[townName].nameEn}
                  </option>
                ))}
              </datalist>
              <button
                type="button"
                onClick={handleAddTown}
                className="px-3.5 py-2 bg-emerald-600 dark:bg-[#00E676] text-white dark:text-[#04140A] text-xs font-extrabold rounded-lg flex items-center gap-1 transition-colors shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{language === 'si' ? 'එක්කරන්න' : 'Add Stop'}</span>
              </button>
            </div>

            <div className="max-h-56 overflow-y-auto space-y-1.5 p-2 bg-slate-50 dark:bg-[#111A15] rounded-xl border border-slate-200 dark:border-[#1E3126]">
              {towns.map((town, idx) => {
                const isFirst = idx === 0;
                const isLast = idx === towns.length - 1;
                const townData = findTown(town);

                return (
                  <div
                    key={`stop-${idx}`}
                    className="flex items-center justify-between p-2 rounded-lg bg-white dark:bg-[#0B110E] border border-slate-200 dark:border-[#1B2B21] text-xs gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <span
                        className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold text-white shrink-0 ${
                          isFirst ? 'bg-emerald-600' : isLast ? 'bg-rose-600' : 'bg-slate-600'
                        }`}
                      >
                        {isFirst ? 'A' : isLast ? 'B' : idx + 1}
                      </span>
                      <input
                        type="text"
                        value={town}
                        onChange={(e) => handleTownChange(idx, e.target.value)}
                        className="flex-1 min-w-0 font-bold text-slate-800 dark:text-slate-100 bg-transparent border-b border-transparent hover:border-slate-300 dark:hover:border-slate-600 focus:border-emerald-500 outline-none px-1"
                      />
                      {townData ? (
                        <span className="text-[10px] text-emerald-600 dark:text-[#00E676] shrink-0 hidden sm:inline">
                          ✓ {townData.nameEn}
                        </span>
                      ) : (
                        town.trim() && (
                          <span className="text-[10px] text-amber-500 shrink-0 hidden sm:inline">
                            Custom Stop
                          </span>
                        )
                      )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={isFirst}
                        onClick={() => handleMoveTown(idx, 'up')}
                        className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 disabled:opacity-20"
                        title="Move Up"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={isLast}
                        onClick={() => handleMoveTown(idx, 'down')}
                        className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 disabled:opacity-20"
                        title="Move Down"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveTown(idx)}
                        className="p-1 text-red-500 hover:text-red-700"
                        title="Delete Stop"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 05. Timetable & Departure Times */}
          <div className="border-t border-slate-200 dark:border-[#1B2B21] pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-[#00E676] flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                <span>05.</span>
                <span>{language === 'si' ? 'කාලසටහන සහ පිටත්වීමේ වේලාවන්' : 'Timetable & Departure Times'}</span>
              </h3>
              <button
                type="button"
                onClick={handleAddTimetableDirection}
                className="px-3 py-1.5 rounded-lg bg-emerald-600/12 dark:bg-[#00E676]/15 border border-emerald-500/35 text-emerald-700 dark:text-[#00E676] text-xs font-bold flex items-center gap-1 hover:bg-[#00E676]/25"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Direction Schedule</span>
              </button>
            </div>

            {timetables.length === 0 ? (
              <div className="p-4 rounded-xl border border-dashed border-slate-300 dark:border-[#1E3126] text-xs text-slate-500 dark:text-[#8FA899] text-center">
                No timetable directions recorded yet. Click “Add Direction Schedule” to add verified departure/arrival times.
              </div>
            ) : (
              <div className="space-y-4">
                {timetables.map((tt, dirIdx) => (
                  <div
                    key={`tt-${dirIdx}`}
                    className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#111A15] border border-slate-200 dark:border-[#1E3126] space-y-3"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
                      <div className="sm:col-span-6">
                        <label className="block text-[11px] font-semibold text-slate-600 dark:text-[#8FA899] mb-1">
                          Direction Label
                        </label>
                        <input
                          type="text"
                          value={tt.direction}
                          onChange={(e) =>
                            handleTimetableDirField(dirIdx, 'direction', e.target.value)
                          }
                          placeholder="e.g. Colombo ➔ Kandy"
                          className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#1B2B21] bg-white dark:bg-[#0B110E] text-xs font-bold outline-none"
                        />
                      </div>
                      <div className="sm:col-span-4">
                        <label className="block text-[11px] font-semibold text-slate-600 dark:text-[#8FA899] mb-1">
                          Operating Days
                        </label>
                        <input
                          type="text"
                          value={tt.operatingDays}
                          onChange={(e) =>
                            handleTimetableDirField(dirIdx, 'operatingDays', e.target.value)
                          }
                          placeholder="e.g. Daily, Weekdays Only"
                          className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#1B2B21] bg-white dark:bg-[#0B110E] text-xs outline-none"
                        />
                      </div>
                      <div className="sm:col-span-2 flex justify-end">
                        <button
                          type="button"
                          onClick={() => handleRemoveTimetableDirection(dirIdx)}
                          className="px-2.5 py-1.5 rounded-lg bg-red-500/10 text-red-500 hover:bg-red-500/20 text-[11px] font-bold flex items-center gap-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Remove</span>
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      {tt.times.map((row, rowIdx) => (
                        <div
                          key={`tt-${dirIdx}-row-${rowIdx}`}
                          className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center"
                        >
                          <input
                            type="text"
                            value={row.stopName}
                            onChange={(e) =>
                              handleTimeRowChange(dirIdx, rowIdx, 'stopName', e.target.value)
                            }
                            placeholder="Stop Name (e.g. Colombo / කොළඹ)"
                            className="sm:col-span-5 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#1B2B21] bg-white dark:bg-[#0B110E] text-xs outline-none"
                          />
                          <input
                            type="text"
                            value={row.time}
                            onChange={(e) =>
                              handleTimeRowChange(dirIdx, rowIdx, 'time', e.target.value)
                            }
                            placeholder="Time (e.g. 05:30 AM, 14:15)"
                            className="sm:col-span-4 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#1B2B21] bg-white dark:bg-[#0B110E] text-xs font-mono outline-none"
                          />
                          <select
                            value={row.timeType || 'DEPARTURE'}
                            onChange={(e) =>
                              handleTimeRowChange(
                                dirIdx,
                                rowIdx,
                                'timeType',
                                e.target.value as StopTimeType
                              )
                            }
                            className="sm:col-span-2 px-2 py-1.5 rounded-lg border border-slate-300 dark:border-[#1B2B21] bg-white dark:bg-[#0B110E] text-[11px] font-semibold outline-none"
                          >
                            <option value="DEPARTURE">Departure</option>
                            <option value="INTERMEDIATE">Intermediate</option>
                            <option value="ARRIVAL">Arrival</option>
                          </select>
                          <div className="sm:col-span-1 flex justify-end">
                            <button
                              type="button"
                              onClick={() => handleRemoveTimeRow(dirIdx, rowIdx)}
                              className="p-1.5 text-red-500 hover:bg-red-500/10 rounded-lg"
                              title="Remove time entry"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleAddTimeRow(dirIdx)}
                      className="px-3 py-1 rounded-lg bg-white dark:bg-[#0B110E] border border-slate-300 dark:border-[#1B2B21] text-[11px] font-bold text-slate-700 dark:text-[#C5D8CD] hover:border-emerald-500 flex items-center gap-1"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Add Departure / Stop Time</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 06. Bus Service Type & Operator */}
          <div className="border-t border-slate-200 dark:border-[#1B2B21] pt-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-[#00E676] mb-3 flex items-center gap-1.5">
              <span>06.</span>
              <span>{language === 'si' ? 'බස් සේවා වර්ගය සහ ධාවක තොරතුරු' : 'Bus Service Type & Operator'}</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {language === 'si' ? 'සේවා කාණ්ඩය (Category)' : 'Service Category'}
                </label>
                <select
                  value={category}
                  onChange={(e) => handleCategorySelect(e.target.value as ServiceCategory)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E3126] bg-white dark:bg-[#111A15] text-xs font-semibold outline-none"
                >
                  <option value="Normal Fare">Normal Fare (සාමාන්‍ය)</option>
                  <option value="Semi-Luxury">Semi-Luxury (අර්ධ සුඛෝපභෝගී)</option>
                  <option value="Luxury A/C">Luxury A/C (වායුසමනය කළ)</option>
                  <option value="Super Luxury">Super Luxury (අධි සුඛෝපභෝගී)</option>
                  <option value="Temporary Service">Temporary Service (තාවකාලික)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Service Type (Sinhala)
                </label>
                <input
                  type="text"
                  value={serviceTypeSi}
                  onChange={(e) => setServiceTypeSi(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E3126] bg-white dark:bg-[#111A15] text-xs outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Service Type (English)
                </label>
                <input
                  type="text"
                  value={serviceTypeEn}
                  onChange={(e) => setServiceTypeEn(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E3126] bg-white dark:bg-[#111A15] text-xs outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-4">
              <div className="lg:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {language === 'si' ? 'ධාවකයාගේ නම / ඩිපෝව' : 'Operator / Depot Name'}
                </label>
                <input
                  type="text"
                  list="operators-list"
                  value={operatorName}
                  onChange={(e) => setOperatorName(e.target.value)}
                  placeholder="e.g. SLTB NEGOMBO DEPOT"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E3126] bg-white dark:bg-[#111A15] text-xs font-medium outline-none"
                  required
                />
                <datalist id="operators-list">
                  {existingOperators.map((op) => (
                    <option key={op} value={op} />
                  ))}
                </datalist>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Bus / Service Name (Optional)
                </label>
                <input
                  type="text"
                  value={busName}
                  onChange={(e) => setBusName(e.target.value)}
                  placeholder="e.g. Super Line Express"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E3126] bg-white dark:bg-[#111A15] text-xs outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {language === 'si' ? 'ධාවක වර්ගය' : 'Operator Type'}
                </label>
                <div className="flex gap-4 pt-2">
                  <label className="flex items-center gap-1.5 text-xs font-medium cursor-pointer">
                    <input
                      type="radio"
                      name="opType"
                      value="SLTB"
                      checked={operatorType === 'SLTB'}
                      onChange={() => setOperatorType('SLTB')}
                    />
                    <span>SLTB</span>
                  </label>
                  <label className="flex items-center gap-1.5 text-xs font-medium cursor-pointer">
                    <input
                      type="radio"
                      name="opType"
                      value="Private"
                      checked={operatorType === 'Private'}
                      onChange={() => setOperatorType('Private')}
                    />
                    <span>Private</span>
                  </label>
                </div>
              </div>
            </div>
          </div>

          {/* 07. Route Details & Descriptions */}
          <div className="border-t border-slate-200 dark:border-[#1B2B21] pt-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-[#00E676] mb-3 flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5" />
              <span>07.</span>
              <span>{language === 'si' ? 'මාර්ග විස්තර, ගාස්තු හා සටහන්' : 'Route Details, Fares & Descriptions'}</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Distance (km)
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={distanceKm}
                  onChange={(e) => setDistanceKm(e.target.value)}
                  placeholder="e.g. 115"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E3126] bg-white dark:bg-[#111A15] text-xs font-mono outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Official Fare (LKR)
                </label>
                <input
                  type="number"
                  step="1"
                  value={fareLkrInput}
                  onChange={(e) => setFareLkrInput(e.target.value)}
                  placeholder="e.g. 1170"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E3126] bg-white dark:bg-[#111A15] text-xs font-mono outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Max Approved Fare (LKR)
                </label>
                <input
                  type="number"
                  step="1"
                  value={maxApprovedFareInput}
                  onChange={(e) => setMaxApprovedFareInput(e.target.value)}
                  placeholder="Optional"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E3126] bg-white dark:bg-[#111A15] text-xs font-mono outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Travel Time Text
                </label>
                <input
                  type="text"
                  value={travelTimeText}
                  onChange={(e) => setTravelTimeText(e.target.value)}
                  placeholder="e.g. පැය 3 විනාඩි 30"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E3126] bg-white dark:bg-[#111A15] text-xs outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Inquiry Contact Numbers
                </label>
                <input
                  type="text"
                  value={inquiries}
                  onChange={(e) => setInquiries(e.target.value)}
                  placeholder="e.g. 071 308 0001 / 011 258 1120"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E3126] bg-white dark:bg-[#111A15] text-xs outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Operating Pattern
                </label>
                <input
                  type="text"
                  value={operatingPattern}
                  onChange={(e) => setOperatingPattern(e.target.value)}
                  placeholder="e.g. Daily, Limited Stops, Weekdays Only"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E3126] bg-white dark:bg-[#111A15] text-xs outline-none"
                />
              </div>

              <div className="sm:col-span-3">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Roads & Highways Used (comma-separated)
                </label>
                <input
                  type="text"
                  value={roadsUsedText}
                  onChange={(e) => setRoadsUsedText(e.target.value)}
                  placeholder="e.g. A1 Highway, Southern Expressway (E01)"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E3126] bg-white dark:bg-[#111A15] text-xs outline-none"
                />
              </div>

              <div className="sm:col-span-3 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Service Conditions (one per line)
                  </label>
                  <textarea
                    rows={3}
                    value={serviceConditionsText}
                    onChange={(e) => setServiceConditionsText(e.target.value)}
                    placeholder="e.g. Weekdays only&#10;Poya days suspended"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E3126] bg-white dark:bg-[#111A15] text-xs outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Route Notes & Descriptions (one per line)
                  </label>
                  <textarea
                    rows={3}
                    value={sourceNotesText}
                    onChange={(e) => setSourceNotesText(e.target.value)}
                    placeholder="Important verified passenger notes..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E3126] bg-white dark:bg-[#111A15] text-xs outline-none"
                  />
                </div>
              </div>

              <div className="sm:col-span-3">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Source Document Reference
                </label>
                <input
                  type="text"
                  value={dataSource}
                  onChange={(e) => setDataSource(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E3126] bg-white dark:bg-[#111A15] text-xs font-mono outline-none"
                />
              </div>
            </div>
          </div>

          {/* Form Actions */}
          <div className="border-t border-slate-200 dark:border-[#1B2B21] pt-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-[#8FA899]">
              <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-[#00E676]" />
              <span>
                {liveValidationPreview.traffic.tier === 'GREEN'
                  ? 'Ready to promote to VERIFIED (GREEN)'
                  : 'Re-validates automatically on save'}
              </span>
            </div>

            <div className="flex items-center gap-3 ml-auto">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-slate-200 dark:bg-[#111A15] text-slate-700 dark:text-slate-300 hover:bg-slate-300 dark:hover:bg-[#1B2B21] transition-colors"
              >
                {language === 'si' ? 'අවලංගු කරන්න' : 'Cancel'}
              </button>
              <button
                type="submit"
                className="px-5 py-2 text-xs font-extrabold rounded-lg bg-emerald-600 dark:bg-[#00E676] hover:bg-emerald-700 dark:hover:bg-[#33EB91] text-white dark:text-[#04140A] shadow-md flex items-center gap-1.5 transition-colors"
              >
                <Save className="w-4 h-4" />
                <span>
                  {language === 'si' ? 'සුරකින්න සහ වලංගු කරන්න' : 'Save & Re-validate Route'}
                </span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
