import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  Bus,
  CheckCircle2,
  ClipboardPaste,
  Clock,
  DollarSign,
  Edit2,
  Eye,
  EyeOff,
  FileCheck2,
  FileText,
  FileUp,
  GitMerge,
  Info,
  Layers,
  Loader2,
  MapPin,
  Phone,
  Plus,
  RotateCcw,
  Route as RouteIcon,
  Save,
  ShieldAlert,
  Sparkles,
  Trash2,
  Upload,
  XCircle
} from 'lucide-react';
import {
  AppDatabaseState,
  BusRouteRecord,
  ContactDetails,
  OperatorType,
  PendingAiRecord,
  SectionFareRecord,
  ServiceCategory,
  SmartBusExtractionResult,
  SmartDirectionDraft,
  SmartIntermediateStopDraft,
  SmartMergeCandidatePlan,
  SmartMergeResolution,
  StopTimeType
} from '../types/database';
import { SRI_LANKA_TOWNS } from '../data/sriLankaTowns';
import {
  buildSmartEntryDatabasePayload,
  detectSmartEntryDuplicates,
  DuplicateMatchWarning,
  SmartEntryFormState
} from '../utils/smartEntryValidation';
import { getNextLbgId, getNextRecordNumber, upsertSmartBusEntry } from '../utils/dbStorage';
import { getAdminAuthHeaders } from '../utils/adminAuth';
import {
  applySmartMergePlans,
  buildSmartMergePlans,
  computeSmartMergeSummary
} from '../utils/smartMergeEngine';

export type SmartEntryQuickMode = 'upload' | 'paste' | 'manual' | 'pending' | null;

interface SmartBusDataEntryProps {
  databaseState: AppDatabaseState;
  language: 'si' | 'en';
  initialMode?: SmartEntryQuickMode;
  routeToLoadForEdit?: BusRouteRecord | null;
  onRouteLoadedForEdit?: () => void;
  onModeApplied?: () => void;
  onUpdateDatabaseState: (nextState: AppDatabaseState, toastMsg?: string) => void;
  onSwitchToRoutes?: () => void;
}

const ACCEPTED_MIME_OR_EXT =
  '.pdf,.doc,.docx,.txt,.jpg,.jpeg,.png,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,image/jpeg,image/png';

const SERVICE_CATEGORIES: ServiceCategory[] = [
  'Normal Fare',
  'Semi-Luxury',
  'Luxury A/C',
  'Super Luxury',
  'Temporary Service'
];

function createEmptyDirection(label: string, enabled = true): SmartDirectionDraft {
  return {
    enabled,
    directionLabel: label,
    departureLocation: '',
    departureLocationSi: '',
    departureTime: '',
    intermediateStops: [],
    destinationLocation: '',
    destinationLocationSi: '',
    arrivalTime: '',
    operatingDays: ''
  };
}

function createInitialFormState(routes: BusRouteRecord[]): SmartEntryFormState {
  return {
    editingRouteId: undefined,
    recordNumber: getNextRecordNumber(routes),
    busName: '',
    depotOrOperatorName: '',
    operatorType: 'Private',
    routeNumber: '',
    serviceTypeSi: '',
    serviceTypeEn: '',
    category: 'Normal Fare',
    fareLkr: '',
    maxApprovedFareLkr: '',
    sectionFares: [],
    distanceKm: '',
    travelTimeText: '',
    contactNumbers: '',
    contactDetails: { driver: [], conductor: [], owner: [], depot: [], other: [] },
    roadsUsedText: '',
    operatingPattern: '',
    additionalInfo: '',
    sourceReference: '',
    direction1: createEmptyDirection('Direction 1 (Outbound)', true),
    direction2: createEmptyDirection('Direction 2 (Return / Reverse)', false),
    uploadedFile: null
  };
}

function readFileAsBase64(file: File, onProgress: (pct: number) => void): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onprogress = (ev) => {
      if (ev.lengthComputable) {
        onProgress(Math.min(90, Math.round((ev.loaded / ev.total) * 90)));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read selected file from disk.'));
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      const base64 = commaIdx >= 0 ? result.slice(commaIdx + 1) : result;
      onProgress(100);
      resolve(base64);
    };
    reader.readAsDataURL(file);
  });
}

