import React, { useState, useMemo } from 'react';
import {
  AppDatabaseState,
  BugReportRecord,
  BusRouteRecord,
  RouteTrafficLightStatus
} from '../types/database';
import {
  Bus,
  MapPin,
  Building2,
  Navigation,
  Plus,
  Search,
  Edit2,
  Trash2,
  Database,
  ArrowRight,
  CheckCircle2,
  ShieldCheck,
  LogOut,
  KeyRound,
  AlertCircle,
  FileText,
  Sparkles,
  Phone,
  FileUp,
  ClipboardPaste,
  Layers,
  Users,
  Radio,
  GitMerge,
  CloudUpload,
  Clock,
  ShieldAlert,
  Wand2,
  Megaphone,
  Bug,
  Image as ImageIcon
} from 'lucide-react';
import { changeAdminPassword } from '../utils/adminAuth';
import { PdfDatabaseAuditPanel } from './PdfDatabaseAuditPanel';
import { SmartBusDataEntry, SmartEntryQuickMode } from './SmartBusDataEntry';
import { DatabaseHealthPanel } from './DatabaseHealthPanel';
import { AiDatabaseFilterFormatter } from './AiDatabaseFilterFormatter';
import { AdvertisementManagementPanel } from './AdvertisementManagementPanel';
import { BugMonitorPanel } from './BugMonitorPanel';
import { FeatureImageManagementPanel } from './FeatureImageManagementPanel';
import { AdvertisementRecord } from '../types/advertisement';
import { FeatureBackgroundRecord } from '../types/featureBackground';
import {
  computeDatabaseHealthReport,
  getNextLbgId,
  getRouteTrafficLightStatus
} from '../utils/databaseHealthEngine';
import { computeBugMonitorStats } from '../utils/bugMonitorEngine';
import { useUserAuth } from '../contexts/UserAuthContext';

interface AdminDashboardProps {
  databaseState: AppDatabaseState;
  advertisements: AdvertisementRecord[];
  featureBackgrounds: FeatureBackgroundRecord[];
  bugReports: BugReportRecord[];
  language: 'si' | 'en';
  onAddRoute: () => void;
  onEditRoute: (route: BusRouteRecord) => void;
  onDeleteRoute: (routeId: string) => void;
  onViewRouteMap: (route: BusRouteRecord) => void;
  onOpenSupabaseSync: () => void;
  onUpdateDatabaseState: (nextState: AppDatabaseState, toastMsg?: string) => void;
  onAdvertisementsChange: (nextAds: AdvertisementRecord[], toastMsg?: string) => void;
  onBackgroundsChange: (
    nextBackgrounds: FeatureBackgroundRecord[],
    toastMsg?: string
  ) => void;
  onBugReportsChange: (nextBugs: BugReportRecord[], toastMsg?: string) => void;
  onLogout: () => void;
}

