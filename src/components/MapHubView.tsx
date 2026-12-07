import React, { useState, useMemo, useEffect } from 'react';
import { BusRouteRecord, RouteStopRecord } from '../types/database';
import { Language } from '../types/bus';
import { LocationDiscoveryPanel } from './LocationDiscoveryPanel';
import { formatCleanOperatorLabel } from '../utils/timetableDisplay';
import { Map as MapIcon, Navigation, Search, Compass, ArrowRight, Layers, MapPin } from 'lucide-react';

interface MapHubViewProps {
  routes: BusRouteRecord[];
  stops: RouteStopRecord[];
  language: Language;
  initialLocationQuery?: string;
  onOpenRouteMap: (route: BusRouteRecord) => void;
}

export const MapHubView: React.FC<MapHubViewProps> = ({
  routes,
  stops,
  language,
  initialLocationQuery,
  onOpenRouteMap
}) => {
  const [hubMode, setHubMode] = useState<'location' | 'routes'>('location');
  const [mapQuery, setMapQuery] = useState('');
  const [selectedClass, setSelectedClass] = useState<string>('ALL');

  useEffect(() => {
    if (initialLocationQuery) {
      setHubMode('location');
    }
  }, [initialLocationQuery]);

  const filteredRoutes = useMemo(() => {
    const q = mapQuery.toLowerCase().trim();
    return routes.filter((r) => {
      if (selectedClass !== 'ALL' && r.category !== selectedClass) return false;
      if (!q) return true;
      return (
        r.routeNumber.toLowerCase().includes(q) ||
        r.originEn.toLowerCase().includes(q) ||
        r.destinationEn.toLowerCase().includes(q) ||
        r.originSi.includes(mapQuery.trim()) ||
        r.destinationSi.includes(mapQuery.trim()) ||
        r.operatorName.toLowerCase().includes(q)
      );
    });
  }, [routes, mapQuery, selectedClass]);

  const stopCountsByRoute = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const s of stops) {
      counts[s.routeId] = (counts[s.routeId] || 0) + 1;
    }
    return counts;
  }, [stops]);

  const popularMapCorridors = useMemo(() => {
    const preferred = ['60', '03', '122', '48/02', '32/87', '26'];
    return routes
      .filter((r) => preferred.includes(r.routeNumber))
      .slice(0, 6);
  }, [routes]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-8 space-y-6 animate-screen-enter text-white">
      {/* Map Hub Header Card */}
      <div className="rounded-3xl bg-[#042A27]/38 backdrop-blur-md text-white p-5 sm:p-7 border border-white/22 shadow-xl relative overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-xl">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#2EE59D]">
              <Layers className="w-4 h-4" />
              <span>{language === 'si' ? 'චන්ද්‍රිකා සිතියම් හා ස්ථාන-පාදක බස් හඳුනාගැනීම' : 'Intelligent Location Bus Finder & Satellite Maps'}</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white">
              {language === 'si' ? 'ශ්‍රී ලංකා බස් ස්ථාන හා මාර්ග සිතියම් මධ්‍යස්ථානය' : 'Sri Lanka Smart Location & Transit Map Explorer'}
            </h1>
            <p className="text-xs sm:text-sm text-teal-100/85 leading-relaxed">
              {language === 'si'
                ? 'සිතියමෙන් හෝ සෙවුමෙන් ස්ථානයක් තෝරා අසල නවත්වන සියලු බස් දෙදිශාව අනුව සොයාගන්න, නැතහොත් සම්පූර්ණ මාර්ග සිතියම් බලන්න.'
                : 'Select any village, bus stop, or map point to discover buses heading towards Colombo or opposite directions, or inspect full corridor maps.'}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
            <div className="flex items-center gap-1 p-1 bg-[#031F1D]/45 rounded-2xl border border-white/20">
              <button
                type="button"
                onClick={() => setHubMode('location')}
                className={`min-h-[42px] px-3.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                  hubMode === 'location'
                    ? 'bg-[#2EE59D] text-[#042422] shadow-sm'
                    : 'text-teal-100/85 hover:bg-white/10'
                }`}
              >
                <MapPin className="w-3.5 h-3.5" />
                <span>{language === 'si' ? 'ස්ථාන අනුව බස්' : 'Location Finder'}</span>
              </button>
              <button
                type="button"
                onClick={() => setHubMode('routes')}
                className={`min-h-[42px] px-3.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                  hubMode === 'routes'
                    ? 'bg-[#2EE59D] text-[#042422] shadow-sm'
                    : 'text-teal-100/85 hover:bg-white/10'
                }`}
              >
                <MapIcon className="w-3.5 h-3.5" />
                <span>{language === 'si' ? 'මාර්ග සිතියම්' : 'All Route Maps'}</span>
              </button>
            </div>

            <div className="flex items-center justify-center gap-4 text-xs font-mono tabular-nums bg-[#031F1D]/45 rounded-2xl px-4 py-2.5 border border-white/20 shrink-0">
              <div>
                <div className="text-base font-extrabold text-white">{routes.length}</div>
                <div className="text-[10px] text-teal-100/75">{language === 'si' ? 'මාර්ග' : 'Routes'}</div>
              </div>
              <div className="w-px h-7 bg-white/15" />
              <div>
                <div className="text-base font-extrabold text-[#2EE59D]">{stops.length}</div>
                <div className="text-[10px] text-teal-100/75">{language === 'si' ? 'නැවතුම්' : 'Mapped Stops'}</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {hubMode === 'location' ? (
        <LocationDiscoveryPanel
          routes={routes}
          stops={stops}
          language={language}
          initialLocationQuery={initialLocationQuery || 'Kumarakanda'}
          onOpenRouteMap={onOpenRouteMap}
        />
      ) : (
        <>

      {/* Featured Corridors Quick Launch */}
      {popularMapCorridors.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-bold text-white px-1 drop-shadow-sm">
            {language === 'si' ? 'ප්‍රධාන කොරිඩෝ සිතියම්' : 'Quick Corridor Maps'}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {popularMapCorridors.map((route) => (
              <button
                key={route.id}
                type="button"
                onClick={() => onOpenRouteMap(route)}
                className="text-left p-4 rounded-2xl bg-[#042A27]/38 backdrop-blur-md border border-white/22 hover:border-[#2EE59D] transition-all shadow-lg active:scale-[0.98] flex items-center justify-between gap-3 min-h-[68px] cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs font-mono font-bold text-[#2EE59D]">
                    <span>Route {route.routeNumber}</span>
                    <span aria-hidden="true" className="text-white/25">·</span>
                    <span className="text-teal-100/80 font-sans font-medium truncate">
                      {route.category}
                    </span>
                  </div>
                  <div className="text-sm font-bold text-white truncate mt-0.5">
                    {language === 'si'
                      ? `${route.originSi} ➔ ${route.destinationSi}`
                      : `${route.originEn} ➔ ${route.destinationEn}`}
                  </div>
                </div>
                <div className="w-10 h-10 rounded-xl bg-[#0D7A71]/80 text-[#2EE59D] flex items-center justify-center shrink-0 border border-white/20">
                  <Navigation className="w-4 h-4" />
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Search & Filter All Routes for Map */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row gap-3 sm:items-center justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[#2EE59D] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={mapQuery}
              onChange={(e) => setMapQuery(e.target.value)}
              placeholder={
                language === 'si'
                  ? 'මාර්ග අංකය හෝ නගරය අනුව සොයන්න...'
                  : 'Search route number, town, or operator...'
              }
              className="w-full h-11 pl-10 pr-4 rounded-2xl bg-[#042A27]/42 backdrop-blur-md border border-white/22 text-sm text-white placeholder:text-teal-100/55 focus:outline-none focus:ring-2 focus:ring-[#2EE59D]"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#042A27]/42 backdrop-blur-md border border-white/22 rounded-xl overflow-x-auto">
            {[
              { id: 'ALL', si: 'සියලුම', en: 'All' },
              { id: 'Normal Fare', si: 'සාමාන්‍ය', en: 'Normal' },
              { id: 'Semi-Luxury', si: 'අර්ධ සුඛෝපභෝගී', en: 'Semi-Lux' },
              { id: 'Luxury A/C', si: 'වායුසමනය', en: 'Luxury A/C' },
              { id: 'Super Luxury', si: 'අධි සුඛෝපභෝගී', en: 'Super Lux' }
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSelectedClass(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-colors min-h-[36px] cursor-pointer ${
                  selectedClass === tab.id
                    ? 'bg-[#2EE59D] text-[#042422] shadow-2xs'
                    : 'text-teal-100/85 hover:text-white'
                }`}
              >
                {language === 'si' ? tab.si : tab.en}
              </button>
            ))}
          </div>
        </div>

        {/* Route Map Directory List */}
        <div className="bg-[#042A27]/38 backdrop-blur-md rounded-3xl border border-white/22 divide-y divide-white/12 overflow-hidden shadow-xl">
          {filteredRoutes.length === 0 ? (
            <div className="py-12 text-center text-sm text-teal-100/80">
              {language === 'si' ? 'ගැලපෙන මාර්ග සිතියම් හමු නොවීය.' : 'No routes match your map search.'}
            </div>
          ) : (
            filteredRoutes.map((route) => {
              const stopsCount = stopCountsByRoute[route.id] || 0;
              return (
                <button
                  key={route.id}
                  type="button"
                  onClick={() => onOpenRouteMap(route)}
                  className="w-full px-4 sm:px-5 py-3.5 text-left hover:bg-white/5 transition-colors flex items-center justify-between gap-3 min-h-[64px] cursor-pointer"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-12 h-11 rounded-xl bg-[#2EE59D] text-[#042422] font-mono font-extrabold text-xs flex items-center justify-center shrink-0 tabular-nums">
                      {route.routeNumber}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-white truncate">
                        {language === 'si'
                          ? `${route.originSi} — ${route.destinationSi}`
                          : `${route.originEn} — ${route.destinationEn}`}
                      </div>
                      <div className="flex items-center gap-2 text-xs text-teal-100/80 mt-0.5 tabular-nums flex-wrap">
                        <span>{formatCleanOperatorLabel(route, language)}</span>
                        <span aria-hidden="true">·</span>
                        <span className="flex items-center gap-1">
                          <Compass className="w-3 h-3 text-[#2EE59D]" />
                          {route.distanceKm ? `${route.distanceKm} km` : language === 'si' ? 'දත්ත නොමැත' : 'Distance N/A'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{stopsCount} {language === 'si' ? 'නැවතුම්' : 'stops'}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 text-xs font-semibold text-[#2EE59D] shrink-0">
                    <MapIcon className="w-4 h-4" />
                    <span className="hidden sm:inline">
                      {language === 'si' ? 'සිතියම' : 'Open Map'}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </div>
                </button>
              );
            })
          )}
        </div>
      </section>
        </>
      )}
    </div>
  );
};