function makeStopId(): string {
  return `STOP_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function extractionToFormState(
  extData: SmartBusExtractionResult,
  routes: BusRouteRecord[],
  sourceRef: string,
  fileMeta?: SmartEntryFormState['uploadedFile']
): SmartEntryFormState {
  return {
    editingRouteId: undefined,
    recordNumber: getNextRecordNumber(routes),
    busName: extData.busName || '',
    depotOrOperatorName: extData.depotOrOperatorName || '',
    operatorType: extData.operatorType || 'Private',
    routeNumber: extData.routeNumber || '',
    serviceTypeEn: extData.serviceTypeEn || '',
    serviceTypeSi: extData.serviceTypeSi || '',
    category: extData.category || 'Normal Fare',
    fareLkr:
      extData.fareLkr !== null && extData.fareLkr !== undefined ? String(extData.fareLkr) : '',
    maxApprovedFareLkr:
      extData.maxApprovedFareLkr !== null && extData.maxApprovedFareLkr !== undefined
        ? String(extData.maxApprovedFareLkr)
        : '',
    sectionFares: Array.isArray(extData.sectionFares) ? extData.sectionFares : [],
    distanceKm:
      extData.distanceKm !== null && extData.distanceKm !== undefined
        ? String(extData.distanceKm)
        : '',
    travelTimeText: extData.travelTimeText || '',
    contactNumbers: extData.contactNumbers || '',
    contactDetails: extData.contactDetails || {
      driver: [],
      conductor: [],
      owner: [],
      depot: [],
      other: []
    },
    roadsUsedText: (extData.roadsUsed || []).join(', '),
    operatingPattern: extData.operatingPattern || '',
    additionalInfo: extData.additionalInfo || '',
    sourceReference: sourceRef,
    direction1: {
      enabled: true,
      directionLabel: extData.direction1?.directionLabel || 'Direction 1 (Outbound)',
      departureLocation: extData.direction1?.departureLocation || '',
      departureLocationSi: extData.direction1?.departureLocationSi || '',
      departureTime: extData.direction1?.departureTime || '',
      intermediateStops: (extData.direction1?.intermediateStops || []).map((s) => ({
        id: s.id || makeStopId(),
        stopName: s.stopName || '',
        stopNameSi: s.stopNameSi || '',
        stopTime: s.stopTime || '',
        timeType: s.timeType || (s.stopTime ? 'INTERMEDIATE' : 'UNSPECIFIED')
      })),
      destinationLocation: extData.direction1?.destinationLocation || '',
      destinationLocationSi: extData.direction1?.destinationLocationSi || '',
      arrivalTime: extData.direction1?.arrivalTime || '',
      operatingDays: extData.direction1?.operatingDays || ''
    },
    direction2: {
      enabled: Boolean(
        extData.direction2?.enabled ||
          extData.direction2?.departureLocation ||
          extData.direction2?.destinationLocation
      ),
      directionLabel: extData.direction2?.directionLabel || 'Direction 2 (Return / Reverse)',
      departureLocation: extData.direction2?.departureLocation || '',
      departureLocationSi: extData.direction2?.departureLocationSi || '',
      departureTime: extData.direction2?.departureTime || '',
      intermediateStops: (extData.direction2?.intermediateStops || []).map((s) => ({
        id: s.id || makeStopId(),
        stopName: s.stopName || '',
        stopNameSi: s.stopNameSi || '',
        stopTime: s.stopTime || '',
        timeType: s.timeType || (s.stopTime ? 'INTERMEDIATE' : 'UNSPECIFIED')
      })),
      destinationLocation: extData.direction2?.destinationLocation || '',
      destinationLocationSi: extData.direction2?.destinationLocationSi || '',
      arrivalTime: extData.direction2?.arrivalTime || '',
      operatingDays: extData.direction2?.operatingDays || ''
    },
    uploadedFile: fileMeta || null
  };
}

export function SmartBusDataEntry({
  databaseState,
  language,
  initialMode,
  routeToLoadForEdit,
  onRouteLoadedForEdit,
  onModeApplied,
  onUpdateDatabaseState,
  onSwitchToRoutes
}: SmartBusDataEntryProps) {
  const [inputMode, setInputMode] = useState<'upload' | 'paste'>('upload');
  const [pastedText, setPastedText] = useState('');
  const [pasteSourceName, setPasteSourceName] = useState('');

  const [form, setForm] = useState<SmartEntryFormState>(() =>
    createInitialFormState(databaseState.routes)
  );
  const [activeDirTab, setActiveDirTab] = useState<'dir1' | 'dir2'>('dir1');
  const [isDragging, setIsDragging] = useState(false);
  const [isExtracting, setIsExtracting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [extractStage, setExtractStage] = useState<string>('');
  const [extractError, setExtractError] = useState<string | null>(null);
  const [reviewFlags, setReviewFlags] = useState<string[]>([]);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const [showOcrPreview, setShowOcrPreview] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null);
  const [pendingDuplicateConfirm, setPendingDuplicateConfirm] = useState<
    DuplicateMatchWarning[] | null
  >(null);
  const [showSavedRegistry, setShowSavedRegistry] = useState(true);

  // Smart Merge Import Preview State
  const [mergePlans, setMergePlans] = useState<SmartMergeCandidatePlan[]>([]);
  const [intraBatchDuplicatesRemoved, setIntraBatchDuplicatesRemoved] = useState(0);
  const [mergeCommitDetails, setMergeCommitDetails] = useState<string[] | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pendingQueueRef = useRef<HTMLDivElement | null>(null);
  const singleFormRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!initialMode) return;
    if (initialMode === 'upload') {
      setInputMode('upload');
    } else if (initialMode === 'paste') {
      setInputMode('paste');
    } else if (initialMode === 'pending') {
      pendingQueueRef.current?.scrollIntoView({ behavior: 'smooth' });
    } else if (initialMode === 'manual') {
      singleFormRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
    onModeApplied?.();
  }, [initialMode, onModeApplied]);

  useEffect(() => {
    if (routeToLoadForEdit) {
      handleLoadRouteForEdit(routeToLoadForEdit);
      onRouteLoadedForEdit?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeToLoadForEdit]);

  const nextSequentialLbgId = useMemo(
    () => getNextLbgId(databaseState.routes),
    [databaseState.routes]
  );

  const mergeSummary = useMemo(
    () => computeSmartMergeSummary(mergePlans, intraBatchDuplicatesRemoved),
    [mergePlans, intraBatchDuplicatesRemoved]
  );

  // Pending AI records waiting for Admin review
  const pendingRecords = useMemo(
    () => (databaseState.pendingAiRecords || []).filter((p) => p.status === 'PENDING_REVIEW'),
    [databaseState.pendingAiRecords]
  );

  // Live duplicate check against existing routes for single-record manual editor
  const duplicateWarnings = useMemo(() => {
    return detectSmartEntryDuplicates(
      {
        routeNumber: form.routeNumber,
        busName: form.busName,
        depotOrOperatorName: form.depotOrOperatorName,
        origin: form.direction1.departureLocation,
        destination: form.direction1.destinationLocation
      },
      databaseState.routes,
      form.editingRouteId
    );
  }, [
    form.routeNumber,
    form.busName,
    form.depotOrOperatorName,
    form.direction1.departureLocation,
    form.direction1.destinationLocation,
    form.editingRouteId,
    databaseState.routes
  ]);

  const handleResetForm = (keepSuccess = false) => {
    setForm(createInitialFormState(databaseState.routes));
    setActiveDirTab('dir1');
    setExtractError(null);
    setReviewFlags([]);
    setImagePreviewUrl(null);
    setShowOcrPreview(false);
    setFormError(null);
    setPendingDuplicateConfirm(null);
    if (!keepSuccess) {
      setSaveSuccessMsg(null);
      setMergeCommitDetails(null);
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // Shared response handler after /api/smart-entry/extract
  const processExtractionPayload = (
    payload: any,
    sourceLabel: string,
    fileMeta: SmartEntryFormState['uploadedFile']
  ) => {
    const records: SmartBusExtractionResult[] = Array.isArray(payload.records)
      ? payload.records
      : payload.extraction
      ? [payload.extraction]
      : [];
    const createdPending: PendingAiRecord[] = Array.isArray(payload.pendingRecords)
      ? payload.pendingRecords
      : [];

    if (records.length === 0) {
      throw new Error('AI extraction returned zero bus route records.');
    }

    // Queue extracted items into Pending Review (NEVER auto-publish to public routes!)
    let nextStateRef = databaseState;
    if (createdPending.length > 0) {
      nextStateRef = {
        ...databaseState,
        pendingAiRecords: [...createdPending, ...(databaseState.pendingAiRecords || [])]
      };
      onUpdateDatabaseState(
        nextStateRef,
        language === 'si'
          ? `AI මගින් මාර්ග ${records.length}ක් හඳුනාගෙන Smart Merge පෙරදසුනට එක් කරන ලදී.`
          : `AI extracted ${records.length} route(s) for Smart Merge Preview & Admin approval.`
      );
    }

    // Run Smart Merge duplicate & enrichment check against existing DB
    const incomingItems = records.map((ext, idx) => ({
      pendingRecordId: createdPending[idx]?.id,
      extraction: ext,
      sourceName: createdPending[idx]?.sourceName || sourceLabel,
      sourceType: createdPending[idx]?.sourceType || ('PDF' as const)
    }));

    const { plans, intraBatchDuplicatesRemoved: removed } = buildSmartMergePlans(
      incomingItems,
      nextStateRef.routes
    );
    setMergePlans(plans);
    setIntraBatchDuplicatesRemoved(removed);
    setMergeCommitDetails(null);

    // Also load first record into Single-Route Editor if Admin wants manual tweaks
    const first = records[0];
    setForm(extractionToFormState(first, nextStateRef.routes, sourceLabel, fileMeta));
    setReviewFlags(Array.isArray(first.reviewFlags) ? first.reviewFlags : []);
    setShowOcrPreview(Boolean(fileMeta));
    setActiveDirTab('dir1');
  };

  // Handle document upload & AI OCR extraction (never auto-saves to public routes)
  const handleFileUpload = async (file: File) => {
    setExtractError(null);
    setSaveSuccessMsg(null);
    setFormError(null);
    setPendingDuplicateConfirm(null);

    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    const allowedExts = ['pdf', 'doc', 'docx', 'txt', 'jpg', 'jpeg', 'png'];
    if (!allowedExts.includes(ext)) {
      setExtractError(
        language === 'si'
          ? 'සහාය දක්වන ගොනු වර්ග: PDF, DOC, DOCX, TXT, JPG, JPEG, PNG පමණි.'
          : `Unsupported format ".${ext}". Supported formats: PDF, DOC, DOCX, TXT, JPG, JPEG, PNG.`
      );
      return;
    }

    if (file.size > 16 * 1024 * 1024) {
      setExtractError(
        language === 'si'
          ? 'ගොනුව 16MB ට වඩා කුඩා විය යුතුය.'
          : 'File exceeds the 16MB upload limit for extraction.'
      );
      return;
    }

    if (file.type.startsWith('image/') || ['jpg', 'jpeg', 'png'].includes(ext)) {
      const objUrl = URL.createObjectURL(file);
      setImagePreviewUrl(objUrl);
    } else {
      setImagePreviewUrl(null);
    }

    setIsExtracting(true);
    setUploadProgress(5);
    setExtractStage(language === 'si' ? 'ගොනුව කියවමින් පවතී...' : 'Reading document...');

    try {
      const fileBase64 = await readFileAsBase64(file, setUploadProgress);

      setExtractStage(
        language === 'si'
          ? 'AI OCR ක්‍රියාත්මක කර දැනට පවතින දත්ත සමුදාය සමඟ සසඳමින්...'
          : 'Running AI extraction & checking existing database for duplicates/enrichment...'
      );

      const response = await fetch('/api/smart-entry/extract', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...getAdminAuthHeaders()
        },
        body: JSON.stringify({
          fileName: file.name,
          mimeType: file.type || '',
          fileBase64,
          sourceName: file.name,
          queuePending: true
        })
      });

      const payload = await response.json();
      if (!response.ok || !payload.success) {
        throw new Error(payload.error || `Extraction failed (HTTP ${response.status}).`);
      }

      const fileMeta = {
        fileName: file.name,
        mimeType: file.type || ext,
        fileSize: file.size,
        uploadDate: new Date().toISOString(),
        extractedText: payload.rawTranscript || payload.extraction?.extractedText || ''
      };

      processExtractionPayload(payload, file.name, fileMeta);
      setExtractStage(
        language === 'si'
          ? 'සූදානම්! Smart Merge පෙරදසුන පරීක්ෂා කර අනුමත කරන්න.'
          : 'Extraction complete — Review Smart Database Import Preview below before committing.'
      );
    } catch (err: any) {
      setExtractError(err?.message || 'Document extraction failed.');
    } finally {
      setIsExtracting(false);
    }
  };

  // Handle Paste Plain Text AI extraction
  const handlePasteTextExtract = async () => {
    setExtractError(null);
    setSaveSuccessMsg(null);
    setFormError(null);
    setPendingDuplicateConfirm(null);

    if (!pastedText.trim()) {
      setExtractError(
        language === 'si'
          ? 'කරුණාකර විශ්ලේෂණය කිරීමට බස් කාලසටහන් පෙළ මෙහි අලවන්න.'
          : 'Please paste bus route or schedule text to analyze.'
      );
      return;
    }

    setImagePreviewUrl(null);
    setIsExtracting(true);
    setUploadProgress(50);
    setExtractStage(
      language === 'si'
        ? 'ඇලවූ පෙළ AI මගින් විශ්ලේෂණය කර දත්ත සමුදාය පරීක්ෂා කරමින්...'
        : 'Analyzing pasted text with AI & comparing against existing database...'
    );

    try {
      const srcLabel = pasteSourceName.trim() || 'Pasted Bus Schedule Text';
      const response = await fetch('/api/smart-entry/extract', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...getAdminAuthHeaders()
        },
        body: JSON.stringify({
          rawText: pastedText,
          sourceName: srcLabel,
          queuePending: true
        })
      });

      const payload = await response.json();
      if (!response.ok || !payload.success) {
        throw new Error(payload.error || `Text extraction failed (HTTP ${response.status}).`);
      }

      const textMeta = {
        fileName: srcLabel,
        mimeType: 'text/plain',
        fileSize: pastedText.length,
        uploadDate: new Date().toISOString(),
        extractedText: payload.rawTranscript || pastedText
      };

      processExtractionPayload(payload, srcLabel, textMeta);
      setUploadProgress(100);
      setExtractStage(
        language === 'si'
          ? 'සූදානම්! Smart Merge පෙරදසුන පරීක්ෂා කර අනුමත කරන්න.'
          : 'Extraction complete — Review Smart Database Import Preview below before committing.'
      );
    } catch (err: any) {
      setExtractError(err?.message || 'Text analysis failed.');
    } finally {
      setIsExtracting(false);
    }
  };

  // Load Pending AI Queue records into Smart Merge Preview
  const handleLoadPendingIntoPreview = (recordsToLoad: PendingAiRecord[]) => {
    if (recordsToLoad.length === 0) return;
    const { plans, intraBatchDuplicatesRemoved: removed } = buildSmartMergePlans(
      recordsToLoad.map((r) => ({
        pendingRecordId: r.id,
        extraction: r.extraction,
        sourceName: r.sourceName,
        sourceType: r.sourceType
      })),
      databaseState.routes
    );
    setMergePlans(plans);
    setIntraBatchDuplicatesRemoved(removed);
    setMergeCommitDetails(null);
  };

  const handleRejectPendingRecord = (pendingId: string) => {
    const now = new Date().toISOString();
    const nextPending = (databaseState.pendingAiRecords || []).map((r) =>
      r.id === pendingId ? { ...r, status: 'REJECTED' as const, reviewedAt: now } : r
    );
    onUpdateDatabaseState(
      { ...databaseState, pendingAiRecords: nextPending },
      language === 'si' ? 'AI වාර්තාව ප්‍රතික්ෂේප කරන ලදී.' : 'Pending AI record rejected.'
    );
    setMergePlans((prev) => prev.filter((p) => p.pendingRecordId !== pendingId));
  };

  const handleTogglePlanApproval = (planId: string) => {
    setMergePlans((prev) =>
      prev.map((p) => (p.planId === planId ? { ...p, approvedForCommit: !p.approvedForCommit } : p))
    );
  };

  const handleChangeDiffResolution = (
    planId: string,
    fieldKey: string,
    resolution: SmartMergeResolution
  ) => {
    setMergePlans((prev) =>
      prev.map((p) =>
        p.planId === planId
          ? {
              ...p,
              diffs: p.diffs.map((d) => (d.fieldKey === fieldKey ? { ...d, resolution } : d))
            }
          : p
      )
    );
  };

  const handleCommitSmartMerge = () => {
    if (mergePlans.length === 0) return;
    const { nextState, summary, details } = applySmartMergePlans(
      mergePlans,
      databaseState,
      intraBatchDuplicatesRemoved
    );
    const toastMsg =
      language === 'si'
        ? `Smart Merge සම්පූර්ණයි: පැරණි මාර්ග ${summary.existingUpdated} යාවත්කාලීන, නව මාර්ග ${summary.newRoutesDetected} එක් කර, අනුපිටපත් ${summary.duplicatesPrevented} වැළැක්විය.`
        : `Smart Merge committed: ${summary.existingUpdated} existing route(s) enriched, ${summary.newRoutesDetected} new route(s) added, ${summary.duplicatesPrevented} duplicate(s) prevented.`;
    onUpdateDatabaseState(nextState, toastMsg);
    setSaveSuccessMsg(toastMsg);
    setMergeCommitDetails(details);
    setMergePlans([]);
    setIntraBatchDuplicatesRemoved(0);
    setPastedText('');
  };

  // Load an existing route into Smart Entry for review/upgrade
  const handleLoadRouteForEdit = (route: BusRouteRecord) => {
    setSaveSuccessMsg(null);
    setExtractError(null);
    setFormError(null);
    setPendingDuplicateConfirm(null);
    setReviewFlags([]);

    const dirRecords = route.directionRecords || [];
    const fwdDir = dirRecords.find((d) => d.direction_type === 'FORWARD');
    const revDir = dirRecords.find((d) => d.direction_type === 'REVERSE');

    const mapStopsToDraft = (
      stopsList: { townEn: string; townSi: string; departure_time: string | null }[]
    ): SmartIntermediateStopDraft[] => {
      if (stopsList.length <= 2) return [];
      return stopsList.slice(1, -1).map((s) => ({
        id: makeStopId(),
        stopName: s.townEn,
        stopNameSi: s.townSi,
        stopTime: s.departure_time || '',
        timeType: s.departure_time ? 'INTERMEDIATE' : 'UNSPECIFIED'
      }));
    };

    const fwdInterStops = fwdDir
      ? mapStopsToDraft(fwdDir.stops)
      : route.intermediateTownsEn.map((t, i) => ({
          id: makeStopId(),
          stopName: t,
          stopNameSi: route.intermediateTownsSi[i] || t,
          stopTime: '',
          timeType: 'UNSPECIFIED' as StopTimeType
        }));

    const existingDoc = (databaseState.documents || []).find((d) => d.route_id === route.id);

    setForm({
      editingRouteId: route.id,
      recordNumber: route.recordNumber,
      busName: route.busName || '',
      depotOrOperatorName: route.depotName || route.operatorName,
      operatorType: route.operatorType,
      routeNumber: route.routeNumber,
      serviceTypeSi: route.serviceTypeSi,
      serviceTypeEn: route.serviceTypeEn,
      category: route.category,
      fareLkr: route.fareLkr !== null && route.fareLkr !== undefined ? String(route.fareLkr) : '',
      maxApprovedFareLkr:
        route.maxApprovedFareLkr !== null && route.maxApprovedFareLkr !== undefined
          ? String(route.maxApprovedFareLkr)
          : '',
      sectionFares: route.sectionFares || [],
      distanceKm:
        route.distanceKm !== null && route.distanceKm !== undefined ? String(route.distanceKm) : '',
      travelTimeText: route.travelTimeText === 'දත්ත නොමැත' ? '' : route.travelTimeText,
      contactNumbers: route.inquiries === 'දත්ත නොමැත' ? '' : route.inquiries,
      contactDetails: route.contactDetails || {
        driver: [],
        conductor: [],
        owner: [],
        depot: [],
        other: []
      },
      roadsUsedText: (route.roadsUsed || []).join(', '),
      operatingPattern: route.operatingPattern || '',
      additionalInfo: (route.sourceNotes || []).join(' | '),
      sourceReference: route.dataSource || '',
      direction1: {
        enabled: true,
        directionLabel: 'Direction 1 (Outbound)',
        departureLocation: fwdDir?.originEn || route.originEn,
        departureLocationSi: fwdDir?.originSi || route.originSi,
        departureTime: fwdDir?.stops[0]?.departure_time || '',
        intermediateStops: fwdInterStops,
        destinationLocation: fwdDir?.destinationEn || route.destinationEn,
        destinationLocationSi: fwdDir?.destinationSi || route.destinationSi,
        arrivalTime: fwdDir?.stops[fwdDir.stops.length - 1]?.arrival_time || '',
        operatingDays: fwdDir?.operating_days || route.operatingPattern || ''
      },
      direction2: revDir
        ? {
            enabled: true,
            directionLabel: 'Direction 2 (Return / Reverse)',
            departureLocation: revDir.originEn,
            departureLocationSi: revDir.originSi,
            departureTime: revDir.stops[0]?.departure_time || '',
            intermediateStops: mapStopsToDraft(revDir.stops),
            destinationLocation: revDir.destinationEn,
            destinationLocationSi: revDir.destinationSi,
            arrivalTime: revDir.stops[revDir.stops.length - 1]?.arrival_time || '',
            operatingDays: revDir.operating_days || ''
          }
        : createEmptyDirection('Direction 2 (Return / Reverse)', false),
      uploadedFile: existingDoc
        ? {
            fileName: existingDoc.file_name,
            mimeType: existingDoc.mime_type,
            fileSize: existingDoc.file_size,
            uploadDate: existingDoc.upload_date,
            extractedText: existingDoc.extracted_text
          }
        : null
    });
    setActiveDirTab('dir1');
    singleFormRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  // Helpers to edit Direction 1 or Direction 2
  const currentDirKey = activeDirTab === 'dir1' ? 'direction1' : 'direction2';
  const activeDir = form[currentDirKey];

  const updateDirection = (key: 'direction1' | 'direction2', patch: Partial<SmartDirectionDraft>) => {
    setForm((prev) => ({
      ...prev,
      [key]: { ...prev[key], ...patch }
    }));
  };

  const addIntermediateStop = (key: 'direction1' | 'direction2') => {
    const newStop: SmartIntermediateStopDraft = {
      id: makeStopId(),
      stopName: '',
      stopNameSi: '',
      stopTime: '',
      timeType: 'INTERMEDIATE'
    };
    setForm((prev) => ({
      ...prev,
      [key]: {
        ...prev[key],
        intermediateStops: [...prev[key].intermediateStops, newStop]
      }
    }));
  };

  const updateIntermediateStop = (
    key: 'direction1' | 'direction2',
    stopId: string,
    patch: Partial<SmartIntermediateStopDraft>
  ) => {
    setForm((prev) => ({
      ...prev,
      [key]: {
        ...prev[key],
        intermediateStops: prev[key].intermediateStops.map((s) =>
          s.id === stopId ? { ...s, ...patch } : s
        )
      }
    }));
  };

  const moveIntermediateStop = (key: 'direction1' | 'direction2', index: number, delta: -1 | 1) => {
    setForm((prev) => {
      const list = [...prev[key].intermediateStops];
      const target = index + delta;
      if (target < 0 || target >= list.length) return prev;
      const [moved] = list.splice(index, 1);
      list.splice(target, 0, moved);
      return {
        ...prev,
        [key]: { ...prev[key], intermediateStops: list }
      };
    });
  };

  const removeIntermediateStop = (key: 'direction1' | 'direction2', stopId: string) => {
    setForm((prev) => ({
      ...prev,
      [key]: {
        ...prev[key],
        intermediateStops: prev[key].intermediateStops.filter((s) => s.id !== stopId)
      }
    }));
  };

  // Mirror Direction 1 stops in reverse into Direction 2 with blank times (never inventing times!)
  const mirrorDirection1StopsWithoutTimes = () => {
    setForm((prev) => ({
      ...prev,
      direction2: {
        enabled: true,
        directionLabel: 'Direction 2 (Return / Reverse)',
        departureLocation: prev.direction1.destinationLocation,
        departureLocationSi: prev.direction1.destinationLocationSi,
        departureTime: '',
        intermediateStops: [...prev.direction1.intermediateStops].reverse().map((s) => ({
          id: makeStopId(),
          stopName: s.stopName,
          stopNameSi: s.stopNameSi,
          stopTime: '',
          timeType: 'UNSPECIFIED'
        })),
        destinationLocation: prev.direction1.departureLocation,
        destinationLocationSi: prev.direction1.departureLocationSi,
        arrivalTime: '',
        operatingDays: prev.direction1.operatingDays
      }
    }));
    setActiveDirTab('dir2');
  };

  const updateCategorizedContact = (role: keyof ContactDetails, rawCsv: string) => {
    const tokens = rawCsv
      .split(/[,;/|\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    setForm((prev) => ({
      ...prev,
      contactDetails: {
        ...(prev.contactDetails || {}),
        [role]: tokens
      }
    }));
  };

  // Section fare handlers
  const addSectionFare = () => {
    setForm((prev) => ({
      ...prev,
      sectionFares: [...prev.sectionFares, { fromStop: '', toStop: '', fareLkr: 0 }]
    }));
  };

  const updateSectionFare = (idx: number, patch: Partial<SectionFareRecord>) => {
    setForm((prev) => ({
      ...prev,
      sectionFares: prev.sectionFares.map((sf, i) => (i === idx ? { ...sf, ...patch } : sf))
    }));
  };

  const removeSectionFare = (idx: number) => {
    setForm((prev) => ({
      ...prev,
      sectionFares: prev.sectionFares.filter((_, i) => i !== idx)
    }));
  };

  // Execute actual save after duplicate & validation clearance
  const executeSave = (overrideEditingRouteId?: string) => {
    const formToSave: SmartEntryFormState = overrideEditingRouteId
      ? {
          ...form,
          editingRouteId: overrideEditingRouteId,
          recordNumber:
            databaseState.routes.find((r) => r.id === overrideEditingRouteId)?.recordNumber ||
            form.recordNumber
        }
      : form;

    const cleanSectionFares = formToSave.sectionFares.filter(
      (sf) => sf.fromStop.trim() && sf.toStop.trim() && sf.fareLkr > 0
    );

    const payload = buildSmartEntryDatabasePayload({
      ...formToSave,
      sectionFares: cleanSectionFares
    });

    const result = upsertSmartBusEntry(payload, databaseState);
    const toastMsg =
      language === 'si'
        ? `මාර්ගය ${result.route.routeNumber} (#${result.route.recordNumber}) සාර්ථකව දත්ත සමුදායට සුරකින ලදී!`
        : `Confirmed & saved Route ${result.route.routeNumber} (#${result.route.recordNumber}) to LankaBus Go database.`;

    onUpdateDatabaseState(result.state, toastMsg);
    setPendingDuplicateConfirm(null);
    setSaveSuccessMsg(toastMsg);

    setForm(createInitialFormState(result.state.routes));
    setReviewFlags([]);
    setImagePreviewUrl(null);
    setShowOcrPreview(false);
    setActiveDirTab('dir1');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleConfirmAndSaveClick = () => {
    setFormError(null);
    setSaveSuccessMsg(null);

    if (!form.routeNumber.trim()) {
      setFormError(
        language === 'si'
          ? 'කරුණාකර මාර්ග අංකය (Route Number) ඇතුළත් කරන්න.'
          : 'Route Number is required before saving.'
      );
      return;
    }
    if (!form.direction1.departureLocation.trim() || !form.direction1.destinationLocation.trim()) {
      setFormError(
        language === 'si'
          ? 'Direction 1 සඳහා ආරම්භක ස්ථානය සහ ගමනාන්තය ඇතුළත් කරන්න.'
          : 'Direction 1 Starting Location and Destination are required.'
      );
      return;
    }
    if (!form.busName.trim() && !form.depotOrOperatorName.trim()) {
      setFormError(
        language === 'si'
          ? 'බස්/සමාගම් නාමය හෝ ඩිපෝ/ධාවක නාමය ඇතුළත් කරන්න.'
          : 'Please enter at least Bus / Company Name or Depot / Operator Name.'
      );
      return;
    }
    if (
      form.direction2.enabled &&
      (!form.direction2.departureLocation.trim() || !form.direction2.destinationLocation.trim())
    ) {
      setFormError(
        language === 'si'
          ? 'Direction 2 සක්‍රීය නම්, එහි ආරම්භක ස්ථානය හා ගමනාන්තය පුරවන්න (නැතිනම් අක්‍රීය කරන්න).'
          : 'Direction 2 is enabled — fill its Starting Location and Destination, or disable Direction 2.'
      );
      return;
    }

    if (duplicateWarnings.length > 0 && !form.editingRouteId) {
      setPendingDuplicateConfirm(duplicateWarnings);
      return;
    }

    executeSave();
  };

  const savedDocuments = databaseState.documents || [];
  const savedSchedules = databaseState.routeSchedules || [];

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Shared Sri Lanka Towns Datalist */}
      <datalist id="sri-lanka-towns-list">
        {Object.values(SRI_LANKA_TOWNS).map((t) => (
          <option key={t.nameEn} value={t.nameEn}>
            {t.nameSi}
          </option>
        ))}
      </datalist>

      {/* Top Header Card */}
      <div className="p-5 sm:p-6 rounded-2xl bg-gradient-to-br from-[#07110B] via-[#0B1710] to-[#050806] border border-[#1B2B21] text-white shadow-lg">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#00E676]/15 border border-[#00E676]/40 text-[#00E676] text-[11px] font-bold uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5" />
              <span>AI Import · Smart Merge & Duplicate Prevention · Admin Review Gate</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-white mt-2">
              {language === 'si'
                ? 'ස්මාර්ට් බස් දත්ත ඇතුළත් කිරීමේ සහ Merge පද්ධතිය'
                : 'Smart Bus Data Entry & Duplicate-Safe Merge'}
            </h2>
            <p className="text-xs text-[#9BB5A6] mt-1 max-w-2xl leading-relaxed">
              {language === 'si'
                ? 'PDF, Word, TXT, JPG/PNG ගොනු උඩුගත කරන්න හෝ පෙළ (Text) අලවන්න. AI මගින් පවතින දත්ත සමුදාය පළමුව පරීක්ෂා කර, අඩු දත්ත පමණක් පුරවා, පරිපාලක අනුමැතියෙන් පසු සුරකී.'
                : 'Upload PDF, DOC/DOCX, TXT, or images — or paste raw schedule text. The system checks the existing database first, enriches missing data without duplicating routes, flags conflicts for Admin resolution, and never auto-publishes unverified records.'}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <span className="px-3 py-1.5 rounded-xl bg-[#00E676]/15 border border-[#00E676]/35 text-[#00E676] font-mono text-xs font-bold">
              {form.editingRouteId
                ? `Editing ${databaseState.routes.find((r) => r.id === form.editingRouteId)?.lbgId || `#${form.recordNumber}`}`
                : `Next ID: ${nextSequentialLbgId}`}
            </span>
            <button
              type="button"
              onClick={() => handleResetForm(false)}
              className="px-3.5 py-2 rounded-xl bg-[#111A15] hover:bg-[#192820] border border-[#24392D] text-[#C5D8CD] text-xs font-bold flex items-center gap-1.5 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{language === 'si' ? 'පෝරමය හිස් කරන්න' : 'Reset Form'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Save / Merge Success Banner */}
      {saveSuccessMsg && (
        <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-[#00E676]/12 border border-emerald-300 dark:border-[#00E676]/45 space-y-2 animate-in fade-in">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-emerald-800 dark:text-[#00E676] text-xs font-bold">
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <span>{saveSuccessMsg}</span>
            </div>
            {onSwitchToRoutes && (
              <button
                type="button"
                onClick={onSwitchToRoutes}
                className="px-3.5 py-1.5 rounded-xl bg-emerald-600 dark:bg-[#00E676] text-white dark:text-[#04140A] text-xs font-extrabold shrink-0"
              >
                {language === 'si' ? 'මාර්ග ලැයිස්තුව බලන්න' : 'View in Route Manager'}
              </button>
            )}
          </div>
          {mergeCommitDetails && mergeCommitDetails.length > 0 && (
            <ul className="pl-7 list-disc space-y-0.5 text-[11px] text-emerald-900 dark:text-[#C5D8CD] font-mono">
              {mergeCommitDetails.map((d, idx) => (
                <li key={idx}>{d}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* STEP 1: DOCUMENT UPLOAD OR PASTE TEXT + AI EXTRACTION */}
      <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#0B110E] border border-slate-200 dark:border-[#1B2B21] shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-[#F2F7F4] flex items-center gap-2">
              <FileUp className="w-4 h-4 text-emerald-600 dark:text-[#00E676]" />
              <span>
                {language === 'si'
                  ? '1. ලේඛන උඩුගත කිරීම හෝ පෙළ ඇතුළත් කිරීම (AI Import)'
                  : '1. AI Document Reader & Plain Text Importer'}
              </span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-[#8FA899] mt-0.5">
              Supports multi-route <span className="font-mono font-semibold">PDF, DOC, DOCX, TXT, JPG, PNG</span> or pasted schedules.
            </p>
          </div>

          <div className="flex items-center gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-[#111A15] border border-slate-200 dark:border-[#1E3126]">
            <button
              type="button"
              onClick={() => setInputMode('upload')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors ${
                inputMode === 'upload'
                  ? 'bg-emerald-600 dark:bg-[#00E676] text-white dark:text-[#04140A]'
                  : 'text-slate-600 dark:text-[#8FA899]'
              }`}
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{language === 'si' ? 'ගොනුවක් උඩුගත' : 'Upload Document'}</span>
            </button>
            <button
              type="button"
              onClick={() => setInputMode('paste')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors ${
                inputMode === 'paste'
                  ? 'bg-emerald-600 dark:bg-[#00E676] text-white dark:text-[#04140A]'
                  : 'text-slate-600 dark:text-[#8FA899]'
              }`}
            >
              <ClipboardPaste className="w-3.5 h-3.5" />
              <span>{language === 'si' ? 'පෙළ අලවන්න' : 'Paste Plain Text'}</span>
            </button>
          </div>
        </div>

        {inputMode === 'upload' ? (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              const dropped = e.dataTransfer.files?.[0];
              if (dropped) void handleFileUpload(dropped);
            }}
            className={`rounded-2xl border-2 border-dashed p-6 text-center transition-all ${
              isDragging
                ? 'border-emerald-500 dark:border-[#00E676] bg-emerald-50/70 dark:bg-[#00E676]/10'
                : 'border-slate-300 dark:border-[#1E3126] bg-slate-50/70 dark:bg-[#111A15]/70 hover:border-emerald-500/70 dark:hover:border-[#00E676]/50'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept={ACCEPTED_MIME_OR_EXT}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleFileUpload(f);
              }}
              className="hidden"
            />

            {isExtracting ? (
              <div className="space-y-3 max-w-md mx-auto">
                <div className="flex items-center justify-center gap-2 text-emerald-700 dark:text-[#00E676] font-bold text-xs">
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>{extractStage}</span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-[#1B2B21] overflow-hidden">
                  <div
                    className="h-full bg-emerald-600 dark:bg-[#00E676] transition-all duration-300"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="w-11 h-11 rounded-2xl bg-emerald-600/10 dark:bg-[#00E676]/15 text-emerald-600 dark:text-[#00E676] flex items-center justify-center mx-auto">
                  <Upload className="w-5 h-5" />
                </div>
                <div className="text-xs font-bold text-slate-800 dark:text-[#F2F7F4]">
                  {language === 'si'
                    ? 'PDF, TXT, DOC, DOCX හෝ රූප ගොනුව මෙතැනට අදින්න, නැතහොත් තෝරන්න'
                    : 'Drag & drop bus database / schedule file here, or click to upload'}
                </div>
                <div className="flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-4 py-2 rounded-xl bg-emerald-600 dark:bg-[#00E676] hover:bg-emerald-700 dark:hover:bg-[#33EB91] text-white dark:text-[#04140A] text-xs font-extrabold transition-colors"
                  >
                    {language === 'si' ? 'ගොනුවක් තෝරන්න' : 'Choose Document'}
                  </button>
                  {form.uploadedFile && (
                    <button
                      type="button"
                      onClick={() => setShowOcrPreview((v) => !v)}
                      className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-[#0B110E] border border-slate-200 dark:border-[#1E3126] text-slate-700 dark:text-[#C5D8CD] text-xs font-bold flex items-center gap-1.5"
                    >
                      {showOcrPreview ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      <span>{showOcrPreview ? 'Hide Transcript' : 'View Transcript'}</span>
                    </button>
                  )}
                </div>
                {form.uploadedFile && !extractError && (
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-emerald-50 dark:bg-[#00E676]/10 border border-emerald-200 dark:border-[#00E676]/30 text-[11px] font-semibold text-emerald-800 dark:text-[#00E676]">
                    <FileCheck2 className="w-3.5 h-3.5" />
                    <span>
                      Loaded: {form.uploadedFile.fileName} (
                      {Math.max(1, Math.round(form.uploadedFile.fileSize / 1024))} KB)
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-3 p-4 rounded-2xl bg-slate-50 dark:bg-[#111A15] border border-slate-200 dark:border-[#1E3126]">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
              <div className="sm:col-span-5">
                <label className="block text-[11px] font-bold text-slate-600 dark:text-[#8FA899] mb-1">
                  Source Label (Internal Admin Reference)
                </label>
                <input
                  type="text"
                  value={pasteSourceName}
                  onChange={(e) => setPasteSourceName(e.target.value)}
                  placeholder="e.g. SLTB Ampara Depot WhatsApp Notice"
                  className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-[#1E3126] bg-white dark:bg-[#0B110E] text-xs text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-[#00E676]"
                />
              </div>
              <div className="sm:col-span-7 text-[11px] text-slate-500 dark:text-[#8FA899]">
                Paste Sinhala or English bus schedules, multiple route records, depot notices, or timetables. The AI strictly extracts only facts present in your text.
              </div>
            </div>

            <textarea
              rows={7}
              value={pastedText}
              onChange={(e) => setPastedText(e.target.value)}
              placeholder="Paste bus route schedule, stops, departure times, fare, and phone numbers here..."
              className="w-full p-3.5 rounded-xl border border-slate-200 dark:border-[#1E3126] bg-white dark:bg-[#0B110E] text-xs font-mono text-slate-900 dark:text-[#F2F7F4] outline-none focus:ring-2 focus:ring-[#00E676]"
            />

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setPastedText('')}
                className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-[#1E3126] text-xs font-bold text-slate-600 dark:text-[#8FA899]"
              >
                Clear Text
              </button>
              <button
                type="button"
                disabled={isExtracting}
                onClick={() => void handlePasteTextExtract()}
                className="px-4 py-2 rounded-xl bg-emerald-600 dark:bg-[#00E676] hover:bg-emerald-700 dark:hover:bg-[#33EB91] text-white dark:text-[#04140A] text-xs font-extrabold flex items-center gap-2 disabled:opacity-50"
              >
                {isExtracting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>{extractStage}</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>Analyze & Run Duplicate Check</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* Extraction Error */}
        {extractError && (
          <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-xs flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold">Extraction Error</div>
              <div>{extractError}</div>
            </div>
          </div>
        )}

        {/* Review Flags from AI Extraction */}
        {reviewFlags.length > 0 && (
          <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-700/60 text-amber-900 dark:text-amber-200 text-xs space-y-1.5">
            <div className="font-extrabold flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              <span>Admin Manual Review Flags</span>
            </div>
            <ul className="list-disc pl-5 space-y-0.5 text-[11px]">
              {reviewFlags.map((flag, i) => (
                <li key={i}>{flag}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Collapsible Original Image + OCR Text Preview */}
        {showOcrPreview && form.uploadedFile && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-2">
            {imagePreviewUrl && (
              <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-[#1E3126] bg-slate-100 dark:bg-[#050806] p-3">
                <div className="text-[11px] font-bold text-slate-600 dark:text-[#8FA899] mb-2">
                  Uploaded Image Reference
                </div>
                <img
                  src={imagePreviewUrl}
                  alt={form.uploadedFile.fileName}
                  className="w-full max-h-72 object-contain rounded-lg"
                />
              </div>
            )}
            <div className={imagePreviewUrl ? 'lg:col-span-7' : 'lg:col-span-12'}>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-[#8FA899] mb-1.5">
                Extracted Document / OCR Transcript (Saved internally to DOCUMENTS table)
              </label>
              <textarea
                rows={6}
                value={form.uploadedFile.extractedText}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    uploadedFile: prev.uploadedFile
                      ? { ...prev.uploadedFile, extractedText: e.target.value }
                      : null
                  }))
                }
                className="w-full p-3 rounded-xl border border-slate-200 dark:border-[#1E3126] bg-slate-50 dark:bg-[#111A15] text-slate-800 dark:text-[#C5D8CD] font-mono text-[11px] outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>
        )}
      </div>

      {/* SMART DATABASE IMPORT PREVIEW & DUPLICATE PREVENTION PANEL */}
      {mergePlans.length > 0 && (
        <div className="p-5 sm:p-6 rounded-2xl bg-[#0B110E] border-2 border-[#00E676]/50 text-[#F2F7F4] shadow-xl space-y-5 animate-in fade-in">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#1B2B21]">
            <div>
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#00E676]">
                <GitMerge className="w-4 h-4" />
                <span>Smart Database Import Preview & Conflict Shield</span>
              </div>
              <h3 className="text-lg font-extrabold text-white mt-0.5">
                {language === 'si'
                  ? 'අනුපිටපත් වැළැක්වීම සහ දත්ත ඒකාබද්ධ කිරීමේ පෙරදසුන'
                  : 'Duplicate Prevention & Smart Merge Summary'}
              </h3>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setMergePlans([]);
                  setIntraBatchDuplicatesRemoved(0);
                }}
                className="px-3.5 py-2 rounded-xl bg-[#111A15] border border-[#1E3126] text-xs font-bold text-[#8FA899] hover:text-white"
              >
                Discard Preview
              </button>
              <button
                type="button"
                onClick={handleCommitSmartMerge}
                className="px-4 py-2 rounded-xl bg-[#00E676] hover:bg-[#33EB91] text-[#04140A] text-xs font-extrabold flex items-center gap-1.5 shadow-lg shadow-[#00E676]/20"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Commit Approved Smart Merge</span>
              </button>
            </div>
          </div>

          {/* 7 Exact Summary Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
            {[
              { label: 'Total Detected', value: mergeSummary.totalDetected, accent: 'text-white' },
              { label: 'Existing Identified', value: mergeSummary.existingIdentified, accent: 'text-cyan-400' },
              { label: 'New Routes', value: mergeSummary.newRoutesDetected, accent: 'text-[#00E676]' },
              { label: 'Existing Updated', value: mergeSummary.existingUpdated, accent: 'text-[#00E676]' },
              { label: 'Missing Info Added', value: mergeSummary.missingInfoAdded, accent: 'text-emerald-300' },
              { label: 'Duplicates Prevented', value: mergeSummary.duplicatesPrevented, accent: 'text-amber-300' },
              { label: 'Conflicts to Review', value: mergeSummary.conflictsForReview, accent: 'text-rose-400' }
            ].map((m) => (
              <div
                key={m.label}
                className="p-3 rounded-xl bg-[#111A15] border border-[#1E3126] text-center"
              >
                <div className={`text-2xl font-extrabold font-mono tabular-nums ${m.accent}`}>
                  {m.value}
                </div>
                <div className="text-[10px] font-bold text-[#8FA899] mt-0.5 leading-tight">
                  {m.label}
                </div>
              </div>
            ))}
          </div>

          {/* Individual Route Merge Plans */}
          <div className="space-y-3">
            {mergePlans.map((plan) => {
              const inc = plan.incoming;
              const actionBadge =
                plan.action === 'CONFLICT_REVIEW'
                  ? 'bg-rose-500/15 text-rose-300 border-rose-500/40'
                  : plan.action === 'ENRICH_EXISTING'
                  ? 'bg-[#00E676]/15 text-[#00E676] border-[#00E676]/40'
                  : plan.action === 'NO_CHANGE_DUPLICATE'
                  ? 'bg-amber-500/15 text-amber-300 border-amber-500/40'
                  : 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40';

              return (
                <div
                  key={plan.planId}
                  className={`p-4 rounded-xl border transition-all space-y-3 ${
                    plan.approvedForCommit
                      ? 'bg-[#111A15] border-[#264131]'
                      : 'bg-[#080C0A] border-[#1A241E] opacity-65'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold border ${actionBadge}`}
                        >
                          {plan.action.replace(/_/g, ' ')}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-[#00E676] text-[#04140A] font-mono font-extrabold text-[11px]">
                          Route {inc.routeNumber || 'N/A'}
                        </span>
                        <span className="text-sm font-extrabold text-white">
                          {inc.direction1.departureLocation || '?'} ➔{' '}
                          {inc.direction1.destinationLocation || '?'}
                        </span>
                        {plan.matchedExistingRecordNumber && (
                          <span className="text-[11px] font-mono text-amber-300">
                            Matches DB #{plan.matchedExistingRecordNumber} ({plan.matchScore}% match)
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-[#8FA899]">
                        {inc.busName || inc.depotOrOperatorName || 'Operator Unspecified'} ·{' '}
                        {inc.operatorType} · {inc.category}
                        {plan.matchedReason ? ` · ${plan.matchedReason}` : ''}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setForm(
                            extractionToFormState(inc, databaseState.routes, plan.sourceName, null)
                          );
                          singleFormRef.current?.scrollIntoView({ behavior: 'smooth' });
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-[#0B110E] border border-[#1E3126] text-[11px] font-bold text-[#C5D8CD] hover:border-[#00E676]"
                      >
                        Edit in Form
                      </button>

                      <button
                        type="button"
                        onClick={() => handleTogglePlanApproval(plan.planId)}
                        className={`px-3 py-1.5 rounded-lg text-[11px] font-extrabold transition-colors ${
                          plan.approvedForCommit
                            ? 'bg-[#00E676]/20 border border-[#00E676]/50 text-[#00E676]'
                            : 'bg-slate-800 border border-slate-700 text-slate-300'
                        }`}
                      >
                        {plan.approvedForCommit ? '✓ Approved for Merge' : 'Skipped'}
                      </button>
                    </div>
                  </div>

                  {/* Field-Level Diff & Conflict Resolution */}
                  {plan.diffs.length === 0 ? (
                    <div className="text-[11px] text-[#8FA899] bg-[#0B110E] px-3 py-2 rounded-lg border border-[#1B2B21]">
                      {plan.action === 'NEW_ROUTE'
                        ? 'No matching route in existing database — will be inserted as a new verified route.'
                        : 'All incoming details already exist cleanly in database — duplicate insertion prevented.'}
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {plan.diffs.map((diff) => (
                        <div
                          key={diff.fieldKey}
                          className={`p-3 rounded-xl border text-xs grid grid-cols-1 lg:grid-cols-12 gap-2.5 items-center ${
                            diff.status === 'CONFLICT'
                              ? 'bg-rose-950/25 border-rose-500/40'
                              : 'bg-[#0B110E] border-[#1E3126]'
                          }`}
                        >
                          <div className="lg:col-span-3">
                            <span
                              className={`inline-block px-1.5 py-0.5 rounded text-[9px] font-extrabold mr-1.5 ${
                                diff.status === 'CONFLICT'
                                  ? 'bg-rose-600 text-white'
                                  : 'bg-[#00E676]/20 text-[#00E676]'
                              }`}
                            >
                              {diff.status === 'CONFLICT' ? 'CONFLICT' : 'MISSING ADDED'}
                            </span>
                            <span className="font-bold text-white">{diff.fieldLabel}</span>
                          </div>

                          <div className="lg:col-span-3 text-[11px]">
                            <div className="text-[#8FA899] text-[10px]">Existing DB:</div>
                            <div className="text-slate-200 font-mono truncate" title={diff.existingDisplay}>
                              {diff.existingDisplay}
                            </div>
                          </div>

                          <div className="lg:col-span-3 text-[11px]">
                            <div className="text-[#00E676] text-[10px]">Incoming Document:</div>
                            <div className="text-[#00E676] font-mono truncate" title={diff.incomingDisplay}>
                              {diff.incomingDisplay}
                            </div>
                          </div>

                          <div className="lg:col-span-3 flex items-center justify-end gap-1 flex-wrap">
                            {(
                              [
                                { id: 'KEEP_EXISTING', label: 'Keep Existing' },
                                { id: 'USE_INCOMING', label: 'Use New' },
                                ...(diff.fieldKey === 'timetable' ||
                                diff.fieldKey === 'contacts' ||
                                diff.fieldKey === 'roadsUsed'
                                  ? [{ id: 'MERGE_BOTH', label: 'Merge Both' }]
                                  : [])
                              ] as { id: SmartMergeResolution; label: string }[]
                            ).map((opt) => (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() =>
                                  handleChangeDiffResolution(plan.planId, diff.fieldKey, opt.id)
                                }
                                className={`px-2 py-1 rounded-md text-[10px] font-bold transition-colors ${
                                  diff.resolution === opt.id
                                    ? 'bg-[#00E676] text-[#04140A]'
                                    : 'bg-[#111A15] border border-[#24392D] text-[#8FA899] hover:text-white'
                                }`}
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* PENDING AI REVIEW QUEUE (Admin Approval Required Before Publishing) */}
      <div
        ref={pendingQueueRef}
        className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#0B110E] border border-slate-200 dark:border-[#1B2B21] shadow-sm space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-[#F2F7F4] flex items-center gap-2">
              <Layers className="w-4 h-4 text-emerald-600 dark:text-[#00E676]" />
              <span>
                {language === 'si'
                  ? `AI සමාලෝචන පෝලිම (${pendingRecords.length})`
                  : `Pending AI Review Queue (${pendingRecords.length})`}
              </span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-[#8FA899] mt-0.5">
              Extracted documents await Admin verification & Smart Merge review here before going live.
            </p>
          </div>

          {pendingRecords.length > 0 && (
            <button
              type="button"
              onClick={() => handleLoadPendingIntoPreview(pendingRecords)}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 dark:bg-[#00E676] text-white dark:text-[#04140A] text-xs font-extrabold flex items-center gap-1.5"
            >
              <GitMerge className="w-3.5 h-3.5" />
              <span>Review & Smart Merge All ({pendingRecords.length})</span>
            </button>
          )}
        </div>

        {pendingRecords.length === 0 ? (
          <div className="text-xs text-slate-500 dark:text-[#8FA899] py-4 text-center bg-slate-50 dark:bg-[#111A15] rounded-xl border border-slate-200 dark:border-[#1E3126]">
            No unapproved AI records waiting in queue.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {pendingRecords.map((rec) => (
              <div
                key={rec.id}
                className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#111A15] border border-slate-200 dark:border-[#1E3126] flex items-start justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2 py-0.5 rounded bg-emerald-600/15 dark:bg-[#00E676]/15 text-emerald-700 dark:text-[#00E676] font-mono font-extrabold text-[11px]">
                      Route {rec.extraction.routeNumber || 'N/A'}
                    </span>
                    <span className="text-[10px] font-bold uppercase text-amber-600 dark:text-amber-300">
                      {rec.sourceType} · PENDING
                    </span>
                  </div>
                  <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                    {rec.extraction.direction1.departureLocation || '?'} ➔{' '}
                    {rec.extraction.direction1.destinationLocation || '?'}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-[#8FA899] truncate">
                    {rec.sourceName} · {new Date(rec.extractedAt).toLocaleString()}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleLoadPendingIntoPreview([rec])}
                    className="px-2.5 py-1.5 rounded-lg bg-emerald-600 dark:bg-[#00E676] text-white dark:text-[#04140A] text-[11px] font-extrabold"
                  >
                    Merge Preview
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRejectPendingRecord(rec.id)}
                    title="Reject Pending Record"
                    className="p-1.5 rounded-lg bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* LIVE DUPLICATE CHECK WARNING BANNER (Single-Route Manual Editor) */}
      {duplicateWarnings.length > 0 && (
        <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/35 border-2 border-amber-400 dark:border-amber-600/70 space-y-2">
          <div className="flex items-center gap-2 text-amber-900 dark:text-amber-300 text-xs font-extrabold">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>
              Duplicate Check Alert: {duplicateWarnings.length} matching route
              {duplicateWarnings.length > 1 ? 's' : ''} already exist in database
            </span>
          </div>
          <div className="space-y-1.5">
            {duplicateWarnings.map((w) => (
              <div
                key={w.route.id}
                className="p-2.5 rounded-xl bg-white/80 dark:bg-[#0B110E] border border-amber-200 dark:border-amber-800/60 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div>
                  <span className="font-mono font-extrabold text-emerald-700 dark:text-[#00E676]">
                    #{w.route.recordNumber} · Route {w.route.routeNumber}
                  </span>{' '}
                  <span className="font-bold text-slate-900 dark:text-white">
                    ({w.route.busName || w.route.operatorName})
                  </span>{' '}
                  <span className="text-slate-600 dark:text-[#8FA899]">
                    — {w.route.originEn} ➔ {w.route.destinationEn}
                  </span>
                  <div className="text-[11px] text-amber-800 dark:text-amber-300 mt-0.5">
                    {w.reason}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleLoadRouteForEdit(w.route)}
                  className="px-2.5 py-1 rounded-lg bg-amber-100 dark:bg-amber-500/20 text-amber-900 dark:text-amber-200 text-[11px] font-bold hover:bg-amber-200 transition-colors"
                >
                  Load Existing to Edit
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* STEP 2: ADMIN REVIEW & EDIT FORM (BUS, FARE, ROADS, CATEGORIZED CONTACTS, SOURCE) */}
      <div
        ref={singleFormRef}
        className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#0B110E] border border-slate-200 dark:border-[#1B2B21] shadow-sm space-y-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-[#1B2B21]">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-[#F2F7F4] flex items-center gap-2">
              <Bus className="w-4 h-4 text-emerald-600 dark:text-[#00E676]" />
              <span>
                {language === 'si'
                  ? '2. බස් රථ, ගාස්තු හා මූලික තොරතුරු (සංස්කරණය කරන්න)'
                  : '2. Bus, Fare, Roads & Contact Information (Manual / Single-Route Edit)'}
              </span>
            </h3>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <label className="font-bold text-slate-500 dark:text-[#8FA899]">Record #</label>
            <input
              type="text"
              value={form.recordNumber}
              onChange={(e) => setForm((p) => ({ ...p, recordNumber: e.target.value }))}
              className="w-20 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-[#1E3126] bg-slate-50 dark:bg-[#111A15] text-slate-900 dark:text-[#00E676] font-mono font-bold text-center outline-none"
            />
          </div>
        </div>

        {/* Row 1: Bus Name, Depot / Operator, Operator Type, Route Number */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-[#C5D8CD] mb-1">
              Bus / Company Name
            </label>
            <input
              type="text"
              value={form.busName}
              onChange={(e) => setForm((p) => ({ ...p, busName: e.target.value }))}
              placeholder="e.g. Super Line Travels"
              className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-[#1E3126] bg-slate-50 dark:bg-[#111A15] text-slate-900 dark:text-white text-xs outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-[#C5D8CD] mb-1">
              Depot / Operator Name
            </label>
            <input
              type="text"
              value={form.depotOrOperatorName}
              onChange={(e) => setForm((p) => ({ ...p, depotOrOperatorName: e.target.value }))}
              placeholder="e.g. Jaffna SLTB Depot / NCG"
              className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-[#1E3126] bg-slate-50 dark:bg-[#111A15] text-slate-900 dark:text-white text-xs outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-[#C5D8CD] mb-1">
              Operator Type
            </label>
            <div className="grid grid-cols-2 gap-1.5 h-10 p-1 rounded-xl bg-slate-100 dark:bg-[#111A15] border border-slate-200 dark:border-[#1E3126]">
              {(['Private', 'SLTB'] as OperatorType[]).map((opType) => (
                <button
                  key={opType}
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, operatorType: opType }))}
                  className={`rounded-lg text-xs font-bold transition-colors ${
                    form.operatorType === opType
                      ? 'bg-emerald-600 dark:bg-[#00E676] text-white dark:text-[#04140A]'
                      : 'text-slate-600 dark:text-[#8FA899]'
                  }`}
                >
                  {opType}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-[#C5D8CD] mb-1">
              Route Number <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={form.routeNumber}
              onChange={(e) => setForm((p) => ({ ...p, routeNumber: e.target.value }))}
              placeholder="e.g. 87 / 32-4 / EX-01"
              className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-[#1E3126] bg-slate-50 dark:bg-[#111A15] text-slate-900 dark:text-[#00E676] font-mono font-bold text-xs outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
        </div>

        {/* Row 2: Category, Service Type EN/SI, Operating Pattern */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-[#C5D8CD] mb-1">
              Bus Service Type Category
            </label>
            <select
              value={form.category}
              onChange={(e) => setForm((p) => ({ ...p, category: e.target.value as ServiceCategory }))}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-[#1E3126] bg-slate-50 dark:bg-[#111A15] text-slate-900 dark:text-white text-xs font-semibold outline-none focus:ring-2 focus:ring-emerald-500"
            >
              {SERVICE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-[#C5D8CD] mb-1">
              Service Description (English)
            </label>
            <input
              type="text"
              value={form.serviceTypeEn}
              onChange={(e) => setForm((p) => ({ ...p, serviceTypeEn: e.target.value }))}
              placeholder="e.g. Luxury A/C Night Express"
              className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-[#1E3126] bg-slate-50 dark:bg-[#111A15] text-slate-900 dark:text-white text-xs outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-[#C5D8CD] mb-1">
              Service Description (සිංහල)
            </label>
            <input
              type="text"
              value={form.serviceTypeSi}
              onChange={(e) => setForm((p) => ({ ...p, serviceTypeSi: e.target.value }))}
              placeholder="e.g. සුඛෝපභෝගී වායුසමනය කළ"
              className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-[#1E3126] bg-slate-50 dark:bg-[#111A15] text-slate-900 dark:text-white text-xs outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-[#C5D8CD] mb-1">
              Operating Pattern / Service Notes
            </label>
            <input
              type="text"
              value={form.operatingPattern}
              onChange={(e) => setForm((p) => ({ ...p, operatingPattern: e.target.value }))}
              placeholder="e.g. Daily / Limited Stops / Highway"
              className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-[#1E3126] bg-slate-50 dark:bg-[#111A15] text-slate-900 dark:text-white text-xs outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
        </div>

        {/* Row 3: Bus Fare, Max Approved Fare, Distance KM, Travel Duration */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-[#C5D8CD] mb-1">
              Bus Fare (LKR)
            </label>
            <input
              type="number"
              min="0"
              step="any"
              value={form.fareLkr}
              onChange={(e) => setForm((p) => ({ ...p, fareLkr: e.target.value }))}
              placeholder="Leave blank if not in document"
              className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-[#1E3126] bg-slate-50 dark:bg-[#111A15] text-slate-900 dark:text-[#00E676] font-mono font-bold text-xs outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-[#C5D8CD] mb-1">
              Maximum Approved Fare (LKR)
            </label>
            <input
              type="number"
              min="0"
              step="any"
              value={form.maxApprovedFareLkr}
              onChange={(e) => setForm((p) => ({ ...p, maxApprovedFareLkr: e.target.value }))}
              placeholder="Leave blank if not specified"
              className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-[#1E3126] bg-slate-50 dark:bg-[#111A15] text-slate-900 dark:text-white font-mono text-xs outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-[#C5D8CD] mb-1">
              Distance (KM)
            </label>
            <input
              type="number"
              min="0"
              step="any"
              value={form.distanceKm}
              onChange={(e) => setForm((p) => ({ ...p, distanceKm: e.target.value }))}
              placeholder="e.g. 398"
              className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-[#1E3126] bg-slate-50 dark:bg-[#111A15] text-slate-900 dark:text-white font-mono text-xs outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-[#C5D8CD] mb-1">
              Estimated Travel Duration
            </label>
            <input
              type="text"
              value={form.travelTimeText}
              onChange={(e) => setForm((p) => ({ ...p, travelTimeText: e.target.value }))}
              placeholder="e.g. 7h 30m or පැය 7 විනාඩි 30"
              className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-[#1E3126] bg-slate-50 dark:bg-[#111A15] text-slate-900 dark:text-white text-xs outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
        </div>

        {/* Row 4: General Contacts, Roads & Highways, Additional Info, Internal Source */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-[#C5D8CD] mb-1 flex items-center gap-1">
              <Phone className="w-3.5 h-3.5 text-emerald-600 dark:text-[#00E676]" />
              <span>General Contact Numbers</span>
            </label>
            <input
              type="text"
              value={form.contactNumbers}
              onChange={(e) => setForm((p) => ({ ...p, contactNumbers: e.target.value }))}
              placeholder="e.g. 077 123 4567 / 011 234 5678"
              className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-[#1E3126] bg-slate-50 dark:bg-[#111A15] text-slate-900 dark:text-white font-mono text-xs outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-[#C5D8CD] mb-1 flex items-center gap-1">
              <RouteIcon className="w-3.5 h-3.5 text-emerald-600 dark:text-[#00E676]" />
              <span>Roads & Highways Used</span>
            </label>
            <input
              type="text"
              value={form.roadsUsedText || ''}
              onChange={(e) => setForm((p) => ({ ...p, roadsUsedText: e.target.value }))}
              placeholder="e.g. A1 Highway, Southern Expressway (E01)"
              className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-[#1E3126] bg-slate-50 dark:bg-[#111A15] text-slate-900 dark:text-white text-xs outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-[#C5D8CD] mb-1">
              Additional Information (Passenger Notes)
            </label>
            <input
              type="text"
              value={form.additionalInfo}
              onChange={(e) => setForm((p) => ({ ...p, additionalInfo: e.target.value }))}
              placeholder="Seat booking, highway exit, limited stops..."
              className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-[#1E3126] bg-slate-50 dark:bg-[#111A15] text-slate-900 dark:text-white text-xs outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-[#C5D8CD] mb-1 flex items-center gap-1">
              <FileText className="w-3.5 h-3.5 text-slate-400" />
              <span>Source Reference (Internal Only)</span>
            </label>
            <input
              type="text"
              value={form.sourceReference}
              onChange={(e) => setForm((p) => ({ ...p, sourceReference: e.target.value }))}
              placeholder="Never shown to public"
              className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-[#1E3126] bg-slate-50 dark:bg-[#111A15] text-slate-900 dark:text-white text-xs outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
        </div>

        {/* Categorized Contact Numbers */}
        <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#111A15] border border-slate-200 dark:border-[#1E3126] space-y-2.5">
          <div className="text-xs font-bold text-slate-800 dark:text-[#F2F7F4] flex items-center gap-1.5">
            <Phone className="w-3.5 h-3.5 text-emerald-600 dark:text-[#00E676]" />
            <span>Categorized Contact Numbers (Optional — comma-separated)</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {(
              [
                { key: 'driver', label: 'Driver Number(s)' },
                { key: 'conductor', label: 'Conductor Number(s)' },
                { key: 'owner', label: 'Owner Number(s)' },
                { key: 'depot', label: 'Depot / Stand' },
                { key: 'other', label: 'Other Inquiries' }
              ] as const
            ).map(({ key, label }) => (
              <div key={key}>
                <label className="block text-[10px] font-bold text-slate-500 dark:text-[#8FA899] mb-1">
                  {label}
                </label>
                <input
                  type="text"
                  value={(form.contactDetails?.[key] || []).join(', ')}
                  onChange={(e) => updateCategorizedContact(key, e.target.value)}
                  placeholder="07x xxx xxxx"
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-[#1E3126] bg-white dark:bg-[#0B110E] font-mono text-xs outline-none focus:ring-2 focus:ring-[#00E676]"
                />
              </div>
            ))}
          </div>
        </div>

        {/* Section Fares Sub-editor */}
        <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#111A15] border border-slate-200 dark:border-[#1E3126] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-bold text-slate-800 dark:text-[#F2F7F4] flex items-center gap-1.5">
              <DollarSign className="w-3.5 h-3.5 text-emerald-600 dark:text-[#00E676]" />
              <span>Section Fares (Optional — only if listed in document)</span>
            </div>
            <button
              type="button"
              onClick={addSectionFare}
              className="px-2.5 py-1 rounded-lg bg-emerald-600/10 dark:bg-[#00E676]/15 text-emerald-700 dark:text-[#00E676] text-[11px] font-bold flex items-center gap-1 hover:bg-emerald-600/20"
            >
              <Plus className="w-3 h-3" />
              <span>Add Section Fare</span>
            </button>
          </div>

          {form.sectionFares.length === 0 ? (
            <div className="text-[11px] text-slate-500 dark:text-[#8FA899]">
              No section fares recorded.
            </div>
          ) : (
            <div className="space-y-2">
              {form.sectionFares.map((sf, idx) => (
                <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                  <input
                    type="text"
                    list="sri-lanka-towns-list"
                    value={sf.fromStop}
                    onChange={(e) => updateSectionFare(idx, { fromStop: e.target.value })}
                    placeholder="From Stop"
                    className="sm:col-span-4 h-9 px-2.5 rounded-lg border border-slate-200 dark:border-[#1E3126] bg-white dark:bg-[#0B110E] text-xs"
                  />
                  <input
                    type="text"
                    list="sri-lanka-towns-list"
                    value={sf.toStop}
                    onChange={(e) => updateSectionFare(idx, { toStop: e.target.value })}
                    placeholder="To Stop"
                    className="sm:col-span-4 h-9 px-2.5 rounded-lg border border-slate-200 dark:border-[#1E3126] bg-white dark:bg-[#0B110E] text-xs"
                  />
                  <input
                    type="number"
                    min="0"
                    value={sf.fareLkr || ''}
                    onChange={(e) =>
                      updateSectionFare(idx, { fareLkr: parseFloat(e.target.value) || 0 })
                    }
                    placeholder="LKR"
                    className="sm:col-span-3 h-9 px-2.5 rounded-lg border border-slate-200 dark:border-[#1E3126] bg-white dark:bg-[#0B110E] font-mono text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => removeSectionFare(idx)}
                    className="sm:col-span-1 h-9 flex items-center justify-center rounded-lg bg-red-50 dark:bg-red-950/30 text-red-600 dark:text-red-400"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* STEP 3: TWO-DIRECTION SCHEDULE & STRICT TIME FILTERING EDITOR */}
      <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#0B110E] border border-slate-200 dark:border-[#1B2B21] shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-[#1B2B21]">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-[#F2F7F4] flex items-center gap-2">
              <Clock className="w-4 h-4 text-emerald-600 dark:text-[#00E676]" />
              <span>
                {language === 'si'
                  ? '3. ද්වි-දිශා කාලසටහන හා දැඩි වේලා පෙරහන'
                  : '3. Two-Direction Schedules & Strict Time Filtering'}
              </span>
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-[#8FA899] mt-0.5">
              Strictly separates <strong>Starting Departure</strong>,{' '}
              <strong>Intermediate Stop</strong>, and <strong>Destination Arrival</strong> (leave
              arrival blank unless explicitly specified in document).
            </p>
          </div>

          <button
            type="button"
            onClick={mirrorDirection1StopsWithoutTimes}
            className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-[#111A15] hover:bg-emerald-50 dark:hover:bg-[#17251D] border border-slate-200 dark:border-[#1E3126] text-slate-700 dark:text-[#00E676] text-xs font-bold flex items-center gap-1.5 shrink-0"
          >
            <ArrowLeftRight className="w-3.5 h-3.5" />
            <span>Mirror Dir 1 Stops to Dir 2 (Times Blank)</span>
          </button>
        </div>

        {/* Direction Switcher Tabs */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveDirTab('dir1')}
            className={`px-4 py-2 rounded-xl text-xs font-extrabold border transition-colors ${
              activeDirTab === 'dir1'
                ? 'bg-emerald-600 dark:bg-[#00E676] text-white dark:text-[#04140A] border-transparent'
                : 'bg-slate-50 dark:bg-[#111A15] text-slate-600 dark:text-[#8FA899] border-slate-200 dark:border-[#1E3126]'
            }`}
          >
            Direction 1 (Outbound): {form.direction1.departureLocation || 'Start'} ➔{' '}
            {form.direction1.destinationLocation || 'End'}
          </button>

          <button
            type="button"
            onClick={() => {
              if (!form.direction2.enabled) {
                updateDirection('direction2', { enabled: true });
              }
              setActiveDirTab('dir2');
            }}
            className={`px-4 py-2 rounded-xl text-xs font-extrabold border transition-colors flex items-center gap-2 ${
              activeDirTab === 'dir2'
                ? 'bg-emerald-600 dark:bg-[#00E676] text-white dark:text-[#04140A] border-transparent'
                : 'bg-slate-50 dark:bg-[#111A15] text-slate-600 dark:text-[#8FA899] border-slate-200 dark:border-[#1E3126]'
            }`}
          >
            <span>
              Direction 2 (Return):{' '}
              {form.direction2.enabled
                ? `${form.direction2.departureLocation || 'Start'} ➔ ${form.direction2.destinationLocation || 'End'}`
                : 'Disabled (Click to Add Return Schedule)'}
            </span>
          </button>

          {activeDirTab === 'dir2' && (
            <label className="ml-auto inline-flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-[#C5D8CD] cursor-pointer">
              <input
                type="checkbox"
                checked={form.direction2.enabled}
                onChange={(e) => updateDirection('direction2', { enabled: e.target.checked })}
                className="accent-emerald-600 w-4 h-4"
              />
              <span>Enable Direction 2 Schedule</span>
            </label>
          )}
        </div>

        {/* Direction Editor Panel */}
        {activeDirTab === 'dir2' && !form.direction2.enabled ? (
          <div className="p-6 rounded-xl bg-slate-50 dark:bg-[#111A15] border border-slate-200 dark:border-[#1E3126] text-center space-y-2">
            <p className="text-xs text-slate-600 dark:text-[#8FA899]">
              Direction 2 (Return / Reverse) is currently disabled. Only Direction 1 will be saved
              unless enabled.
            </p>
            <button
              type="button"
              onClick={() => updateDirection('direction2', { enabled: true })}
              className="px-4 py-2 rounded-xl bg-emerald-600 dark:bg-[#00E676] text-white dark:text-[#04140A] text-xs font-extrabold"
            >
              Enable Return Journey (Direction 2)
            </button>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Starting Location + Starting Departure Time */}
            <div className="p-4 rounded-xl bg-emerald-50/60 dark:bg-[#00E676]/8 border border-emerald-200 dark:border-[#00E676]/30 grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
              <div className="md:col-span-5">
                <label className="block text-xs font-extrabold text-emerald-800 dark:text-[#00E676] mb-1">
                  Starting Location <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  list="sri-lanka-towns-list"
                  value={activeDir.departureLocation}
                  onChange={(e) =>
                    updateDirection(currentDirKey, { departureLocation: e.target.value })
                  }
                  placeholder="e.g. Colombo"
                  className="w-full h-10 px-3 rounded-xl border border-emerald-300 dark:border-[#00E676]/40 bg-white dark:bg-[#0B110E] text-slate-900 dark:text-white text-xs font-bold outline-none"
                />
              </div>

              <div className="md:col-span-4">
                <label className="block text-xs font-extrabold text-emerald-800 dark:text-[#00E676] mb-1">
                  Starting Departure Time{' '}
                  <span className="px-1.5 py-0.5 rounded bg-emerald-600 dark:bg-[#00E676] text-white dark:text-[#04140A] text-[9px] ml-1">
                    DEPARTURE
                  </span>
                </label>
                <input
                  type="text"
                  value={activeDir.departureTime}
                  onChange={(e) =>
                    updateDirection(currentDirKey, { departureTime: e.target.value })
                  }
                  placeholder="e.g. 10:30 PM or 06:00 AM / 08:30 AM"
                  className="w-full h-10 px-3 rounded-xl border border-emerald-300 dark:border-[#00E676]/40 bg-white dark:bg-[#0B110E] text-slate-900 dark:text-[#00E676] font-mono font-bold text-xs outline-none"
                />
              </div>

              <div className="md:col-span-3">
                <label className="block text-xs font-bold text-slate-600 dark:text-[#8FA899] mb-1">
                  Operating Days
                </label>
                <input
                  type="text"
                  value={activeDir.operatingDays}
                  onChange={(e) =>
                    updateDirection(currentDirKey, { operatingDays: e.target.value })
                  }
                  placeholder="e.g. Daily"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-[#1E3126] bg-white dark:bg-[#0B110E] text-slate-900 dark:text-white text-xs outline-none"
                />
              </div>
            </div>

            {/* Intermediate Stops Ordered Editor */}
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#111A15] border border-slate-200 dark:border-[#1E3126] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-extrabold text-slate-800 dark:text-[#F2F7F4] flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-emerald-600 dark:text-[#00E676]" />
                  <span>
                    Intermediate Stops & Stop Times ({activeDir.intermediateStops.length})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => addIntermediateStop(currentDirKey)}
                  className="px-3 py-1.5 rounded-xl bg-emerald-600 dark:bg-[#00E676] text-white dark:text-[#04140A] text-xs font-extrabold flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Intermediate Stop</span>
                </button>
              </div>

              {activeDir.intermediateStops.length === 0 ? (
                <div className="text-xs text-slate-500 dark:text-[#8FA899] py-3 text-center">
                  No intermediate stops added for this direction yet.
                </div>
              ) : (
                <div className="space-y-2">
                  {activeDir.intermediateStops.map((stop, idx) => (
                    <div
                      key={stop.id}
                      className="p-2.5 rounded-xl bg-white dark:bg-[#0B110E] border border-slate-200 dark:border-[#1E3126] grid grid-cols-1 sm:grid-cols-12 gap-2 items-center"
                    >
                      <div className="sm:col-span-1 flex items-center gap-1">
                        <span className="font-mono text-xs font-bold text-emerald-600 dark:text-[#00E676] w-5">
                          #{idx + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() => moveIntermediateStop(currentDirKey, idx, -1)}
                          disabled={idx === 0}
                          title="Move Up"
                          className="p-1 rounded bg-slate-100 dark:bg-[#111A15] disabled:opacity-30"
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveIntermediateStop(currentDirKey, idx, 1)}
                          disabled={idx === activeDir.intermediateStops.length - 1}
                          title="Move Down"
                          className="p-1 rounded bg-slate-100 dark:bg-[#111A15] disabled:opacity-30"
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                      </div>

                      <div className="sm:col-span-5">
                        <input
                          type="text"
                          list="sri-lanka-towns-list"
                          value={stop.stopName}
                          onChange={(e) =>
                            updateIntermediateStop(currentDirKey, stop.id, {
                              stopName: e.target.value
                            })
                          }
                          placeholder="Intermediate Stop Town (e.g. Puttalam)"
                          className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-[#1E3126] bg-slate-50 dark:bg-[#111A15] text-xs font-semibold outline-none"
                        />
                      </div>

                      <div className="sm:col-span-3">
                        <input
                          type="text"
                          value={stop.stopTime}
                          onChange={(e) =>
                            updateIntermediateStop(currentDirKey, stop.id, {
                              stopTime: e.target.value,
                              timeType: e.target.value.trim() ? 'INTERMEDIATE' : 'UNSPECIFIED'
                            })
                          }
                          placeholder="Time (blank if unknown)"
                          className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-[#1E3126] bg-slate-50 dark:bg-[#111A15] font-mono text-xs outline-none"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <select
                          value={stop.timeType}
                          onChange={(e) =>
                            updateIntermediateStop(currentDirKey, stop.id, {
                              timeType: e.target.value as StopTimeType
                            })
                          }
                          className="w-full h-9 px-2 rounded-lg border border-slate-200 dark:border-[#1E3126] bg-slate-50 dark:bg-[#111A15] text-[11px] font-bold outline-none"
                        >
                          <option value="INTERMEDIATE">INTERMEDIATE</option>
                          <option value="UNSPECIFIED">UNSPECIFIED</option>
                        </select>
                      </div>

                      <div className="sm:col-span-1 flex justify-end">
                        <button
                          type="button"
                          onClick={() => removeIntermediateStop(currentDirKey, stop.id)}
                          title="Delete Stop"
                          className="p-2 rounded-lg bg-red-50 dark:bg-red-950/30 text-red-600 dark:text-red-400 hover:bg-red-100"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Destination + Explicit Arrival Time */}
            <div className="p-4 rounded-xl bg-rose-50/50 dark:bg-rose-950/15 border border-rose-200 dark:border-rose-900/40 grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
              <div className="md:col-span-5">
                <label className="block text-xs font-extrabold text-rose-700 dark:text-rose-300 mb-1">
                  Destination Location <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  list="sri-lanka-towns-list"
                  value={activeDir.destinationLocation}
                  onChange={(e) =>
                    updateDirection(currentDirKey, { destinationLocation: e.target.value })
                  }
                  placeholder="e.g. Jaffna"
                  className="w-full h-10 px-3 rounded-xl border border-rose-300 dark:border-rose-800/50 bg-white dark:bg-[#0B110E] text-slate-900 dark:text-white text-xs font-bold outline-none"
                />
              </div>

              <div className="md:col-span-5">
                <label className="block text-xs font-extrabold text-rose-700 dark:text-rose-300 mb-1">
                  Destination Arrival Time{' '}
                  <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[9px] ml-1">
                    ARRIVAL ONLY
                  </span>
                </label>
                <input
                  type="text"
                  value={activeDir.arrivalTime}
                  onChange={(e) => updateDirection(currentDirKey, { arrivalTime: e.target.value })}
                  placeholder="Leave EMPTY unless explicitly marked as arrival time"
                  className="w-full h-10 px-3 rounded-xl border border-rose-300 dark:border-rose-800/50 bg-white dark:bg-[#0B110E] text-slate-900 dark:text-rose-300 font-mono font-bold text-xs outline-none"
                />
              </div>

              <div className="md:col-span-2">
                <button
                  type="button"
                  onClick={() => updateDirection(currentDirKey, { arrivalTime: '' })}
                  className="w-full h-10 px-3 rounded-xl bg-white dark:bg-[#111A15] border border-rose-200 dark:border-rose-900/50 text-rose-600 dark:text-rose-300 text-xs font-bold hover:bg-rose-50"
                >
                  Clear Arrival
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Form Validation Error */}
      {formError && (
        <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-xs font-bold flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{formError}</span>
        </div>
      )}

      {/* Duplicate Confirmation Gate Modal / Inline Box */}
      {pendingDuplicateConfirm && pendingDuplicateConfirm.length > 0 && (
        <div className="p-5 rounded-2xl bg-amber-50 dark:bg-[#1B1508] border-2 border-amber-500 space-y-3">
          <div className="text-sm font-extrabold text-amber-900 dark:text-amber-300 flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 shrink-0" />
            <span>Duplicate Route Detected — Choose How to Proceed</span>
          </div>
          <p className="text-xs text-amber-800 dark:text-amber-200">
            This record matches existing route{' '}
            <strong>
              #{pendingDuplicateConfirm[0].route.recordNumber} (Route{' '}
              {pendingDuplicateConfirm[0].route.routeNumber} ·{' '}
              {pendingDuplicateConfirm[0].route.originEn} ➔{' '}
              {pendingDuplicateConfirm[0].route.destinationEn})
            </strong>
            . To protect existing data, nothing is overwritten automatically.
          </p>
          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => executeSave(pendingDuplicateConfirm[0].route.id)}
              className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold"
            >
              Update Matched Route (#{pendingDuplicateConfirm[0].route.recordNumber})
            </button>
            <button
              type="button"
              onClick={() => executeSave()}
              className="px-4 py-2 rounded-xl bg-emerald-600 dark:bg-[#00E676] text-white dark:text-[#04140A] text-xs font-extrabold"
            >
              Save Anyway as New Route (#{form.recordNumber})
            </button>
            <button
              type="button"
              onClick={() => setPendingDuplicateConfirm(null)}
              className="px-4 py-2 rounded-xl bg-white dark:bg-[#111A15] border border-slate-300 dark:border-[#1E3126] text-slate-700 dark:text-[#C5D8CD] text-xs font-bold"
            >
              Cancel & Review
            </button>
          </div>
        </div>
      )}

      {/* STEP 4: EXPLICIT ADMIN ACTION BAR */}
      <div className="p-5 rounded-2xl bg-white dark:bg-[#0B110E] border border-slate-200 dark:border-[#1B2B21] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="text-xs text-slate-500 dark:text-[#8FA899] flex items-center gap-2">
          <Info className="w-4 h-4 text-emerald-600 dark:text-[#00E676] shrink-0" />
          <span>
            Saving updates verified routes, stops, timetables & documents and publishes directly to
            Passenger Search.
          </span>
        </div>

        <div className="flex items-center gap-3 shrink-0 justify-end">
          <button
            type="button"
            onClick={() => handleResetForm(false)}
            className="px-4 py-2.5 rounded-xl bg-red-50 dark:bg-red-950/35 border border-red-200 dark:border-red-800/60 text-red-600 dark:text-red-300 text-xs font-extrabold flex items-center gap-1.5 hover:bg-red-100 transition-colors"
          >
            <XCircle className="w-4 h-4" />
            <span>Reject / Clear</span>
          </button>

          <button
            type="button"
            onClick={handleConfirmAndSaveClick}
            className="px-5 py-2.5 rounded-xl bg-emerald-600 dark:bg-[#00E676] hover:bg-emerald-700 dark:hover:bg-[#33EB91] text-white dark:text-[#04140A] text-xs font-extrabold flex items-center gap-2 shadow-lg shadow-emerald-600/20 dark:shadow-[#00E676]/20 transition-all"
          >
            <Save className="w-4 h-4" />
            <span>CONFIRM & SAVE</span>
          </button>
        </div>
      </div>

      {/* SAVED STRUCTURED TABLES & DOCUMENTS REGISTRY */}
      <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#0B110E] border border-slate-200 dark:border-[#1B2B21] shadow-sm space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-[#F2F7F4]">
              Saved Schedules & Uploaded Documents Registry
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-[#8FA899]">
              Structured <span className="font-mono">ROUTE_SCHEDULES ({savedSchedules.length})</span>{' '}
              and <span className="font-mono">DOCUMENTS ({savedDocuments.length})</span> stored in
              database (Admin-only view).
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowSavedRegistry((v) => !v)}
            className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-[#111A15] text-xs font-bold text-slate-700 dark:text-[#C5D8CD]"
          >
            {showSavedRegistry ? 'Collapse' : 'Expand'}
          </button>
        </div>

        {showSavedRegistry && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Uploaded Documents */}
            <div className="rounded-xl border border-slate-200 dark:border-[#1E3126] p-3.5 space-y-2">
              <div className="text-xs font-bold text-slate-800 dark:text-[#F2F7F4]">
                Uploaded Documents ({savedDocuments.length})
              </div>
              {savedDocuments.length === 0 ? (
                <div className="text-xs text-slate-500 dark:text-[#8FA899] py-4 text-center">
                  No uploaded documents saved via Smart Bus Data Entry yet.
                </div>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  {savedDocuments.map((doc) => {
                    const linkedRoute = databaseState.routes.find((r) => r.id === doc.route_id);
                    return (
                      <div
                        key={doc.id}
                        className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#111A15] border border-slate-200 dark:border-[#1E3126] flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-slate-900 dark:text-white truncate">
                            {doc.file_name}
                          </div>
                          <div className="text-[10px] text-slate-500 dark:text-[#8FA899] font-mono">
                            {linkedRoute
                              ? `Route ${linkedRoute.routeNumber} (#${linkedRoute.recordNumber})`
                              : doc.route_id}{' '}
                            · {new Date(doc.upload_date).toLocaleDateString()}
                          </div>
                        </div>
                        {linkedRoute && (
                          <button
                            type="button"
                            onClick={() => handleLoadRouteForEdit(linkedRoute)}
                            className="px-2.5 py-1 rounded-lg bg-emerald-600/10 dark:bg-[#00E676]/15 text-emerald-700 dark:text-[#00E676] text-[11px] font-bold shrink-0 flex items-center gap-1"
                          >
                            <Edit2 className="w-3 h-3" />
                            <span>Edit</span>
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Saved Two-Direction Schedules */}
            <div className="rounded-xl border border-slate-200 dark:border-[#1E3126] p-3.5 space-y-2">
              <div className="text-xs font-bold text-slate-800 dark:text-[#F2F7F4]">
                Structured Two-Direction Schedules ({savedSchedules.length})
              </div>
              {savedSchedules.length === 0 ? (
                <div className="text-xs text-slate-500 dark:text-[#8FA899] py-4 text-center">
                  Structured Smart Entry schedules will appear here after confirmation.
                </div>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  {savedSchedules.map((sc) => {
                    const linkedRoute = databaseState.routes.find((r) => r.id === sc.route_id);
                    return (
                      <div
                        key={sc.id}
                        className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#111A15] border border-slate-200 dark:border-[#1E3126] text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-emerald-700 dark:text-[#00E676]">
                            {linkedRoute ? `Route ${linkedRoute.routeNumber} · ` : ''}
                            {sc.direction_label}
                          </span>
                          <span className="text-[10px] text-slate-500 font-mono">
                            {sc.operating_days || 'Daily'}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-600 dark:text-[#C5D8CD] font-mono">
                          Dep: {sc.departure_time || '—'} · Arr:{' '}
                          {sc.arrival_time || 'Not Specified'}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
