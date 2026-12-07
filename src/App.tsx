import React, { Suspense, lazy, useState, useEffect, useMemo, useRef } from 'react';
import { Header, AppNavView } from './components/Header';
import { HeroSearch } from './components/HeroSearch';
import { DatabaseRouteCard } from './components/DatabaseRouteCard';
import { AdminLoginModal } from './components/AdminLoginModal';
import { ShareModal } from './components/ShareModal';
import { SplashScreen } from './components/SplashScreen';
import { WelcomeScreen } from './components/WelcomeScreen';
import { BottomNavBar, MobileTabId } from './components/BottomNavBar';
import { MapHubView } from './components/MapHubView';
import { MoreMenuView } from './components/MoreMenuView';
import { Language } from './types/bus';
import {
  AppDatabaseState,
  BugReportRecord,
  BusRouteRecord
} from './types/database';
import { AdvertisementRecord } from './types/advertisement';
import { FeatureBackgroundRecord } from './types/featureBackground';
import {
  fetchActiveAdvertisementsFromServer,
  fetchAllAdvertisementsAdmin,
  subscribeActiveAdvertisementsFirestore
} from './utils/adStorage';
import {
  getCachedFeatureBackgrounds,
  fetchPublicFeatureBackgrounds,
  fetchAdminFeatureBackgrounds
} from './utils/featureBackgroundStorage';
import {
  getStoredBugReports,
  fetchBugReportsAdmin,
  syncBugReportsAdmin,
  runFullBugDiagnosticScan,
  recordRuntimeBug
} from './utils/bugMonitorEngine';
import { sortAdvertisements } from './utils/adScheduler';
import {
  getDatabaseState,
  saveDatabaseState,
  upsertRoute,
  deleteRoute,
  resetToPdfDatabase,
  importDatabaseJson,
  fetchApprovedDatabaseFromServer,
  fetchAdminDatabaseFromServer,
  syncAdminDatabaseToServer,
  RouteInputData
} from './utils/dbStorage';
import {
  getAdminAuthHeaders,
  isAdminLoggedIn,
  logoutAdmin,
  verifyAdminSessionWithServer
} from './utils/adminAuth';
import { useUserAuth } from './contexts/UserAuthContext';
import {
  findMatchingRoutes,
  buildChronologicalSchedule,
  RouteMatchResult
} from './utils/routeMatcher';
import { findTransferOptions } from './utils/transferFinder';
import { SmartTransferFinderSection } from './components/SmartTransferFinderSection';
import { buildSmartJourneyPlan } from './utils/smartJourneyPlanner';
import { SmartJourneyPlannerPanel } from './components/SmartJourneyPlannerPanel';
import { DestinationMapFallbackPanel } from './components/DestinationMapFallbackPanel';
import { LocationDisambiguationBanner } from './components/LocationDisambiguationBanner';
import {
  resolveLocationCandidates,
  VerifiedGeoLocation
} from './utils/smartLocationVerifier';
import {
  formatCleanOperatorLabel,
  hasHighFrequencyRosterDirection
} from './utils/timetableDisplay';
const INTERFACE_BACKGROUND_IMAGE = '/assets/aistudio/IMG_0581_59c31794.jpeg';
import {
  getRecentSearches,
  saveRecentSearch,
  clearRecentSearches,
  hasSeenWelcome,
  markWelcomeSeen,
  RecentSearch
} from './utils/storage';
import {
  Navigation,
  ArrowUpDown,
  CheckCircle2,
  Plus,
  Search,
  X,
  Clock,
  MapPin
} from 'lucide-react';

const RouteMapModal = lazy(() =>
  import('./components/RouteMapModal').then((m) => ({ default: m.RouteMapModal }))
);
const RouteEditorModal = lazy(() =>
  import('./components/RouteEditorModal').then((m) => ({ default: m.RouteEditorModal }))
);
const SupabaseSyncModal = lazy(() =>
  import('./components/SupabaseSyncModal').then((m) => ({ default: m.SupabaseSyncModal }))
);
const AdminDashboard = lazy(() =>
  import('./components/AdminDashboard').then((m) => ({ default: m.AdminDashboard }))
);
const ColomboUrbanServicesView = lazy(() =>
  import('./components/ColomboUrbanServicesView').then((m) => ({
    default: m.ColomboUrbanServicesView
  }))
);

type AppLaunchStage = 'splash' | 'welcome' | 'main';

