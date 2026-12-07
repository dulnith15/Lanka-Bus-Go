import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  AlertTriangle,
  CheckCircle2,
  Clock,
  Compass,
  ExternalLink,
  Layers,
  Loader2,
  MapPin,
  Maximize2,
  Minus,
  Navigation,
  Phone,
  Plus,
  Search,
  X
} from 'lucide-react';
import { BusRouteRecord, RouteStopRecord } from '../types/database';
import { RouteMatchResult } from '../utils/routeMatcher';
import {
  GMP_ATTRIBUTION_ID,
  DestinationRouteRelationship,
  ResolvedNormalRoutePath,
  ResolvedSearchedDestination,
  analyzeDestinationRouteRelationship,
  computeNormalBusRoutePath,
  extractViewportFromPath,
  formatDistanceLabel,
  loadCachedNormalDestinations,
  loadCachedNormalRoutePaths,
  normalizePlaceSearchKey,
  resolveSearchedDestinationPlace
} from '../utils/normalRouteMapsResolver';
import {
  countDirectionDepartures,
  formatCleanDirectionTitle,
  formatCleanOperatorLabel,
  formatTimetableStopLabel,
  shouldHideDepartureCompanies
} from '../utils/timetableDisplay';

interface RouteMapModalProps {
  route: BusRouteRecord;
  stops: RouteStopRecord[];
  language: 'si' | 'en';
  matchResult?: RouteMatchResult | null;
  searchedDestinationQuery?: string;
  onClose: () => void;
  onEditRoute?: (route: BusRouteRecord) => void;
}

interface OrderedStopItem {
  id: string;
  stopOrder: number;
  townSi: string;
  townEn: string;
  latitude: number;
  longitude: number;
  distanceKmFromStart: number;
  isMajorTown?: boolean;
  departureTime?: string | null;
  arrivalTime?: string | null;
}

const SRI_LANKA_CENTER = { lat: 7.8731, lng: 80.7718 };