export function AdminDashboard({
  databaseState,
  advertisements,
  featureBackgrounds,
  bugReports,
  language,
  onAddRoute,
  onEditRoute,
  onDeleteRoute,
  onViewRouteMap,
  onOpenSupabaseSync,
  onUpdateDatabaseState,
  onAdvertisementsChange,
  onBackgroundsChange,
  onBugReportsChange,
  onLogout
}: AdminDashboardProps) {
  const [adminSection, setAdminSection] = useState<
    'routes' | 'bugs' | 'images' | 'ads' | 'health' | 'smartEntry' | 'formatter' | 'pdfAudit'
  >('routes');
  const [smartEntryQuickMode, setSmartEntryQuickMode] = useState<SmartEntryQuickMode>(null);
  const [routeForSmartEdit, setRouteForSmartEdit] = useState<BusRouteRecord | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>('ALL');
  const [selectedOpTypeFilter, setSelectedOpTypeFilter] = useState<string>('ALL');
  const [selectedValidationFilter, setSelectedValidationFilter] = useState<string>('ALL');
  const [selectedTrafficFilter, setSelectedTrafficFilter] = useState<
    'ALL' | RouteTrafficLightStatus
  >('ALL');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [isSyncingFirestore, setIsSyncingFirestore] = useState(false);

  // Change Password Modal state
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);

  const { user, isAdminEmail, liveStats, signInWithGoogle, syncApprovedRouteToFirestore } =
    useUserAuth();

  // Dynamic statistics calculated directly from the database state
  const stats = useMemo(() => {
    const totalRoutes = databaseState.routes.length;
    const totalBuses = databaseState.buses.length;
    const totalStops = databaseState.stops.length;
    const totalOperators = databaseState.operators.length;

    const categoryCounts: Record<string, number> = {
      'Normal Fare': 0,
      'Semi-Luxury': 0,
      'Luxury A/C': 0,
      'Super Luxury': 0,
      'Temporary Service': 0
    };

    let sltbCount = 0;
    let privateCount = 0;
    const uniqueContacts = new Set<string>();

    databaseState.routes.forEach((r) => {
      if (categoryCounts[r.category] !== undefined) {
        categoryCounts[r.category]++;
      }
      if (r.operatorType === 'SLTB') sltbCount++;
      else privateCount++;

      if (r.inquiries && !/දත්ත නොමැත|not provided/i.test(r.inquiries)) {
        r.inquiries
          .split(/[\/,;|\n]+/)
          .map((t) => t.replace(/\D+/g, ''))
          .filter((d) => d.length >= 7)
          .forEach((d) => uniqueContacts.add(d));
      }
      if (r.contactDetails) {
        [
          ...(r.contactDetails.driver || []),
          ...(r.contactDetails.conductor || []),
          ...(r.contactDetails.owner || []),
          ...(r.contactDetails.depot || []),
          ...(r.contactDetails.other || [])
        ]
          .map((t) => t.replace(/\D+/g, ''))
          .filter((d) => d.length >= 7)
          .forEach((d) => uniqueContacts.add(d));
      }
    });

    const totalUploadedDocuments =
      (databaseState.documents?.length || 0) + (databaseState.pdfSources?.length || 0);
    const pendingAiCount = (databaseState.pendingAiRecords || []).filter(
      (p) => p.status === 'PENDING_REVIEW'
    ).length;

    return {
      totalRoutes,
      totalBuses,
      totalStops,
      totalOperators,
      totalContactNumbers: uniqueContacts.size,
      totalUploadedDocuments,
      approvedRecordsCount: totalRoutes,
      pendingAiCount,
      categoryCounts,
      sltbCount,
      privateCount
    };
  }, [databaseState]);

  const healthReport = useMemo(
    () => computeDatabaseHealthReport(databaseState),
    [databaseState]
  );

  const nextLbgId = useMemo(
    () => getNextLbgId(databaseState.routes),
    [databaseState.routes]
  );

  const openSmartEntryMode = (mode: SmartEntryQuickMode) => {
    setSmartEntryQuickMode(mode);
    setAdminSection('smartEntry');
  };

  const handleOpenRouteInSmartEntry = (route: BusRouteRecord) => {
    setRouteForSmartEdit(route);
    setSmartEntryQuickMode('manual');
    setAdminSection('smartEntry');
  };

  const bugStats = useMemo(() => computeBugMonitorStats(bugReports), [bugReports]);

  const trafficCounts = useMemo(() => {
    const counts = { RED: 0, YELLOW: 0, GREEN: 0 };
    for (const r of databaseState.routes) {
      counts[getRouteTrafficLightStatus(r).tier]++;
    }
    return counts;
  }, [databaseState.routes]);

  // Filtered list of routes
  const filteredRoutes = useMemo(() => {
    return databaseState.routes.filter((route) => {
      if (selectedCategoryFilter !== 'ALL' && route.category !== selectedCategoryFilter) {
        return false;
      }
      if (selectedOpTypeFilter !== 'ALL' && route.operatorType !== selectedOpTypeFilter) {
        return false;
      }
      if (
        selectedValidationFilter !== 'ALL' &&
        (route.validationStatus || 'Complete') !== selectedValidationFilter
      ) {
        return false;
      }
      if (
        selectedTrafficFilter !== 'ALL' &&
        getRouteTrafficLightStatus(route).tier !== selectedTrafficFilter
      ) {
        return false;
      }
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase().trim();
        const matchesRouteNo = route.routeNumber.toLowerCase().includes(q);
        const matchesRecordNo = route.recordNumber.toLowerCase().includes(q);
        const matchesLbg = (route.lbgId || '').toLowerCase().includes(q);
        const matchesOp =
          route.operatorName.toLowerCase().includes(q) ||
          (route.busName || '').toLowerCase().includes(q) ||
          (route.depotName || '').toLowerCase().includes(q);
        const matchesOrigin =
          route.originEn.toLowerCase().includes(q) || route.originSi.includes(searchTerm);
        const matchesDest =
          route.destinationEn.toLowerCase().includes(q) || route.destinationSi.includes(searchTerm);
        const matchesIntermediate =
          route.intermediateTownsEn.some((t) => t.toLowerCase().includes(q)) ||
          route.intermediateTownsSi.some((t) => t.includes(searchTerm));

        return (
          matchesRouteNo ||
          matchesRecordNo ||
          matchesLbg ||
          matchesOp ||
          matchesOrigin ||
          matchesDest ||
          matchesIntermediate
        );
      }
      return true;
    });
  }, [
    databaseState.routes,
    searchTerm,
    selectedCategoryFilter,
    selectedOpTypeFilter,
    selectedValidationFilter,
    selectedTrafficFilter
  ]);

  const handleSyncToFirestore = async () => {
    if (!isAdminEmail || isSyncingFirestore) return;
    setIsSyncingFirestore(true);
    try {
      for (const r of databaseState.routes) {
        await syncApprovedRouteToFirestore(r);
      }
    } finally {
      setIsSyncingFirestore(false);
    }
  };

  // Handle password change
  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(null);

    if (!oldPassword || !newPassword) {
      setPasswordError(language === 'si' ? 'සියලු තොරතුරු පුරවන්න.' : 'Please fill in all fields.');
      return;
    }

    try {
      const res = await changeAdminPassword(oldPassword, newPassword);
      if (res.success) {
        setPasswordSuccess(
          language === 'si'
            ? 'මුරපදය සාර්ථකව යාවත්කාලීන විය!'
            : 'Password successfully changed and securely hashed!'
        );
        setOldPassword('');
        setNewPassword('');
        setTimeout(() => setShowPasswordModal(false), 2000);
      } else {
        setPasswordError(
          res.error || (language === 'si' ? 'දෝෂයක් සිදුවිය.' : 'Failed to change password.')
        );
      }
    } catch {
      setPasswordError(language === 'si' ? 'දෝෂයක් සිදුවිය.' : 'An error occurred.');
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Dashboard Top Title & Primary Actions */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-[#1B2B21]">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-[#00E676] flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4" />
              <span>
                {language === 'si' ? 'සත්‍යාපිත පරිපාලන පද්ධතිය' : 'Authenticated Administrator'}
              </span>
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-[#F2F7F4] mt-1">
            {language === 'si'
              ? 'පරිපාලන හා AI දත්ත කළමනාකරණ මධ්‍යස්ථානය'
              : 'AI Database & Route Management'}
          </h1>
          <p className="text-xs text-slate-600 dark:text-[#8FA899] mt-0.5">
            {language === 'si'
              ? 'බස් මාර්ග, AI ලේඛන ආයාත කිරීම, Smart Merge සහ සජීවී පරිශීලක සංඛ්‍යාලේඛන'
              : 'Automated AI ingestion, Smart Merge duplicate shield, live user metrics & route registry'}
          </p>
        </div>

        {/* Global Action Buttons */}
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={() => {
              setShowPasswordModal(true);
              setPasswordError(null);
              setPasswordSuccess(null);
            }}
            className="px-3 py-2 rounded-xl border border-slate-300 dark:border-[#1E3126] bg-white dark:bg-[#111A15] text-slate-700 dark:text-[#C5D8CD] text-xs font-bold flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-[#17251D] transition-colors shadow-2xs"
          >
            <KeyRound className="w-3.5 h-3.5 text-emerald-600 dark:text-[#00E676]" />
            <span>{language === 'si' ? 'මුරපදය වෙනස් කරන්න' : 'Change Password'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenSupabaseSync}
            className="px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-[#111A15] border border-transparent dark:border-[#00E676]/40 hover:bg-slate-800 dark:hover:bg-[#17251D] text-white dark:text-[#00E676] text-xs font-bold flex items-center gap-2 transition-all"
          >
            <Database className="w-4 h-4" />
            <span>{language === 'si' ? 'SQL & JSON Export' : 'SQL & Export'}</span>
          </button>

          <button
            type="button"
            onClick={onAddRoute}
            className="px-4 py-2 rounded-xl bg-emerald-600 dark:bg-[#00E676] hover:bg-emerald-700 dark:hover:bg-[#33EB91] text-white dark:text-[#04140A] text-xs font-extrabold flex items-center gap-2 shadow-md shadow-emerald-600/20 dark:shadow-[#00E676]/20 transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>{language === 'si' ? 'නව මාර්ගයක්' : 'Add Route'}</span>
          </button>

          <button
            type="button"
            onClick={onLogout}
            className="px-3 py-2 rounded-xl bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-800 text-xs font-bold flex items-center gap-1.5 hover:bg-red-100 dark:hover:bg-red-900/60 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{language === 'si' ? 'ඉවත්වන්න' : 'Logout'}</span>
          </button>
        </div>
      </div>

      {/* Quick Action Bar */}
      <div className="p-3.5 rounded-2xl bg-white dark:bg-[#0B110E] border border-slate-200 dark:border-[#1B2B21] flex flex-wrap items-center justify-between gap-3">
        <span className="text-xs font-extrabold text-slate-700 dark:text-[#C5D8CD] uppercase tracking-wider">
          {language === 'si' ? 'ක්ෂණික ක්‍රියාමාර්ග' : 'Quick Actions'}
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onAddRoute}
            className="px-3 py-1.5 rounded-xl bg-emerald-600/10 dark:bg-[#00E676]/12 border border-emerald-500/30 dark:border-[#00E676]/35 text-emerald-700 dark:text-[#00E676] text-xs font-bold flex items-center gap-1.5 hover:bg-[#00E676]/20"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Route</span>
          </button>
          <button
            type="button"
            onClick={() => openSmartEntryMode('upload')}
            className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-[#111A15] border border-slate-200 dark:border-[#1E3126] text-slate-800 dark:text-[#F2F7F4] text-xs font-bold flex items-center gap-1.5 hover:border-[#00E676]"
          >
            <FileUp className="w-3.5 h-3.5 text-emerald-600 dark:text-[#00E676]" />
            <span>Upload PDF</span>
          </button>
          <button
            type="button"
            onClick={() => openSmartEntryMode('upload')}
            className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-[#111A15] border border-slate-200 dark:border-[#1E3126] text-slate-800 dark:text-[#F2F7F4] text-xs font-bold flex items-center gap-1.5 hover:border-[#00E676]"
          >
            <FileText className="w-3.5 h-3.5 text-emerald-600 dark:text-[#00E676]" />
            <span>Upload TXT</span>
          </button>
          <button
            type="button"
            onClick={() => openSmartEntryMode('paste')}
            className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-[#111A15] border border-slate-200 dark:border-[#1E3126] text-slate-800 dark:text-[#F2F7F4] text-xs font-bold flex items-center gap-1.5 hover:border-[#00E676]"
          >
            <ClipboardPaste className="w-3.5 h-3.5 text-emerald-600 dark:text-[#00E676]" />
            <span>Import Text Manually</span>
          </button>
          <button
            type="button"
            onClick={() => setAdminSection('ads')}
            className="px-3 py-1.5 rounded-xl bg-emerald-600/10 dark:bg-[#00E676]/12 border border-emerald-500/35 dark:border-[#00E676]/35 text-emerald-700 dark:text-[#00E676] text-xs font-bold flex items-center gap-1.5 hover:bg-[#00E676]/20"
          >
            <Megaphone className="w-3.5 h-3.5" />
            <span>Advertisement Management ({advertisements.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setAdminSection('formatter')}
            className="px-3 py-1.5 rounded-xl bg-emerald-600/10 dark:bg-[#00E676]/12 border border-emerald-500/35 dark:border-[#00E676]/35 text-emerald-700 dark:text-[#00E676] text-xs font-bold flex items-center gap-1.5 hover:bg-[#00E676]/20"
          >
            <Wand2 className="w-3.5 h-3.5" />
            <span>AI Filter & Formatter</span>
          </button>
          <button
            type="button"
            onClick={() => setAdminSection('health')}
            className="px-3 py-1.5 rounded-xl bg-amber-500/12 border border-amber-500/35 text-amber-700 dark:text-amber-300 text-xs font-bold flex items-center gap-1.5 hover:bg-amber-500/20"
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>
              Health Check ({healthReport.counts.requiringVerification} verify)
            </span>
          </button>
          <button
            type="button"
            onClick={() => setAdminSection('bugs')}
            className="px-3 py-1.5 rounded-xl bg-red-500/12 border border-red-500/35 text-red-700 dark:text-red-300 text-xs font-bold flex items-center gap-1.5 hover:bg-red-500/20"
          >
            <Bug className="w-3.5 h-3.5" />
            <span>Bug Monitor ({bugStats.pendingBugs} pending)</span>
          </button>
          <button
            type="button"
            onClick={() => setAdminSection('images')}
            className="px-3 py-1.5 rounded-xl bg-emerald-600/10 dark:bg-[#00E676]/12 border border-emerald-500/35 dark:border-[#00E676]/35 text-emerald-700 dark:text-[#00E676] text-xs font-bold flex items-center gap-1.5 hover:bg-[#00E676]/20"
          >
            <ImageIcon className="w-3.5 h-3.5" />
            <span>Background Images ({featureBackgrounds.length})</span>
          </button>
          {stats.pendingAiCount > 0 && (
            <button
              type="button"
              onClick={() => openSmartEntryMode('pending')}
              className="px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-700 dark:text-amber-300 text-xs font-extrabold flex items-center gap-1.5"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Pending Review ({stats.pendingAiCount})</span>
            </button>
          )}
        </div>
      </div>

      {/* Admin Section Switcher */}
      <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 dark:bg-[#111A15] border border-transparent dark:border-[#1B2B21] rounded-xl w-fit">
        <button
          type="button"
          onClick={() => setAdminSection('routes')}
          className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-2 transition-colors ${
            adminSection === 'routes'
              ? 'bg-white dark:bg-[#00E676] text-slate-900 dark:text-[#04140A] shadow-2xs'
              : 'text-slate-600 dark:text-[#8FA899] hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Bus className="w-3.5 h-3.5" />
          <span>{language === 'si' ? 'මාර්ග හා දත්ත කළමනාකරණය' : 'Route & Fleet Manager'}</span>
        </button>

        <button
          type="button"
          onClick={() => setAdminSection('health')}
          className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-2 transition-colors ${
            adminSection === 'health'
              ? 'bg-white dark:bg-[#00E676] text-slate-900 dark:text-[#04140A] shadow-2xs'
              : 'text-slate-600 dark:text-[#8FA899] hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>{language === 'si' ? 'දත්ත සෞඛ්‍ය පරීක්ෂාව' : 'Database Health Check'}</span>
          {healthReport.counts.requiringVerification > 0 && (
            <span className="px-1.5 py-0.2 rounded-full bg-orange-500 text-white font-mono text-[10px] font-extrabold">
              {healthReport.counts.requiringVerification}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setAdminSection('smartEntry')}
          className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-2 transition-colors ${
            adminSection === 'smartEntry'
              ? 'bg-white dark:bg-[#00E676] text-slate-900 dark:text-[#04140A] shadow-2xs'
              : 'text-slate-600 dark:text-[#8FA899] hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>
            {language === 'si' ? 'Smart AI ආයාත සහ Merge' : 'Smart AI Import & Merge'}
          </span>
          {stats.pendingAiCount > 0 && (
            <span className="px-1.5 py-0.2 rounded-full bg-amber-500 text-[#04140A] font-mono text-[10px] font-extrabold">
              {stats.pendingAiCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setAdminSection('formatter')}
          className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-2 transition-colors ${
            adminSection === 'formatter'
              ? 'bg-white dark:bg-[#00E676] text-slate-900 dark:text-[#04140A] shadow-2xs'
              : 'text-slate-600 dark:text-[#8FA899] hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Wand2 className="w-3.5 h-3.5" />
          <span>
            {language === 'si' ? 'AI දත්ත පෙරහන & ආකෘතිය' : 'AI Filter & Formatter'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setAdminSection('ads')}
          className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-2 transition-colors ${
            adminSection === 'ads'
              ? 'bg-white dark:bg-[#00E676] text-slate-900 dark:text-[#04140A] shadow-2xs'
              : 'text-slate-600 dark:text-[#8FA899] hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Megaphone className="w-3.5 h-3.5" />
          <span>Advertisement Management</span>
          <span className="px-1.5 py-0.2 rounded-full bg-emerald-600/15 dark:bg-[#00E676]/20 text-emerald-700 dark:text-[#00E676] font-mono text-[10px] font-extrabold">
            {advertisements.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setAdminSection('bugs')}
          className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-2 transition-colors ${
            adminSection === 'bugs'
              ? 'bg-white dark:bg-[#00E676] text-slate-900 dark:text-[#04140A] shadow-2xs'
              : 'text-slate-600 dark:text-[#8FA899] hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Bug className="w-3.5 h-3.5" />
          <span>{language === 'si' ? 'දෝෂ නිරීක්ෂකය' : 'Bug Monitor'}</span>
          {bugStats.pendingBugs > 0 && (
            <span className="px-1.5 py-0.2 rounded-full bg-red-600 text-white font-mono text-[10px] font-extrabold">
              {bugStats.pendingBugs}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setAdminSection('images')}
          className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-2 transition-colors ${
            adminSection === 'images'
              ? 'bg-white dark:bg-[#00E676] text-slate-900 dark:text-[#04140A] shadow-2xs'
              : 'text-slate-600 dark:text-[#8FA899] hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <ImageIcon className="w-3.5 h-3.5" />
          <span>{language === 'si' ? 'පසුබිම් රූප' : 'Image Management'}</span>
          <span className="px-1.5 py-0.2 rounded-full bg-emerald-600/15 dark:bg-[#00E676]/20 text-emerald-700 dark:text-[#00E676] font-mono text-[10px] font-extrabold">
            {featureBackgrounds.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setAdminSection('pdfAudit')}
          className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-2 transition-colors ${
            adminSection === 'pdfAudit'
              ? 'bg-white dark:bg-[#00E676] text-slate-900 dark:text-[#04140A] shadow-2xs'
              : 'text-slate-600 dark:text-[#8FA899] hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          <span>{language === 'si' ? 'PDF මූල දත්ත විගණනය' : 'Source Audit & Reset'}</span>
        </button>
      </div>

      {adminSection === 'bugs' ? (
        <BugMonitorPanel
          databaseState={databaseState}
          bugs={bugReports}
          language={language}
          onBugsChange={onBugReportsChange}
          onEditRoute={onEditRoute}
        />
      ) : adminSection === 'images' ? (
        <FeatureImageManagementPanel
          backgrounds={featureBackgrounds}
          language={language}
          onBackgroundsChange={onBackgroundsChange}
        />
      ) : adminSection === 'ads' ? (
        <AdvertisementManagementPanel
          advertisements={advertisements}
          language={language}
          onAdvertisementsChange={onAdvertisementsChange}
        />
      ) : adminSection === 'health' ? (
        <DatabaseHealthPanel
          databaseState={databaseState}
          language={language}
          onEditRoute={onEditRoute}
          onUpdateTimetable={handleOpenRouteInSmartEntry}
          onViewRouteMap={onViewRouteMap}
          onOpenSection={(sec) => setAdminSection(sec)}
          onOpenSmartImport={() => openSmartEntryMode('upload')}
          onUpdateDatabaseState={onUpdateDatabaseState}
        />
      ) : adminSection === 'smartEntry' ? (
        <SmartBusDataEntry
          databaseState={databaseState}
          language={language}
          initialMode={smartEntryQuickMode}
          routeToLoadForEdit={routeForSmartEdit}
          onRouteLoadedForEdit={() => setRouteForSmartEdit(null)}
          onModeApplied={() => setSmartEntryQuickMode(null)}
          onUpdateDatabaseState={onUpdateDatabaseState}
          onSwitchToRoutes={() => setAdminSection('routes')}
        />
      ) : adminSection === 'formatter' ? (
        <AiDatabaseFilterFormatter
          databaseState={databaseState}
          nextLbgId={nextLbgId}
          language={language}
        />
      ) : adminSection === 'pdfAudit' ? (
        <PdfDatabaseAuditPanel
          databaseState={databaseState}
          language={language}
          onUpdateDatabaseState={onUpdateDatabaseState}
          onAddRoute={onAddRoute}
        />
      ) : (
        <>
          {/* 8 Database Metrics Grid */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-5 rounded-2xl bg-white dark:bg-[#0B110E] border border-slate-200 dark:border-[#1B2B21] shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-[#8FA899]">
                  {language === 'si' ? 'මුළු මාර්ග' : 'Total Routes'}
                </span>
                <div className="w-8 h-8 rounded-lg bg-emerald-600/10 dark:bg-[#00E676]/12 text-emerald-600 dark:text-[#00E676] flex items-center justify-center">
                  <Navigation className="w-4 h-4" />
                </div>
              </div>
              <div className="text-3xl font-extrabold text-slate-900 dark:text-[#F2F7F4] mt-2 font-mono tabular-nums">
                {stats.totalRoutes}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-[#8FA899] mt-1">
                <span className="text-emerald-600 dark:text-[#00E676] font-mono font-semibold">
                  001–{String(stats.totalRoutes).padStart(3, '0')}
                </span>{' '}
                · Next: <span className="font-mono font-semibold">{nextLbgId}</span>
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-white dark:bg-[#0B110E] border border-slate-200 dark:border-[#1B2B21] shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-[#8FA899]">
                  {language === 'si' ? 'මුළු බස් රථ' : 'Registered Fleet'}
                </span>
                <div className="w-8 h-8 rounded-lg bg-emerald-600/10 dark:bg-[#00E676]/12 text-emerald-600 dark:text-[#00E676] flex items-center justify-center">
                  <Bus className="w-4 h-4" />
                </div>
              </div>
              <div className="text-3xl font-extrabold text-slate-900 dark:text-[#F2F7F4] mt-2 font-mono tabular-nums">
                {stats.totalBuses}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-[#8FA899] mt-1">
                {stats.sltbCount} SLTB · {stats.privateCount} Private
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-white dark:bg-[#0B110E] border border-slate-200 dark:border-[#1B2B21] shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-[#8FA899]">
                  {language === 'si' ? 'බස් නැවතුම්' : 'Mapped Bus Stops'}
                </span>
                <div className="w-8 h-8 rounded-lg bg-emerald-600/10 dark:bg-[#00E676]/12 text-emerald-600 dark:text-[#00E676] flex items-center justify-center">
                  <MapPin className="w-4 h-4" />
                </div>
              </div>
              <div className="text-3xl font-extrabold text-slate-900 dark:text-[#F2F7F4] mt-2 font-mono tabular-nums">
                {stats.totalStops}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-[#8FA899] mt-1 flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 dark:text-[#00E676]" />
                <span>Verified Stop Coordinates</span>
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-white dark:bg-[#0B110E] border border-slate-200 dark:border-[#1B2B21] shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-[#8FA899]">
                  {language === 'si' ? 'ධාවකයින්' : 'Bus Operators'}
                </span>
                <div className="w-8 h-8 rounded-lg bg-emerald-600/10 dark:bg-[#00E676]/12 text-emerald-600 dark:text-[#00E676] flex items-center justify-center">
                  <Building2 className="w-4 h-4" />
                </div>
              </div>
              <div className="text-3xl font-extrabold text-slate-900 dark:text-[#F2F7F4] mt-2 font-mono tabular-nums">
                {stats.totalOperators}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-[#8FA899] mt-1">
                SLTB Depots & Private Services
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-white dark:bg-[#0B110E] border border-slate-200 dark:border-[#1B2B21] shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-[#8FA899]">
                  Contact Numbers
                </span>
                <div className="w-8 h-8 rounded-lg bg-emerald-600/10 dark:bg-[#00E676]/12 text-emerald-600 dark:text-[#00E676] flex items-center justify-center">
                  <Phone className="w-4 h-4" />
                </div>
              </div>
              <div className="text-3xl font-extrabold text-slate-900 dark:text-[#F2F7F4] mt-2 font-mono tabular-nums">
                {stats.totalContactNumbers}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-[#8FA899] mt-1">
                Unique Verified Contacts
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-white dark:bg-[#0B110E] border border-slate-200 dark:border-[#1B2B21] shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-[#8FA899]">
                  Uploaded Docs
                </span>
                <div className="w-8 h-8 rounded-lg bg-emerald-600/10 dark:bg-[#00E676]/12 text-emerald-600 dark:text-[#00E676] flex items-center justify-center">
                  <FileText className="w-4 h-4" />
                </div>
              </div>
              <div className="text-3xl font-extrabold text-slate-900 dark:text-[#F2F7F4] mt-2 font-mono tabular-nums">
                {stats.totalUploadedDocuments}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-[#8FA899] mt-1">
                Master & Smart Entry Sources
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-white dark:bg-[#0B110E] border border-slate-200 dark:border-[#1B2B21] shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-[#8FA899]">
                  Approved Records
                </span>
                <div className="w-8 h-8 rounded-lg bg-emerald-600/10 dark:bg-[#00E676]/12 text-emerald-600 dark:text-[#00E676] flex items-center justify-center">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
              </div>
              <div className="text-3xl font-extrabold text-emerald-700 dark:text-[#00E676] mt-2 font-mono tabular-nums">
                {stats.approvedRecordsCount}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-[#8FA899] mt-1">
                Live in Passenger Search
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-white dark:bg-[#0B110E] border border-slate-200 dark:border-[#1B2B21] shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-[#8FA899]">
                  Pending AI Records
                </span>
                <div className="w-8 h-8 rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-300 flex items-center justify-center">
                  <Layers className="w-4 h-4" />
                </div>
              </div>
              <div className="text-3xl font-extrabold text-amber-600 dark:text-amber-300 mt-2 font-mono tabular-nums">
                {stats.pendingAiCount}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-[#8FA899] mt-1">
                Awaiting Admin Merge Review
              </div>
            </div>
          </div>

          {/* Real-Time User Registration Statistics (Firebase Firestore) */}
          <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#0B110E] border border-slate-200 dark:border-[#1B2B21] shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-emerald-600 dark:text-[#00E676]" />
                  <h3 className="text-sm font-extrabold text-slate-900 dark:text-[#F2F7F4]">
                    {language === 'si'
                      ? 'සජීවී පරිශීලක ලියාපදිංචි සංඛ්‍යාලේඛන'
                      : 'Live User Registration Statistics (Real-Time Firestore)'}
                  </h3>
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      liveStats.isLiveConnected
                        ? 'bg-[#00E676]/15 text-emerald-700 dark:text-[#00E676]'
                        : 'bg-slate-100 dark:bg-[#111A15] text-slate-500'
                    }`}
                  >
                    <Radio className="w-3 h-3" />
                    <span>{liveStats.isLiveConnected ? 'LIVE' : 'CONNECTING'}</span>
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-[#8FA899] mt-0.5">
                  Tracked strictly from authenticated Google registrations and active 3-minute presence heartbeats — zero placeholder counts.
                </p>
              </div>

              <div className="flex items-center gap-2">
                {!user ? (
                  <button
                    type="button"
                    onClick={() => void signInWithGoogle()}
                    className="px-3 py-1.5 rounded-xl bg-[#00E676] text-[#04140A] text-xs font-extrabold"
                  >
                    Connect Admin Google Account
                  </button>
                ) : (
                  isAdminEmail && (
                    <button
                      type="button"
                      disabled={isSyncingFirestore}
                      onClick={() => void handleSyncToFirestore()}
                      className="px-3 py-1.5 rounded-xl bg-[#111A15] border border-[#00E676]/40 text-[#00E676] text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
                    >
                      <CloudUpload className="w-3.5 h-3.5" />
                      <span>
                        {isSyncingFirestore
                          ? 'Syncing...'
                          : 'Sync Approved Routes to Firestore'}
                      </span>
                    </button>
                  )
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#111A15] border border-slate-200 dark:border-[#1E3126]">
                <div className="text-[11px] font-bold uppercase text-slate-500 dark:text-[#8FA899]">
                  Total Registered Users
                </div>
                <div className="text-2xl font-extrabold font-mono text-slate-900 dark:text-[#F2F7F4] mt-1 tabular-nums">
                  {liveStats.totalRegisteredUsers}
                </div>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#111A15] border border-slate-200 dark:border-[#1E3126]">
                <div className="text-[11px] font-bold uppercase text-slate-500 dark:text-[#8FA899]">
                  Active / Online Users
                </div>
                <div className="text-2xl font-extrabold font-mono text-emerald-700 dark:text-[#00E676] mt-1 tabular-nums">
                  {liveStats.onlineUsersCount}
                </div>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#111A15] border border-slate-200 dark:border-[#1E3126]">
                <div className="text-[11px] font-bold uppercase text-slate-500 dark:text-[#8FA899]">
                  Total Tracked Accounts
                </div>
                <div className="text-2xl font-extrabold font-mono text-slate-900 dark:text-[#F2F7F4] mt-1 tabular-nums">
                  {liveStats.totalUsers}
                </div>
              </div>
            </div>
          </div>

          {/* Recent Smart Merge Activity (if any) */}
          {databaseState.smartMergeLogs && databaseState.smartMergeLogs.length > 0 && (
            <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#0B110E] border border-slate-200 dark:border-[#1B2B21] shadow-sm space-y-3">
              <div className="flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-[#F2F7F4]">
                <GitMerge className="w-4 h-4 text-emerald-600 dark:text-[#00E676]" />
                <span>Recent Smart Merge Commits</span>
              </div>
              <div className="space-y-2">
                {databaseState.smartMergeLogs.slice(0, 3).map((entry) => (
                  <div
                    key={entry.id}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-[#111A15] border border-slate-200 dark:border-[#1E3126] text-xs flex flex-wrap items-center justify-between gap-2"
                  >
                    <div className="font-mono text-[11px] text-slate-700 dark:text-[#C5D8CD]">
                      Detected: <strong>{entry.summary.totalDetected}</strong> · Existing Updated:{' '}
                      <strong className="text-emerald-600 dark:text-[#00E676]">
                        {entry.summary.existingUpdated}
                      </strong>{' '}
                      · New Added: <strong>{entry.summary.newRoutesDetected}</strong> · Duplicates
                      Prevented:{' '}
                      <strong className="text-amber-600 dark:text-amber-300">
                        {entry.summary.duplicatesPrevented}
                      </strong>
                    </div>
                    <span className="text-[10px] font-mono text-slate-400 dark:text-[#6B8575]">
                      {new Date(entry.timestamp).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Category Breakdown */}
          <div className="p-6 rounded-2xl bg-white dark:bg-[#0B110E] border border-slate-200 dark:border-[#1B2B21] shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-[#F2F7F4]">
                  {language === 'si'
                    ? 'සේවා කාණ්ඩ ව්‍යාප්තිය (Route Categories)'
                    : 'Route Categories & Service Breakdown'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-[#8FA899]">
                  {language === 'si'
                    ? 'දත්ත සමුදායේ සේවා වර්ග අනුව බෙදීයාම'
                    : 'Distribution across official fare classes'}
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-[#111A15] border border-transparent dark:border-[#1E3126] text-slate-700 dark:text-[#00E676] font-mono text-xs font-bold">
                {stats.totalRoutes} {language === 'si' ? 'මාර්ග' : 'Routes'}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {Object.entries(stats.categoryCounts).map(([cat, count]) => {
                const pct = stats.totalRoutes > 0 ? Math.round((count / stats.totalRoutes) * 100) : 0;
                let barColor = 'bg-emerald-500 dark:bg-[#00E676]';
                if (cat === 'Semi-Luxury') barColor = 'bg-teal-400';
                if (cat === 'Luxury A/C') barColor = 'bg-emerald-400';
                if (cat === 'Super Luxury') barColor = 'bg-lime-400';
                if (cat === 'Temporary Service') barColor = 'bg-amber-400';

                return (
                  <div
                    key={cat}
                    className="space-y-1 p-2.5 rounded-xl bg-slate-50 dark:bg-[#111A15] border border-slate-100 dark:border-[#1E3126]"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-800 dark:text-[#F2F7F4]">{cat}</span>
                      <span className="text-slate-500 dark:text-[#8FA899] font-mono font-bold">
                        {count} {language === 'si' ? 'සේවා' : 'services'} ({pct}%)
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-[#1B2B21] overflow-hidden">
                      <div
                        className={`h-full ${barColor} rounded-full transition-all duration-500`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Route Database Records Management Table */}
          <div className="p-6 rounded-2xl bg-white dark:bg-[#0B110E] border border-slate-200 dark:border-[#1B2B21] shadow-sm space-y-5">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-[#F2F7F4]">
                  {language === 'si'
                    ? 'බස් මාර්ග දත්ත ලේඛනය (Routes Database Records)'
                    : 'Bus Route Database Records'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-[#8FA899]">
                  {language === 'si'
                    ? `වාර්තා ${filteredRoutes.length} ක් සොයාගන්නා ලදී (සම්පූර්ණ ${databaseState.routes.length})`
                    : `Showing ${filteredRoutes.length} matching routes (Total ${databaseState.routes.length})`}
                </p>
              </div>

              {/* Search & Filter Bar */}
              <div className="flex items-center gap-2.5 flex-wrap w-full sm:w-auto">
                <div className="relative flex-1 sm:w-64">
                  <Search className="w-4 h-4 text-slate-400 dark:text-[#8FA899] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder={
                      language === 'si'
                        ? 'අංකය, නගරය හෝ ධාවකයා සොයන්න...'
                        : 'Search route, town, operator...'
                    }
                    className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-[#1E3126] bg-slate-50 dark:bg-[#111A15] text-xs outline-none focus:ring-2 focus:ring-emerald-600 dark:focus:ring-[#00E676]"
                  />
                </div>

                <select
                  value={selectedCategoryFilter}
                  onChange={(e) => setSelectedCategoryFilter(e.target.value)}
                  className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-[#1E3126] bg-white dark:bg-[#111A15] text-xs font-semibold outline-none"
                >
                  <option value="ALL">
                    {language === 'si' ? 'සියලු කාණ්ඩ' : 'All Categories'}
                  </option>
                  <option value="Normal Fare">Normal Fare</option>
                  <option value="Semi-Luxury">Semi-Luxury</option>
                  <option value="Luxury A/C">Luxury A/C</option>
                  <option value="Super Luxury">Super Luxury</option>
                  <option value="Temporary Service">Temporary Service</option>
                </select>

                <select
                  value={selectedOpTypeFilter}
                  onChange={(e) => setSelectedOpTypeFilter(e.target.value)}
                  className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-[#1E3126] bg-white dark:bg-[#111A15] text-xs font-semibold outline-none"
                >
                  <option value="ALL">
                    {language === 'si' ? 'සියලු ධාවකයින්' : 'All Operators'}
                  </option>
                  <option value="SLTB">SLTB Only</option>
                  <option value="Private">Private Only</option>
                </select>

                <select
                  value={selectedValidationFilter}
                  onChange={(e) => setSelectedValidationFilter(e.target.value)}
                  className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-[#1E3126] bg-white dark:bg-[#111A15] text-xs font-semibold outline-none"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="Complete">Complete</option>
                  <option value="Partially Available">Partially Available</option>
                  <option value="Missing Information">Missing Information</option>
                  <option value="Needs Verification">Needs Verification</option>
                  <option value="Conflicting Information">Conflicting Information</option>
                </select>
              </div>
            </div>

            {/* RED / YELLOW / GREEN Route Validation Filter Strip */}
            <div className="flex flex-wrap items-center gap-2 p-3 rounded-xl bg-slate-50 dark:bg-[#111A15] border border-slate-200 dark:border-[#1E3126]">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-[#8FA899] mr-1">
                Route Validation Tier:
              </span>
              <button
                type="button"
                onClick={() => setSelectedTrafficFilter('ALL')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                  selectedTrafficFilter === 'ALL'
                    ? 'bg-slate-900 dark:bg-[#00E676] text-white dark:text-[#04140A] border-transparent'
                    : 'bg-white dark:bg-[#0B110E] text-slate-700 dark:text-[#C5D8CD] border-slate-200 dark:border-[#1B2B21]'
                }`}
              >
                All ({databaseState.routes.length})
              </button>
              <button
                type="button"
                onClick={() => setSelectedTrafficFilter('RED')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold border flex items-center gap-1.5 ${
                  selectedTrafficFilter === 'RED'
                    ? 'bg-red-600 text-white border-red-600'
                    : 'bg-red-50 dark:bg-red-950/35 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800/60'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-current" />
                <span>RED: Unclear ({trafficCounts.RED})</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedTrafficFilter('YELLOW')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold border flex items-center gap-1.5 ${
                  selectedTrafficFilter === 'YELLOW'
                    ? 'bg-amber-500 text-slate-950 border-amber-500'
                    : 'bg-amber-50 dark:bg-amber-950/35 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800/60'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-current" />
                <span>YELLOW: Incomplete ({trafficCounts.YELLOW})</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedTrafficFilter('GREEN')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold border flex items-center gap-1.5 ${
                  selectedTrafficFilter === 'GREEN'
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-emerald-50 dark:bg-[#00E676]/15 text-emerald-700 dark:text-[#00E676] border-emerald-200 dark:border-[#00E676]/40'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-current" />
                <span>GREEN: Verified ({trafficCounts.GREEN})</span>
              </button>
            </div>

            {/* Database Table */}
            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-[#1B2B21]">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-[#111A15] border-b border-slate-200 dark:border-[#1B2B21] text-slate-500 dark:text-[#8FA899] font-bold uppercase tracking-wider text-[10px]">
                  <tr>
                    <th className="px-4 py-3">#</th>
                    <th className="px-4 py-3">{language === 'si' ? 'මාර්ග අංකය' : 'Route No.'}</th>
                    <th className="px-4 py-3">
                      {language === 'si' ? 'ගමන් මාර්ගය' : 'Origin ➔ Destination'}
                    </th>
                    <th className="px-4 py-3">{language === 'si' ? 'ධාවකයා' : 'Operator'}</th>
                    <th className="px-4 py-3">{language === 'si' ? 'කාණ්ඩය' : 'Category'}</th>
                    <th className="px-4 py-3">
                      {language === 'si' ? 'දුර / කාලය' : 'Distance / Time'}
                    </th>
                    <th className="px-4 py-3 text-center">
                      {language === 'si' ? 'නැවතුම්' : 'Stops'}
                    </th>
                    <th className="px-4 py-3 text-right">
                      {language === 'si' ? 'ක්‍රියාකාරකම්' : 'Actions'}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#1B2B21]">
                  {filteredRoutes.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="text-center py-8 text-slate-500 dark:text-[#8FA899]">
                        {language === 'si'
                          ? 'කිසිදු ගැලපෙන මාර්ගයක් හමු නොවීය.'
                          : 'No matching routes found.'}
                      </td>
                    </tr>
                  ) : (
                    filteredRoutes.map((route) => {
                      const traffic = getRouteTrafficLightStatus(route);
                      const rowBorder =
                        traffic.tier === 'RED'
                          ? 'bg-red-50/35 dark:bg-red-950/15'
                          : traffic.tier === 'YELLOW'
                          ? 'bg-amber-50/25 dark:bg-amber-950/10'
                          : '';
                      const tierBadge =
                        traffic.tier === 'RED'
                          ? 'bg-red-600 text-white'
                          : traffic.tier === 'YELLOW'
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-emerald-600 text-white';

                      return (
                        <tr
                          key={route.id}
                          className={`hover:bg-slate-50/80 dark:hover:bg-[#111A15]/70 transition-colors ${rowBorder}`}
                        >
                          <td className="px-4 py-3 font-mono font-bold text-slate-500 dark:text-[#8FA899]">
                            <div>{route.recordNumber}</div>
                            {route.lbgId && (
                              <span className="inline-block mt-0.5 px-1.5 py-0.2 rounded text-[9px] font-extrabold bg-emerald-600/12 dark:bg-[#00E676]/15 text-emerald-700 dark:text-[#00E676]">
                                {route.lbgId}
                              </span>
                            )}
                          </td>

                          <td className="px-4 py-3">
                            <span className="px-2 py-0.5 rounded font-mono font-extrabold text-[11px] bg-emerald-50 dark:bg-[#00E676]/15 text-emerald-700 dark:text-[#00E676] border border-emerald-200 dark:border-[#00E676]/35">
                              {route.routeNumber}
                            </span>
                          </td>

                          <td className="px-4 py-3">
                            <div className="font-bold text-slate-900 dark:text-[#F2F7F4] flex items-center gap-1.5">
                              <span>{language === 'si' ? route.originSi : route.originEn}</span>
                              <ArrowRight className="w-3 h-3 text-emerald-600 dark:text-[#00E676]" />
                              <span>
                                {language === 'si' ? route.destinationSi : route.destinationEn}
                              </span>
                            </div>
                            <div className="text-[10px] text-slate-400 dark:text-[#6B8575] truncate max-w-xs">
                              {route.intermediateTownsEn.slice(0, 4).join(', ')}
                              {route.intermediateTownsEn.length > 4 ? '...' : ''}
                            </div>
                          </td>

                          <td className="px-4 py-3">
                            <div className="font-semibold text-slate-800 dark:text-[#C5D8CD]">
                              {route.busName
                                ? `${route.busName} · ${route.operatorName}`
                                : route.operatorName}
                            </div>
                            <span
                              className={`text-[10px] font-bold ${
                                route.operatorType === 'SLTB'
                                  ? 'text-rose-500 dark:text-rose-400'
                                  : 'text-emerald-600 dark:text-[#00E676]'
                              }`}
                            >
                              {route.operatorType}
                            </span>
                          </td>

                          <td className="px-4 py-3 space-y-1">
                            <div className="flex items-center gap-1 flex-wrap">
                              <span
                                className={`inline-block px-1.5 py-0.2 rounded text-[9px] font-extrabold ${tierBadge}`}
                                title={traffic.summaryReason}
                              >
                                {traffic.tier}
                              </span>
                              <span className="inline-block px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 dark:bg-[#111A15] text-slate-700 dark:text-[#C5D8CD] border border-slate-200 dark:border-[#1E3126]">
                                {route.category}
                              </span>
                            </div>
                            {route.validationStatus && (
                              <div>
                                <span
                                  className={`inline-block px-1.5 py-0.2 rounded text-[9px] font-bold ${
                                    route.validationStatus === 'Complete'
                                      ? 'bg-emerald-50 dark:bg-[#00E676]/15 text-emerald-700 dark:text-[#00E676]'
                                      : route.validationStatus === 'Conflicting Information'
                                      ? 'bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-300'
                                      : route.validationStatus === 'Needs Verification'
                                      ? 'bg-orange-50 dark:bg-orange-950/40 text-orange-700 dark:text-orange-300'
                                      : 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300'
                                  }`}
                                >
                                  {route.validationStatus}
                                </span>
                              </div>
                            )}
                          </td>

                          <td className="px-4 py-3">
                            <div className="font-bold text-slate-900 dark:text-[#F2F7F4] font-mono">
                              {route.distanceKm ? `${route.distanceKm} km` : '—'}
                            </div>
                            <div className="text-[10px] text-slate-400 dark:text-[#8FA899]">
                              {route.travelTimeText}
                            </div>
                          </td>

                          <td className="px-4 py-3 text-center">
                            <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-[#111A15] border border-transparent dark:border-[#1E3126] font-mono font-bold text-slate-700 dark:text-[#00E676]">
                              {route.stopsCount}
                            </span>
                          </td>

                          <td className="px-4 py-3 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => onViewRouteMap(route)}
                                title={language === 'si' ? 'සිතියම බලන්න' : 'View on Road Map'}
                                className="p-1.5 rounded-lg bg-emerald-50 dark:bg-[#111A15] border border-transparent dark:border-[#1E3126] text-emerald-700 dark:text-[#00E676] hover:bg-emerald-100 dark:hover:bg-[#17251D] transition-colors"
                              >
                                <Navigation className="w-3.5 h-3.5" />
                              </button>

                              <button
                                type="button"
                                onClick={() => handleOpenRouteInSmartEntry(route)}
                                title={
                                  language === 'si'
                                    ? 'කාලසටහන් යාවත්කාලීන කරන්න'
                                    : 'Update Timetable in Smart Entry'
                                }
                                className="p-1.5 rounded-lg bg-slate-100 dark:bg-[#111A15] border border-transparent dark:border-[#1E3126] text-amber-600 dark:text-amber-300 hover:bg-slate-200 dark:hover:bg-[#17251D] transition-colors"
                              >
                                <Clock className="w-3.5 h-3.5" />
                              </button>

                              <button
                                type="button"
                                onClick={() => onEditRoute(route)}
                                title={
                                  language === 'si' ? 'මාර්ගය සංස්කරණය' : 'Edit Route Record'
                                }
                                className="p-1.5 rounded-lg bg-slate-100 dark:bg-[#111A15] border border-transparent dark:border-[#1E3126] text-slate-700 dark:text-[#C5D8CD] hover:bg-slate-200 dark:hover:bg-[#17251D] transition-colors"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>

                              {confirmDeleteId === route.id ? (
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onDeleteRoute(route.id);
                                      setConfirmDeleteId(null);
                                    }}
                                    className="px-2 py-1 rounded bg-red-600 text-white text-[10px] font-bold"
                                  >
                                    {language === 'si' ? 'ඔව්, මකන්න' : 'Confirm'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(null)}
                                    className="px-1.5 py-1 rounded bg-slate-200 dark:bg-[#111A15] text-slate-600 dark:text-[#8FA899] text-[10px]"
                                  >
                                    ✕
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(route.id)}
                                  title={language === 'si' ? 'මාර්ගය මකන්න' : 'Delete Route'}
                                  className="p-1.5 rounded-lg bg-red-50 dark:bg-red-950/30 text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-950/60 transition-colors"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Change Admin Password Modal */}
      {showPasswordModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#050806]/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="w-full max-w-md bg-white dark:bg-[#0B110E] rounded-2xl shadow-2xl border border-slate-200 dark:border-[#1B2B21] p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-[#1B2B21]">
              <div className="flex items-center gap-2">
                <KeyRound className="w-5 h-5 text-emerald-600 dark:text-[#00E676]" />
                <h3 className="font-bold text-slate-900 dark:text-[#F2F7F4]">
                  {language === 'si' ? 'පරිපාලක මුරපදය වෙනස් කිරීම' : 'Update Master Admin Password'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowPasswordModal(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-white text-sm"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleChangePassword} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-[#C5D8CD] mb-1">
                  {language === 'si' ? 'දැනට පවතින මුරපදය' : 'Current Password'}
                </label>
                <input
                  type="password"
                  value={oldPassword}
                  onChange={(e) => setOldPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full h-10 px-3 text-xs bg-slate-50 dark:bg-[#111A15] border border-slate-300 dark:border-[#1E3126] rounded-xl outline-none focus:ring-2 focus:ring-[#00E676]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-[#C5D8CD] mb-1">
                  {language === 'si'
                    ? 'නව මුරපදය (අවම අකුරු 6ක්)'
                    : 'New Master Password (min 6 chars)'}
                </label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full h-10 px-3 text-xs bg-slate-50 dark:bg-[#111A15] border border-slate-300 dark:border-[#1E3126] rounded-xl outline-none focus:ring-2 focus:ring-[#00E676]"
                />
              </div>

              {passwordError && (
                <div className="p-2.5 rounded-lg bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 text-xs flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{passwordError}</span>
                </div>
              )}

              {passwordSuccess && (
                <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-[#00E676]/15 text-emerald-600 dark:text-[#00E676] text-xs flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{passwordSuccess}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowPasswordModal(false)}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-[#1E3126] text-xs font-semibold text-slate-600 dark:text-[#C5D8CD]"
                >
                  {language === 'si' ? 'අවලංගු කරන්න' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-xl bg-emerald-600 dark:bg-[#00E676] hover:bg-emerald-700 dark:hover:bg-[#33EB91] text-white dark:text-[#04140A] text-xs font-extrabold transition-colors"
                >
                  {language === 'si' ? 'සුරකින්න' : 'Save New Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
