import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  Polyline,
  useMap,
  useMapsLibrary
} from '@vis.gl/react-google-maps';
import {
  Building2,
  Bus,
  CheckCircle2,
  Compass,
  ExternalLink,
  AlertTriangle,
  GraduationCap,
  HeartPulse,
  Landmark,
  Loader2,
  MapPin,
  Maximize2,
  Minus,
  Navigation,
  Plus,
  Search,
  ShoppingBag,
  Train,
  Trees,
  X
} from 'lucide-react';
import { Language } from '../types/bus';
import {
  ColomboInstitution,
  ColomboRouteInstitutionLink,
  ColomboUrbanRoute,
  InstitutionCategory,
  ResolvedGooglePlaceData,
  ResolvedUrbanRoutePath
} from '../types/colomboUrban';
import {
  CATEGORY_LABELS,
  COLOMBO_INSTITUTIONS,
  COLOMBO_URBAN_ROUTES,
  getInstitutionsForRoute,
  getRoutesForInstitution,
  searchColomboUrbanInstitutions,
  searchColomboUrbanRoutes
} from '../data/colomboUrbanDatabase';
import {
  buildGoogleMapsDirectionsUrl,
  loadCachedPlaces,
  loadCachedRoutePaths,
  resolveInstitutionPlace,
  resolveInstitutionsBatch,
  resolveUrbanRoutePath
} from '../utils/colomboMapsResolver';

interface ColomboUrbanServicesViewProps {
  language: Language;
  initialRouteId?: string | null;
  initialInstitutionId?: string | null;
}

type UrbanPanelMode = 'routes' | 'institutions';

const COLOMBO_CENTER = { lat: 6.9271, lng: 79.8612 };
const GMP_ATTRIBUTION_ID = 'gmp_mcp_codeassist_v1_aistudio';

function renderCategoryIcon(category: InstitutionCategory, className = 'w-4 h-4') {
  switch (category) {
    case 'HOSPITAL':
      return <HeartPulse className={className} />;
    case 'SCHOOL':
    case 'UNIVERSITY':
      return <GraduationCap className={className} />;
    case 'GOVERNMENT':
    case 'BANK':
      return <Landmark className={className} />;
    case 'RAILWAY':
      return <Train className={className} />;
    case 'MALL':
      return <ShoppingBag className={className} />;
    case 'PARK':
      return <Trees className={className} />;
    case 'RELIGIOUS':
      return <Compass className={className} />;
    default:
      return <Building2 className={className} />;
  }
}

interface InnerMapControllerProps {
  language: Language;
  selectedRoute: ColomboUrbanRoute | null;
  routeInstitutions: Array<{
    institution: ColomboInstitution;
    link: ColomboRouteInstitutionLink;
  }>;
  selectedInstitution: ColomboInstitution | null;
  categoryFilter: InstitutionCategory | 'ALL';
  resolvedPlaces: Record<string, ResolvedGooglePlaceData>;
  onPlacesUpdated: React.Dispatch<React.SetStateAction<Record<string, ResolvedGooglePlaceData>>>;
  activeRoutePath: ResolvedUrbanRoutePath | null;
  onRoutePathUpdated: (path: ResolvedUrbanRoutePath | null) => void;
  onSyncStatusChange: (status: { loadingRoute: boolean; loadingPins: boolean }) => void;
  openInfoId: string | null;
  onSelectMarker: (institutionId: string | null) => void;
  onSelectRouteById: (routeId: string) => void;
  zoomDeltaRequest: { delta: number; nonce: number } | null;
  fitTriggerNonce: number;
}