function buildDestinationDirectionsUrl(dest: ResolvedSearchedDestination): string {
  const base = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
    `${dest.location.lat},${dest.location.lng}`
  )}`;
  return dest.placeId
    ? `${base}&destination_place_id=${encodeURIComponent(dest.placeId)}`
    : base;
}

interface GoogleRouteMapCanvasProps {
  route: BusRouteRecord;
  cacheKey: string;
  orderedStops: OrderedStopItem[];
  mapTileStyle: 'satellite' | 'hybrid' | 'streets';
  language: 'si' | 'en';
  matchResult?: RouteMatchResult | null;
  destinationQuery: string;
  activeStopId: string | null;
  panTrigger: { lat: number; lng: number; zoom: number; nonce: number } | null;
  fitTriggerNonce: number;
  zoomDeltaRequest: { delta: number; nonce: number } | null;
  onStopSelected: (stopId: string | null) => void;
  onRoutePathResolved: (path: ResolvedNormalRoutePath | null) => void;
  onDestinationResolved: (
    dest: ResolvedSearchedDestination | null,
    relation: DestinationRouteRelationship | null,
    loading: boolean,
    notFound: boolean
  ) => void;
  onRouteLoadingChange: (loading: boolean) => void;
}

const GoogleRouteMapCanvas: React.FC<GoogleRouteMapCanvasProps> = ({
  route,
  cacheKey,
  orderedStops,
  mapTileStyle,
  language,
  matchResult,
  destinationQuery,
  activeStopId,
  panTrigger,
  fitTriggerNonce,
  zoomDeltaRequest,
  onStopSelected,
  onRoutePathResolved,
  onDestinationResolved,
  onRouteLoadingChange
}) => {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const placesLib = useMapsLibrary('places');

  const [resolvedPath, setResolvedPath] = useState<ResolvedNormalRoutePath | null>(() => {
    const cached = loadCachedNormalRoutePaths()[cacheKey];
    if (cached) return cached;
    if (route.roadGeometry && route.roadGeometry.length >= 2) {
      const path = route.roadGeometry.map(([lat, lng]) => ({ lat, lng }));
      return {
        cacheKey,
        path,
        viewport: extractViewportFromPath(path),
        source: 'verified_stops',
        cachedAt: Date.now()
      };
    }
    const stopPts = orderedStops.map((s) => ({ lat: s.latitude, lng: s.longitude }));
    return stopPts.length >= 2
      ? {
          cacheKey,
          path: stopPts,
          viewport: extractViewportFromPath(stopPts),
          source: 'verified_stops',
          cachedAt: Date.now()
        }
      : null;
  });

  const [resolvedDestination, setResolvedDestination] =
    useState<ResolvedSearchedDestination | null>(null);
  const [destInfoOpen, setDestInfoOpen] = useState(false);

  const stopMarkerRefs = useRef<Record<string, google.maps.marker.AdvancedMarkerElement | null>>({});
  const destMarkerRef = useRef<google.maps.marker.AdvancedMarkerElement | null>(null);

  // Sync Google Map native mapTypeId with user switcher
  useEffect(() => {
    if (!map) return;
    const nextType =
      mapTileStyle === 'streets'
        ? 'roadmap'
        : mapTileStyle === 'hybrid'
        ? 'hybrid'
        : 'satellite';
    map.setMapTypeId(nextType);
  }, [map, mapTileStyle]);

  // Compute complete verified bus route path via Routes API (Route.computeRoutes)
  useEffect(() => {
    const cached = loadCachedNormalRoutePaths()[cacheKey];
    if (cached) {
      setResolvedPath(cached);
      onRoutePathResolved(cached);
    }

    if (!routesLib) return;
    let cancelled = false;
    onRouteLoadingChange(!cached);

    void computeNormalBusRoutePath(
      routesLib,
      cacheKey,
      orderedStops,
      route.roadGeometry
    ).then(({ data }) => {
      if (cancelled) return;
      onRouteLoadingChange(false);
      if (data) {
        setResolvedPath(data);
        onRoutePathResolved(data);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [cacheKey, routesLib]);

  // Resolve searched destination / institution via Places API (New) Text Search
  useEffect(() => {
    const trimmed = destinationQuery.trim();
    if (!trimmed) {
      setResolvedDestination(null);
      setDestInfoOpen(false);
      onDestinationResolved(null, null, false, false);
      return;
    }

    const qKey = normalizePlaceSearchKey(trimmed);
    const cachedDest = loadCachedNormalDestinations()[qKey];
    const routeMidStop = orderedStops[Math.floor(orderedStops.length / 2)];
    const biasCenter = routeMidStop
      ? { lat: routeMidStop.latitude, lng: routeMidStop.longitude }
      : SRI_LANKA_CENTER;

    if (cachedDest) {
      setResolvedDestination(cachedDest);
      setDestInfoOpen(true);
      const relation = analyzeDestinationRouteRelationship(
        cachedDest,
        orderedStops,
        resolvedPath?.path || orderedStops.map((s) => ({ lat: s.latitude, lng: s.longitude }))
      );
      onDestinationResolved(cachedDest, relation, false, false);
      return;
    }

    if (!placesLib) {
      onDestinationResolved(null, null, true, false);
      return;
    }

    let cancelled = false;
    onDestinationResolved(null, null, true, false);

    void resolveSearchedDestinationPlace(placesLib, trimmed, biasCenter).then(({ data }) => {
      if (cancelled) return;
      if (!data) {
        setResolvedDestination(null);
        setDestInfoOpen(false);
        onDestinationResolved(null, null, false, true);
        return;
      }
      setResolvedDestination(data);
      setDestInfoOpen(true);
      const relation = analyzeDestinationRouteRelationship(
        data,
        orderedStops,
        resolvedPath?.path || orderedStops.map((s) => ({ lat: s.latitude, lng: s.longitude }))
      );
      onDestinationResolved(data, relation, false, false);
    });

    return () => {
      cancelled = true;
    };
  }, [destinationQuery, placesLib, cacheKey]);

  // Recompute relationship whenever resolvedPath finishes upgrading to Google road geometry
  const currentRelationship = useMemo(() => {
    if (!resolvedDestination) return null;
    const pathPts =
      resolvedPath?.path || orderedStops.map((s) => ({ lat: s.latitude, lng: s.longitude }));
    return analyzeDestinationRouteRelationship(resolvedDestination, orderedStops, pathPts);
  }, [resolvedDestination, resolvedPath, orderedStops]);

  useEffect(() => {
    if (resolvedDestination && currentRelationship) {
      onDestinationResolved(resolvedDestination, currentRelationship, false, false);
    }
  }, [resolvedDestination, currentRelationship]);

  const fitBoundsToRouteAndDestination = useCallback(() => {
    if (!map) return;
    const bounds = new google.maps.LatLngBounds();
    let hasPoint = false;

    const pathPts = resolvedPath?.path || [];
    if (pathPts.length > 0) {
      for (const pt of pathPts) {
        bounds.extend(pt);
        hasPoint = true;
      }
    } else {
      for (const st of orderedStops) {
        bounds.extend({ lat: st.latitude, lng: st.longitude });
        hasPoint = true;
      }
    }

    if (resolvedDestination) {
      bounds.extend(resolvedDestination.location);
      hasPoint = true;
    }

    if (hasPoint) {
      map.fitBounds(bounds, { top: 52, right: 44, bottom: 52, left: 44 });
    }
  }, [map, resolvedPath, orderedStops, resolvedDestination]);

  // Initial & explicit re-fit bounds
  useEffect(() => {
    fitBoundsToRouteAndDestination();
  }, [fitBoundsToRouteAndDestination, fitTriggerNonce]);

  // Handle pan requests from sidebar / relationship banner
  useEffect(() => {
    if (!map || !panTrigger) return;
    map.panTo({ lat: panTrigger.lat, lng: panTrigger.lng });
    map.setZoom(panTrigger.zoom);
  }, [map, panTrigger]);

  // Handle explicit +/- zoom buttons
  useEffect(() => {
    if (!map || !zoomDeltaRequest) return;
    const curr = map.getZoom() ?? 11;
    const next = Math.max(6, Math.min(19, curr + zoomDeltaRequest.delta));
    map.setZoom(next);
  }, [map, zoomDeltaRequest]);

  const activeStop = useMemo(
    () => (activeStopId ? orderedStops.find((s) => s.id === activeStopId) || null : null),
    [activeStopId, orderedStops]
  );

  const activeStopIndex = activeStop
    ? orderedStops.findIndex((s) => s.id === activeStop.id)
    : -1;
  const activeStopAnchor = activeStop ? stopMarkerRefs.current[activeStop.id] || null : null;

  return (
    <>
      {/* Highlighted Complete Bus Route Corridor Polyline */}
      {resolvedPath && resolvedPath.path.length >= 2 && (
        <>
          <Polyline
            path={resolvedPath.path}
            strokeColor="#042422"
            strokeOpacity={0.75}
            strokeWeight={9}
            geodesic
            zIndex={1}
          />
          <Polyline
            path={resolvedPath.path}
            strokeColor="#2EE59D"
            strokeOpacity={0.96}
            strokeWeight={5}
            geodesic
            zIndex={2}
          />
        </>
      )}

      {/* Dashed connector line between Searched Destination and Nearest Verified Stop */}
      {resolvedDestination && currentRelationship && (
        <Polyline
          path={[
            resolvedDestination.location,
            {
              lat: currentRelationship.nearestStop.latitude,
              lng: currentRelationship.nearestStop.longitude
            }
          ]}
          strokeColor="#F59E0B"
          strokeOpacity={0.9}
          strokeWeight={3}
          geodesic
          zIndex={3}
        />
      )}

      {/* Verified Bus Stops & Origin/Destination Markers */}
      {orderedStops.map((stop, index) => {
        const isStart = index === 0;
        const isEnd = index === orderedStops.length - 1;
        const isBoarding =
          matchResult?.boardingStop &&
          (matchResult.boardingStop.townEn === stop.townEn ||
            matchResult.boardingStop.townSi === stop.townSi);
        const isDropoff =
          matchResult?.dropoffStop &&
          (matchResult.dropoffStop.townEn === stop.townEn ||
            matchResult.dropoffStop.townSi === stop.townSi);
        const isNearestToDest =
          currentRelationship?.nearestStop.stopOrder === stop.stopOrder &&
          currentRelationship.nearestStop.townEn === stop.townEn;

        const isSelected = activeStopId === stop.id;
        const background = isStart
          ? '#10B981'
          : isEnd
          ? '#EF4444'
          : isBoarding
          ? '#2EE59D'
          : isDropoff
          ? '#F43F5E'
          : isNearestToDest
          ? '#38BDF8'
          : stop.isMajorTown
          ? '#0284C7'
          : '#1E40AF';

        const glyph = isStart ? 'A' : isEnd ? 'B' : `${stop.stopOrder}`;
        const scale = isStart || isEnd || isSelected || isNearestToDest ? 1.12 : 0.85;

        return (
          <AdvancedMarker
            key={stop.id}
            ref={(el) => {
              stopMarkerRefs.current[stop.id] = el;
            }}
            position={{ lat: stop.latitude, lng: stop.longitude }}
            title={`${stop.townSi} (${stop.townEn})`}
            clickable
            zIndex={isStart || isEnd || isSelected ? 80 : isNearestToDest ? 70 : 30}
            onClick={() => {
              setDestInfoOpen(false);
              onStopSelected(stop.id);
            }}
          >
            <Pin
              background={background}
              borderColor="#FFFFFF"
              glyphColor={isBoarding ? '#042422' : '#FFFFFF'}
              glyphText={glyph}
              scale={scale}
            />
          </AdvancedMarker>
        );
      })}

      {/* Searched Destination / Institution Marker */}
      {resolvedDestination && (
        <AdvancedMarker
          ref={(el) => {
            destMarkerRef.current = el;
          }}
          position={resolvedDestination.location}
          title={resolvedDestination.displayName}
          clickable
          zIndex={140}
          onClick={() => {
            onStopSelected(null);
            setDestInfoOpen(true);
          }}
        >
          <Pin
            background="#F59E0B"
            borderColor="#FFFFFF"
            glyphColor="#042422"
            glyphText="★"
            scale={1.3}
          />
        </AdvancedMarker>
      )}

      {/* Bus Stop InfoWindow */}
      {activeStop && activeStopAnchor && (
        <InfoWindow
          anchor={activeStopAnchor}
          onCloseClick={() => onStopSelected(null)}
          maxWidth={270}
        >
          <div className="p-1 text-slate-900 space-y-1 min-w-[180px]">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700">
              {activeStopIndex === 0
                ? language === 'si'
                  ? 'ආරම්භක ස්ථානය (Origin)'
                  : 'Origin Station (A)'
                : activeStopIndex === orderedStops.length - 1
                ? language === 'si'
                  ? 'ගමනාන්තය (Destination)'
                  : 'Destination Station (B)'
                : `${language === 'si' ? 'නැවතුම' : 'Bus Stop'} #${activeStop.stopOrder}`}
            </div>
            <div className="text-sm font-extrabold text-slate-900">
              {language === 'si' ? activeStop.townSi : activeStop.townEn}
            </div>
            <div className="text-[11px] text-slate-600">
              {language === 'si' ? activeStop.townEn : activeStop.townSi}
            </div>
            {route.distanceKm !== null && route.distanceKm !== undefined && (
              <div className="pt-1 mt-1 border-t border-slate-200 flex items-center justify-between text-[11px]">
                <span className="text-slate-500">
                  {language === 'si' ? 'ආරම්භයේ සිට:' : 'From Start:'}
                </span>
                <strong className="font-mono text-emerald-700">
                  {activeStop.distanceKmFromStart} km
                </strong>
              </div>
            )}
            {activeStop.departureTime && (
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-500">
                  {language === 'si' ? 'වේලාව:' : 'Time:'}
                </span>
                <strong className="font-mono text-slate-900">{activeStop.departureTime}</strong>
              </div>
            )}
          </div>
        </InfoWindow>
      )}

      {/* Searched Destination InfoWindow */}
      {resolvedDestination && destInfoOpen && destMarkerRef.current && (
        <InfoWindow
          anchor={destMarkerRef.current}
          onCloseClick={() => setDestInfoOpen(false)}
          maxWidth={320}
        >
          <div className="p-1.5 text-slate-900 space-y-2 max-w-[290px]">
            <div>
              <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-extrabold uppercase tracking-wide mb-1">
                {language === 'si' ? 'සෙවූ ගමනාන්තය' : 'Searched Destination'}
              </div>
              <h4 className="text-sm font-extrabold text-slate-900 leading-snug">
                {resolvedDestination.displayName}
              </h4>
              <p className="text-[11px] text-slate-600 mt-0.5">
                {resolvedDestination.formattedAddress}
              </p>
            </div>

            {currentRelationship && (
              <div
                className={`p-2 rounded-lg text-[11px] leading-snug border ${
                  currentRelationship.status === 'DIRECT_PASSING'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                    : currentRelationship.status === 'NEARBY_STOP'
                    ? 'bg-amber-50 border-amber-200 text-amber-950'
                    : 'bg-rose-50 border-rose-200 text-rose-950'
                }`}
              >
                <div className="font-extrabold">
                  {language === 'si'
                    ? currentRelationship.summarySi
                    : currentRelationship.summaryEn}
                </div>
                <div className="mt-0.5 text-[10.5px] opacity-90">
                  {language === 'si'
                    ? currentRelationship.detailSi
                    : currentRelationship.detailEn}
                </div>
              </div>
            )}

            {resolvedDestination.attributions && resolvedDestination.attributions.length > 0 && (
              <div className="text-[10px] text-slate-500">
                {resolvedDestination.attributions.map((attr, idx) => (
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
              href={buildDestinationDirectionsUrl(resolvedDestination)}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full min-h-[34px] px-3 py-1.5 rounded-lg bg-[#042422] hover:bg-[#0D7A71] text-white text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors"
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

export function RouteMapModal({
  route,
  stops,
  language,
  matchResult,
  searchedDestinationQuery = '',
  onClose,
  onEditRoute
}: RouteMapModalProps) {
  const [mapsApiKey, setMapsApiKey] = useState<string>(
    () => (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) || ''
  );
  const [configLoading, setConfigLoading] = useState<boolean>(
    () => !import.meta.env.VITE_GOOGLE_MAPS_API_KEY
  );

  const [activeStopId, setActiveStopId] = useState<string | null>(null);
  const [mapTileStyle, setMapTileStyle] = useState<'satellite' | 'hybrid' | 'streets'>('hybrid');
  const [showStopList, setShowStopList] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );
  const [sidebarTab, setSidebarTab] = useState<'stops' | 'timetable'>('stops');

  const [destInput, setDestInput] = useState<string>(searchedDestinationQuery);
  const [activeDestQuery, setActiveDestQuery] = useState<string>(searchedDestinationQuery);
  const [resolvedDest, setResolvedDest] = useState<ResolvedSearchedDestination | null>(null);
  const [destRelationship, setDestRelationship] = useState<DestinationRouteRelationship | null>(
    null
  );
  const [destLoading, setDestLoading] = useState(false);
  const [destNotFound, setDestNotFound] = useState(false);

  const [routeLoading, setRouteLoading] = useState(false);
  const [resolvedPathInfo, setResolvedPathInfo] = useState<ResolvedNormalRoutePath | null>(null);

  const [panTrigger, setPanTrigger] = useState<{
    lat: number;
    lng: number;
    zoom: number;
    nonce: number;
  } | null>(null);
  const [fitTriggerNonce, setFitTriggerNonce] = useState(0);
  const [zoomDeltaRequest, setZoomDeltaRequest] = useState<{
    delta: number;
    nonce: number;
  } | null>(null);

  // Sync incoming query prop when modal opens for a new search
  useEffect(() => {
    setDestInput(searchedDestinationQuery);
    setActiveDestQuery(searchedDestinationQuery);
  }, [searchedDestinationQuery, route.id]);

  // Fallback fetch to server runtime env if Vite build-time env var was omitted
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
        // Ignore network failure
      })
      .finally(() => {
        if (active) setConfigLoading(false);
      });
    return () => {
      active = false;
    };
  }, [mapsApiKey]);

  // Use exact matched direction stops when opened from a search match; otherwise base stops
  const orderedStops: OrderedStopItem[] = useMemo(() => {
    if (matchResult?.matchedDirection?.stops?.length) {
      return matchResult.matchedDirection.stops.map((s) => ({
        id: `${matchResult.matchedDirection.direction_id}_${s.stop_sequence}`,
        stopOrder: s.stop_sequence,
        townSi: s.townSi,
        townEn: s.townEn,
        latitude: s.latitude,
        longitude: s.longitude,
        distanceKmFromStart: s.distance_km_from_start,
        departureTime: s.departure_time,
        arrivalTime: s.arrival_time
      }));
    }

    return stops
      .filter((s) => s.routeId === route.id)
      .sort((a, b) => a.stopOrder - b.stopOrder)
      .map((s) => ({
        id: s.id,
        stopOrder: s.stopOrder,
        townSi: s.townSi,
        townEn: s.townEn,
        latitude: s.latitude,
        longitude: s.longitude,
        distanceKmFromStart: s.distanceKmFromStart,
        isMajorTown: s.isMajorTown
      }));
  }, [matchResult, stops, route.id]);

  const cacheKey = useMemo(
    () => `${route.id}_${matchResult?.matchedDirection?.direction_id || 'DEFAULT'}`,
    [route.id, matchResult?.matchedDirection?.direction_id]
  );

  const handleSelectStop = (stop: OrderedStopItem) => {
    setActiveStopId(stop.id);
    setPanTrigger({
      lat: stop.latitude,
      lng: stop.longitude,
      zoom: 14,
      nonce: Date.now()
    });
  };

  const handleDestSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setActiveDestQuery(destInput.trim());
  };

  const handleDestinationCallback = useCallback(
    (
      dest: ResolvedSearchedDestination | null,
      relation: DestinationRouteRelationship | null,
      loading: boolean,
      notFound: boolean
    ) => {
      setResolvedDest(dest);
      setDestRelationship(relation);
      setDestLoading(loading);
      setDestNotFound(notFound);
    },
    []
  );

  const firstStop = orderedStops[0];
  const lastStop = orderedStops[orderedStops.length - 1];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-[#050806]/85 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-6xl h-[94vh] max-h-[900px] bg-[#0B110E] text-[#F2F7F4] rounded-2xl shadow-2xl border border-[#1B2B21] flex flex-col overflow-hidden">
        {/* Top Header Bar */}
        <div className="px-3.5 sm:px-5 py-3 bg-[#050806] text-white flex flex-wrap items-center justify-between gap-2 border-b border-[#1B2B21]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#2EE59D] flex items-center justify-center text-[#042422] font-bold text-sm shadow-md shrink-0">
              <Navigation className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-2 py-0.5 rounded text-[11px] font-mono font-extrabold bg-[#2EE59D]/15 text-[#2EE59D] border border-[#2EE59D]/40 tabular-nums">
                  {route.routeNumber}
                </span>
                <span className="text-[11px] font-semibold text-[#C5D8CD] truncate max-w-[180px] sm:max-w-none">
                  {formatCleanOperatorLabel(route, language)}
                </span>
                <span className="hidden md:inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-[#111A15] text-[#2EE59D] border border-[#1E3126]">
                  Google Maps
                </span>
                {routeLoading && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-[#0D7A71]/40 text-[#2EE59D]">
                    <Loader2 className="w-3 h-3 animate-spin" />
                    <span>{language === 'si' ? 'මාර්ගය සකසමින්...' : 'Routing...'}</span>
                  </span>
                )}
              </div>

              <h2 className="text-sm sm:text-lg font-bold text-[#F2F7F4] flex items-center gap-1.5 mt-0.5 truncate">
                <span className="truncate">
                  {language === 'si'
                    ? firstStop?.townSi || route.originSi
                    : firstStop?.townEn || route.originEn}
                </span>
                <span className="text-[#2EE59D] font-mono shrink-0">➔</span>
                <span className="truncate">
                  {language === 'si'
                    ? lastStop?.townSi || route.destinationSi
                    : lastStop?.townEn || route.destinationEn}
                </span>
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Google Map Type Switcher */}
            <div className="flex items-center bg-[#111A15] rounded-lg p-0.5 border border-[#1E3126] text-[11px]">
              <button
                type="button"
                onClick={() => setMapTileStyle('hybrid')}
                className={`px-2 py-1 rounded font-bold transition-colors cursor-pointer ${
                  mapTileStyle === 'hybrid'
                    ? 'bg-[#2EE59D] text-[#042422]'
                    : 'text-[#8FA899] hover:text-white'
                }`}
              >
                {language === 'si' ? 'දෙමුහුන්' : 'Hybrid'}
              </button>
              <button
                type="button"
                onClick={() => setMapTileStyle('satellite')}
                className={`px-2 py-1 rounded font-bold transition-colors cursor-pointer ${
                  mapTileStyle === 'satellite'
                    ? 'bg-[#2EE59D] text-[#042422]'
                    : 'text-[#8FA899] hover:text-white'
                }`}
              >
                {language === 'si' ? 'චන්ද්‍රිකා' : 'Satellite'}
              </button>
              <button
                type="button"
                onClick={() => setMapTileStyle('streets')}
                className={`px-2 py-1 rounded font-bold transition-colors cursor-pointer ${
                  mapTileStyle === 'streets'
                    ? 'bg-[#2EE59D] text-[#042422]'
                    : 'text-[#8FA899] hover:text-white'
                }`}
              >
                {language === 'si' ? 'මාර්ග' : 'Road'}
              </button>
            </div>

            {/* Re-fit entire route */}
            <button
              type="button"
              onClick={() => setFitTriggerNonce((n) => n + 1)}
              title={language === 'si' ? 'සම්පූර්ණ මාර්ගය පෙන්වන්න' : 'Fit Whole Route'}
              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors border border-slate-700 cursor-pointer"
            >
              <Maximize2 className="w-4 h-4" />
            </button>

            {/* Close button */}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close map modal"
              className="p-2 rounded-lg bg-slate-800 hover:bg-red-600/80 text-slate-300 hover:text-white transition-colors border border-slate-700 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Route Quick Summary Ribbon */}
        <div className="px-4 sm:px-5 py-2 bg-[#111A15] border-b border-[#1B2B21] flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-3 flex-wrap">
            <div className="flex items-center gap-1.5 text-[#C5D8CD]">
              <Compass className="w-3.5 h-3.5 text-[#2EE59D]" />
              <span>{language === 'si' ? 'දුර:' : 'Distance:'}</span>
              <strong className="font-mono text-sm font-extrabold text-[#2EE59D] tabular-nums">
                {route.distanceKm
                  ? `${route.distanceKm} km`
                  : resolvedPathInfo?.distanceMeters
                  ? `${(resolvedPathInfo.distanceMeters / 1000).toFixed(1)} km`
                  : language === 'si'
                  ? 'දත්ත නොමැත'
                  : 'N/A'}
              </strong>
            </div>

            <span className="text-[#2A3D31]">|</span>

            <div className="flex items-center gap-1.5 text-[#C5D8CD]">
              <Clock className="w-3.5 h-3.5 text-[#2EE59D]" />
              <span>{language === 'si' ? 'කාලය:' : 'Time:'}</span>
              <strong className="text-[#F2F7F4] font-medium">{route.travelTimeText}</strong>
            </div>

            <span className="text-[#2A3D31]">|</span>

            <div className="flex items-center gap-1.5 text-[#C5D8CD]">
              <span className="w-2 h-2 rounded-full bg-[#2EE59D]" />
              <span>
                <strong className="text-[#F2F7F4] tabular-nums">{orderedStops.length}</strong>{' '}
                {language === 'si' ? 'නැවතුම්' : 'Stops'}
              </span>
            </div>

            <span className="px-2 py-0.5 rounded font-semibold text-[10px] bg-emerald-500/10 text-[#2EE59D] border border-[#2EE59D]/30">
              {route.operatorType} · {route.category}
            </span>

            {route.fareLkr && (
              <span className="px-2 py-0.5 rounded font-mono font-bold text-[10px] bg-emerald-500/10 text-[#2EE59D] border border-[#2EE59D]/30 tabular-nums">
                {language === 'si'
                  ? `රු. ${route.fareLkr.toLocaleString()}`
                  : `LKR ${route.fareLkr.toLocaleString()}`}
              </span>
            )}
          </div>

          {route.inquiries && !route.inquiries.includes('දත්ත නොමැත') && (
            <div className="flex items-center gap-1.5 text-[#8FA899]">
              <Phone className="w-3.5 h-3.5 text-[#2EE59D]" />
              <span className="font-mono font-semibold text-[#F2F7F4]">{route.inquiries}</span>
            </div>
          )}
        </div>

        {/* Integrated Destination / Institution Locator Bar & Route Relationship Banner */}
        <div className="px-3.5 sm:px-5 py-2.5 bg-[#081512] border-b border-[#1B2B21] space-y-2">
          <form onSubmit={handleDestSubmit} className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-amber-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={destInput}
                onChange={(e) => setDestInput(e.target.value)}
                placeholder={
                  language === 'si'
                    ? 'ගමනාන්තය හෝ ආයතනය සිතියමේ සලකුණු කරන්න (උදා: Galigamuwa RMV, National Hospital)...'
                    : 'Pin a destination or institution on this map (e.g. Galigamuwa RMV, National Hospital)...'
                }
                className="w-full h-9 pl-8 pr-8 rounded-xl bg-[#042422] border border-white/15 text-xs text-white placeholder:text-teal-100/45 focus:outline-none focus:ring-2 focus:ring-amber-400"
              />
              {destInput && (
                <button
                  type="button"
                  onClick={() => {
                    setDestInput('');
                    setActiveDestQuery('');
                  }}
                  aria-label="Clear destination marker"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-teal-200/70 hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <button
              type="submit"
              className="h-9 px-3.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold flex items-center justify-center gap-1.5 shrink-0 cursor-pointer transition-colors"
            >
              <MapPin className="w-3.5 h-3.5" />
              <span>{language === 'si' ? 'ස්ථානය පෙන්වන්න' : 'Pin Destination'}</span>
            </button>
          </form>

          {activeDestQuery && (
            <div className="text-xs">
              {destLoading ? (
                <div className="flex items-center gap-2 text-amber-200 py-0.5">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>
                    {language === 'si'
                      ? `"${activeDestQuery}" සිතියමෙන් සොයමින් පවතී...`
                      : `Locating "${activeDestQuery}" on Google Maps...`}
                  </span>
                </div>
              ) : destRelationship && resolvedDest ? (
                <div
                  className={`rounded-xl px-3 py-2 border flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                    destRelationship.status === 'DIRECT_PASSING'
                      ? 'bg-emerald-950/70 border-emerald-500/45 text-emerald-100'
                      : destRelationship.status === 'NEARBY_STOP'
                      ? 'bg-amber-950/65 border-amber-400/45 text-amber-100'
                      : 'bg-rose-950/65 border-rose-400/45 text-rose-100'
                  }`}
                >
                  <div className="flex items-start gap-2 min-w-0">
                    {destRelationship.status === 'DIRECT_PASSING' ? (
                      <CheckCircle2 className="w-4 h-4 text-[#2EE59D] shrink-0 mt-0.5" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0">
                      <div className="font-extrabold flex flex-wrap items-center gap-1.5">
                        <span className="text-white">{resolvedDest.displayName}</span>
                        <span aria-hidden="true" className="opacity-50">
                          ·
                        </span>
                        <span
                          className={
                            destRelationship.status === 'DIRECT_PASSING'
                              ? 'text-[#2EE59D]'
                              : destRelationship.status === 'NEARBY_STOP'
                              ? 'text-amber-300'
                              : 'text-rose-300'
                          }
                        >
                          {language === 'si'
                            ? destRelationship.summarySi
                            : destRelationship.summaryEn}
                        </span>
                      </div>
                      <div className="text-[11px] opacity-85 mt-0.5">
                        {language === 'si' ? destRelationship.detailSi : destRelationship.detailEn}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        setPanTrigger({
                          lat: resolvedDest.location.lat,
                          lng: resolvedDest.location.lng,
                          zoom: 15,
                          nonce: Date.now()
                        })
                      }
                      className="px-2.5 py-1 rounded-lg bg-black/35 hover:bg-black/55 border border-white/15 text-[11px] font-bold text-amber-200 cursor-pointer"
                    >
                      {language === 'si' ? 'ගමනාන්තය' : 'Focus Pin'}
                    </button>
                    <a
                      href={buildDestinationDirectionsUrl(resolvedDest)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-1 rounded-lg bg-[#2EE59D] hover:bg-[#49EEA8] text-[#042422] text-[11px] font-extrabold inline-flex items-center gap-1"
                    >
                      <span>{language === 'si' ? 'මාර්ගය' : 'Directions'}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              ) : destNotFound ? (
                <div className="text-[11px] text-amber-200/90 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>
                    {language === 'si'
                      ? `"${activeDestQuery}" Google Maps හි නිශ්චිතව සොයාගැනීමට නොහැකි විය. වඩා පැහැදිලි නමක් ඇතුළත් කරන්න.`
                      : `Could not locate "${activeDestQuery}" via Google Maps Places. Try adding the town or institution name.`}
                  </span>
                </div>
              ) : null}
            </div>
          )}
        </div>

        {/* Map Body & Stops/Timetable Sidebar */}
        <div className="flex-1 relative flex overflow-hidden min-h-[340px]">
          {/* Google Maps Canvas with Explicit Height */}
          <div className="flex-1 relative h-full min-h-[340px] w-full bg-[#050806]">
            {configLoading ? (
              <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-teal-100/80 text-xs">
                <Loader2 className="w-6 h-6 animate-spin text-[#2EE59D]" />
                <span>
                  {language === 'si'
                    ? 'Google Maps සිතියම පූරණය වෙමින් පවතී...'
                    : 'Initializing Google Maps...'}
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
                    ? 'සිතියම පෙන්වීම සඳහා VITE_GOOGLE_MAPS_API_KEY සකසන්න. දකුණු පසින් සියලුම බස් නැවතුම් හා වේලාවන් බැලිය හැක.'
                    : 'Configure VITE_GOOGLE_MAPS_API_KEY to render the live Google Map. Verified bus stops and timetables remain accessible in the sidebar.'}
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
                  defaultCenter={
                    firstStop
                      ? { lat: firstStop.latitude, lng: firstStop.longitude }
                      : SRI_LANKA_CENTER
                  }
                  defaultZoom={9}
                  gestureHandling="greedy"
                  mapTypeControl={false}
                  streetViewControl={false}
                  zoomControl={true}
                  fullscreenControl={true}
                  internalUsageAttributionIds={[GMP_ATTRIBUTION_ID]}
                  style={{ width: '100%', height: '100%' }}
                >
                  <GoogleRouteMapCanvas
                    route={route}
                    cacheKey={cacheKey}
                    orderedStops={orderedStops}
                    mapTileStyle={mapTileStyle}
                    language={language}
                    matchResult={matchResult}
                    destinationQuery={activeDestQuery}
                    activeStopId={activeStopId}
                    panTrigger={panTrigger}
                    fitTriggerNonce={fitTriggerNonce}
                    zoomDeltaRequest={zoomDeltaRequest}
                    onStopSelected={setActiveStopId}
                    onRoutePathResolved={setResolvedPathInfo}
                    onDestinationResolved={handleDestinationCallback}
                    onRouteLoadingChange={setRouteLoading}
                  />
                </GoogleMap>
              </APIProvider>
            )}

            {/* Explicit Accessible Zoom In / Out Controls (Left Side) */}
            {mapsApiKey && !configLoading && (
              <div className="absolute top-3 left-3 z-10 flex flex-col gap-1">
                <button
                  type="button"
                  onClick={() =>
                    setZoomDeltaRequest((prev) => ({ delta: 1, nonce: (prev?.nonce || 0) + 1 }))
                  }
                  aria-label="Zoom in"
                  title={language === 'si' ? 'විශාලනය කරන්න' : 'Zoom in'}
                  className="w-9 h-9 rounded-xl bg-[#0B110E]/90 hover:bg-[#111A15] border border-white/20 text-white flex items-center justify-center shadow-lg cursor-pointer"
                >
                  <Plus className="w-4 h-4 text-[#2EE59D]" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setZoomDeltaRequest((prev) => ({ delta: -1, nonce: (prev?.nonce || 0) + 1 }))
                  }
                  aria-label="Zoom out"
                  title={language === 'si' ? 'කුඩා කරන්න' : 'Zoom out'}
                  className="w-9 h-9 rounded-xl bg-[#0B110E]/90 hover:bg-[#111A15] border border-white/20 text-white flex items-center justify-center shadow-lg cursor-pointer"
                >
                  <Minus className="w-4 h-4 text-[#2EE59D]" />
                </button>
              </div>
            )}

            {/* Map Legend Overlay in bottom-left */}
            <div className="absolute bottom-3 left-3 z-10 bg-[#0B110E]/92 backdrop-blur-md px-3 py-2.5 rounded-xl shadow-2xl border border-[#1E3126] text-[10.5px] space-y-1 hidden sm:block text-[#C5D8CD] pointer-events-none">
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-[#10B981] border border-white shrink-0" />
                <span>{language === 'si' ? 'ආරම්භය (Origin A)' : 'Origin (A)'}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-red-500 border border-white shrink-0" />
                <span>{language === 'si' ? 'ගමනාන්තය (Destination B)' : 'Destination (B)'}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-amber-400 border border-white shrink-0" />
                <span>
                  {language === 'si' ? 'සෙවූ ගමනාන්තය (★)' : 'Searched Destination (★)'}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-4 h-1.5 rounded-full bg-[#2EE59D] shrink-0" />
                <span>
                  {language === 'si' ? 'තහවුරු කළ බස් මාර්ගය' : 'Verified Bus Route Path'}
                </span>
              </div>
            </div>

            {/* Toggle Stops & Timetable Sidebar Button */}
            <button
              type="button"
              onClick={() => setShowStopList((v) => !v)}
              className="absolute top-3 right-3 z-20 px-3 py-1.5 bg-[#0B110E]/92 text-[#F2F7F4] rounded-xl shadow-xl border border-[#1E3126] text-xs font-bold flex items-center gap-1.5 hover:bg-[#111A15] transition-colors backdrop-blur-sm cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5 text-[#2EE59D]" />
              <span>
                {showStopList
                  ? language === 'si'
                    ? 'ලැයිස්තුව සඟවන්න'
                    : 'Hide Stops'
                  : language === 'si'
                  ? `නැවතුම් (${orderedStops.length})`
                  : `Stops & Times (${orderedStops.length})`}
              </span>
            </button>
          </div>

          {/* Right Sidebar: Ordered Bus Stops & Timetable (Overlay drawer on mobile, side column on md+) */}
          {showStopList && (
            <div className="absolute md:static inset-y-0 right-0 w-72 sm:w-80 md:w-88 bg-[#0B110E]/96 backdrop-blur-md border-l border-[#1B2B21] flex flex-col z-10 shadow-2xl">
              {/* Tab selector */}
              <div className="p-2 border-b border-[#1B2B21] flex gap-1 bg-[#111A15] pr-12 md:pr-2">
                <button
                  type="button"
                  onClick={() => setSidebarTab('stops')}
                  className={`flex-1 py-1.5 px-2 rounded-lg text-[11px] font-bold transition-all flex items-center justify-center gap-1 cursor-pointer ${
                    sidebarTab === 'stops'
                      ? 'bg-[#2EE59D] text-[#042422] shadow-2xs'
                      : 'text-[#8FA899] hover:text-white'
                  }`}
                >
                  <MapPin className="w-3.5 h-3.5 shrink-0" />
                  <span>{language === 'si' ? 'නැවතුම්' : 'Stops'}</span>
                  <span className="font-mono text-[10px] px-1 rounded-full bg-black/15 tabular-nums">
                    {orderedStops.length}
                  </span>
                </button>

                {route.timetables && route.timetables.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSidebarTab('timetable')}
                    className={`flex-1 py-1.5 px-2 rounded-lg text-[11px] font-bold transition-all flex items-center justify-center gap-1 cursor-pointer ${
                      sidebarTab === 'timetable'
                        ? 'bg-[#2EE59D] text-[#042422] shadow-2xs'
                        : 'text-[#8FA899] hover:text-white'
                    }`}
                  >
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                    <span>{language === 'si' ? 'වේලාවන්' : 'Times'}</span>
                  </button>
                )}
              </div>

              {sidebarTab === 'stops' ? (
                <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
                  {orderedStops.map((stop, index) => {
                    const isStart = index === 0;
                    const isEnd = index === orderedStops.length - 1;
                    const isActive = activeStopId === stop.id;
                    const isNearest =
                      destRelationship?.nearestStop.stopOrder === stop.stopOrder &&
                      destRelationship.nearestStop.townEn === stop.townEn;
                    const prevDist = index > 0 ? orderedStops[index - 1].distanceKmFromStart : 0;
                    const legDist = Math.max(0, Math.round((stop.distanceKmFromStart - prevDist) * 10) / 10);

                    return (
                      <button
                        key={stop.id}
                        type="button"
                        onClick={() => handleSelectStop(stop)}
                        className={`w-full text-left p-2.5 rounded-xl transition-all border flex items-center justify-between cursor-pointer ${
                          isActive
                            ? 'bg-[#2EE59D]/15 border-[#2EE59D] shadow-sm'
                            : isNearest
                            ? 'bg-sky-950/60 border-sky-400/55 hover:border-sky-300'
                            : 'bg-[#111A15] border-[#1B2B21] hover:bg-[#17251D]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${
                              isStart
                                ? 'bg-[#2EE59D] text-[#042422]'
                                : isEnd
                                ? 'bg-red-500 text-white'
                                : isNearest
                                ? 'bg-sky-400 text-slate-950'
                                : 'bg-[#1E3126] text-white'
                            }`}
                          >
                            {isStart ? 'A' : isEnd ? 'B' : stop.stopOrder}
                          </div>

                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[#F2F7F4] truncate flex items-center gap-1">
                              <span className="truncate">
                                {language === 'si' ? stop.townSi : stop.townEn}
                              </span>
                              {isNearest && destRelationship && (
                                <span className="px-1.5 py-0.2 rounded bg-sky-400/20 text-sky-300 text-[9px] font-extrabold shrink-0">
                                  {formatDistanceLabel(destRelationship.distanceToNearestStopKm)}
                                </span>
                              )}
                            </div>
                            <div className="text-[10px] text-[#8FA899] truncate flex items-center gap-1.5">
                              <span>{language === 'si' ? stop.townEn : stop.townSi}</span>
                              {route.distanceKm && index > 0 && legDist > 0 && (
                                <span className="font-mono text-[#2EE59D] font-semibold">
                                  (+{legDist} km)
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="text-right shrink-0 ml-2">
                          <div className="text-xs font-mono font-extrabold text-[#2EE59D] tabular-nums">
                            {route.distanceKm ? `${stop.distanceKmFromStart} km` : '—'}
                          </div>
                          <span className="text-[9px] text-[#6B8575]">
                            {stop.departureTime
                              ? stop.departureTime
                              : isStart
                              ? language === 'si'
                                ? 'ආරම්භය'
                                : 'Start'
                              : language === 'si'
                              ? 'නැවතුම'
                              : 'Stop'}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="flex-1 overflow-y-auto p-3 space-y-3">
                  {route.timetables?.map((tt, tIdx) => {
                    const hideCompanies = shouldHideDepartureCompanies(tt);
                    const depCount = countDirectionDepartures(tt);
                    const cleanDir = formatCleanDirectionTitle(tt);
                    return (
                      <div
                        key={tIdx}
                        className="bg-[#042A27] border border-white/15 rounded-2xl p-3 text-white"
                      >
                        <div className="text-xs font-bold text-[#2EE59D] pb-2 mb-2 border-b border-white/12 flex items-center justify-between gap-2">
                          <span>{cleanDir}</span>
                          <span className="text-[10px] text-teal-100/75 font-mono font-semibold tabular-nums shrink-0">
                            {hideCompanies
                              ? `${depCount} ${language === 'si' ? 'පිටත්වීම්' : 'departures'}`
                              : `${tt.times.length} ${language === 'si' ? 'නැවතුම්' : 'stops'}`}
                          </span>
                        </div>
                        {hideCompanies ? (
                          <div className="grid grid-cols-2 gap-1.5">
                            {tt.times.map((item, iIdx) => {
                              const cleanStop = formatTimetableStopLabel(item.stopName, true);
                              return (
                                <div
                                  key={iIdx}
                                  className="rounded-xl bg-[#053531] border border-white/12 px-2.5 py-1.5 flex flex-col gap-0.5"
                                >
                                  <span className="font-mono font-extrabold text-[#2EE59D] text-xs tabular-nums">
                                    {item.time}
                                  </span>
                                  {cleanStop && (
                                    <span className="text-[10px] text-teal-100/80 leading-tight truncate">
                                      {cleanStop}
                                    </span>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        ) : (
                          <div className="space-y-1.5">
                            {tt.times.map((item, iIdx) => (
                              <div
                                key={iIdx}
                                className="flex items-center justify-between text-xs py-1 border-b border-white/10 last:border-0 gap-2"
                              >
                                <span className="text-white/90 font-medium">
                                  {formatTimetableStopLabel(item.stopName, false)}
                                </span>
                                <span className="font-mono font-bold text-[#042422] bg-[#2EE59D] px-2 py-0.5 rounded text-[11px] tabular-nums shrink-0">
                                  {item.time}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Bottom Details Footer */}
              <div className="p-3 bg-[#111A15] border-t border-[#1B2B21] text-[11px] flex items-center justify-between">
                <span className="text-[#8FA899] truncate">
                  {route.category} · {orderedStops.length} {language === 'si' ? 'නැවතුම්' : 'Stops'}
                </span>
                {onEditRoute && (
                  <button
                    type="button"
                    onClick={() => onEditRoute(route)}
                    className="text-[#2EE59D] hover:underline font-semibold shrink-0 cursor-pointer"
                  >
                    {language === 'si' ? 'මාර්ගය සංස්කරණය' : 'Edit Route'}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
