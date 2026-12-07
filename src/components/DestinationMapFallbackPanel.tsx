import React, { useEffect, useMemo, useState } from 'react';
import { APIProvider, useMapsLibrary } from '@vis.gl/react-google-maps';
import {
  Building2,
  Compass,
  Loader2,
  MapPin,
  Navigation,
  Search
} from 'lucide-react';
import { Language } from '../types/bus';
import { BusRouteRecord, RouteStopRecord } from '../types/database';
import { searchColomboUrbanInstitutions } from '../data/colomboUrbanDatabase';
import {
  NearbyRouteSuggestion,
  ResolvedSearchedDestination,
  findNearestBusRoutesForDestination,
  formatDistanceLabel,
  loadCachedNormalDestinations,
  normalizePlaceSearchKey,
  resolveSearchedDestinationPlace
} from '../utils/normalRouteMapsResolver';
import { formatCleanBusTitle, formatCleanOperatorLabel } from '../utils/timetableDisplay';

interface DestinationMapFallbackPanelProps {
  query: string;
  routes: BusRouteRecord[];
  stops: RouteStopRecord[];
  language: Language;
  onViewOnMap: (route: BusRouteRecord, searchedQuery: string) => void;
  onOpenColomboUrban: () => void;
}

const PlaceLookupRunner: React.FC<{
  query: string;
  onResolved: (dest: ResolvedSearchedDestination | null, loading: boolean) => void;
}> = ({ query, onResolved }) => {
  const placesLib = useMapsLibrary('places');

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      onResolved(null, false);
      return;
    }

    const cached = loadCachedNormalDestinations()[normalizePlaceSearchKey(trimmed)];
    if (cached) {
      onResolved(cached, false);
      return;
    }

    if (!placesLib) {
      onResolved(null, true);
      return;
    }

    let cancelled = false;
    onResolved(null, true);
    void resolveSearchedDestinationPlace(placesLib, trimmed).then(({ data }) => {
      if (cancelled) return;
      onResolved(data, false);
    });

    return () => {
      cancelled = true;
    };
  }, [query, placesLib, onResolved]);

  return null;
};