const ColomboUrbanMapContent: React.FC<InnerMapControllerProps> = ({
  language,
  selectedRoute,
  routeInstitutions,
  selectedInstitution,
  categoryFilter,
  resolvedPlaces,
  onPlacesUpdated,
  activeRoutePath,
  onRoutePathUpdated,
  onSyncStatusChange,
  openInfoId,
  onSelectMarker,
  onSelectRouteById,
  zoomDeltaRequest,
  fitTriggerNonce
}) => {
  const map = useMap();
  const placesLib = useMapsLibrary('places');
  const routesLib = useMapsLibrary('routes');
  const markerElementsRef = useRef<Record<string, google.maps.marker.AdvancedMarkerElement | null>>({});

  useEffect(() => {
    if (!map || !zoomDeltaRequest) return;
    const curr = map.getZoom() ?? 12;
    map.setZoom(Math.max(9, Math.min(19, curr + zoomDeltaRequest.delta)));
  }, [map, zoomDeltaRequest]);

  useEffect(() => {
    if (!map || fitTriggerNonce === 0 || !activeRoutePath) return;
    if (activeRoutePath.viewport) {
      const bounds = new google.maps.LatLngBounds(
        { lat: activeRoutePath.viewport.south, lng: activeRoutePath.viewport.west },
        { lat: activeRoutePath.viewport.north, lng: activeRoutePath.viewport.east }
      );
      map.fitBounds(bounds, { top: 48, right: 36, bottom: 48, left: 36 });
    } else if (activeRoutePath.path.length > 0) {
      const bounds = new google.maps.LatLngBounds();
      activeRoutePath.path.forEach((pt) => bounds.extend(pt));
      map.fitBounds(bounds, { top: 48, right: 36, bottom: 48, left: 36 });
    }
  }, [map, fitTriggerNonce, activeRoutePath]);

  // Resolve route polyline & fit map bounds whenever selectedRoute changes
  useEffect(() => {
    if (!selectedRoute) {
      onRoutePathUpdated(null);
      return;
    }

    const cached = loadCachedRoutePaths()[selectedRoute.id];
    if (cached) {
      onRoutePathUpdated(cached);
    }

    if (!routesLib) return;

    let cancelled = false;
    onSyncStatusChange({ loadingRoute: !cached, loadingPins: false });

    void resolveUrbanRoutePath(routesLib, selectedRoute).then(({ data }) => {
      if (cancelled) return;
      onRoutePathUpdated(data);
      onSyncStatusChange({ loadingRoute: false, loadingPins: false });

      if (map && data) {
        if (data.viewport) {
          const bounds = new google.maps.LatLngBounds(
            { lat: data.viewport.south, lng: data.viewport.west },
            { lat: data.viewport.north, lng: data.viewport.east }
          );
          map.fitBounds(bounds, { top: 48, right: 36, bottom: 48, left: 36 });
        } else if (data.path.length > 0) {
          const bounds = new google.maps.LatLngBounds();
          data.path.forEach((pt) => bounds.extend(pt));
          map.fitBounds(bounds, { top: 48, right: 36, bottom: 48, left: 36 });
        }
      }
    });

    return () => {
      cancelled = true;
    };
  }, [selectedRoute, routesLib, map]);

  // Fit bounds when cached route path is loaded initially
  useEffect(() => {
    if (!map || !activeRoutePath || selectedInstitution) return;
    if (activeRoutePath.viewport) {
      const bounds = new google.maps.LatLngBounds(
        { lat: activeRoutePath.viewport.south, lng: activeRoutePath.viewport.west },
        { lat: activeRoutePath.viewport.north, lng: activeRoutePath.viewport.east }
      );
      map.fitBounds(bounds, { top: 48, right: 36, bottom: 48, left: 36 });
    }
  }, [map, activeRoutePath?.routeId]);

  // Resolve places for institutions on the currently selected route
  useEffect(() => {
    if (!placesLib || !selectedRoute || routeInstitutions.length === 0) return;

    let cancelled = false;
    const institutionsList = routeInstitutions.map((item) => item.institution);
    onSyncStatusChange({ loadingRoute: false, loadingPins: true });

    void resolveInstitutionsBatch(placesLib, institutionsList, (resolvedItem) => {
      if (cancelled) return;
      onPlacesUpdated((prev) => ({
        ...prev,
        [resolvedItem.institutionId]: resolvedItem
      }));
    }).then(({ resolved }) => {
      if (cancelled) return;
      onPlacesUpdated((prev) => ({ ...prev, ...resolved }));
      onSyncStatusChange({ loadingRoute: false, loadingPins: false });
    });

    return () => {
      cancelled = true;
    };
  }, [selectedRoute?.id, placesLib]);

  // Resolve and pan to selectedInstitution (even when searched independently from route)
  useEffect(() => {
    if (!selectedInstitution) return;
    const existing = resolvedPlaces[selectedInstitution.id] || loadCachedPlaces()[selectedInstitution.id];
    if (existing) {
      if (map) {
        map.panTo(existing.location);
        const currentZoom = map.getZoom() ?? 12;
        if (currentZoom < 14) map.setZoom(15);
      }
      return;
    }

    if (!placesLib) return;
    let cancelled = false;
    void resolveInstitutionPlace(placesLib, selectedInstitution).then(({ data }) => {
      if (cancelled || !data) return;
      onPlacesUpdated((prev) => ({
        ...prev,
        [data.institutionId]: data
      }));
      if (map) {
        map.panTo(data.location);
        const currentZoom = map.getZoom() ?? 12;
        if (currentZoom < 14) map.setZoom(15);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [selectedInstitution?.id, placesLib, map]);

  // Markers to render on the map: filtered route institutions + selectedInstitution (if outside current route)
  const visibleMarkers = useMemo(() => {
    const items: Array<{
      institution: ColomboInstitution;
      link?: ColomboRouteInstitutionLink;
      isSearchedFocus: boolean;
    }> = [];
    const seen = new Set<string>();

    for (const item of routeInstitutions) {
      if (categoryFilter !== 'ALL' && item.institution.category !== categoryFilter) continue;
      seen.add(item.institution.id);
      items.push({
        institution: item.institution,
        link: item.link,
        isSearchedFocus: selectedInstitution?.id === item.institution.id
      });
    }

    if (selectedInstitution && !seen.has(selectedInstitution.id)) {
      items.push({
        institution: selectedInstitution,
        link: undefined,
        isSearchedFocus: true
      });
    }

    return items;
  }, [routeInstitutions, selectedInstitution, categoryFilter]);

  const activeInfoInstitution = useMemo(() => {
    if (!openInfoId) return null;
    const found = visibleMarkers.find((m) => m.institution.id === openInfoId);
    if (found) return found;
    const fallbackInst = COLOMBO_INSTITUTIONS[openInfoId];
    return fallbackInst
      ? { institution: fallbackInst, link: undefined, isSearchedFocus: true }
      : null;
  }, [openInfoId, visibleMarkers]);

  const activeInfoPlace = activeInfoInstitution
    ? resolvedPlaces[activeInfoInstitution.institution.id]
    : undefined;
  const activeInfoAnchor = activeInfoInstitution
    ? markerElementsRef.current[activeInfoInstitution.institution.id] || null
    : null;

  const originTerminal =
    activeRoutePath && activeRoutePath.path.length > 0 ? activeRoutePath.path[0] : null;
  const destTerminal =
    activeRoutePath && activeRoutePath.path.length > 1
      ? activeRoutePath.path[activeRoutePath.path.length - 1]
      : null;

  return (
    <>
      {/* Highlighted Bus Route Corridor Polyline (Halo + Emerald Path) */}
      {activeRoutePath && activeRoutePath.path.length > 1 && (
        <>
          <Polyline
            path={activeRoutePath.path}
            strokeColor="#042422"
            strokeOpacity={0.6}
            strokeWeight={9}
            geodesic
            zIndex={1}
          />
          <Polyline
            path={activeRoutePath.path}
            strokeColor="#2EE59D"
            strokeOpacity={0.95}
            strokeWeight={5}
            geodesic
            zIndex={2}
          />
        </>
      )}

      {/* Route Start & End Terminal Markers */}
      {selectedRoute && originTerminal && (
        <AdvancedMarker
          position={originTerminal}
          title={`${selectedRoute.routeNumber} Start: ${selectedRoute.originEn}`}
          zIndex={40}
        >
          <Pin background="#042E2A" borderColor="#2EE59D" glyphColor="#2EE59D" glyphText="A" scale={1.1} />
        </AdvancedMarker>
      )}
      {selectedRoute && destTerminal && (
        <AdvancedMarker
          position={destTerminal}
          title={`${selectedRoute.routeNumber} End: ${selectedRoute.destinationEn}`}
          zIndex={40}
        >
          <Pin background="#9F1239" borderColor="#FDA4AF" glyphColor="#FFFFFF" glyphText="B" scale={1.1} />
        </AdvancedMarker>
      )}

      {/* Associated & Searched Institution Markers */}
      {visibleMarkers.map(({ institution, link, isSearchedFocus }) => {
        const resolved = resolvedPlaces[institution.id];
        if (!resolved) return null;

        const isNearby = link?.placement === 'NEARBY';
        const isSelected = isSearchedFocus || openInfoId === institution.id;
        const catColor = CATEGORY_LABELS[institution.category]?.colorHex || '#2EE59D';

        const background = isSelected
          ? '#FFFFFF'
          : isNearby
          ? '#F59E0B'
          : catColor;
        const borderColor = isSelected ? '#042422' : '#FFFFFF';
        const glyphColor = isSelected ? '#042422' : '#FFFFFF';

        return (
          <AdvancedMarker
            key={institution.id}
            ref={(el) => {
              markerElementsRef.current[institution.id] = el;
            }}
            position={resolved.location}
            title={language === 'si' ? institution.nameSi : institution.nameEn}
            clickable
            zIndex={isSelected ? 120 : isNearby ? 20 : 30}
            onClick={() => onSelectMarker(institution.id)}
          >
            <Pin
              background={background}
              borderColor={borderColor}
              glyphColor={glyphColor}
              scale={isSelected ? 1.25 : 0.95}
            />
          </AdvancedMarker>
        );
      })}

      {/* Interactive Institution Detail InfoWindow */}
      {activeInfoInstitution && activeInfoAnchor && activeInfoPlace && (
        <InfoWindow
          anchor={activeInfoAnchor}
          onCloseClick={() => onSelectMarker(null)}
          maxWidth={330}
        >
          <div className="p-1.5 text-slate-900 space-y-2.5 max-w-[300px]">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-100 text-emerald-900 text-[10px] font-extrabold uppercase tracking-wide mb-1">
                  {language === 'si'
                    ? CATEGORY_LABELS[activeInfoInstitution.institution.category].si
                    : CATEGORY_LABELS[activeInfoInstitution.institution.category].en}
                </div>
                <h4 className="text-sm font-extrabold text-slate-900 leading-snug">
                  {language === 'si'
                    ? activeInfoInstitution.institution.nameSi
                    : activeInfoInstitution.institution.nameEn}
                </h4>
                <p className="text-[11px] font-semibold text-slate-600">
                  {language === 'si'
                    ? activeInfoInstitution.institution.nameEn
                    : activeInfoInstitution.institution.nameSi}
                </p>
              </div>
            </div>

            <div className="text-[11px] text-slate-700 leading-relaxed flex items-start gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" />
              <span>{activeInfoPlace.formattedAddress}</span>
            </div>

            {activeInfoInstitution.link && (
              <div className="flex flex-wrap gap-1.5">
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-extrabold ${
                    activeInfoInstitution.link.placement === 'ON_ROUTE'
                      ? 'bg-emerald-600 text-white'
                      : 'bg-amber-500 text-slate-950'
                  }`}
                >
                  {activeInfoInstitution.link.placement === 'ON_ROUTE'
                    ? language === 'si'
                      ? 'මාර්ගය මත (On Route)'
                      : 'Direct / On Route'
                    : language === 'si'
                    ? 'අවට ප්‍රදේශයේ (Nearby)'
                    : 'Nearby Access'}
                </span>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                    activeInfoInstitution.link.verification === 'VERIFIED_CORRIDOR'
                      ? 'bg-teal-100 text-teal-900'
                      : 'bg-amber-100 text-amber-900'
                  }`}
                >
                  {activeInfoInstitution.link.verification === 'VERIFIED_CORRIDOR'
                    ? language === 'si'
                      ? 'තහවුරු කළ කලාපය'
                      : 'Confirmed Corridor'
                    : language === 'si'
                    ? 'සිතියමෙන් තහවුරු කළ යුතු'
                    : 'Needs Map Verification'}
                </span>
              </div>
            )}

            {/* Connected Colombo Bus Routes (Clickable to highlight route) */}
            <div>
              <div className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider mb-1">
                {language === 'si'
                  ? 'සම්බන්ධ කොළඹ නාගරික බස් මාර්ග:'
                  : 'Connected Colombo Bus Routes:'}
              </div>
              <div className="flex flex-wrap gap-1">
                {getRoutesForInstitution(activeInfoInstitution.institution.id).map(({ route, link }) => {
                  const isCurrent = selectedRoute?.id === route.id;
                  return (
                    <button
                      key={route.id}
                      type="button"
                      onClick={() => onSelectRouteById(route.id)}
                      className={`px-2 py-0.5 rounded text-[11px] font-mono font-extrabold border transition-colors cursor-pointer ${
                        isCurrent
                          ? 'bg-emerald-700 text-white border-emerald-800'
                          : link.placement === 'NEARBY'
                          ? 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100'
                          : 'bg-slate-100 text-slate-800 border-slate-300 hover:bg-emerald-50'
                      }`}
                      title={`${route.originEn} - ${route.destinationEn} (${link.placement === 'ON_ROUTE' ? 'Direct' : 'Nearby'})`}
                    >
                      {route.routeNumber}
                      {link.placement === 'NEARBY' ? '*' : ''}
                    </button>
                  );
                })}
              </div>
            </div>

            {activeInfoPlace.attributions && activeInfoPlace.attributions.length > 0 && (
              <div className="text-[10px] text-slate-500 border-t border-slate-200 pt-1">
                {activeInfoPlace.attributions.map((attr, idx) => (
                  <span key={idx} className="mr-2">
                    {attr.providerURI ? (
                      <a
                        href={attr.providerURI}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline"
                      >
                        {attr.provider || 'Attribution'}
                      </a>
                    ) : (
                      attr.provider
                    )}
                  </span>
                ))}
              </div>
            )}

            <a
              href={buildGoogleMapsDirectionsUrl(
                activeInfoPlace,
                activeInfoInstitution.institution.searchQuery
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full min-h-[36px] px-3 py-1.5 rounded-lg bg-[#042422] hover:bg-[#0D7A71] text-white text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors"
            >
              <Navigation className="w-3.5 h-3.5 text-[#2EE59D]" />
              <span>
                {language === 'si' ? 'Google Maps මාර්ගෝපදේශය' : 'Directions in Google Maps'}
              </span>
              <ExternalLink className="w-3 h-3 opacity-80" />
            </a>
          </div>
        </InfoWindow>
      )}
    </>
  );
};

export const ColomboUrbanServicesView: React.FC<ColomboUrbanServicesViewProps> = ({
  language,
  initialRouteId,
  initialInstitutionId
}) => {
  const [mapsApiKey, setMapsApiKey] = useState<string>(
    () => (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) || ''
  );
  const [configLoading, setConfigLoading] = useState<boolean>(
    () => !import.meta.env.VITE_GOOGLE_MAPS_API_KEY
  );

  const [panelMode, setPanelMode] = useState<UrbanPanelMode>('routes');
  const [routeFilterQuery, setRouteFilterQuery] = useState('');
  const [institutionQuery, setInstitutionQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<InstitutionCategory | 'ALL'>('ALL');
  const [placementFilter, setPlacementFilter] = useState<'ALL' | 'ON_ROUTE' | 'NEARBY'>('ALL');

  const [selectedRouteId, setSelectedRouteId] = useState<string>(() => initialRouteId || 'CU_100');
  const [selectedInstitutionId, setSelectedInstitutionId] = useState<string | null>(
    () => initialInstitutionId || null
  );
  const [openInfoId, setOpenInfoId] = useState<string | null>(() => initialInstitutionId || null);

  useEffect(() => {
    if (initialRouteId) {
      setSelectedRouteId(initialRouteId);
      setPanelMode('routes');
    }
    if (initialInstitutionId) {
      setSelectedInstitutionId(initialInstitutionId);
      setOpenInfoId(initialInstitutionId);
    } else if (initialRouteId) {
      setSelectedInstitutionId(null);
      setOpenInfoId(null);
    }
  }, [initialRouteId, initialInstitutionId]);

  const [resolvedPlaces, setResolvedPlaces] = useState<Record<string, ResolvedGooglePlaceData>>(() =>
    loadCachedPlaces()
  );
  const [activeRoutePath, setActiveRoutePath] = useState<ResolvedUrbanRoutePath | null>(null);
  const [syncStatus, setSyncStatus] = useState({ loadingRoute: false, loadingPins: false });
  const [zoomDeltaRequest, setZoomDeltaRequest] = useState<{ delta: number; nonce: number } | null>(
    null
  );
  const [fitTriggerNonce, setFitTriggerNonce] = useState(0);

  const mapContainerRef = useRef<HTMLDivElement>(null);

  // Fallback to server runtime env if Vite build-time env var was omitted
  useEffect(() => {
    if (mapsApiKey) {
      setConfigLoading(false);
      return;
    }
    let active = true;
    void fetch('/api/maps/config')
      .then(async (res) => {
        if (res.status === 429 && typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        return res.json();
      })
      .then((payload) => {
        if (!active) return;
        if (payload?.apiKey) {
          setMapsApiKey(String(payload.apiKey));
        }
      })
      .catch(() => {
        // ignore network hiccup
      })
      .finally(() => {
        if (active) setConfigLoading(false);
      });
    return () => {
      active = false;
    };
  }, [mapsApiKey]);

  const filteredRoutes = useMemo(
    () => searchColomboUrbanRoutes(routeFilterQuery),
    [routeFilterQuery]
  );

  const selectedRoute = useMemo(
    () => COLOMBO_URBAN_ROUTES.find((r) => r.id === selectedRouteId) || null,
    [selectedRouteId]
  );

  const routeInstitutions = useMemo(
    () => (selectedRoute ? getInstitutionsForRoute(selectedRoute) : []),
    [selectedRoute]
  );

  const displayedRouteInstitutions = useMemo(() => {
    return routeInstitutions.filter(({ institution, link }) => {
      if (categoryFilter !== 'ALL' && institution.category !== categoryFilter) return false;
      if (placementFilter !== 'ALL' && link.placement !== placementFilter) return false;
      return true;
    });
  }, [routeInstitutions, categoryFilter, placementFilter]);

  const institutionSearchResults = useMemo(
    () => searchColomboUrbanInstitutions(institutionQuery, categoryFilter),
    [institutionQuery, categoryFilter]
  );

  const selectedInstitution = selectedInstitutionId
    ? COLOMBO_INSTITUTIONS[selectedInstitutionId] || null
    : null;

  const totalUniqueInstitutions = Object.keys(COLOMBO_INSTITUTIONS).length;

  const handleSelectRoute = (routeId: string) => {
    setSelectedRouteId(routeId);
    setSelectedInstitutionId(null);
    setOpenInfoId(null);
    setPlacementFilter('ALL');
  };

  const handleFocusInstitution = (institutionId: string, routeIdToHighlight?: string) => {
    if (routeIdToHighlight) {
      setSelectedRouteId(routeIdToHighlight);
    }
    setSelectedInstitutionId(institutionId);
    setOpenInfoId(institutionId);
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      mapContainerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const routeStats = useMemo(() => {
    const onRouteCount = routeInstitutions.filter((i) => i.link.placement === 'ON_ROUTE').length;
    const nearbyCount = routeInstitutions.filter((i) => i.link.placement === 'NEARBY').length;
    const verifiedCount = routeInstitutions.filter(
      (i) => i.link.verification === 'VERIFIED_CORRIDOR'
    ).length;
    const needsVerificationCount = routeInstitutions.length - verifiedCount;
    return { onRouteCount, nearbyCount, verifiedCount, needsVerificationCount };
  }, [routeInstitutions]);

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6 space-y-4 animate-screen-enter text-white">
      {/* Header Banner */}
      <div className="bg-[#042A27]/60 backdrop-blur-md rounded-3xl p-4 sm:p-5 border border-white/20 shadow-xl flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-lg bg-[#2EE59D]/15 border border-[#2EE59D]/40 text-[#2EE59D] text-[11px] font-extrabold uppercase tracking-wider">
              {language === 'si' ? 'කොළඹ නාගරික බස් සේවාව' : 'Colombo Urban Network'}
            </span>
            <span className="text-[11px] font-mono font-bold text-teal-100/80 tabular-nums">
              {COLOMBO_URBAN_ROUTES.length} {language === 'si' ? 'මාර්ග' : 'Routes'} ·{' '}
              {totalUniqueInstitutions} {language === 'si' ? 'ආයතන සහ ස්ථාන' : 'Institutions & Landmarks'}
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight mt-1">
            COLOMBO URBAN SERVICES
          </h1>
          <p className="text-xs sm:text-sm text-teal-100/85 mt-0.5">
            {language === 'si'
              ? 'කොළඹ නාගරික බස් මාර්ග 26 සහ පාසල්, රෝහල්, විශ්වවිද්‍යාල, රජයේ ආයතන Google Maps මත එකවර පරීක්ෂා කරන්න.'
              : 'Explore all 26 Colombo urban bus routes alongside hospitals, schools, universities, government offices & landmarks on Google Maps.'}
          </p>
        </div>

        {/* Mode Switcher: Bus Routes vs Institution Search */}
        <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#031F1D]/65 border border-white/20 rounded-2xl shrink-0">
          <button
            type="button"
            onClick={() => setPanelMode('routes')}
            className={`min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              panelMode === 'routes'
                ? 'bg-[#2EE59D] text-[#042422] shadow-md'
                : 'text-teal-100/85 hover:text-white'
            }`}
          >
            <Bus className="w-4 h-4 shrink-0" />
            <span>{language === 'si' ? 'බස් මාර්ග (Routes)' : 'Urban Bus Routes'}</span>
          </button>
          <button
            type="button"
            onClick={() => setPanelMode('institutions')}
            className={`min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              panelMode === 'institutions'
                ? 'bg-[#2EE59D] text-[#042422] shadow-md'
                : 'text-teal-100/85 hover:text-white'
            }`}
          >
            <Building2 className="w-4 h-4 shrink-0" />
            <span>{language === 'si' ? 'ආයතන සෙවුම (Search)' : 'Institution Search'}</span>
          </button>
        </div>
      </div>

      {/* Category Filter Strip (Works across both Map markers and Institution list) */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {(Object.keys(CATEGORY_LABELS) as Array<InstitutionCategory | 'ALL'>).map((catKey) => {
          const meta = CATEGORY_LABELS[catKey];
          const isActive = categoryFilter === catKey;
          return (
            <button
              key={catKey}
              type="button"
              onClick={() => setCategoryFilter(catKey)}
              className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 border flex items-center gap-1.5 transition-colors cursor-pointer ${
                isActive
                  ? 'bg-[#2EE59D] text-[#042422] border-[#2EE59D]'
                  : 'bg-[#042A27]/55 text-teal-100/90 border-white/15 hover:border-[#2EE59D]/50'
              }`}
            >
              {catKey !== 'ALL' && (
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: isActive ? '#042422' : meta.colorHex }}
                />
              )}
              <span>{language === 'si' ? meta.si : meta.en}</span>
            </button>
          );
        })}
      </div>

      {/* Main Responsive Split Grid: Left/Top Sidebar Controls + Right/Primary Google Map */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left Control Column (Route Selector or Institution Search) */}
        <div className="lg:col-span-5 bg-[#042A27]/55 backdrop-blur-md rounded-3xl border border-white/20 shadow-xl overflow-hidden flex flex-col max-h-[680px]">
          {panelMode === 'routes' ? (
            <>
              <div className="p-3.5 border-b border-white/15 space-y-2.5 bg-[#031F1D]/45">
                <div className="relative">
                  <Search className="w-4 h-4 text-[#2EE59D] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={routeFilterQuery}
                    onChange={(e) => setRouteFilterQuery(e.target.value)}
                    placeholder={
                      language === 'si'
                        ? 'රූට් අංකය (100, 138, 177...) හෝ නගරය සොයන්න'
                        : 'Filter routes (e.g. 100, 138, Panadura, SLIIT)...'
                    }
                    className="w-full h-10 pl-9 pr-9 rounded-xl bg-[#042422]/80 border border-white/20 text-xs sm:text-sm text-white placeholder:text-teal-100/50 focus:outline-none focus:ring-2 focus:ring-[#2EE59D]"
                  />
                  {routeFilterQuery && (
                    <button
                      type="button"
                      onClick={() => setRouteFilterQuery('')}
                      aria-label="Clear route filter"
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-teal-200/70 hover:text-white p-1"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="flex items-center justify-between text-[11px] text-teal-100/75 px-0.5">
                  <span>
                    {language === 'si'
                      ? `පෙන්වන මාර්ග: ${filteredRoutes.length} / ${COLOMBO_URBAN_ROUTES.length}`
                      : `Showing ${filteredRoutes.length} of ${COLOMBO_URBAN_ROUTES.length} routes`}
                  </span>
                  <span className="text-[#2EE59D] font-semibold">
                    {language === 'si' ? 'තෝරා සිතියම බලන්න' : 'Tap to view on map'}
                  </span>
                </div>
              </div>

              <div className="overflow-y-auto divide-y divide-white/10 flex-1">
                {filteredRoutes.map((route) => {
                  const isSelected = selectedRouteId === route.id;
                  const onCount = route.institutions.filter((i) => i.placement === 'ON_ROUTE').length;
                  const nearCount = route.institutions.filter((i) => i.placement === 'NEARBY').length;
                  const hasPending =
                    route.needsFullRouteVerification ||
                    route.institutions.some((i) => i.verification === 'NEEDS_MAP_VERIFICATION');

                  return (
                    <button
                      key={route.id}
                      type="button"
                      onClick={() => handleSelectRoute(route.id)}
                      className={`w-full text-left p-3.5 transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[#0D7A71]/45 border-l-4 border-l-[#2EE59D]'
                          : 'hover:bg-white/5'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`px-2.5 py-1 rounded-lg font-mono font-extrabold text-sm tabular-nums shrink-0 ${
                              isSelected
                                ? 'bg-[#2EE59D] text-[#042422]'
                                : 'bg-[#031F1D] text-[#2EE59D] border border-[#2EE59D]/35'
                            }`}
                          >
                            {route.variantLabel || route.routeNumber}
                          </span>
                          <div className="min-w-0">
                            <div className="text-xs sm:text-sm font-extrabold text-white truncate">
                              {language === 'si'
                                ? `${route.originSi} ↔ ${route.destinationSi}`
                                : `${route.originEn} ↔ ${route.destinationEn}`}
                            </div>
                            <div className="text-[11px] text-teal-100/75 truncate">
                              {language === 'si'
                                ? `${route.originEn} ↔ ${route.destinationEn}`
                                : `${route.originSi} ↔ ${route.destinationSi}`}
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-col items-end gap-1 shrink-0">
                          <span className="text-[10.5px] font-mono font-bold text-[#2EE59D] tabular-nums">
                            {onCount} {language === 'si' ? 'මත' : 'on-route'}
                            {nearCount > 0
                              ? ` + ${nearCount} ${language === 'si' ? 'අවට' : 'nearby'}`
                              : ''}
                          </span>
                          {hasPending && (
                            <span className="inline-flex items-center gap-0.5 text-[10px] text-amber-300 font-semibold">
                              <AlertTriangle className="w-3 h-3" />
                              <span>{language === 'si' ? 'සිතියම් පිරික්සුම' : 'Map check'}</span>
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            <>
              <div className="p-3.5 border-b border-white/15 space-y-2 bg-[#031F1D]/45">
                <div className="relative">
                  <Search className="w-4 h-4 text-[#2EE59D] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={institutionQuery}
                    onChange={(e) => setInstitutionQuery(e.target.value)}
                    placeholder={
                      language === 'si'
                        ? 'උදා: ජාතික රෝහල, University of Colombo, RMV, විශාඛා...'
                        : 'Search National Hospital, University of Colombo, RMV Werahera...'
                    }
                    className="w-full h-10 pl-9 pr-9 rounded-xl bg-[#042422]/80 border border-white/20 text-xs sm:text-sm text-white placeholder:text-teal-100/50 focus:outline-none focus:ring-2 focus:ring-[#2EE59D]"
                  />
                  {institutionQuery && (
                    <button
                      type="button"
                      onClick={() => setInstitutionQuery('')}
                      aria-label="Clear institution search"
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-teal-200/70 hover:text-white p-1"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <div className="text-[11px] text-teal-100/75 flex items-center justify-between">
                  <span>
                    {language === 'si'
                      ? `හමු වූ ආයතන: ${institutionSearchResults.length}`
                      : `${institutionSearchResults.length} matching institutions`}
                  </span>
                  <span className="text-amber-300 text-[10px]">
                    {language === 'si' ? '* අවට ස්ථාන (Nearby)' : '* = Nearby walking distance'}
                  </span>
                </div>
              </div>

              <div className="overflow-y-auto divide-y divide-white/10 flex-1">
                {institutionSearchResults.length === 0 ? (
                  <div className="p-8 text-center text-xs text-teal-100/75 space-y-2">
                    <Building2 className="w-8 h-8 text-teal-200/40 mx-auto" />
                    <p>
                      {language === 'si'
                        ? 'ගැලපෙන ආයතනයක් හමු නොවීය. වෙනත් නමක් උත්සාහ කරන්න.'
                        : 'No matching Colombo institution found. Try another keyword or category.'}
                    </p>
                  </div>
                ) : (
                  institutionSearchResults.map(({ institution, routes }) => {
                    const isSelected = selectedInstitutionId === institution.id;
                    const primaryOnRoute =
                      routes.find((r) => r.link.placement === 'ON_ROUTE')?.route.id ||
                      routes[0]?.route.id;

                    return (
                      <div
                        key={institution.id}
                        className={`p-3.5 space-y-2 transition-colors ${
                          isSelected ? 'bg-[#0D7A71]/40' : 'hover:bg-white/5'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleFocusInstitution(institution.id, primaryOnRoute)}
                          className="w-full text-left flex items-start justify-between gap-2 cursor-pointer"
                        >
                          <div className="flex items-start gap-2.5 min-w-0">
                            <div
                              className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 border border-white/15"
                              style={{
                                backgroundColor: `${CATEGORY_LABELS[institution.category].colorHex}22`,
                                color: CATEGORY_LABELS[institution.category].colorHex
                              }}
                            >
                              {renderCategoryIcon(institution.category, 'w-4 h-4')}
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs sm:text-sm font-extrabold text-white leading-snug">
                                {language === 'si' ? institution.nameSi : institution.nameEn}
                              </div>
                              <div className="text-[11px] text-teal-100/75 truncate">
                                {language === 'si' ? institution.nameEn : institution.nameSi} ·{' '}
                                {language === 'si' ? institution.areaSi : institution.areaEn}
                              </div>
                            </div>
                          </div>

                          <span className="px-2 py-0.5 rounded-lg bg-[#2EE59D]/15 text-[#2EE59D] text-[10px] font-bold shrink-0">
                            {language === 'si' ? 'සිතියම' : 'Locate'}
                          </span>
                        </button>

                        {/* Bus Routes Serving This Institution */}
                        <div className="flex flex-wrap items-center gap-1.5 pl-10">
                          {routes.map(({ route, link }) => (
                            <button
                              key={route.id}
                              type="button"
                              onClick={() => handleFocusInstitution(institution.id, route.id)}
                              className={`px-2 py-0.5 rounded-md font-mono font-extrabold text-[11px] border transition-colors cursor-pointer ${
                                selectedRouteId === route.id && isSelected
                                  ? 'bg-[#2EE59D] text-[#042422] border-[#2EE59D]'
                                  : link.placement === 'NEARBY'
                                  ? 'bg-amber-500/15 text-amber-200 border-amber-400/40 hover:bg-amber-500/25'
                                  : 'bg-[#031F1D] text-[#2EE59D] border-[#2EE59D]/35 hover:bg-[#0D7A71]/40'
                              }`}
                              title={`${route.originEn} - ${route.destinationEn} (${
                                link.placement === 'ON_ROUTE' ? 'Direct On Route' : 'Nearby Access'
                              })`}
                            >
                              {route.routeNumber}
                              {link.placement === 'NEARBY' ? '*' : ''}
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </>
          )}
        </div>

        {/* Right Primary Map Area (Map-First Interactive Viewport) */}
        <div
          ref={mapContainerRef}
          className="lg:col-span-7 bg-[#042A27]/60 backdrop-blur-md rounded-3xl border border-white/20 shadow-xl overflow-hidden flex flex-col"
        >
          {/* Selected Route Info Bar Above Map */}
          {selectedRoute && (
            <div className="px-4 py-3 border-b border-white/15 bg-[#031F1D]/60 flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2.5 py-0.5 rounded-lg bg-[#2EE59D] text-[#042422] font-mono font-extrabold text-sm tabular-nums">
                    {selectedRoute.variantLabel || selectedRoute.routeNumber}
                  </span>
                  <h2 className="text-sm sm:text-base font-extrabold text-white truncate">
                    {language === 'si'
                      ? `${selectedRoute.originSi} ↔ ${selectedRoute.destinationSi}`
                      : `${selectedRoute.originEn} ↔ ${selectedRoute.destinationEn}`}
                  </h2>
                  {activeRoutePath?.distanceMeters && (
                    <span className="text-[11px] font-mono text-[#2EE59D] font-bold">
                      {(activeRoutePath.distanceMeters / 1000).toFixed(1)} km
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-teal-100/80 mt-0.5 line-clamp-2">
                  {language === 'si'
                    ? selectedRoute.corridorSummarySi
                    : selectedRoute.corridorSummaryEn}
                </p>
              </div>

              {(syncStatus.loadingRoute || syncStatus.loadingPins) && (
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#0D7A71]/40 border border-[#2EE59D]/30 text-[11px] font-bold text-[#2EE59D] shrink-0">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>
                    {syncStatus.loadingRoute
                      ? language === 'si'
                        ? 'මාර්ගය සකසමින්...'
                        : 'Drawing route...'
                      : language === 'si'
                      ? 'ස්ථාන ලබාගනිමින්...'
                      : 'Resolving places...'}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Map Canvas Container with explicit CSS height */}
          <div className="relative h-[52vh] min-h-[380px] lg:h-[580px] w-full bg-[#031F1D]">
            {configLoading ? (
              <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-teal-100/80 text-xs">
                <Loader2 className="w-6 h-6 animate-spin text-[#2EE59D]" />
                <span>
                  {language === 'si'
                    ? 'Google Maps සිතියම පූරණය වෙමින් පවතී...'
                    : 'Initializing Google Maps Platform...'}
                </span>
              </div>
            ) : !mapsApiKey ? (
              <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center space-y-2">
                <AlertTriangle className="w-8 h-8 text-amber-300" />
                <p className="text-sm font-bold text-white">
                  {language === 'si'
                    ? 'Google Maps API යතුර වින්‍යාස කර නොමැත'
                    : 'Google Maps API Key Not Configured'}
                </p>
                <p className="text-xs text-teal-100/75 max-w-md">
                  {language === 'si'
                    ? 'සිතියම පෙන්වීම සඳහා පරිසර විචල්‍යයන් තුළ VITE_GOOGLE_MAPS_API_KEY සකසන්න. පහතින් සියලුම මාර්ග හා ආයතන දත්ත බැලිය හැක.'
                    : 'Configure VITE_GOOGLE_MAPS_API_KEY in environment secrets to enable live interactive Google Maps rendering. Route & institution records remain searchable below.'}
                </p>
              </div>
            ) : (
              <APIProvider
                apiKey={mapsApiKey}
                libraries={['maps', 'marker', 'places', 'routes']}
                language={language === 'si' ? 'si' : 'en'}
                region="LK"
              >
                <GoogleMap
                  mapId="DEMO_MAP_ID"
                  defaultCenter={COLOMBO_CENTER}
                  defaultZoom={12}
                  gestureHandling="greedy"
                  mapTypeControl={false}
                  streetViewControl={false}
                  zoomControl={true}
                  fullscreenControl={true}
                  internalUsageAttributionIds={[GMP_ATTRIBUTION_ID]}
                  style={{ width: '100%', height: '100%' }}
                >
                  <ColomboUrbanMapContent
                    language={language}
                    selectedRoute={selectedRoute}
                    routeInstitutions={routeInstitutions}
                    selectedInstitution={selectedInstitution}
                    categoryFilter={categoryFilter}
                    resolvedPlaces={resolvedPlaces}
                    onPlacesUpdated={setResolvedPlaces}
                    activeRoutePath={activeRoutePath}
                    onRoutePathUpdated={setActiveRoutePath}
                    onSyncStatusChange={setSyncStatus}
                    openInfoId={openInfoId}
                    onSelectMarker={(id) => {
                      setOpenInfoId(id);
                      if (id) setSelectedInstitutionId(id);
                    }}
                    onSelectRouteById={handleSelectRoute}
                    zoomDeltaRequest={zoomDeltaRequest}
                    fitTriggerNonce={fitTriggerNonce}
                  />
                </GoogleMap>
              </APIProvider>
            )}

            {/* Explicit Mobile & Desktop Zoom In / Out / Fit Route Controls */}
            {mapsApiKey && !configLoading && (
              <div className="absolute top-3 left-3 z-10 flex flex-col gap-1">
                <button
                  type="button"
                  onClick={() =>
                    setZoomDeltaRequest((prev) => ({ delta: 1, nonce: (prev?.nonce || 0) + 1 }))
                  }
                  aria-label="Zoom in"
                  className="w-9 h-9 rounded-xl bg-[#042422]/90 hover:bg-[#0D7A71] border border-white/20 text-white flex items-center justify-center shadow-lg cursor-pointer"
                >
                  <Plus className="w-4 h-4 text-[#2EE59D]" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setZoomDeltaRequest((prev) => ({ delta: -1, nonce: (prev?.nonce || 0) + 1 }))
                  }
                  aria-label="Zoom out"
                  className="w-9 h-9 rounded-xl bg-[#042422]/90 hover:bg-[#0D7A71] border border-white/20 text-white flex items-center justify-center shadow-lg cursor-pointer"
                >
                  <Minus className="w-4 h-4 text-[#2EE59D]" />
                </button>
                <button
                  type="button"
                  onClick={() => setFitTriggerNonce((n) => n + 1)}
                  aria-label="Fit route"
                  title={language === 'si' ? 'සම්පූර්ණ මාර්ගය පෙන්වන්න' : 'Fit Route'}
                  className="w-9 h-9 rounded-xl bg-[#042422]/90 hover:bg-[#0D7A71] border border-white/20 text-white flex items-center justify-center shadow-lg cursor-pointer"
                >
                  <Maximize2 className="w-4 h-4 text-[#2EE59D]" />
                </button>
              </div>
            )}

            {/* Map Legend Overlay */}
            <div className="absolute bottom-3 left-3 z-10 pointer-events-none flex flex-wrap gap-1.5">
              <div className="px-2.5 py-1 rounded-xl bg-[#042422]/90 backdrop-blur-md border border-white/20 text-[10.5px] font-bold text-white flex items-center gap-1.5 shadow-lg">
                <span className="w-3 h-1 rounded-full bg-[#2EE59D]" />
                <span>{language === 'si' ? 'බස් මාර්ගය' : 'Bus Route'}</span>
              </div>
              <div className="px-2.5 py-1 rounded-xl bg-[#042422]/90 backdrop-blur-md border border-white/20 text-[10.5px] font-bold text-white flex items-center gap-1.5 shadow-lg">
                <span className="w-2.5 h-2.5 rounded-full bg-[#3B82F6] border border-white" />
                <span>{language === 'si' ? 'මාර්ගය මත' : 'On Route'}</span>
              </div>
              <div className="px-2.5 py-1 rounded-xl bg-[#042422]/90 backdrop-blur-md border border-white/20 text-[10.5px] font-bold text-white flex items-center gap-1.5 shadow-lg">
                <span className="w-2.5 h-2.5 rounded-full bg-[#F59E0B] border border-white" />
                <span>{language === 'si' ? 'අවට ප්‍රදේශයේ' : 'Nearby'}</span>
              </div>
            </div>
          </div>

          {/* Route Verification / Advisory Note Banner */}
          {selectedRoute && (selectedRoute.verificationNoteEn || routeStats.needsVerificationCount > 0) && (
            <div className="px-4 py-2.5 bg-amber-500/15 border-t border-amber-400/30 flex items-start gap-2 text-xs text-amber-100">
              <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
              <span>
                {language === 'si'
                  ? selectedRoute.verificationNoteSi ||
                    'මෙම මාර්ගයේ ඇතැම් යෝජිත ආයතන සිතියම මඟින් අවසන් තහවුරු කිරීම සිදු කළ යුතුය.'
                  : selectedRoute.verificationNoteEn ||
                    'Some suggested institutions on this corridor are tagged for final map verification.'}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Selected Route Institutions Breakdown (Distinguishing On-Route vs Nearby & Verified vs Suggested) */}
      {selectedRoute && (
        <section className="bg-[#042A27]/55 backdrop-blur-md rounded-3xl border border-white/20 shadow-xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/15">
            <div>
              <h3 className="text-base sm:text-lg font-extrabold text-white flex items-center gap-2">
                <span className="px-2 py-0.5 rounded-lg bg-[#2EE59D]/15 border border-[#2EE59D]/40 text-[#2EE59D] font-mono text-sm">
                  {selectedRoute.variantLabel || selectedRoute.routeNumber}
                </span>
                <span>
                  {language === 'si'
                    ? 'මාර්ගයේ ප්‍රසිද්ධ ආයතන සහ ස්ථාන'
                    : 'Institutions & Landmarks on This Route'}
                </span>
              </h3>
              <p className="text-xs text-teal-100/80 mt-0.5 tabular-nums">
                {language === 'si'
                  ? `මාර්ගය මත: ${routeStats.onRouteCount} · අවට: ${routeStats.nearbyCount} · තහවුරු කළ: ${routeStats.verifiedCount}`
                  : `On Route: ${routeStats.onRouteCount} · Nearby: ${routeStats.nearbyCount} · Verified Corridor: ${routeStats.verifiedCount}`}
              </p>
            </div>

            {/* Placement Filter Tabs */}
            <div className="flex items-center gap-1 p-1 bg-[#031F1D]/60 border border-white/15 rounded-xl shrink-0">
              {(
                [
                  { id: 'ALL', si: 'සියලුම', en: 'All' },
                  { id: 'ON_ROUTE', si: 'මාර්ගය මත', en: 'On Route' },
                  { id: 'NEARBY', si: 'අවට', en: 'Nearby' }
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setPlacementFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    placementFilter === tab.id
                      ? 'bg-[#2EE59D] text-[#042422]'
                      : 'text-teal-100/80 hover:text-white'
                  }`}
                >
                  {language === 'si' ? tab.si : tab.en}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {displayedRouteInstitutions.map(({ institution, link }) => {
              const resolved = resolvedPlaces[institution.id];
              const isSelected = selectedInstitutionId === institution.id;
              const allRoutesForInst = getRoutesForInstitution(institution.id);

              return (
                <div
                  key={institution.id}
                  className={`rounded-2xl p-3.5 border transition-all space-y-2 ${
                    isSelected
                      ? 'bg-[#0D7A71]/45 border-[#2EE59D]'
                      : 'bg-[#031F1D]/55 border-white/15 hover:border-[#2EE59D]/50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => handleFocusInstitution(institution.id)}
                      className="flex items-start gap-2.5 text-left min-w-0 flex-1 cursor-pointer"
                    >
                      <div
                        className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border border-white/15"
                        style={{
                          backgroundColor: `${CATEGORY_LABELS[institution.category].colorHex}22`,
                          color: CATEGORY_LABELS[institution.category].colorHex
                        }}
                      >
                        {renderCategoryIcon(institution.category, 'w-4 h-4')}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-extrabold text-white leading-snug">
                          {language === 'si' ? institution.nameSi : institution.nameEn}
                        </div>
                        <div className="text-[11px] text-teal-100/75 truncate">
                          {language === 'si' ? institution.nameEn : institution.nameSi}
                        </div>
                      </div>
                    </button>

                    <a
                      href={buildGoogleMapsDirectionsUrl(resolved, institution.searchQuery)}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={language === 'si' ? 'Google Maps මාර්ගෝපදේශය' : 'Directions in Google Maps'}
                      className="min-h-[32px] min-w-[32px] rounded-lg bg-[#042E2A] border border-white/15 hover:border-[#2EE59D] flex items-center justify-center text-[#2EE59D] shrink-0"
                    >
                      <Navigation className="w-3.5 h-3.5" />
                    </a>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-[10.5px]">
                    <span
                      className={`px-2 py-0.5 rounded-md font-extrabold ${
                        link.placement === 'ON_ROUTE'
                          ? 'bg-[#2EE59D]/20 text-[#2EE59D] border border-[#2EE59D]/35'
                          : 'bg-amber-500/20 text-amber-200 border border-amber-400/35'
                      }`}
                    >
                      {link.placement === 'ON_ROUTE'
                        ? language === 'si'
                          ? 'මාර්ගය මත'
                          : 'On Route'
                        : language === 'si'
                        ? 'අවට ප්‍රදේශයේ'
                        : 'Nearby'}
                    </span>

                    <span
                      className={`px-2 py-0.5 rounded-md font-semibold inline-flex items-center gap-1 ${
                        link.verification === 'VERIFIED_CORRIDOR'
                          ? 'bg-teal-500/15 text-teal-200 border border-teal-400/30'
                          : 'bg-amber-500/15 text-amber-200 border border-amber-400/30'
                      }`}
                    >
                      {link.verification === 'VERIFIED_CORRIDOR' ? (
                        <CheckCircle2 className="w-3 h-3" />
                      ) : (
                        <AlertTriangle className="w-3 h-3" />
                      )}
                      <span>
                        {link.verification === 'VERIFIED_CORRIDOR'
                          ? language === 'si'
                            ? 'තහවුරු කළ'
                            : 'Verified'
                          : language === 'si'
                          ? 'සිතියමෙන් පිරික්සන්න'
                          : 'Needs Map Check'}
                      </span>
                    </span>
                  </div>

                  {resolved?.formattedAddress && (
                    <p className="text-[11px] text-teal-100/75 line-clamp-1">
                      {resolved.formattedAddress}
                    </p>
                  )}

                  {allRoutesForInst.length > 1 && (
                    <div className="pt-1 flex flex-wrap items-center gap-1 text-[10px]">
                      <span className="text-teal-100/65 mr-0.5">
                        {language === 'si' ? 'වෙනත් මාර්ග:' : 'Also on:'}
                      </span>
                      {allRoutesForInst
                        .filter((r) => r.route.id !== selectedRoute.id)
                        .map(({ route }) => (
                          <button
                            key={route.id}
                            type="button"
                            onClick={() => handleFocusInstitution(institution.id, route.id)}
                            className="px-1.5 py-0.5 rounded bg-white/10 hover:bg-[#2EE59D]/25 text-teal-100 hover:text-[#2EE59D] font-mono font-bold cursor-pointer"
                          >
                            {route.routeNumber}
                          </button>
                        ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