export default function App() {
  const [language, setLanguage] = useState<Language>('si');
  const [darkMode, setDarkMode] = useState<boolean>(true);

  // Native App Launch Stage: Splash -> Welcome (first-time) or Main Home (returning)
  const [launchStage, setLaunchStage] = useState<AppLaunchStage>('splash');

  // Main navigation view: 'home' | 'routes' | 'map' | 'more' | 'admin'
  const [activeView, setActiveView] = useState<AppNavView>('home');

  // Admin authentication state
  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState<boolean>(() => isAdminLoggedIn());
  const [showAdminLoginModal, setShowAdminLoginModal] = useState(false);

  // Database State (104+ verified routes), Dynamic Advertisements, Backgrounds & Bug Monitor
  const [databaseState, setDatabaseState] = useState<AppDatabaseState>(() => getDatabaseState());
  const [advertisements, setAdvertisements] = useState<AdvertisementRecord[]>([]);
  const [featureBackgrounds, setFeatureBackgrounds] = useState<FeatureBackgroundRecord[]>(() =>
    getCachedFeatureBackgrounds()
  );
  const [bugReports, setBugReports] = useState<BugReportRecord[]>(() => getStoredBugReports());
  const deletedAdIdsRef = useRef<Set<string>>(new Set());
  const reportedRuntimeErrorsRef = useRef<Set<string>>(new Set());
  const { syncApprovedRouteToFirestore } = useUserAuth();

  // Passenger Search parameters
  const [origin, setOrigin] = useState('');
  const [destination, setDestination] = useState('');
  const [selectedOriginGeo, setSelectedOriginGeo] = useState<VerifiedGeoLocation | null>(null);
  const [selectedDestGeo, setSelectedDestGeo] = useState<VerifiedGeoLocation | null>(null);
  const [urbanFocusTarget, setUrbanFocusTarget] = useState<{
    routeId: string;
    institutionId?: string;
  } | null>(null);
  const [routeNumberQuery, setRouteNumberQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<'departure' | 'route' | 'distance' | 'stops'>('departure');

  // Routes Directory quick filter & mobile-friendly incremental rendering limits
  const [directoryQuery, setDirectoryQuery] = useState('');
  const [locationExploreQuery, setLocationExploreQuery] = useState<string>('Kumarakanda');
  const [visibleHomeCount, setVisibleHomeCount] = useState(25);
  const [visibleDirectoryCount, setVisibleDirectoryCount] = useState(25);

  // Recent Searches
  const [recentSearches, setRecentSearches] = useState<RecentSearch[]>(() => getRecentSearches());

  // Modals
  const [activeMapRoute, setActiveMapRoute] = useState<BusRouteRecord | null>(null);
  const [activeMapMatchResult, setActiveMapMatchResult] = useState<RouteMatchResult | null>(null);
  const [activeMapDestQuery, setActiveMapDestQuery] = useState<string>('');
  const [editingRoute, setEditingRoute] = useState<BusRouteRecord | null | 'NEW'>(null);
  const [showSupabaseSync, setShowSupabaseSync] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);

  const resultsSectionRef = useRef<HTMLDivElement>(null);

  // Listen for Google Maps Platform Demo Key quota/auth events at top-level App context
  useEffect(() => {
    const onQuotaExceeded = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  // Sync dark mode class on <html>
  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [darkMode]);

  // Global runtime error capture for Bug Monitor (ignores benign ResizeObserver/HMR noise)
  useEffect(() => {
    const captureError = (signature: string, title: string, details: string, feature: string) => {
      const msgLower = details.toLowerCase();
      if (
        msgLower.includes('resizeobserver') ||
        msgLower.includes('websocket') ||
        msgLower.includes('hmr')
      ) {
        return;
      }
      if (reportedRuntimeErrorsRef.current.has(signature)) return;
      if (reportedRuntimeErrorsRef.current.size > 40) {
        reportedRuntimeErrorsRef.current.clear();
      }
      reportedRuntimeErrorsRef.current.add(signature);
      const updated = recordRuntimeBug({
        rootCauseSignature: signature,
        title,
        details,
        category: 'RUNTIME',
        severity: 'HIGH',
        affectedFeature: feature
      });
      setBugReports(updated);
    };

    const onWindowError = (event: ErrorEvent) => {
      const msg = event.message || event.error?.message || 'Uncaught runtime error';
      const sig = `RUNTIME_ERR_${msg.slice(0, 60).replace(/\W+/g, '_')}`;
      captureError(sig, 'Uncaught Runtime Error', msg, 'Passenger Web Application');
    };

    const onUnhandledRejection = (event: PromiseRejectionEvent) => {
      const reason =
        typeof event.reason === 'string'
          ? event.reason
          : event.reason?.message || 'Unhandled promise rejection';
      const sig = `RUNTIME_REJ_${reason.slice(0, 60).replace(/\W+/g, '_')}`;
      captureError(sig, 'Unhandled Async Rejection', reason, 'Async Data / API Layer');
    };

    window.addEventListener('error', onWindowError);
    window.addEventListener('unhandledrejection', onUnhandledRejection);
    return () => {
      window.removeEventListener('error', onWindowError);
      window.removeEventListener('unhandledrejection', onUnhandledRejection);
    };
  }, []);

  // Verify admin session & hydrate approved database snapshot + advertisements + backgrounds from server on mount
  useEffect(() => {
    let active = true;
    void (async () => {
      const [isValidSession, approvedMerged, activeAdsPayload, publicBgs] = await Promise.all([
        verifyAdminSessionWithServer(),
        fetchApprovedDatabaseFromServer(databaseState),
        fetchActiveAdvertisementsFromServer(),
        fetchPublicFeatureBackgrounds()
      ]);
      if (!active) return;

      setFeatureBackgrounds(publicBgs);

      activeAdsPayload.deletedAdIds.forEach((id) => deletedAdIdsRef.current.add(id));
      setAdvertisements((prev) => {
        const byId = new Map<string, AdvertisementRecord>();
        prev.forEach((ad) => byId.set(ad.id, ad));
        activeAdsPayload.ads.forEach((ad) => {
          deletedAdIdsRef.current.delete(ad.id);
          byId.set(ad.id, ad);
        });
        return sortAdvertisements(Array.from(byId.values()));
      });

      setIsAdminAuthenticated(isValidSession);
      if (isValidSession) {
        const [adminMerged, adminAds, adminBgs] = await Promise.all([
          fetchAdminDatabaseFromServer(
            approvedMerged || databaseState,
            getAdminAuthHeaders()
          ),
          fetchAllAdvertisementsAdmin(),
          fetchAdminFeatureBackgrounds(),
          fetchBugReportsAdmin()
        ]);
        if (!active) return;
        if (adminAds.length > 0) {
          setAdvertisements(adminAds);
        }
        if (adminBgs.length > 0) {
          setFeatureBackgrounds(adminBgs);
        }
        const finalDb = adminMerged || approvedMerged || databaseState;
        if (adminMerged) {
          setDatabaseState(adminMerged);
        } else if (approvedMerged) {
          setDatabaseState(approvedMerged);
        }
        const scannedBugs = runFullBugDiagnosticScan(finalDb);
        setBugReports(scannedBugs);
        void syncBugReportsAdmin(scannedBugs);
        return;
      }
      if (approvedMerged) {
        setDatabaseState(approvedMerged);
      }
    })();

    // Real-time Firestore listener for active advertisements
    const unsubscribeAds = subscribeActiveAdvertisementsFirestore((firestoreAds) => {
      if (!active) return;
      setAdvertisements((prev) => {
        const byId = new Map<string, AdvertisementRecord>();
        prev.forEach((ad) => byId.set(ad.id, ad));
        for (const fsAd of firestoreAds) {
          if (deletedAdIdsRef.current.has(fsAd.id)) continue;
          const existing = byId.get(fsAd.id);
          if (
            !existing ||
            new Date(fsAd.updatedAt).getTime() >= new Date(existing.updatedAt).getTime()
          ) {
            byId.set(fsAd.id, fsAd);
          }
        }
        return sortAdvertisements(Array.from(byId.values()));
      });
    });

    return () => {
      active = false;
      unsubscribeAds();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Splash completion transitions either to Welcome (first visit) or directly to Main Home
  const handleSplashComplete = () => {
    if (hasSeenWelcome()) {
      setLaunchStage('main');
    } else {
      setLaunchStage('welcome');
    }
  };

  // Welcome CTA marks onboarding seen and opens Main Home Screen
  const handleWelcomeGetStarted = () => {
    markWelcomeSeen();
    setLaunchStage('main');
    setActiveView('home');
    if (typeof window !== 'undefined') {
      window.scrollTo(0, 0);
    }
  };

  // Navigation handler with admin protection
  const handleSelectView = (view: AppNavView) => {
    if (view === 'admin') {
      if (isAdminLoggedIn()) {
        setIsAdminAuthenticated(true);
        setActiveView('admin');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        setShowAdminLoginModal(true);
      }
      return;
    }

    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBottomTabSelect = (tab: MobileTabId) => {
    handleSelectView(tab);
  };

  const handleAdminLoginSuccess = () => {
    setIsAdminAuthenticated(true);
    setShowAdminLoginModal(false);
    setActiveView('admin');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    void Promise.all([
      fetchAdminDatabaseFromServer(databaseState, getAdminAuthHeaders()),
      fetchAllAdvertisementsAdmin(),
      fetchAdminFeatureBackgrounds(),
      fetchBugReportsAdmin()
    ]).then(([merged, adminAds, adminBgs]) => {
      const effectiveDb = merged || databaseState;
      if (merged) setDatabaseState(merged);
      if (adminAds.length > 0) {
        setAdvertisements(adminAds);
      }
      if (adminBgs.length > 0) {
        setFeatureBackgrounds(adminBgs);
      }
      const scannedBugs = runFullBugDiagnosticScan(effectiveDb);
      setBugReports(scannedBugs);
      void syncBugReportsAdmin(scannedBugs);
    });
    showToast(
      language === 'si'
        ? 'පරිපාලක ලෙස සාර්ථකව පිවිසිණි!'
        : 'Successfully authenticated as Administrator!'
    );
  };

  const handleAdminLogout = async () => {
    await logoutAdmin();
    setIsAdminAuthenticated(false);
    setActiveView('home');
    showToast(language === 'si' ? 'පරිපාලක පද්ධතියෙන් ඉවත් විය.' : 'Logged out of Admin Portal.');
  };

  // Smart Location Identification & Duplicate/Homonym Disambiguation
  const originResolution = useMemo(() => {
    if (origin.trim().length < 2) return null;
    return resolveLocationCandidates(origin, databaseState.routes, databaseState.stops);
  }, [origin, databaseState.routes, databaseState.stops]);

  const destResolution = useMemo(() => {
    if (destination.trim().length < 2) return null;
    return resolveLocationCandidates(destination, databaseState.routes, databaseState.stops);
  }, [destination, databaseState.routes, databaseState.stops]);

  const effectiveOriginGeoLock = useMemo(() => {
    if (!originResolution) return null;
    if (
      selectedOriginGeo &&
      originResolution.candidates.some((c) => c.locationId === selectedOriginGeo.locationId)
    ) {
      return selectedOriginGeo;
    }
    if (!originResolution.hasDuplicates && originResolution.candidates.length === 1) {
      return originResolution.candidates[0];
    }
    return null;
  }, [originResolution, selectedOriginGeo]);

  const effectiveDestGeoLock = useMemo(() => {
    if (!destResolution) return null;
    if (
      selectedDestGeo &&
      destResolution.candidates.some((c) => c.locationId === selectedDestGeo.locationId)
    ) {
      return selectedDestGeo;
    }
    if (!destResolution.hasDuplicates && destResolution.candidates.length === 1) {
      return destResolution.candidates[0];
    }
    return null;
  }, [destResolution, selectedDestGeo]);

  // Smart ordered route search (sorted chronologically 00:00 -> 23:59 by default, guarded against runtime failures)
  const searchEval = useMemo(() => {
    try {
      const value = findMatchingRoutes(databaseState.routes, databaseState.stops, {
        fromQuery: origin,
        toQuery: destination,
        routeNumberQuery,
        category: selectedCategory,
        sortBy,
        originGeoLock: effectiveOriginGeoLock,
        destGeoLock: effectiveDestGeoLock
      });
      return { value, error: null as string | null };
    } catch (err: any) {
      return {
        value: [] as RouteMatchResult[],
        error: err?.message || 'Route search failed'
      };
    }
  }, [
    databaseState.routes,
    databaseState.stops,
    origin,
    destination,
    routeNumberQuery,
    selectedCategory,
    sortBy,
    effectiveOriginGeoLock,
    effectiveDestGeoLock
  ]);

  const matchedRouteResults = searchEval.value;

  const hasActiveSearch = Boolean(
    origin.trim() || destination.trim() || routeNumberQuery.trim()
  );

  const isPointToPointSearch = Boolean(
    origin.trim() && destination.trim() && !routeNumberQuery.trim()
  );

  const smartPlanEval = useMemo(() => {
    if (!isPointToPointSearch || matchedRouteResults.length > 0) {
      return { value: null, error: null as string | null };
    }
    try {
      const value = buildSmartJourneyPlan(databaseState.routes, databaseState.stops, {
        origin,
        destination,
        category: selectedCategory,
        originGeoLock: effectiveOriginGeoLock,
        destGeoLock: effectiveDestGeoLock
      });
      return { value, error: null as string | null };
    } catch (err: any) {
      return {
        value: null,
        error: err?.message || 'Smart Journey Planner failed'
      };
    }
  }, [
    isPointToPointSearch,
    matchedRouteResults.length,
    databaseState.routes,
    databaseState.stops,
    origin,
    destination,
    selectedCategory,
    effectiveOriginGeoLock,
    effectiveDestGeoLock
  ]);

  const smartJourneyPlan = smartPlanEval.value;

  const transferEval = useMemo(() => {
    if (!isPointToPointSearch || matchedRouteResults.length > 0 || smartJourneyPlan) {
      return { value: null, error: null as string | null };
    }
    try {
      const value = findTransferOptions(databaseState.routes, databaseState.stops, {
        fromQuery: origin,
        toQuery: destination,
        category: selectedCategory,
        maxOptions: 8,
        originGeoLock: effectiveOriginGeoLock,
        destGeoLock: effectiveDestGeoLock
      });
      return { value, error: null as string | null };
    } catch (err: any) {
      return {
        value: null,
        error: err?.message || 'Transfer finder failed'
      };
    }
  }, [
    isPointToPointSearch,
    matchedRouteResults.length,
    smartJourneyPlan,
    databaseState.routes,
    databaseState.stops,
    origin,
    destination,
    selectedCategory,
    effectiveOriginGeoLock,
    effectiveDestGeoLock
  ]);

  const transferSearchResult = transferEval.value;

  const scheduleEval = useMemo(() => {
    try {
      return {
        value: buildChronologicalSchedule(matchedRouteResults),
        error: null as string | null
      };
    } catch (err: any) {
      return {
        value: { scheduledTrips: [], unscheduledResults: [] },
        error: err?.message || 'Chronological schedule failed'
      };
    }
  }, [matchedRouteResults]);

  const chronologicalSchedule = scheduleEval.value;

  // Record any caught search/planner/timetable runtime error cleanly in useEffect
  useEffect(() => {
    const errors: Array<{ sig: string; title: string; msg: string; feature: string }> = [];
    if (searchEval.error) {
      errors.push({
        sig: `SEARCH_ENGINE_ERR_${origin}_${destination}_${routeNumberQuery}`.slice(0, 80),
        title: 'Search Matching Engine Exception',
        msg: searchEval.error,
        feature: 'Passenger Search Engine'
      });
    }
    if (smartPlanEval.error) {
      errors.push({
        sig: `PLANNER_ENGINE_ERR_${origin}_${destination}`.slice(0, 80),
        title: 'Smart Journey Planner Exception',
        msg: smartPlanEval.error,
        feature: 'Smart Journey Planner'
      });
    }
    if (transferEval.error) {
      errors.push({
        sig: `TRANSFER_ENGINE_ERR_${origin}_${destination}`.slice(0, 80),
        title: 'Alternative Transfer Finder Exception',
        msg: transferEval.error,
        feature: 'Smart Alternative Bus Finder'
      });
    }
    if (scheduleEval.error) {
      errors.push({
        sig: `TIMETABLE_ENGINE_ERR_${origin}_${destination}`.slice(0, 80),
        title: 'Chronological Schedule Exception',
        msg: scheduleEval.error,
        feature: 'Chronological Departure Schedule'
      });
    }

    for (const e of errors) {
      if (reportedRuntimeErrorsRef.current.has(e.sig)) continue;
      reportedRuntimeErrorsRef.current.add(e.sig);
      const updated = recordRuntimeBug({
        rootCauseSignature: e.sig,
        title: e.title,
        details: `${e.msg} (Query: from="${origin}", to="${destination}", route="${routeNumberQuery}")`,
        category: 'SEARCH',
        severity: 'CRITICAL',
        affectedFeature: e.feature
      });
      setBugReports(updated);
    }
  }, [
    searchEval.error,
    smartPlanEval.error,
    transferEval.error,
    scheduleEval.error,
    origin,
    destination,
    routeNumberQuery
  ]);

  // Routes directory results (Tab 2)
  const directoryResults: RouteMatchResult[] = useMemo(() => {
    const q = directoryQuery.trim().toLowerCase();
    const all = findMatchingRoutes(databaseState.routes, databaseState.stops, {
      fromQuery: '',
      toQuery: '',
      routeNumberQuery: '',
      category: selectedCategory,
      sortBy
    });
    if (!q) return all;
    return all.filter(({ route }) => {
      return (
        route.routeNumber.toLowerCase().includes(q) ||
        route.originEn.toLowerCase().includes(q) ||
        route.destinationEn.toLowerCase().includes(q) ||
        route.originSi.includes(directoryQuery.trim()) ||
        route.destinationSi.includes(directoryQuery.trim()) ||
        route.operatorName.toLowerCase().includes(q)
      );
    });
  }, [databaseState.routes, databaseState.stops, directoryQuery, selectedCategory, sortBy]);

  // Reset incremental display window when search filters change
  useEffect(() => {
    setVisibleHomeCount(25);
  }, [origin, destination, routeNumberQuery, selectedCategory, sortBy]);

  useEffect(() => {
    setVisibleDirectoryCount(25);
  }, [directoryQuery, selectedCategory, sortBy]);

  const visibleMatchedRoutes = useMemo(
    () => matchedRouteResults.slice(0, visibleHomeCount),
    [matchedRouteResults, visibleHomeCount]
  );

  const visibleDirectoryRoutes = useMemo(
    () => directoryResults.slice(0, visibleDirectoryCount),
    [directoryResults, visibleDirectoryCount]
  );

  const handleSwapLocations = () => {
    const temp = origin;
    const tempGeo = selectedOriginGeo;
    setOrigin(destination);
    setDestination(temp);
    setSelectedOriginGeo(selectedDestGeo);
    setSelectedDestGeo(tempGeo);
  };

  const handleSearchSubmit = () => {
    if (origin.trim() || destination.trim()) {
      const updated = saveRecentSearch(origin, destination);
      setRecentSearches(updated);
    }
    resultsSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleQuickRouteSelect = (from: string, to: string) => {
    setOrigin(from);
    setDestination(to);
    setSelectedOriginGeo(null);
    setSelectedDestGeo(null);
    setRouteNumberQuery('');
    const updated = saveRecentSearch(from, to);
    setRecentSearches(updated);
    setTimeout(() => {
      resultsSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 100);
  };

  const handleSelectRecentSearch = (item: RecentSearch) => {
    setOrigin(item.from);
    setDestination(item.to);
    setSelectedOriginGeo(null);
    setSelectedDestGeo(null);
    setRouteNumberQuery('');
    setTimeout(() => {
      resultsSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 100);
  };

  const handleClearRecentSearches = () => {
    clearRecentSearches();
    setRecentSearches([]);
  };

  const handleResetFilters = () => {
    setRouteNumberQuery('');
    setOrigin('');
    setDestination('');
    setSelectedOriginGeo(null);
    setSelectedDestGeo(null);
    setSelectedCategory('ALL');
  };

  const handleOpenRouteMap = (
    route: BusRouteRecord,
    matchResult?: RouteMatchResult | null,
    explicitDestQuery?: string
  ) => {
    const inferredQuery =
      explicitDestQuery !== undefined
        ? explicitDestQuery
        : destination.trim() || origin.trim();
    setActiveMapRoute(route);
    setActiveMapMatchResult(matchResult || null);
    setActiveMapDestQuery(inferredQuery);
  };

  const refreshBugsForState = (nextState: AppDatabaseState) => {
    if (!isAdminAuthenticated) return;
    const scanned = runFullBugDiagnosticScan(nextState);
    setBugReports(scanned);
    void syncBugReportsAdmin(scanned);
  };

  // Route CRUD operations (Admin Features)
  const handleSaveRoute = (data: RouteInputData) => {
    const { state: upsertedState, route: savedRoute, duplicateWarning } = upsertRoute(data, databaseState);
    setDatabaseState(upsertedState);
    setEditingRoute(null);
    void syncAdminDatabaseToServer(upsertedState, getAdminAuthHeaders());
    void syncApprovedRouteToFirestore(savedRoute);
    refreshBugsForState(upsertedState);
    showToast(
      duplicateWarning
        ? duplicateWarning
        : language === 'si'
        ? `මාර්ග අංක ${savedRoute.routeNumber} සාර්ථකව දත්ත සමුදායට ඇතුළත් විය!`
        : `Route ${savedRoute.routeNumber} successfully saved to database!`
    );
  };

  const handleUpdateDatabaseState = (nextState: AppDatabaseState, toastMsg?: string) => {
    saveDatabaseState(nextState);
    setDatabaseState(nextState);
    void syncAdminDatabaseToServer(nextState, getAdminAuthHeaders());
    refreshBugsForState(nextState);
    if (toastMsg) showToast(toastMsg);
  };

  const handleAdvertisementsChange = (nextAds: AdvertisementRecord[], toastMsg?: string) => {
    const nextIds = new Set(nextAds.map((a) => a.id));
    advertisements.forEach((oldAd) => {
      if (!nextIds.has(oldAd.id)) {
        deletedAdIdsRef.current.add(oldAd.id);
      }
    });
    nextAds.forEach((a) => deletedAdIdsRef.current.delete(a.id));
    setAdvertisements(sortAdvertisements(nextAds));
    if (toastMsg) showToast(toastMsg);
  };

  const handleFeatureBackgroundsChange = (
    nextBackgrounds: FeatureBackgroundRecord[],
    toastMsg?: string
  ) => {
    setFeatureBackgrounds(nextBackgrounds);
    if (toastMsg) showToast(toastMsg);
  };

  const handleBugReportsChange = (nextBugs: BugReportRecord[], toastMsg?: string) => {
    setBugReports(nextBugs);
    if (toastMsg) showToast(toastMsg);
  };

  const handleDeleteRoute = (routeId: string) => {
    const nextState = deleteRoute(routeId, databaseState);
    setDatabaseState(nextState);
    void syncAdminDatabaseToServer(nextState, getAdminAuthHeaders());
    refreshBugsForState(nextState);
    showToast(language === 'si' ? 'මාර්ග වාර්තාව ඉවත් කරන ලදී.' : 'Route deleted from database.');
  };

  const handleResetToPdf = () => {
    const nextState = resetToPdfDatabase();
    setDatabaseState(nextState);
    void syncAdminDatabaseToServer(nextState, getAdminAuthHeaders());
    refreshBugsForState(nextState);
    showToast(
      language === 'si'
        ? `මුල් මාර්ග වාර්තා ${nextState.routes.length} සාර්ථකව යළි පිහිටුවන ලදී!`
        : `Successfully restored all ${nextState.routes.length} official records!`
    );
  };

  const handleImportJson = (jsonString: string) => {
    const res = importDatabaseJson(jsonString);
    if (res.success && res.state) {
      setDatabaseState(res.state);
      void syncAdminDatabaseToServer(res.state, getAdminAuthHeaders());
      refreshBugsForState(res.state);
      showToast(
        language === 'si' ? 'දත්ත සමුදාය සාර්ථකව ආයාත විය!' : 'Database successfully imported!'
      );
      return { success: true };
    }
    return { success: false, error: res.error };
  };

  const handleSaveSupabaseConfig = (url: string, key: string) => {
    const nextState: AppDatabaseState = {
      ...databaseState,
      supabaseConfig: {
        projectUrl: url,
        anonKey: key,
        isConnected: Boolean(url && key),
        lastSyncedAt: new Date().toISOString()
      }
    };
    saveDatabaseState(nextState);
    setDatabaseState(nextState);
    showToast(language === 'si' ? 'Supabase සැකසුම් සුරකින ලදී!' : 'Supabase configuration saved!');
  };

  const mainBackdrop = useMemo(
    () =>
      featureBackgrounds.find(
        (bg) => bg.featureId === 'main_app_backdrop' && bg.isActive && Boolean(bg.imageUrl)
      ) || null,
    [featureBackgrounds]
  );

  // Stage 1: Splash Screen
  if (launchStage === 'splash') {
    return <SplashScreen onComplete={handleSplashComplete} />;
  }

  // Stage 2: First-time Welcome Screen
  if (launchStage === 'welcome') {
    return (
      <WelcomeScreen
        language={language}
        onToggleLanguage={() => setLanguage(language === 'si' ? 'en' : 'si')}
        onGetStarted={handleWelcomeGetStarted}
      />
    );
  }

  // Active tab mapping for bottom nav highlight
  const activeBottomTab: MobileTabId =
    activeView === 'admin' ? 'more' : activeView;

  return (
    <div className="relative min-h-[100dvh] bg-[#042422] text-white flex flex-col font-sans transition-colors duration-200">
      {/* Full-Screen Sri Lankan Mountain Pass & Bus Photographic Backdrop (Admin-Customizable) */}
      <div className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden">
        <picture>
          {mainBackdrop?.mobileImageUrl && (
            <source
              media="(max-width: 639px)"
              srcSet={mainBackdrop.mobileImageUrl}
            />
          )}
          <img
            src={mainBackdrop?.imageUrl || INTERFACE_BACKGROUND_IMAGE}
            alt="Sri Lankan Scenic Mountain Road & Express Coach"
            className="w-full h-full object-cover object-[38%_70%] sm:object-[center_65%] opacity-100 transition-opacity duration-500"
          />
        </picture>
        <div
          className="absolute inset-0"
          style={{
            background: darkMode
              ? 'linear-gradient(180deg, rgba(3,24,22,0.34) 0%, rgba(4,32,29,0.24) 45%, rgba(3,22,20,0.48) 100%)'
              : 'linear-gradient(180deg, rgba(4,36,33,0.22) 0%, rgba(4,36,33,0.14) 45%, rgba(3,26,24,0.36) 100%)'
          }}
        />
      </div>

      {/* Case A Demo Key Google Maps Quota Notice */}
      {gmpQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {/* Toast Notification Alert */}
      {toastMessage && (
        <div className="fixed top-16 right-4 left-4 sm:left-auto sm:right-6 z-50 sm:max-w-sm px-4 py-3 bg-[#042E2A]/95 backdrop-blur-xl text-white text-xs font-semibold rounded-2xl shadow-2xl border border-[#2EE59D]/50 flex items-center gap-2.5 animate-screen-enter">
          <CheckCircle2 className="w-4 h-4 text-[#2EE59D] shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Compact App Top Bar */}
      <Header
        language={language}
        activeView={activeView}
        isAdminAuthenticated={isAdminAuthenticated}
        onSelectView={handleSelectView}
        onAdminLogout={handleAdminLogout}
        onToggleLanguage={() => setLanguage(language === 'si' ? 'en' : 'si')}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode(!darkMode)}
        onOpenShareModal={() => setShowShareModal(true)}
      />

      {/* Scrollable App Viewport with safe bottom clearance for Mobile Bottom Nav */}
      <main className="relative z-10 flex-1 pb-24 lg:pb-10 overflow-x-hidden">
        {activeView === 'home' && (
          <div>
            {/* Journey Planner Hero Card */}
            <HeroSearch
              language={language}
              advertisements={advertisements}
              featureBackgrounds={featureBackgrounds}
              routeNumberQuery={routeNumberQuery}
              origin={origin}
              destination={destination}
              selectedCategory={selectedCategory}
              recentSearches={recentSearches}
              onRouteNumberChange={setRouteNumberQuery}
              onOriginChange={(val) => {
                setOrigin(val);
                setSelectedOriginGeo(null);
              }}
              onDestinationChange={(val) => {
                setDestination(val);
                setSelectedDestGeo(null);
              }}
              onCategoryChange={setSelectedCategory}
              onSwapLocations={handleSwapLocations}
              onSearchSubmit={handleSearchSubmit}
              onQuickRouteSelect={handleQuickRouteSelect}
              onSelectRecentSearch={handleSelectRecentSearch}
              onClearRecentSearches={handleClearRecentSearches}
              onResetFilters={handleResetFilters}
              onOpenLocationFinder={(q) => {
                if (q) setLocationExploreQuery(q);
                handleSelectView('map');
              }}
              onOpenColomboUrban={() => handleSelectView('urban')}
            />

            {/* Main Search Results Feed */}
            <div ref={resultsSectionRef} className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-4 border-b border-white/15">
                <div>
                  <div className="flex items-center gap-2 text-xs text-teal-100/85 flex-wrap tabular-nums">
                    <span className="font-semibold text-white">
                      {databaseState.routes.length} {language === 'si' ? 'මුළු මාර්ග' : 'Total Routes'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {origin ? (
                        <span className="font-bold text-[#2EE59D]">{origin}</span>
                      ) : (
                        language === 'si' ? 'සියලු ආරම්භ' : 'Any Origin'
                      )}{' '}
                      ➔{' '}
                      {destination ? (
                        <span className="font-bold text-rose-300">{destination}</span>
                      ) : (
                        language === 'si' ? 'සියලු ගමනාන්ත' : 'Any Destination'
                      )}
                    </span>
                    {origin && destination && (
                      <>
                        <span aria-hidden="true">·</span>
                        {matchedRouteResults.length > 0 || smartJourneyPlan?.hasDirectBus ? (
                          <span className="text-[#2EE59D] font-bold">
                            {language === 'si'
                              ? 'සෘජු බස් රථ පවතී (Direct Bus Available)'
                              : 'Direct Bus Available'}
                          </span>
                        ) : (
                          <span className="text-red-300 font-bold">
                            තනි බස් රථ නොමැත · No Direct Bus Available
                          </span>
                        )}
                      </>
                    )}
                  </div>

                  <h2 className="text-lg sm:text-2xl font-extrabold text-white mt-0.5 tabular-nums drop-shadow-sm">
                    {language === 'si' ? 'ගැලපෙන බස් රථ සේවාවන්' : 'Matching Bus Services'}
                    <span className="text-sm font-mono font-extrabold text-[#2EE59D] ml-2">
                      ({matchedRouteResults.length})
                    </span>
                  </h2>
                </div>

                {/* Sort & Admin Quick Add */}
                <div className="flex items-center gap-2.5 w-full sm:w-auto justify-between sm:justify-end">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-teal-100/85 font-semibold flex items-center gap-1">
                      <ArrowUpDown className="w-3.5 h-3.5 text-[#2EE59D]" />
                      <span className="hidden sm:inline">{language === 'si' ? 'පිළිවෙළ:' : 'Sort:'}</span>
                    </span>
                    <select
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value as any)}
                      className="h-9 px-3 rounded-xl border border-white/15 bg-[#042E2A]/95 text-white text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#2EE59D]"
                    >
                      <option value="departure" className="bg-[#042E2A] text-white">
                        {language === 'si' ? 'පිටත්වන වේලාව (00:00 – 23:59)' : 'Departure Time (00:00 – 23:59)'}
                      </option>
                      <option value="route" className="bg-[#042E2A] text-white">{language === 'si' ? 'මාර්ග අංකය' : 'Route Number'}</option>
                      <option value="distance" className="bg-[#042E2A] text-white">{language === 'si' ? 'දුර (වැඩිම)' : 'Distance'}</option>
                      <option value="stops" className="bg-[#042E2A] text-white">{language === 'si' ? 'නැවතුම් ගණන' : 'Stops Count'}</option>
                    </select>
                  </div>

                  {isAdminAuthenticated && (
                    <button
                      type="button"
                      onClick={() => setEditingRoute('NEW')}
                      className="min-h-[38px] px-3.5 rounded-xl bg-[#2EE59D] hover:bg-[#49EEA8] text-[#042422] text-xs font-extrabold flex items-center gap-1 shadow-xs transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{language === 'si' ? 'නව මාර්ගයක්' : 'Add Route'}</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Smart Location Identification & Duplicate Name Disambiguation */}
              {hasActiveSearch && (originResolution || destResolution) && (
                <div className="mt-4">
                  <LocationDisambiguationBanner
                    language={language}
                    originResolution={originResolution}
                    destResolution={destResolution}
                    selectedOriginGeo={effectiveOriginGeoLock}
                    selectedDestGeo={effectiveDestGeoLock}
                    onSelectOriginGeo={(loc) => setSelectedOriginGeo(loc)}
                    onSelectDestGeo={(loc) => setSelectedDestGeo(loc)}
                  />
                </div>
              )}

              {/* LankaBus Go Smart Journey Planner (Point-to-Point Direct & Transfer Analysis) */}
              {smartJourneyPlan && (
                <div className="mt-5">
                  <SmartJourneyPlannerPanel
                    plan={smartJourneyPlan}
                    language={language}
                    onViewRouteMap={(r) => handleOpenRouteMap(r, null)}
                    onViewUrbanRoute={(urbanRouteId, institutionId) => {
                      setUrbanFocusTarget({ routeId: urbanRouteId, institutionId });
                      handleSelectView('urban');
                    }}
                    onResetFilters={handleResetFilters}
                  />
                </div>
              )}

              {/* Chronological Departure Schedule Board (00:00 -> 23:59) */}
              {hasActiveSearch && chronologicalSchedule.scheduledTrips.length > 0 && (
                <section className="mt-5 bg-[#042A27]/38 backdrop-blur-md rounded-3xl border border-white/22 overflow-hidden shadow-xl">
                  <div className="px-4 sm:px-5 py-3.5 bg-[#031F1D]/40 border-b border-white/15 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4 text-[#2EE59D]" />
                      <h3 className="text-sm font-extrabold text-white">
                        {language === 'si'
                          ? 'පිටත්වීමේ කාලසටහන (00:00 – 23:59)'
                          : 'Chronological Departure Schedule (00:00 – 23:59)'}
                      </h3>
                    </div>
                    <span className="text-[11px] font-mono font-bold text-[#2EE59D] tabular-nums">
                      {chronologicalSchedule.scheduledTrips.length}{' '}
                      {language === 'si' ? 'ගමන් වාර' : 'timed departures'}
                    </span>
                  </div>

                  <div className="divide-y divide-white/10 max-h-[380px] overflow-y-auto">
                    {chronologicalSchedule.scheduledTrips.map((trip) => {
                      const res = trip.matchResult;
                      const omitPerTripCompany = hasHighFrequencyRosterDirection(res.route);
                      const boardingLabel = res.boardingStop
                        ? language === 'si'
                          ? res.boardingStop.townSi
                          : res.boardingStop.townEn
                        : language === 'si'
                        ? res.matchedDirection.originSi
                        : res.matchedDirection.originEn;

                      const dropoffLabel = res.dropoffStop
                        ? language === 'si'
                          ? res.dropoffStop.townSi
                          : res.dropoffStop.townEn
                        : language === 'si'
                        ? res.matchedDirection.destinationSi
                        : res.matchedDirection.destinationEn;

                      return (
                        <div
                          key={trip.id}
                          className="px-4 sm:px-5 py-3 flex items-center justify-between gap-3 hover:bg-white/5 transition-colors"
                        >
                          <div className="flex items-center gap-3 sm:gap-4 min-w-0">
                            <div className="w-16 sm:w-20 shrink-0">
                              <div className="font-mono font-extrabold text-sm sm:text-base text-[#2EE59D] tabular-nums">
                                {trip.departure24h}
                              </div>
                            </div>

                            <span className="px-2 py-0.5 rounded-md font-mono font-extrabold text-[11px] bg-[#2EE59D]/15 text-[#2EE59D] border border-[#2EE59D]/35 shrink-0 tabular-nums">
                              {res.route.routeNumber}
                            </span>

                            <div className="min-w-0">
                              <div className="text-xs sm:text-sm font-bold text-white truncate">
                                {boardingLabel} <span className="text-[#2EE59D]">➔</span> {dropoffLabel}
                              </div>
                              <div className="text-[11px] text-teal-100/80 truncate flex items-center gap-1.5">
                                {!omitPerTripCompany && (
                                  <>
                                    <span>{formatCleanOperatorLabel(res.route, language)}</span>
                                    <span aria-hidden="true">·</span>
                                  </>
                                )}
                                <span className={res.isDirectRoute ? 'text-[#2EE59D] font-semibold' : ''}>
                                  {res.isDirectRoute
                                    ? language === 'si'
                                      ? 'සෘජු'
                                      : 'Direct'
                                    : language === 'si'
                                    ? 'හරහා'
                                    : 'Passing Through'}
                                </span>
                                {res.route.fareLkr && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="font-mono font-bold text-[#2EE59D] tabular-nums">
                                      LKR {res.route.fareLkr.toLocaleString()}
                                    </span>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleOpenRouteMap(res.route, res)}
                            aria-label={`View on map for route ${res.route.routeNumber}`}
                            className="min-h-[38px] px-3 rounded-xl bg-[#0D7A71] hover:bg-[#109186] border border-white/15 text-white text-xs font-bold flex items-center gap-1 shrink-0 transition-colors cursor-pointer"
                          >
                            <MapPin className="w-3.5 h-3.5 text-[#2EE59D]" />
                            <span className="hidden sm:inline">{language === 'si' ? 'සිතියම' : 'View on Map'}</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  {chronologicalSchedule.unscheduledResults.length > 0 && (
                    <div className="px-4 sm:px-5 py-2 bg-[#031F1D]/36 border-t border-white/12 text-[11px] text-teal-100/85">
                      + {chronologicalSchedule.unscheduledResults.length}{' '}
                      {language === 'si'
                        ? 'වේලාවන් සටහන් නොකළ අමතර බස් මාර්ග පහතින් දැක්වේ.'
                        : 'additional matching route(s) without fixed departure times listed below.'}
                    </div>
                  )}
                </section>
              )}

              {/* Additive Google Maps Destination Discovery when exact town search has no direct match */}
              {hasActiveSearch &&
                matchedRouteResults.length === 0 &&
                !smartJourneyPlan?.bestOption &&
                !transferSearchResult &&
                (destination.trim() || origin.trim()) && (
                  <div className="mt-5">
                    <DestinationMapFallbackPanel
                      query={destination.trim() || origin.trim()}
                      routes={databaseState.routes}
                      stops={databaseState.stops}
                      language={language}
                      onViewOnMap={(r, q) => handleOpenRouteMap(r, null, q)}
                      onOpenColomboUrban={() => handleSelectView('urban')}
                    />
                  </div>
                )}

              {/* Matched Bus Cards OR Smart Bus Transfer Finder */}
              <div className="mt-5 space-y-4">
                {matchedRouteResults.length === 0 ? (
                  smartJourneyPlan ? null : transferSearchResult ? (
                    <SmartTransferFinderSection
                      result={transferSearchResult}
                      language={language}
                      onViewRouteMap={(r) => handleOpenRouteMap(r, null)}
                      onResetFilters={handleResetFilters}
                    />
                  ) : (
                    <div className="text-center py-14 px-4 bg-[#042A27]/38 backdrop-blur-md rounded-3xl border border-white/22 shadow-xl">
                      <Navigation className="w-11 h-11 text-teal-200/40 mx-auto mb-3" />
                      <h3 className="text-base font-bold text-white">
                        {language === 'si'
                          ? 'මෙම සෙවුමට ගැලපෙන බස් රථ සේවාවක් හමු නොවීය'
                          : 'No matching bus route services found'}
                      </h3>
                      <p className="text-xs text-teal-100/80 max-w-md mx-auto mt-1 mb-4">
                        {language === 'si'
                          ? 'ආරම්භක සහ ගමනාන්ත නගරය නිවැරදිව පරීක්ෂා කරන්න, නැතහොත් සියලුම මාර්ග බලන්න.'
                          : 'Check your starting and destination towns, or reset filters to view all routes.'}
                      </p>
                      <button
                        type="button"
                        onClick={handleResetFilters}
                        className="min-h-[44px] px-5 py-2 text-xs font-extrabold rounded-xl bg-[#2EE59D] text-[#042422] hover:bg-[#49EEA8] transition-colors cursor-pointer"
                      >
                        {language === 'si' ? 'සියලුම මාර්ග පෙන්වන්න' : 'Show All Routes'}
                      </button>
                    </div>
                  )
                ) : (
                  <>
                    {visibleMatchedRoutes.map((result) => (
                      <DatabaseRouteCard
                        key={`${result.route.id}_${result.matchedDirection.direction_id}`}
                        route={result.route}
                        allStops={databaseState.stops}
                        matchResult={result}
                        featureBackgrounds={featureBackgrounds}
                        language={language}
                        onViewMap={(r, mr) => handleOpenRouteMap(r, mr || result)}
                      />
                    ))}

                    {visibleMatchedRoutes.length < matchedRouteResults.length && (
                      <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
                        <button
                          type="button"
                          onClick={() => setVisibleHomeCount((prev) => prev + 25)}
                          className="w-full sm:w-auto min-h-[46px] px-6 rounded-2xl bg-[#0D7A71]/90 hover:bg-[#109186] text-white border border-white/20 text-xs font-extrabold shadow-lg transition-colors cursor-pointer"
                        >
                          {language === 'si'
                            ? `තවත් මාර්ග පෙන්වන්න (+${Math.min(25, matchedRouteResults.length - visibleMatchedRoutes.length)} / ඉතිරි ${matchedRouteResults.length - visibleMatchedRoutes.length})`
                            : `Show More Routes (+${Math.min(25, matchedRouteResults.length - visibleMatchedRoutes.length)} of ${matchedRouteResults.length - visibleMatchedRoutes.length} remaining)`}
                        </button>
                        <button
                          type="button"
                          onClick={() => setVisibleHomeCount(matchedRouteResults.length)}
                          className="w-full sm:w-auto min-h-[46px] px-5 rounded-2xl bg-[#042A27]/65 hover:bg-[#063A35]/80 text-[#2EE59D] border border-[#2EE59D]/35 text-xs font-bold transition-colors cursor-pointer"
                        >
                          {language === 'si'
                            ? `සියලුම මාර්ග ${matchedRouteResults.length} පෙන්වන්න`
                            : `Show All ${matchedRouteResults.length} Routes`}
                        </button>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {activeView === 'routes' && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-8 space-y-5 animate-screen-enter">
            {/* Routes Directory Heading Directly Over Scenic Hill Road Backdrop */}
            <div className="px-1 flex flex-col sm:flex-row sm:items-end justify-between gap-2 text-white">
              <div>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight drop-shadow-[0_2px_10px_rgba(0,0,0,0.75)]">
                  {language === 'si' ? 'සියලුම බස් මාර්ග නාමාවලිය' : 'All Sri Lanka Bus Routes'}
                </h1>
                <p className="text-xs sm:text-sm text-teal-100/90 tabular-nums mt-0.5 drop-shadow-sm">
                  {directoryResults.length} / {databaseState.routes.length}{' '}
                  {language === 'si' ? 'බස් මාර්ග සේවාවන්' : 'bus route services'}
                </p>
              </div>
            </div>

            {/* Routes Directory Filter Card */}
            <div className="bg-[#042A27]/38 backdrop-blur-md rounded-3xl p-4 sm:p-6 border border-white/22 shadow-xl space-y-4 text-white">
              <div className="flex flex-col md:flex-row gap-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[#2EE59D] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={directoryQuery}
                    onChange={(e) => setDirectoryQuery(e.target.value)}
                    placeholder={
                      language === 'si'
                        ? 'මාර්ග අංකය, නගරය හෝ බස් සමාගම අනුව පෙරන්න...'
                        : 'Filter by route number, city, or bus operator...'
                    }
                    className="w-full h-11 pl-10 pr-10 rounded-2xl bg-[#031F1D]/45 border border-white/20 text-sm text-white placeholder:text-teal-100/55 focus:outline-none focus:ring-2 focus:ring-[#2EE59D]"
                  />
                  {directoryQuery && (
                    <button
                      type="button"
                      onClick={() => setDirectoryQuery('')}
                      aria-label="Clear filter"
                      className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] flex items-center justify-center text-teal-200/70 hover:text-white"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as any)}
                  className="h-11 px-3 rounded-2xl border border-white/20 bg-[#031F1D]/55 text-white text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#2EE59D]"
                >
                  <option value="departure" className="bg-[#042E2A] text-white">
                    {language === 'si' ? 'පිටත්වන වේලාව (00:00 – 23:59)' : 'Departure Time (00:00 – 23:59)'}
                  </option>
                  <option value="route" className="bg-[#042E2A] text-white">{language === 'si' ? 'මාර්ග අංකය' : 'Route Number'}</option>
                  <option value="distance" className="bg-[#042E2A] text-white">{language === 'si' ? 'දුර (වැඩිම)' : 'Distance'}</option>
                  <option value="stops" className="bg-[#042E2A] text-white">{language === 'si' ? 'නැවතුම් ගණන' : 'Stops Count'}</option>
                </select>
              </div>

              <div className="flex items-center gap-1 p-1 bg-[#031F1D]/45 border border-white/18 rounded-xl overflow-x-auto">
                {[
                  { id: 'ALL', labelEn: 'All', labelSi: 'සියලුම' },
                  { id: 'Normal Fare', labelEn: 'Normal', labelSi: 'සාමාන්‍ය' },
                  { id: 'Semi-Luxury', labelEn: 'Semi-Lux', labelSi: 'අර්ධ සුඛෝපභෝගී' },
                  { id: 'Luxury A/C', labelEn: 'A/C', labelSi: 'වායුසමනය' },
                  { id: 'Super Luxury', labelEn: 'Super Lux', labelSi: 'අධි සුඛෝපභෝගී' }
                ].map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCategory(cat.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 min-h-[36px] transition-colors cursor-pointer ${
                      selectedCategory === cat.id
                        ? 'bg-[#2EE59D] text-[#042422] shadow-2xs'
                        : 'text-teal-100/85 hover:text-white'
                    }`}
                  >
                    {language === 'si' ? cat.labelSi : cat.labelEn}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-4">
              {visibleDirectoryRoutes.map((result) => (
                <DatabaseRouteCard
                  key={`${result.route.id}_${result.matchedDirection.direction_id}`}
                  route={result.route}
                  allStops={databaseState.stops}
                  matchResult={result}
                  featureBackgrounds={featureBackgrounds}
                  language={language}
                  onViewMap={(r, mr) => handleOpenRouteMap(r, mr || result, '')}
                />
              ))}

              {visibleDirectoryRoutes.length < directoryResults.length && (
                <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => setVisibleDirectoryCount((prev) => prev + 25)}
                    className="w-full sm:w-auto min-h-[46px] px-6 rounded-2xl bg-[#0D7A71]/90 hover:bg-[#109186] text-white border border-white/20 text-xs font-extrabold shadow-lg transition-colors cursor-pointer"
                  >
                    {language === 'si'
                      ? `තවත් මාර්ග පෙන්වන්න (+${Math.min(25, directoryResults.length - visibleDirectoryRoutes.length)} / ඉතිරි ${directoryResults.length - visibleDirectoryRoutes.length})`
                      : `Show More Routes (+${Math.min(25, directoryResults.length - visibleDirectoryRoutes.length)} of ${directoryResults.length - visibleDirectoryRoutes.length} remaining)`}
                  </button>
                  <button
                    type="button"
                    onClick={() => setVisibleDirectoryCount(directoryResults.length)}
                    className="w-full sm:w-auto min-h-[46px] px-5 rounded-2xl bg-[#042A27]/65 hover:bg-[#063A35]/80 text-[#2EE59D] border border-[#2EE59D]/35 text-xs font-bold transition-colors cursor-pointer"
                  >
                    {language === 'si'
                      ? `සියලුම මාර්ග ${directoryResults.length} පෙන්වන්න`
                      : `Show All ${directoryResults.length} Routes`}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {activeView === 'urban' && (
          <Suspense
            fallback={
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
                <div className="rounded-3xl bg-[#042A27]/65 border border-white/15 p-8 text-center text-sm text-teal-100">
                  {language === 'si'
                    ? 'Colombo Urban Services පූරණය වෙමින් පවතී...'
                    : 'Loading Colombo Urban Services...'}
                </div>
              </div>
            }
          >
            <ColomboUrbanServicesView
              language={language}
              initialRouteId={urbanFocusTarget?.routeId}
              initialInstitutionId={urbanFocusTarget?.institutionId}
            />
          </Suspense>
        )}

        {activeView === 'map' && (
          <MapHubView
            routes={databaseState.routes}
            stops={databaseState.stops}
            language={language}
            initialLocationQuery={locationExploreQuery}
            onOpenRouteMap={(route) => setActiveMapRoute(route)}
          />
        )}

        {activeView === 'more' && (
          <MoreMenuView
            language={language}
            darkMode={darkMode}
            isAdminAuthenticated={isAdminAuthenticated}
            totalRoutes={databaseState.routes.length}
            totalStops={databaseState.stops.length}
            onToggleLanguage={() => setLanguage(language === 'si' ? 'en' : 'si')}
            onToggleDarkMode={() => setDarkMode(!darkMode)}
            onOpenAdmin={() => handleSelectView('admin')}
            onAdminLogout={handleAdminLogout}
            onOpenSupabaseSync={() => setShowSupabaseSync(true)}
            onOpenShareModal={() => setShowShareModal(true)}
            onReplayWelcome={() => setLaunchStage('welcome')}
            onOpenColomboUrban={() => handleSelectView('urban')}
          />
        )}

        {activeView === 'admin' && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 animate-screen-enter text-slate-900 dark:text-[#F2F7F4]">
            <Suspense
              fallback={
                <div className="rounded-3xl bg-[#042A27]/65 border border-white/15 p-8 text-center text-sm text-teal-100">
                  {language === 'si' ? 'පරිපාලක පුවරුව පූරණය වෙමින් පවතී...' : 'Loading Admin Dashboard...'}
                </div>
              }
            >
              <AdminDashboard
                databaseState={databaseState}
                advertisements={advertisements}
                featureBackgrounds={featureBackgrounds}
                bugReports={bugReports}
                language={language}
                onAddRoute={() => setEditingRoute('NEW')}
                onEditRoute={(route) => setEditingRoute(route)}
                onDeleteRoute={handleDeleteRoute}
                onViewRouteMap={(route) => setActiveMapRoute(route)}
                onOpenSupabaseSync={() => setShowSupabaseSync(true)}
                onUpdateDatabaseState={handleUpdateDatabaseState}
                onAdvertisementsChange={handleAdvertisementsChange}
                onBackgroundsChange={handleFeatureBackgroundsChange}
                onBugReportsChange={handleBugReportsChange}
                onLogout={handleAdminLogout}
              />
            </Suspense>
          </div>
        )}
      </main>

      {/* Desktop Footer (Hidden on Mobile where BottomNavBar anchors the experience) */}
      <footer className="relative z-10 hidden lg:block border-t border-white/18 bg-[#042422]/42 backdrop-blur-md text-teal-100/85 text-xs py-6">
        <div className="max-w-7xl mx-auto px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <span className="font-extrabold text-[#2EE59D]">LankaBus Go</span>
            <span aria-hidden="true">·</span>
            <span>Your Journey. Our Information.</span>
          </div>
          <div className="flex items-center gap-4 text-[11px] font-mono tabular-nums">
            <span>{databaseState.routes.length} Active Routes</span>
            <span aria-hidden="true">·</span>
            <span>SLTB: 011 258 1120</span>
            <span aria-hidden="true">·</span>
            <span>Expressway: 1969</span>
          </div>
        </div>
      </footer>

      {/* Mobile Native Bottom Navigation Bar */}
      <BottomNavBar
        activeTab={activeBottomTab}
        language={language}
        onSelectTab={handleBottomTabSelect}
      />

      {/* Interactive Road Map Modal */}
      {activeMapRoute && (
        <div className="text-slate-900 dark:text-[#F2F7F4]">
          <Suspense fallback={null}>
            <RouteMapModal
              route={activeMapRoute}
              stops={databaseState.stops}
              language={language}
              matchResult={activeMapMatchResult}
              searchedDestinationQuery={activeMapDestQuery}
              onClose={() => {
                setActiveMapRoute(null);
                setActiveMapMatchResult(null);
                setActiveMapDestQuery('');
              }}
              onEditRoute={(route) => {
                setActiveMapRoute(null);
                setActiveMapMatchResult(null);
                setEditingRoute(route);
              }}
            />
          </Suspense>
        </div>
      )}

      {/* Route Editor Modal (Add / Edit) */}
      {editingRoute && (
        <div className="text-slate-900 dark:text-[#F2F7F4]">
          <Suspense fallback={null}>
            <RouteEditorModal
              initialRoute={editingRoute === 'NEW' ? null : editingRoute}
              existingRoutes={databaseState.routes}
              existingRecordNumbers={databaseState.routes.map((r) => r.recordNumber)}
              existingOperators={databaseState.operators.map((o) => o.name)}
              language={language}
              onClose={() => setEditingRoute(null)}
              onSave={handleSaveRoute}
            />
          </Suspense>
        </div>
      )}

      {/* Supabase SQL & Sync Modal */}
      {showSupabaseSync && (
        <div className="text-slate-900 dark:text-[#F2F7F4]">
          <Suspense fallback={null}>
            <SupabaseSyncModal
              databaseState={databaseState}
              language={language}
              onClose={() => setShowSupabaseSync(false)}
              onImportJson={handleImportJson}
              onResetToPdf={handleResetToPdf}
              onSaveSupabaseConfig={handleSaveSupabaseConfig}
            />
          </Suspense>
        </div>
      )}

      {/* Admin Login Modal */}
      {showAdminLoginModal && (
        <div className="text-slate-900 dark:text-[#F2F7F4]">
          <AdminLoginModal
            language={language}
            onClose={() => setShowAdminLoginModal(false)}
            onSuccess={handleAdminLoginSuccess}
          />
        </div>
      )}

      {/* Share / QR Modal */}
      {showShareModal && (
        <div className="text-slate-900 dark:text-[#F2F7F4]">
          <ShareModal
            language={language}
            onClose={() => setShowShareModal(false)}
          />
        </div>
      )}
    </div>
  );
}
