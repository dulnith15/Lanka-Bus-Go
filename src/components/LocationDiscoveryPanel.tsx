import React, { useState, useEffect, useMemo, useRef } from 'react';
import L from 'leaflet';
import {
  BusRouteRecord,
  LocationDetectionResponse,
  LocationRecord,
  LocationRouteMappingRecord,
  RouteStopRecord
} from '../types/database';
import { Language } from '../types/bus';
import {
  detectBusesForLocation,
  resolveLocationFromCoordinates,
  searchLocations
} from '../utils/locationDiscoveryEngine';
import {
  SRI_LANKA_CENTRAL_HIGHLANDS,
  SRI_LANKA_COASTLINE_GEOJSON
} from '../utils/mapTileCache';
import { formatCleanOperatorLabel } from '../utils/timetableDisplay';
import {
  MapPin,
  Search,
  Navigation,
  Clock,
  ArrowRight,
  ShieldCheck,
  Info,
  X,
  Compass,
  Route as RouteIcon
} from 'lucide-react';

interface LocationDiscoveryPanelProps {
  routes: BusRouteRecord[];
  stops: RouteStopRecord[];
  language: Language;
  initialLocationQuery?: string;
  onOpenRouteMap: (route: BusRouteRecord) => void;
}

const RADIUS_OPTIONS = [
  { value: 0, labelEn: 'Exact Stop', labelSi: 'නිවැරදි නැවතුම' },
  { value: 1, labelEn: '1 km', labelSi: '1 km' },
  { value: 2, labelEn: '2 km', labelSi: '2 km' },
  { value: 5, labelEn: '5 km', labelSi: '5 km' },
  { value: 10, labelEn: '10 km', labelSi: '10 km' }
];

const QUICK_LOCATIONS = [
  { en: 'Kumarakanda', si: 'කුමාරකන්ද', lat: 6.1128, lng: 80.1278 },
  { en: 'Hikkaduwa', si: 'හික්කඩුව', lat: 6.1402, lng: 80.1017 },
  { en: 'Dodanduwa', si: 'දොඩන්දූව', lat: 6.1083, lng: 80.1333 },
  { en: 'Akuressa', si: 'අකුරැස්ස', lat: 6.0986, lng: 80.4789 },
  { en: 'Ja-Ela', si: 'ජාඇල', lat: 7.0759, lng: 79.8918 },
  { en: 'Galle', si: 'ගාල්ල', lat: 6.0535, lng: 80.221 }
];