export const DestinationMapFallbackPanel: React.FC<DestinationMapFallbackPanelProps> = ({
  query,
  routes,
  stops,
  language,
  onViewOnMap,
  onOpenColomboUrban
}) => {
  const [mapsApiKey, setMapsApiKey] = useState<string>(
    () => (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) || ''
  );
  const [resolvedDest, setResolvedDest] = useState<ResolvedSearchedDestination | null>(null);
  const [loadingPlace, setLoadingPlace] = useState(false);

  useEffect(() => {
    if (mapsApiKey) return;
    let active = true;
    void fetch('/api/maps/config')
      .then((res) => res.json())
      .then((payload) => {
        if (active && payload?.apiKey) {
          setMapsApiKey(String(payload.apiKey));
        }
      })
      .catch(() => {
        // ignore
      });
    return () => {
      active = false;
    };
  }, [mapsApiKey]);

  const urbanMatches = useMemo(() => {
    if (!query.trim()) return [];
    return searchColomboUrbanInstitutions(query, 'ALL').slice(0, 4);
  }, [query]);

  const nearbyRoutes: NearbyRouteSuggestion[] = useMemo(() => {
    if (!resolvedDest) return [];
    return findNearestBusRoutesForDestination(resolvedDest.location, routes, stops, 8, 6);
  }, [resolvedDest, routes, stops]);

  const handleResolved = React.useCallback(
    (dest: ResolvedSearchedDestination | null, loading: boolean) => {
      setResolvedDest(dest);
      setLoadingPlace(loading);
    },
    []
  );

  if (!query.trim()) return null;

  return (
    <section className="bg-[#042A27]/48 backdrop-blur-md border border-[#2EE59D]/30 rounded-3xl p-4 sm:p-6 shadow-xl space-y-4 text-white">
      {mapsApiKey && (
        <APIProvider
          apiKey={mapsApiKey}
          libraries={['places']}
          language={language === 'si' ? 'si' : 'en'}
          region="LK"
        >
          <PlaceLookupRunner query={query} onResolved={handleResolved} />
        </APIProvider>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/15">
        <div>
          <div className="flex items-center gap-2 text-xs font-extrabold text-[#2EE59D] uppercase tracking-wider">
            <Compass className="w-4 h-4" />
            <span>
              {language === 'si'
                ? 'Google Maps ගමනාන්ත සහ ආසන්න බස් හඳුනාගැනීම'
                : 'Google Maps Destination & Nearby Bus Discovery'}
            </span>
          </div>
          <h3 className="text-base sm:text-lg font-extrabold text-white mt-0.5">
            {language === 'si'
              ? `"${query}" අසලින් ගමන් කරන බස් මාර්ග`
              : `Bus Routes Serving or Near "${query}"`}
          </h3>
        </div>

        {urbanMatches.length > 0 && (
          <button
            type="button"
            onClick={onOpenColomboUrban}
            className="min-h-[40px] px-3.5 rounded-xl bg-[#2EE59D] hover:bg-[#49EEA8] text-[#042422] text-xs font-extrabold flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
          >
            <Building2 className="w-4 h-4 shrink-0" />
            <span>COLOMBO URBAN SERVICES</span>
          </button>
        )}
      </div>

      {/* Matching Colombo Urban Services Institutions (when applicable) */}
      {urbanMatches.length > 0 && (
        <div className="rounded-2xl bg-[#031F1D]/55 border border-white/15 p-3.5 space-y-2.5">
          <div className="text-xs font-bold text-[#2EE59D] flex items-center gap-1.5">
            <Building2 className="w-3.5 h-3.5" />
            <span>
              {language === 'si'
                ? 'Colombo Urban Services ජාලයේ ගැලපෙන ආයතන:'
                : 'Matched in Colombo Urban Services Network:'}
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {urbanMatches.map(({ institution, routes: urbanRoutes }) => (
              <div
                key={institution.id}
                className="rounded-xl bg-[#042A27]/70 border border-white/15 p-3 flex flex-col justify-between gap-2"
              >
                <div>
                  <div className="text-xs font-extrabold text-white">
                    {language === 'si' ? institution.nameSi : institution.nameEn}
                  </div>
                  <div className="text-[11px] text-teal-100/75">
                    {language === 'si' ? institution.areaSi : institution.areaEn}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1">
                  {urbanRoutes.map(({ route: ur, link }) => (
                    <span
                      key={ur.id}
                      className={`px-2 py-0.5 rounded font-mono text-[10.5px] font-bold ${
                        link.placement === 'ON_ROUTE'
                          ? 'bg-[#2EE59D]/20 text-[#2EE59D] border border-[#2EE59D]/35'
                          : 'bg-amber-500/20 text-amber-200 border border-amber-400/35'
                      }`}
                    >
                      {ur.routeNumber}{' '}
                      {link.placement === 'ON_ROUTE'
                        ? language === 'si'
                          ? '(සෘජු)'
                          : '(Direct)'
                        : language === 'si'
                        ? '(අවට)'
                        : '(Nearby)'}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Google Maps Places Resolution + Closest Verified Normal Bus Stops */}
      {loadingPlace ? (
        <div className="py-6 flex items-center justify-center gap-2 text-xs text-teal-100/85">
          <Loader2 className="w-4 h-4 animate-spin text-[#2EE59D]" />
          <span>
            {language === 'si'
              ? `"${query}" Google Maps හරහා සොයමින් පවතී...`
              : `Locating "${query}" on Google Maps...`}
          </span>
        </div>
      ) : resolvedDest ? (
        <div className="space-y-3">
          <div className="rounded-2xl bg-[#031F1D]/60 border border-amber-400/35 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-start gap-2 min-w-0">
              <MapPin className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <div className="font-extrabold text-white">{resolvedDest.displayName}</div>
                <div className="text-[11px] text-teal-100/80">{resolvedDest.formattedAddress}</div>
              </div>
            </div>
            <span className="text-[11px] font-mono text-[#2EE59D] shrink-0">
              {nearbyRoutes.length > 0
                ? `${nearbyRoutes.length} ${language === 'si' ? 'ආසන්න මාර්ග' : 'nearby routes'}`
                : language === 'si'
                ? 'ආසන්න අන්තර්-පළාත් නැවතුමක් නැත'
                : 'No nearby intercity stop within 8 km'}
            </span>
          </div>

          {nearbyRoutes.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {nearbyRoutes.map(({ route, nearestStop, distanceKm }) => (
                <div
                  key={route.id}
                  className="rounded-2xl bg-[#031F1D]/55 border border-white/18 p-3.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2 py-0.5 rounded-md font-mono font-extrabold text-xs bg-[#2EE59D] text-[#042422] tabular-nums">
                        {route.routeNumber}
                      </span>
                      <span className="text-[11px] font-bold text-amber-300">
                        {distanceKm <= 0.6
                          ? language === 'si'
                            ? 'සෘජු / ඉතා ආසන්න'
                            : 'Direct / Very Close'
                          : language === 'si'
                          ? `${formatDistanceLabel(distanceKm)} දුරින්`
                          : `~${formatDistanceLabel(distanceKm)} from stop`}
                      </span>
                    </div>
                    <div className="text-xs sm:text-sm font-extrabold text-white truncate">
                      {formatCleanBusTitle(route, language)}
                    </div>
                    <div className="text-[11px] text-teal-100/80 truncate">
                      {language === 'si' ? 'ආසන්න නැවතුම:' : 'Nearest stop:'}{' '}
                      <strong className="text-[#2EE59D]">
                        {language === 'si' ? nearestStop.townSi : nearestStop.townEn}
                      </strong>
                      {formatCleanOperatorLabel(route, language)
                        ? ` · ${formatCleanOperatorLabel(route, language)}`
                        : ''}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onViewOnMap(route, query)}
                    className="min-h-[40px] px-3.5 rounded-xl bg-[#0D7A71] hover:bg-[#109186] border border-white/20 text-white text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
                  >
                    <Navigation className="w-3.5 h-3.5 text-[#2EE59D]" />
                    <span>{language === 'si' ? 'සිතියමේ බලන්න' : 'View on Map'}</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="text-xs text-teal-100/75 flex items-center gap-2">
          <Search className="w-3.5 h-3.5 text-teal-200/60 shrink-0" />
          <span>
            {language === 'si'
              ? 'නගර නාමයක් (උදා: කොළඹ, ගලිගමුව, මාතර) ඇතුළත් කර සොයන්න, නැතහොත් Colombo Urban Services භාවිතා කරන්න.'
              : 'Enter a town name (e.g. Galigamuwa, Colombo, Matara) or use Colombo Urban Services for city landmarks.'}
          </span>
        </div>
      )}
    </section>
  );
};