export const LocationDiscoveryPanel: React.FC<LocationDiscoveryPanelProps> = ({
  routes,
  stops,
  language,
  initialLocationQuery = 'Kumarakanda',
  onOpenRouteMap
}) => {
  const [searchInput, setSearchInput] = useState(initialLocationQuery);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [selectedLocation, setSelectedLocation] = useState<LocationRecord>(() => {
    const matches = searchLocations(initialLocationQuery, stops);
    return matches[0] || resolveLocationFromCoordinates(6.1128, 80.1278, stops, 'කුමාරකන්ද', 'Kumarakanda');
  });

  const [radiusKm, setRadiusKm] = useState<number>(5);
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [directionTab, setDirectionTab] = useState<'BOTH' | 'TOWARDS_COLOMBO' | 'OPPOSITE_DIRECTION'>('BOTH');
  const [mapStyle, setMapStyle] = useState<'satellite' | 'hybrid' | 'streets'>('satellite');

  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layersRef = useRef<L.LayerGroup | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const labelLayerRef = useRef<L.TileLayer | null>(null);

  // Update selection if parent triggers a new query
  useEffect(() => {
    if (initialLocationQuery) {
      const found = searchLocations(initialLocationQuery, stops);
      if (found.length > 0) {
        setSelectedLocation(found[0]);
        setSearchInput(language === 'si' ? found[0].nameSi : found[0].nameEn);
      }
    }
  }, [initialLocationQuery, stops, language]);

  const suggestions = useMemo(() => {
    return searchLocations(searchInput, stops);
  }, [searchInput, stops]);

  // Run intelligent Location-Based Bus Detection
  const detection: LocationDetectionResponse = useMemo(() => {
    return detectBusesForLocation(selectedLocation, routes, stops, {
      radiusKm,
      categoryFilter
    });
  }, [selectedLocation, routes, stops, radiusKm, categoryFilter]);

  const handleSelectSuggestion = (loc: LocationRecord) => {
    setSelectedLocation(loc);
    setSearchInput(language === 'si' ? loc.nameSi : loc.nameEn);
    setShowSuggestions(false);
    // If exact stop match exists inside BUS_STOPS, default radius 2 km (still shows exact + nearby), otherwise 5 km
    const isExactStop = loc.nearby_bus_stops.some((s) => s.distanceKm === 0);
    setRadiusKm(isExactStop ? 2 : 5);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const candidates = searchLocations(searchInput, stops);
    if (candidates.length > 0) {
      handleSelectSuggestion(candidates[0]);
    }
  };

  // Initialize Leaflet interactive location map
  useEffect(() => {
    if (!mapContainerRef.current) return;

    if (!mapRef.current) {
      const map = L.map(mapContainerRef.current, {
        center: [selectedLocation.latitude, selectedLocation.longitude],
        zoom: 12,
        minZoom: 7,
        maxZoom: 18,
        zoomControl: false
      });

      L.control.zoom({ position: 'topright' }).addTo(map);
      mapRef.current = map;
      layersRef.current = L.layerGroup().addTo(map);

      // Map-click handler allows picking any coordinate on Sri Lanka map
      map.on('click', (ev: L.LeafletMouseEvent) => {
        const { lat, lng } = ev.latlng;
        const picked = resolveLocationFromCoordinates(lat, lng, stops);
        setSelectedLocation(picked);
        setSearchInput(picked.nameEn);
      });
    }

    return () => {
      // Cleanup only on unmount
    };
  }, [stops]);

  useEffect(() => {
    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  // Switch tile layers when mapStyle changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
      tileLayerRef.current = null;
    }
    if (labelLayerRef.current) {
      map.removeLayer(labelLayerRef.current);
      labelLayerRef.current = null;
    }

    if (mapStyle === 'satellite' || mapStyle === 'hybrid') {
      tileLayerRef.current = L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        { attribution: 'Esri Satellite', maxZoom: 18 }
      ).addTo(map);

      if (mapStyle === 'hybrid') {
        labelLayerRef.current = L.tileLayer(
          'https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
          { maxZoom: 18, opacity: 0.9 }
        ).addTo(map);
      }
    } else {
      tileLayerRef.current = L.tileLayer(
        'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
        { attribution: 'OpenStreetMap / Carto', maxZoom: 19 }
      ).addTo(map);
    }
  }, [mapStyle]);

  // Redraw selected location, radius circle, nearby confirmed stops, and matching route paths
  useEffect(() => {
    const map = mapRef.current;
    const layers = layersRef.current;
    if (!map || !layers) return;

    layers.clearLayers();

    // Base Sri Lanka outline vector layer for instant offline visibility
    L.geoJSON(SRI_LANKA_COASTLINE_GEOJSON as any, {
      style: {
        color: '#38bdf8',
        weight: 1.2,
        opacity: 0.35,
        fillColor: '#0f172a',
        fillOpacity: 0.12
      }
    }).addTo(layers);

    L.geoJSON(SRI_LANKA_CENTRAL_HIGHLANDS as any, {
      style: {
        color: '#10b981',
        weight: 0.8,
        opacity: 0.25,
        fillColor: '#065f46',
        fillOpacity: 0.1
      }
    }).addTo(layers);

    // 1. Draw up to 8 unique matching route polylines color-coded by bucket
    const drawnRoutes = new Set<string>();
    for (const m of detection.allMatches) {
      const rKey = `${m.route.id}_${m.direction_bucket}`;
      if (drawnRoutes.has(rKey)) continue;
      if (drawnRoutes.size >= 10) break;
      drawnRoutes.add(rKey);

      const coords: [number, number][] =
        m.route.roadGeometry && m.route.roadGeometry.length >= 2
          ? m.route.roadGeometry
          : m.direction.stops.map((s) => [s.latitude, s.longitude]);

      if (coords.length >= 2) {
        const color = m.direction_bucket === 'TOWARDS_COLOMBO' ? '#00E676' : '#f59e0b';
        L.polyline(coords, {
          color,
          weight: 3.5,
          opacity: 0.78,
          dashArray: m.direction_bucket === 'TOWARDS_COLOMBO' ? undefined : '6 4'
        })
          .bindTooltip(
            `Route ${m.route.routeNumber}: ${m.direction.originEn} ➔ ${m.direction.destinationEn}`,
            { sticky: true }
          )
          .addTo(layers);
      }
    }

    // 2. Proximity radius ring
    if (radiusKm > 0) {
      L.circle([selectedLocation.latitude, selectedLocation.longitude], {
        radius: radiusKm * 1000,
        color: '#00E676',
        weight: 2,
        dashArray: '6 5',
        fillColor: '#00E676',
        fillOpacity: 0.1
      }).addTo(layers);
    }

    // 3. Confirmed Nearby Bus Stops markers
    for (const st of detection.nearbyConfirmedStops) {
      const markerIcon = L.divIcon({
        className: 'custom-confirmed-stop-pin',
        html: `<div style="width:14px;height:14px;border-radius:9999px;background:#10b981;border:2.5px solid #ffffff;box-shadow:0 2px 6px rgba(0,0,0,0.45);"></div>`,
        iconSize: [14, 14],
        iconAnchor: [7, 7]
      });

      L.marker([st.latitude, st.longitude], { icon: markerIcon })
        .bindPopup(
          `<div style="font-family:sans-serif;font-size:12px;">
            <strong>${st.townSi} (${st.townEn})</strong><br/>
            <span>Confirmed Bus Stop · ${st.distanceKm} km away</span><br/>
            <span>${st.servingRoutesCount} bus routes stop here</span>
          </div>`
        )
        .addTo(layers);
    }

    // 4. Selected Location Center Pin
    const centerIcon = L.divIcon({
      className: 'custom-selected-location-pin',
      html: `<div style="width:22px;height:22px;border-radius:9999px;background:#2563eb;border:3px solid #f59e0b;box-shadow:0 0 0 4px rgba(37,99,235,0.28);"></div>`,
      iconSize: [22, 22],
      iconAnchor: [11, 11]
    });

    L.marker([selectedLocation.latitude, selectedLocation.longitude], { icon: centerIcon })
      .bindPopup(
        `<div style="font-family:sans-serif;font-size:12px;">
          <strong>${selectedLocation.nameSi} (${selectedLocation.nameEn})</strong><br/>
          <span>${selectedLocation.latitude.toFixed(4)}, ${selectedLocation.longitude.toFixed(4)}</span>
        </div>`
      )
      .addTo(layers);

    // Fit map bounds around selected location & radius / stops
    if (radiusKm > 0) {
      const targetZoom = radiusKm <= 1 ? 14 : radiusKm <= 2 ? 13 : radiusKm <= 5 ? 12 : 11;
      map.setView([selectedLocation.latitude, selectedLocation.longitude], targetZoom, {
        animate: true
      });
    } else {
      map.setView([selectedLocation.latitude, selectedLocation.longitude], 13, {
        animate: true
      });
    }
  }, [selectedLocation, radiusKm, detection]);

  const renderMatchCard = (m: LocationRouteMappingRecord) => {
    const isColombo = m.direction_bucket === 'TOWARDS_COLOMBO';
    const destinationLabel =
      language === 'si' ? m.direction.destinationSi : m.direction.destinationEn;
    const originLabel = language === 'si' ? m.direction.originSi : m.direction.originEn;

    return (
      <div
        key={m.mapping_id}
        className="bg-[#042A27]/40 backdrop-blur-md rounded-2xl border border-white/22 p-4 shadow-xl hover:border-[#2EE59D]/65 transition-all space-y-3 text-white"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs font-mono font-bold flex-wrap">
              <span className="px-2 py-0.5 rounded-md bg-[#2EE59D] text-[#042422] tabular-nums">
                {m.route.routeNumber}
              </span>
              <span className="font-sans font-semibold text-teal-100/90">
                {m.service_category}
              </span>
              <span aria-hidden="true" className="text-white/25">·</span>
              <span
                className={`font-sans font-bold ${
                  isColombo
                    ? 'text-[#2EE59D]'
                    : 'text-amber-300'
                }`}
              >
                {m.direction.direction_type}
              </span>
            </div>

            <h4 className="text-sm sm:text-base font-extrabold text-white mt-1.5 leading-snug">
              {originLabel} <span className="text-[#2EE59D] mx-1">➔</span> {destinationLabel}
            </h4>
            <p className="text-xs text-teal-100/80 mt-0.5 truncate">
              {formatCleanOperatorLabel(m.route, language)}
            </p>
          </div>

          <button
            type="button"
            onClick={() => onOpenRouteMap(m.route)}
            className="min-h-[44px] px-3.5 rounded-xl bg-[#0D7A71] hover:bg-[#109186] text-white text-xs font-bold border border-white/20 flex items-center gap-1.5 shrink-0 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Navigation className="w-3.5 h-3.5 text-[#2EE59D]" />
            <span>{language === 'si' ? 'සිතියම' : 'Route Map'}</span>
          </button>
        </div>

        {/* Boarding Stop, Departure Time, and Fare Details */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2.5 border-t border-white/12 text-xs">
          <div>
            <div className="text-[11px] font-semibold text-teal-100/70">
              {language === 'si' ? 'නැවතුම්පොළ' : 'Boarding Stop'}
            </div>
            <div className="font-bold text-white mt-0.5 flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-[#2EE59D] shrink-0" />
              <span className="truncate">
                {language === 'si' ? m.confirmed_stop_name_si : m.confirmed_stop_name_en}
              </span>
              <span className="text-[11px] font-mono text-teal-100/75 shrink-0 tabular-nums">
                ({m.distance_km_from_location === 0 ? 'Exact' : `${m.distance_km_from_location} km`})
              </span>
            </div>
          </div>

          <div>
            <div className="text-[11px] font-semibold text-teal-100/70">
              {language === 'si' ? 'පිටත්වන වේලාව' : 'Departure Time'}
            </div>
            <div className="font-bold font-mono mt-0.5 flex items-center gap-1.5 tabular-nums">
              <Clock className="w-3.5 h-3.5 text-[#2EE59D] shrink-0" />
              {m.departure_time ? (
                <span className="text-[#2EE59D]">{m.departure_time}</span>
              ) : (
                <span className="text-teal-100/70 font-sans font-semibold">
                  {language === 'si' ? 'වේලාව සටහන් නැත' : 'Schedule Varies'}
                </span>
              )}
            </div>
          </div>

          <div>
            <div className="text-[11px] font-semibold text-teal-100/70">
              {language === 'si' ? 'ගාස්තුව' : 'Bus Fare'}
            </div>
            <div className="font-bold font-mono text-white mt-0.5 tabular-nums">
              {m.fare_lkr ? `LKR ${m.fare_lkr.toLocaleString()}` : language === 'si' ? 'සටහන් කර නොමැත' : 'Fare N/A'}
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5 text-white">
      {/* Location Selector & Radius Bar */}
      <div className="bg-[#042A27]/38 backdrop-blur-md rounded-3xl p-4 sm:p-6 border border-white/22 shadow-xl space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold text-[#2EE59D]">
              <Compass className="w-4 h-4" />
              <span>
                {language === 'si'
                  ? 'ස්ථාන-පාදක බස් හඳුනාගැනීම'
                  : 'Location-Based Bus Detection'}
              </span>
            </div>
            <h2 className="text-lg sm:text-xl font-extrabold text-white mt-0.5">
              {language === 'si'
                ? 'ඕනෑම නගරයක්, ගමක් හෝ සිතියම් ස්ථානයක් තෝරන්න'
                : 'Select Any City, Village, Bus Stop, or Map Point'}
            </h2>
          </div>

          <span className="px-3.5 py-2 rounded-xl bg-[#031F1D]/45 border border-white/20 text-teal-100 text-xs font-semibold flex items-center gap-1.5 shrink-0">
            <MapPin className="w-3.5 h-3.5 text-[#2EE59D]" />
            <span>
              {language === 'si'
                ? 'නගරය සොයන්න හෝ සිතියම ක්ලික් කරන්න'
                : 'Search town or tap map point'}
            </span>
          </span>
        </div>

        {/* Search Input with Autocomplete */}
        <form onSubmit={handleSearchSubmit} className="relative">
          <div className="relative">
            <Search className="w-4 h-4 text-[#2EE59D] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => {
                setSearchInput(e.target.value);
                setShowSuggestions(true);
              }}
              onFocus={() => setShowSuggestions(true)}
              onBlur={() => setTimeout(() => setShowSuggestions(false), 180)}
              placeholder={
                language === 'si'
                  ? 'උදා: Kumarakanda, කුමාරකන්ද, Hikkaduwa, Dodanduwa, Ja-Ela...'
                  : 'Search town, village or stop (e.g., Kumarakanda, Hikkaduwa, Akuressa)...'
              }
              className="w-full h-12 pl-11 pr-24 rounded-2xl bg-[#031F1D]/45 border border-white/22 text-sm font-semibold text-white placeholder:text-teal-100/55 focus:outline-none focus:ring-2 focus:ring-[#2EE59D]"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput('');
                  setShowSuggestions(true);
                }}
                aria-label="Clear location search"
                className="absolute right-20 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] flex items-center justify-center text-teal-200/70 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
            <button
              type="submit"
              className="absolute right-1.5 top-1.5 bottom-1.5 px-3.5 rounded-xl bg-[#2EE59D] text-[#042422] text-xs font-extrabold hover:bg-[#49EEA8] transition-colors cursor-pointer"
            >
              {language === 'si' ? 'සොයන්න' : 'Find'}
            </button>
          </div>

          {showSuggestions && suggestions.length > 0 && (
            <div className="absolute left-0 right-0 top-full mt-1.5 z-30 bg-[#042A27]/88 backdrop-blur-xl rounded-2xl shadow-2xl border border-white/22 overflow-hidden divide-y divide-white/10 max-h-72 overflow-y-auto">
              {suggestions.map((loc) => (
                <button
                  key={loc.location_id}
                  type="button"
                  onMouseDown={() => handleSelectSuggestion(loc)}
                  className="w-full text-left px-4 py-3 min-h-[44px] hover:bg-white/10 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-white truncate">
                      {loc.nameSi} ({loc.nameEn})
                    </div>
                    <div className="text-[11px] text-teal-100/75">
                      {loc.location_type}
                      {loc.district ? ` · ${loc.district}` : ''}
                      {loc.nearby_bus_stops[0]
                        ? ` · Nearest Stop: ${loc.nearby_bus_stops[0].townEn} (${loc.nearby_bus_stops[0].distanceKm} km)`
                        : ''}
                    </div>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-[#2EE59D] shrink-0" />
                </button>
              ))}
            </div>
          )}
        </form>

        {/* Quick Location Selectors */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
          <span className="font-semibold text-teal-100/75 shrink-0">
            {language === 'si' ? 'ක්ෂණික ස්ථාන:' : 'Quick Locations:'}
          </span>
          {QUICK_LOCATIONS.map((q) => {
            const active = selectedLocation.nameEn.toLowerCase() === q.en.toLowerCase();
            return (
              <button
                key={q.en}
                type="button"
                onClick={() => {
                  const found = searchLocations(q.en, stops);
                  if (found[0]) handleSelectSuggestion(found[0]);
                }}
                className={`px-3 py-1.5 rounded-xl font-semibold whitespace-nowrap shrink-0 min-h-[36px] transition-colors border cursor-pointer ${
                  active
                    ? 'bg-[#2EE59D] text-[#042422] border-transparent font-bold'
                    : 'bg-[#031F1D]/45 text-teal-100 border-white/18 hover:border-[#2EE59D]/55 hover:text-white'
                }`}
              >
                {language === 'si' ? `${q.si} (${q.en})` : q.en}
              </button>
            );
          })}
        </div>

        {/* Proximity Radius + Service Category Filters */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-2 border-t border-white/15 text-xs">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
            <span className="font-bold text-teal-100/85 shrink-0 mr-1">
              {language === 'si' ? 'දුර සීමාව:' : 'Proximity Radius:'}
            </span>
            {RADIUS_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setRadiusKm(opt.value)}
                className={`px-3 py-1.5 rounded-xl font-bold whitespace-nowrap shrink-0 min-h-[36px] transition-colors cursor-pointer ${
                  radiusKm === opt.value
                    ? 'bg-[#2EE59D] text-[#042422]'
                    : 'bg-[#031F1D]/45 text-teal-100 border border-white/18 hover:bg-white/10'
                }`}
              >
                {language === 'si' ? opt.labelSi : opt.labelEn}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#031F1D]/45 rounded-xl overflow-x-auto border border-white/18">
            {[
              { id: 'ALL', si: 'සියලුම', en: 'All' },
              { id: 'Normal Fare', si: 'සාමාන්‍ය', en: 'Normal' },
              { id: 'Semi-Luxury', si: 'අර්ධ සුඛෝපභෝගී', en: 'Semi-Lux' },
              { id: 'Luxury A/C', si: 'වායුසමනය', en: 'A/C' },
              { id: 'Super Luxury', si: 'අධි සුඛෝපභෝගී', en: 'Super Lux' }
            ].map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoryFilter(cat.id)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 min-h-[34px] transition-colors cursor-pointer ${
                  categoryFilter === cat.id
                    ? 'bg-[#2EE59D] text-[#042422] font-bold shadow-2xs'
                    : 'text-teal-100/85 hover:text-white'
                }`}
              >
                {language === 'si' ? cat.si : cat.en}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Split Map + Active Location Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Interactive Satellite Map Canvas */}
        <div className="lg:col-span-7 bg-[#042A27]/42 backdrop-blur-md rounded-3xl border border-white/22 overflow-hidden shadow-xl flex flex-col">
          <div className="px-4 py-3 border-b border-white/15 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 font-bold text-white">
              <MapPin className="w-4 h-4 text-[#2EE59D]" />
              <span>
                {language === 'si'
                  ? 'සිතියම මත ඕනෑම තැනක් ක්ලික් කරන්න'
                  : 'Tap anywhere on the map to pick a location'}
              </span>
            </div>

            <div className="flex items-center gap-1 p-1 bg-[#031F1D]/45 border border-white/18 rounded-xl">
              {(
                [
                  { id: 'satellite', en: 'Satellite' },
                  { id: 'hybrid', en: 'Hybrid' },
                  { id: 'streets', en: 'Streets' }
                ] as const
              ).map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setMapStyle(st.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors whitespace-nowrap cursor-pointer ${
                    mapStyle === st.id
                      ? 'bg-[#2EE59D] text-[#042422] shadow-2xs'
                      : 'text-teal-100/85 hover:text-white'
                  }`}
                >
                  {st.en}
                </button>
              ))}
            </div>
          </div>

          <div ref={mapContainerRef} className="w-full h-[360px] sm:h-[420px] bg-[#050806] z-0" />

          <div className="px-4 py-2.5 bg-[#031F1D]/45 border-t border-white/15 flex flex-wrap items-center justify-between gap-2 text-[11px] text-teal-100/85">
            <div className="flex items-center gap-4 flex-wrap">
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-blue-500 border-2 border-amber-400 inline-block" />
                <span>{selectedLocation.nameEn}</span>
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-[#2EE59D] inline-block" />
                <span>Bus Stop / Towards Colombo</span>
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-1 bg-amber-400 inline-block" />
                <span>Opposite Direction</span>
              </span>
            </div>
            <span className="font-mono tabular-nums">
              {selectedLocation.latitude.toFixed(4)}, {selectedLocation.longitude.toFixed(4)}
            </span>
          </div>
        </div>

        {/* Selected Location Metadata + Nearby Confirmed Stops */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-[#042A27]/38 backdrop-blur-md rounded-3xl p-5 border border-white/22 shadow-xl space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[11px] font-mono font-bold text-teal-100/75">
                  {selectedLocation.location_type}
                  {selectedLocation.district ? ` · ${selectedLocation.district} District` : ''}
                  {` · Radius: ${radiusKm === 0 ? 'Exact' : `${radiusKm} km`}`}
                </div>
                <h3 className="text-xl font-extrabold text-white mt-0.5">
                  {selectedLocation.nameSi} ({selectedLocation.nameEn})
                </h3>
              </div>
              <div className="text-right shrink-0">
                <div className="text-2xl font-extrabold text-[#2EE59D] font-mono tabular-nums">
                  {detection.allMatches.length}
                </div>
                <div className="text-[11px] text-teal-100/75">
                  {language === 'si' ? 'බස් ගමන්' : 'Bus Services'}
                </div>
              </div>
            </div>

            {/* Confirmed Bus Stops List */}
            <div className="pt-3 border-t border-white/12 space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-white">
                <span className="flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[#2EE59D]" />
                  <span>
                    {language === 'si'
                      ? `අසල බස් නැවතුම්පොළ (${detection.nearbyConfirmedStops.length})`
                      : `Bus Stops Within Range (${detection.nearbyConfirmedStops.length})`}
                  </span>
                </span>
              </div>

              {detection.nearbyConfirmedStops.length === 0 ? (
                <p className="text-xs text-teal-100/75">
                  {language === 'si'
                    ? 'මෙම දුර සීමාව තුළ බස් නැවතුම්පොළ හමු නොවීය. දුර සීමාව (5 km / 10 km) වැඩි කරන්න.'
                    : 'No bus stops found within selected radius. Increase proximity radius (e.g. 5 km) to discover nearby stops.'}
                </p>
              ) : (
                <div className="divide-y divide-white/10 rounded-xl border border-white/12 overflow-hidden">
                  {detection.nearbyConfirmedStops.slice(0, 5).map((st) => (
                    <div
                      key={st.stop_key}
                      className="px-3 py-2 flex items-center justify-between text-xs bg-[#031F1D]/40"
                    >
                      <div className="font-bold text-white">
                        {st.townSi} ({st.townEn})
                      </div>
                      <div className="font-mono text-teal-100/80 tabular-nums">
                        {st.distanceKm === 0 ? 'Exact' : `${st.distanceKm} km`} · {st.servingRoutesCount}{' '}
                        {language === 'si' ? 'මාර්ග' : 'routes'}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Polyline Exclusion Accuracy Notice */}
            <div className="pt-2 space-y-2 text-xs">
              {detection.excludedNonStoppingCount > 0 && (
                <div className="p-2.5 rounded-xl bg-[#031F1D]/42 border border-white/18 text-teal-100/90 flex items-start gap-2">
                  <Info className="w-4 h-4 text-[#2EE59D] shrink-0 mt-0.5" />
                  <span>
                    {language === 'si'
                      ? `නැවතුමක් නොමැතිව මෙම ප්‍රදේශය හරහා ගමන් කරන අධිවේගී/සීමිත නැවතුම් මාර්ග ${detection.excludedNonStoppingCount} ක් නිවැරදිභාවය සඳහා ඉවත් කර ඇත.`
                      : `${detection.excludedNonStoppingCount} express/skip-stop route(s) whose path crosses this area without a stop within ${radiusKm} km were excluded.`}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Bidirectional Bus Results */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="text-base sm:text-xl font-extrabold text-white drop-shadow-sm">
            {language === 'si'
              ? `${selectedLocation.nameSi} සඳහා ගමන් දිශාවන් අනුව බස් සේවා`
              : `Detected Buses Serving ${selectedLocation.nameEn}`}
          </h3>

          <div className="flex items-center gap-1 p-1 bg-[#042A27]/42 backdrop-blur-md border border-white/22 rounded-xl overflow-x-auto">
            {[
              { id: 'BOTH' as const, en: `All (${detection.allMatches.length})`, si: `දෙදිශාවම (${detection.allMatches.length})` },
              {
                id: 'TOWARDS_COLOMBO' as const,
                en: `Towards Colombo (${detection.towardsColombo.length})`,
                si: `කොළඹ දෙසට (${detection.towardsColombo.length})`
              },
              {
                id: 'OPPOSITE_DIRECTION' as const,
                en: `Opposite Direction (${detection.oppositeDirection.length})`,
                si: `අනෙක් දිශාවට (${detection.oppositeDirection.length})`
              }
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setDirectionTab(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 min-h-[36px] transition-colors cursor-pointer ${
                  directionTab === tab.id
                    ? 'bg-[#2EE59D] text-[#042422] shadow-2xs'
                    : 'text-teal-100/80 hover:text-white'
                }`}
              >
                {language === 'si' ? tab.si : tab.en}
              </button>
            ))}
          </div>
        </div>

        {detection.allMatches.length === 0 ? (
          <div className="text-center py-12 px-4 bg-[#042A27]/38 backdrop-blur-md rounded-3xl border border-white/22 shadow-xl">
            <RouteIcon className="w-10 h-10 text-teal-200/40 mx-auto mb-3" />
            <h4 className="text-base font-bold text-white">
              {language === 'si'
                ? 'තෝරාගත් දුර සීමාව තුළ බස් මාර්ග හමු නොවීය'
                : 'No Stopping Bus Routes Found Within Radius'}
            </h4>
            <p className="text-xs text-teal-100/80 max-w-md mx-auto mt-1 mb-4">
              {language === 'si'
                ? 'අවට ප්‍රධාන නැවතුම්පොළ හඳුනාගැනීමට Proximity Radius (5 km හෝ 10 km) වැඩි කරන්න.'
                : 'Try increasing Proximity Radius to 5 km or 10 km to discover buses at nearby stops.'}
            </p>
            {radiusKm < 5 && (
              <button
                type="button"
                onClick={() => setRadiusKm(5)}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-[#2EE59D] text-[#042422] text-xs font-extrabold hover:bg-[#49EEA8] transition-colors cursor-pointer"
              >
                {language === 'si' ? '5 km දක්වා පුළුල් කරන්න' : 'Expand Radius to 5 km'}
              </button>
            )}
          </div>
        ) : (
          <div
            className={`grid grid-cols-1 ${
              directionTab === 'BOTH' ? 'lg:grid-cols-2' : ''
            } gap-5 items-start`}
          >
            {/* A. Travelling Towards Colombo */}
            {(directionTab === 'BOTH' || directionTab === 'TOWARDS_COLOMBO') && (
              <section className="space-y-3">
                <div className="flex items-center justify-between px-1">
                  <h4 className="text-sm font-extrabold text-[#2EE59D] uppercase tracking-wide drop-shadow-sm">
                    {language === 'si'
                      ? `A. කොළඹ දෙසට යන බස් (${detection.towardsColombo.length})`
                      : `A. Travelling Towards Colombo (${detection.towardsColombo.length})`}
                  </h4>
                </div>
                {detection.towardsColombo.length === 0 ? (
                  <div className="p-6 rounded-2xl bg-[#042A27]/38 backdrop-blur-md border border-white/22 text-xs text-teal-100/85">
                    {language === 'si'
                      ? 'මෙම පෙරහන යටතේ කොළඹ දෙසට ගමන් කරන බස් වාර්තා නොමැත.'
                      : 'No departures travelling towards Colombo match current filters.'}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {detection.towardsColombo.map(renderMatchCard)}
                  </div>
                )}
              </section>
            )}

            {/* B. Opposite Direction */}
            {(directionTab === 'BOTH' || directionTab === 'OPPOSITE_DIRECTION') && (
              <section className="space-y-3">
                <div className="flex items-center justify-between px-1">
                  <h4 className="text-sm font-extrabold text-amber-300 uppercase tracking-wide drop-shadow-sm">
                    {language === 'si'
                      ? `B. අනෙක් දිශාවට / පිටතට යන බස් (${detection.oppositeDirection.length})`
                      : `B. Opposite Direction (${detection.oppositeDirection.length})`}
                  </h4>
                </div>
                {detection.oppositeDirection.length === 0 ? (
                  <div className="p-6 rounded-2xl bg-[#042A27]/38 backdrop-blur-md border border-white/22 text-xs text-teal-100/85">
                    {language === 'si'
                      ? 'මෙම පෙරහන යටතේ අනෙක් දිශාවට ගමන් කරන බස් වාර්තා නොමැත.'
                      : 'No departures in the opposite direction match current filters.'}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {detection.oppositeDirection.map(renderMatchCard)}
                  </div>
                )}
              </section>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
