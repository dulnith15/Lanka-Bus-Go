import React, { useEffect, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  Map as GoogleMap,
  Pin,
  useMap,
  useMapsLibrary
} from '@vis.gl/react-google-maps';
import {
  AlertTriangle,
  CheckCircle2,
  Compass,
  Loader2,
  MapPin,
  Navigation,
  ShieldCheck,
  X
} from 'lucide-react';
import { Language } from '../types/bus';
import {
  LocationResolutionResult,
  VerifiedGeoLocation
} from '../utils/smartLocationVerifier';

const GMP_ATTRIBUTION_ID = 'gmp_mcp_codeassist_v1_aistudio';
const PLACE_VERIFY_CACHE_KEY = 'lankabus_geo_verify_cache_v1';
const CACHE_TTL_MS = 29 * 24 * 60 * 60 * 1000;

interface CachedPlaceVerification {
  locationId: string;
  formattedAddress: string;
  lat: number;
  lng: number;
  cachedAt: number;
}

function loadVerificationCache(): Record<string, CachedPlaceVerification> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(PLACE_VERIFY_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, CachedPlaceVerification>;
    const now = Date.now();
    const fresh: Record<string, CachedPlaceVerification> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (v && now - v.cachedAt <= CACHE_TTL_MS) {
        fresh[k] = v;
      }
    }
    return fresh;
  } catch {
    return {};
  }
}

function saveVerificationCache(cache: Record<string, CachedPlaceVerification>) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PLACE_VERIFY_CACHE_KEY, JSON.stringify(cache));
  } catch {
    // ignore storage quota errors
  }
}

function MapBoundsController({
  candidates,
  focusedLocation
}: {
  candidates: VerifiedGeoLocation[];
  focusedLocation: VerifiedGeoLocation | null;
}) {
  const map = useMap();

  useEffect(() => {
    if (!map) return;
    if (focusedLocation) {
      map.panTo({ lat: focusedLocation.latitude, lng: focusedLocation.longitude });
      map.setZoom(13);
      return;
    }
    if (candidates.length >= 2) {
      const bounds = new google.maps.LatLngBounds();
      candidates.forEach((c) => bounds.extend({ lat: c.latitude, lng: c.longitude }));
      map.fitBounds(bounds, { top: 48, right: 48, bottom: 48, left: 48 });
    } else if (candidates.length === 1) {
      map.panTo({ lat: candidates[0].latitude, lng: candidates[0].longitude });
      map.setZoom(13);
    }
  }, [map, candidates, focusedLocation]);

  return null;
}

function PlacesVerifyButton({
  loc,
  language,
  onVerified
}: {
  loc: VerifiedGeoLocation;
  language: Language;
  onVerified: (result: CachedPlaceVerification) => void;
}) {
  const placesLib = useMapsLibrary('places');
  const [checking, setChecking] = useState(false);

  const handleVerify = async () => {
    if (!placesLib || checking) return;
    const cached = loadVerificationCache()[loc.locationId];
    if (cached) {
      onVerified(cached);
      return;
    }

    setChecking(true);
    try {
      const PlaceClass = (placesLib as any).Place;
      if (PlaceClass?.searchByText) {
        const res = await PlaceClass.searchByText({
          textQuery: `${loc.nameEn.split('(')[0].trim()}, ${loc.district}, ${loc.province}, Sri Lanka`,
          fields: ['displayName', 'formattedAddress', 'location'],
          maxResultCount: 1,
          region: 'LK'
        });
        const first = res?.places?.[0];
        if (first?.location) {
          const lat = typeof first.location.lat === 'function' ? first.location.lat() : first.location.lat;
          const lng = typeof first.location.lng === 'function' ? first.location.lng() : first.location.lng;
          const verified: CachedPlaceVerification = {
            locationId: loc.locationId,
            formattedAddress: first.formattedAddress || `${loc.district}, ${loc.province}, Sri Lanka`,
            lat: Number(lat),
            lng: Number(lng),
            cachedAt: Date.now()
          };
          const cache = loadVerificationCache();
          cache[loc.locationId] = verified;
          saveVerificationCache(cache);
          onVerified(verified);
        }
      }
    } catch {
      // Ignore quota / network errors gracefully
    } finally {
      setChecking(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleVerify}
      disabled={!placesLib || checking}
      className="min-h-[36px] px-3 rounded-xl bg-[#0D7A71] hover:bg-[#109186] disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
    >
      {checking ? (
        <Loader2 className="w-3.5 h-3.5 animate-spin" />
      ) : (
        <ShieldCheck className="w-3.5 h-3.5 text-[#2EE59D]" />
      )}
      <span>
        {language === 'si' ? 'Google Places මඟින් තහවුරු කරන්න' : 'Verify with Google Places'}
      </span>
    </button>
  );
}

interface LocationDisambiguationBannerProps {
  language: Language;
  originResolution: LocationResolutionResult | null;
  destResolution: LocationResolutionResult | null;
  selectedOriginGeo: VerifiedGeoLocation | null;
  selectedDestGeo: VerifiedGeoLocation | null;
  onSelectOriginGeo: (loc: VerifiedGeoLocation) => void;
  onSelectDestGeo: (loc: VerifiedGeoLocation) => void;
}

export const LocationDisambiguationBanner: React.FC<LocationDisambiguationBannerProps> = ({
  language,
  originResolution,
  destResolution,
  selectedOriginGeo,
  selectedDestGeo,
  onSelectOriginGeo,
  onSelectDestGeo
}) => {
  const [modalTarget, setModalTarget] = useState<{
    role: 'origin' | 'destination';
    candidates: VerifiedGeoLocation[];
    focused: VerifiedGeoLocation | null;
  } | null>(null);
  const [mapsApiKey, setMapsApiKey] = useState<string>(
    () => (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) || ''
  );
  const [placeVerifications, setPlaceVerifications] = useState<
    Record<string, CachedPlaceVerification>
  >(() => loadVerificationCache());

  useEffect(() => {
    if (!modalTarget || mapsApiKey) return;
    let active = true;
    void fetch('/api/maps/config')
      .then((r) => r.json())
      .then((payload) => {
        if (active && payload?.apiKey) setMapsApiKey(String(payload.apiKey));
      })
      .catch(() => {
        // ignore
      });
    return () => {
      active = false;
    };
  }, [modalTarget, mapsApiKey]);

  const showOriginDisambig = Boolean(originResolution?.hasDuplicates);
  const showDestDisambig = Boolean(destResolution?.hasDuplicates);
  const hasAnyVerifiedSingle =
    (!showOriginDisambig && Boolean(selectedOriginGeo)) ||
    (!showDestDisambig && Boolean(selectedDestGeo));

  if (!showOriginDisambig && !showDestDisambig && !hasAnyVerifiedSingle) {
    return null;
  }

  const renderDisambiguationBlock = (
    role: 'origin' | 'destination',
    res: LocationResolutionResult,
    selectedLoc: VerifiedGeoLocation | null,
    onSelect: (loc: VerifiedGeoLocation) => void
  ) => (
    <div className="rounded-3xl bg-amber-950/55 backdrop-blur-md border-2 border-amber-400/75 p-4 sm:p-5 space-y-3.5 text-white shadow-2xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-amber-300/25">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2 text-amber-300 text-xs sm:text-sm font-extrabold">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>
              {role === 'origin'
                ? language === 'si'
                  ? 'ආරම්භක ස්ථානය පිළිබඳ දැනුම්දීම — එකම නමින් ස්ථාන කිහිපයක්!'
                  : 'Starting Location Check — Duplicate Place Name Detected!'
                : language === 'si'
                ? 'ගමනාන්තය පිළිබඳ දැනුම්දීම — එකම නමින් ස්ථාන කිහිපයක්!'
                : 'Destination Check — Duplicate Place Name Detected!'}
            </span>
          </div>
          <p className="text-xs text-amber-100/90">
            {language === 'si' ? res.separationSummarySi : res.separationSummaryEn}
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            setModalTarget({
              role,
              candidates: res.candidates,
              focused: selectedLoc
            })
          }
          className="min-h-[38px] px-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer"
        >
          <MapPin className="w-3.5 h-3.5" />
          <span>{language === 'si' ? 'සිතියමේ ස්ථාන පරීක්ෂා කරන්න' : 'Verify on Map'}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {res.candidates.map((cand) => {
          const isSelected = selectedLoc?.locationId === cand.locationId;
          return (
            <div
              key={cand.locationId}
              className={`rounded-2xl p-3.5 border-2 transition-all space-y-2.5 ${
                isSelected
                  ? 'bg-[#042A27]/85 border-[#2EE59D] shadow-lg'
                  : 'bg-[#031F1D]/60 border-white/20 hover:border-amber-300/70'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center flex-wrap gap-1.5">
                    <span className="px-2 py-0.5 rounded-md bg-black/40 border border-white/15 font-mono text-[10.5px] font-bold text-[#2EE59D]">
                      {cand.locationId}
                    </span>
                    {isSelected && (
                      <span className="px-2 py-0.5 rounded-md bg-[#2EE59D] text-[#042422] text-[10.5px] font-extrabold inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>{language === 'si' ? 'තෝරාගත් ස්ථානය' : 'Selected'}</span>
                      </span>
                    )}
                  </div>
                  <h4 className="text-sm font-extrabold text-white mt-1">
                    {language === 'si' ? cand.nameSi : cand.nameEn}
                  </h4>
                  <p className="text-xs font-semibold text-teal-100/90">
                    {cand.district} {language === 'si' ? 'දිස්ත්‍රික්කය' : 'District'} ·{' '}
                    {language === 'si' ? cand.provinceSi : cand.province}
                  </p>
                </div>

                <span className="font-mono text-[10.5px] text-teal-100/80 bg-black/30 px-2 py-1 rounded-lg shrink-0 tabular-nums">
                  {cand.latitude.toFixed(4)}, {cand.longitude.toFixed(4)}
                </span>
              </div>

              {cand.nearbyTowns.length > 0 && (
                <div className="text-[11px] text-teal-100/85">
                  <span className="font-bold text-white/90">
                    {language === 'si' ? 'ආසන්න නගර: ' : 'Nearby towns: '}
                  </span>
                  {cand.nearbyTowns
                    .slice(0, 4)
                    .map((t) => `${language === 'si' ? t.nameSi : t.nameEn} (${t.distanceKm} km)`)
                    .join(', ')}
                </div>
              )}

              {cand.servingRoutes.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="font-bold text-white/90">
                    {cand.servingRoutes[0].isNearbyHubFallback
                      ? language === 'si'
                        ? 'ආසන්න නැවතුම් බස්:'
                        : 'Nearby hub buses:'
                      : language === 'si'
                      ? 'මෙම ස්ථානයේ බස්:'
                      : 'Verified buses:'}
                  </span>
                  {cand.servingRoutes.slice(0, 5).map((r) => (
                    <span
                      key={r.routeId}
                      className="px-2 py-0.5 rounded bg-[#0D7A71]/60 border border-[#2EE59D]/35 font-mono font-bold text-white"
                      title={`${r.routeTitle} (${r.stopNameEn}, ${r.distanceFromLocationKm} km)`}
                    >
                      {r.routeNumber}
                    </span>
                  ))}
                </div>
              )}

              {(cand.nearbyHubNoteSi || cand.nearbyHubNoteEn) && (
                <div className="rounded-xl bg-amber-500/15 border border-amber-400/35 px-2.5 py-1.5 text-[11px] text-amber-100">
                  {language === 'si' ? cand.nearbyHubNoteSi : cand.nearbyHubNoteEn}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => onSelect(cand)}
                  className={`flex-1 min-h-[38px] px-3 rounded-xl text-xs font-extrabold transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#2EE59D] text-[#042422]'
                      : 'bg-[#0D7A71] hover:bg-[#109186] text-white border border-white/20'
                  }`}
                >
                  {isSelected
                    ? language === 'si'
                      ? '✓ තෝරාගෙන ඇත'
                      : '✓ Location Confirmed'
                    : language === 'si'
                    ? 'මෙම ස්ථානය තෝරන්න'
                    : 'Select This Location'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setModalTarget({
                      role,
                      candidates: res.candidates,
                      focused: cand
                    })
                  }
                  className="min-h-[38px] px-3 rounded-xl bg-black/35 hover:bg-black/50 border border-white/20 text-xs font-bold text-white inline-flex items-center gap-1 cursor-pointer"
                >
                  <Compass className="w-3.5 h-3.5 text-[#2EE59D]" />
                  <span>{language === 'si' ? 'සිතියම' : 'Map'}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="space-y-3">
      {showOriginDisambig &&
        originResolution &&
        renderDisambiguationBlock('origin', originResolution, selectedOriginGeo, onSelectOriginGeo)}

      {showDestDisambig &&
        destResolution &&
        renderDisambiguationBlock('destination', destResolution, selectedDestGeo, onSelectDestGeo)}

      {/* Compact Verified Location Chip Bar for non-duplicate confirmed locations */}
      {!showOriginDisambig && !showDestDisambig && hasAnyVerifiedSingle && (
        <div className="rounded-2xl bg-[#042A27]/50 backdrop-blur-md border border-[#2EE59D]/35 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-white">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
            {selectedOriginGeo && (
              <div className="flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[#2EE59D] shrink-0" />
                <span className="font-bold text-white">
                  {language === 'si' ? selectedOriginGeo.nameSi : selectedOriginGeo.nameEn}
                </span>
                <span className="text-teal-100/80">
                  ({selectedOriginGeo.district} · {language === 'si' ? selectedOriginGeo.provinceSi : selectedOriginGeo.province})
                </span>
                <span className="font-mono text-[10px] text-[#2EE59D] bg-black/30 px-1.5 py-0.5 rounded">
                  {selectedOriginGeo.locationId}
                </span>
              </div>
            )}

            {selectedDestGeo && (
              <div className="flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-rose-300 shrink-0" />
                <span className="font-bold text-white">
                  {language === 'si' ? selectedDestGeo.nameSi : selectedDestGeo.nameEn}
                </span>
                <span className="text-teal-100/80">
                  ({selectedDestGeo.district} · {language === 'si' ? selectedDestGeo.provinceSi : selectedDestGeo.province})
                </span>
                <span className="font-mono text-[10px] text-[#2EE59D] bg-black/30 px-1.5 py-0.5 rounded">
                  {selectedDestGeo.locationId}
                </span>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              const list = [selectedOriginGeo, selectedDestGeo].filter(
                (x): x is VerifiedGeoLocation => Boolean(x)
              );
              if (list.length > 0) {
                setModalTarget({
                  role: selectedDestGeo ? 'destination' : 'origin',
                  candidates: list,
                  focused: list[0]
                });
              }
            }}
            className="min-h-[32px] px-3 rounded-lg bg-[#0D7A71]/80 hover:bg-[#109186] border border-white/15 text-[11px] font-bold text-white inline-flex items-center gap-1 cursor-pointer"
          >
            <Navigation className="w-3 h-3 text-[#2EE59D]" />
            <span>{language === 'si' ? 'GPS සිතියම පරීක්ෂා කරන්න' : 'Verify GPS on Map'}</span>
          </button>
        </div>
      )}

      {/* Google Maps Geographic Verification Modal */}
      {modalTarget && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6">
          <div className="w-full max-w-2xl rounded-3xl bg-[#042422] border border-white/25 shadow-2xl overflow-hidden text-white">
            <div className="px-4 sm:px-5 py-3.5 bg-[#031F1D] border-b border-white/15 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-extrabold text-white truncate">
                  {language === 'si'
                    ? 'Google Maps ස්ථාන සත්‍යාපනය (Location Verification)'
                    : 'Google Maps Geographic Verification'}
                </h3>
                <p className="text-[11px] text-teal-100/80">
                  {modalTarget.candidates.length > 1
                    ? language === 'si'
                      ? 'දිස්ත්‍රික්ක, පළාත් සහ GPS ඛණ්ඩාංක අනුව නිවැරදි ස්ථානය තෝරන්න'
                      : 'Compare district, province, and GPS coordinates before selecting'
                    : language === 'si'
                    ? 'තහවුරු කළ දිස්ත්‍රික්කය, පළාත සහ GPS ඛණ්ඩාංක'
                    : 'Verified district, province & GPS coordinates'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalTarget(null)}
                aria-label="Close verification map"
                className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="w-full bg-[#031F1D] relative">
              {mapsApiKey ? (
                <APIProvider
                  apiKey={mapsApiKey}
                  libraries={['maps', 'marker', 'places']}
                  language={language === 'si' ? 'si' : 'en'}
                  region="LK"
                >
                  <div className="h-[300px] w-full">
                    <GoogleMap
                      mapId="DEMO_MAP_ID"
                      defaultCenter={{
                        lat: (modalTarget.focused || modalTarget.candidates[0]).latitude,
                        lng: (modalTarget.focused || modalTarget.candidates[0]).longitude
                      }}
                      defaultZoom={modalTarget.candidates.length > 1 ? 8 : 13}
                      gestureHandling="greedy"
                      internalUsageAttributionIds={[GMP_ATTRIBUTION_ID]}
                      style={{ width: '100%', height: '100%' }}
                    >
                      <MapBoundsController
                        candidates={modalTarget.candidates}
                        focusedLocation={modalTarget.focused}
                      />
                      {modalTarget.candidates.map((c, idx) => {
                        const verified = placeVerifications[c.locationId];
                        const pos = verified
                          ? { lat: verified.lat, lng: verified.lng }
                          : { lat: c.latitude, lng: c.longitude };
                        const isFocused = modalTarget.focused?.locationId === c.locationId;
                        return (
                          <AdvancedMarker
                            key={c.locationId}
                            position={pos}
                            title={`${c.nameEn} (${c.district}, ${c.province})`}
                          >
                            <Pin
                              background={isFocused ? '#2EE59D' : '#F59E0B'}
                              borderColor="#042422"
                              glyphColor="#042422"
                              glyphText={String(idx + 1)}
                              scale={isFocused ? 1.2 : 1.0}
                            />
                          </AdvancedMarker>
                        );
                      })}
                    </GoogleMap>
                  </div>

                  {/* Places Verification Action Bar inside APIProvider */}
                  <div className="p-3 bg-[#031F1D]/95 border-t border-white/15 flex flex-wrap items-center justify-between gap-2">
                    <div className="text-[11px] text-teal-100/90 space-y-0.5">
                      {(modalTarget.focused || modalTarget.candidates[0]) && (() => {
                        const active = modalTarget.focused || modalTarget.candidates[0];
                        const v = placeVerifications[active.locationId];
                        return (
                          <>
                            <div className="font-bold text-white">
                              {active.nameEn} — {active.district} ({active.province})
                            </div>
                            {v && (
                              <div className="text-[#2EE59D]">
                                ✓ Google Places: {v.formattedAddress} ({v.lat.toFixed(4)}, {v.lng.toFixed(4)})
                              </div>
                            )}
                          </>
                        );
                      })()}
                    </div>
                    {(modalTarget.focused || modalTarget.candidates[0]) && (
                      <PlacesVerifyButton
                        loc={modalTarget.focused || modalTarget.candidates[0]}
                        language={language}
                        onVerified={(res) =>
                          setPlaceVerifications((prev) => ({
                            ...prev,
                            [res.locationId]: res
                          }))
                        }
                      />
                    )}
                  </div>
                </APIProvider>
              ) : (
                <div className="h-[300px] w-full flex items-center justify-center text-xs text-teal-100/75 p-6 text-center">
                  {language === 'si'
                    ? 'Google Maps පූරණය වෙමින් පවතී...'
                    : 'Loading Google Maps verification view...'}
                </div>
              )}
            </div>

            <div className="p-4 bg-[#031F1D] border-t border-white/10 flex flex-wrap justify-end gap-2">
              {modalTarget.candidates.length > 1 &&
                modalTarget.candidates.map((cand) => (
                  <button
                    key={cand.locationId}
                    type="button"
                    onClick={() => {
                      if (modalTarget.role === 'origin') {
                        onSelectOriginGeo(cand);
                      } else {
                        onSelectDestGeo(cand);
                      }
                      setModalTarget(null);
                    }}
                    className="min-h-[38px] px-3.5 rounded-xl bg-[#2EE59D] hover:bg-[#49EEA8] text-[#042422] text-xs font-extrabold cursor-pointer"
                  >
                    {language === 'si'
                      ? `${cand.district} තෝරන්න`
                      : `Use ${cand.district} (${cand.province.split(' ')[0]})`}
                  </button>
                ))}
              <button
                type="button"
                onClick={() => setModalTarget(null)}
                className="min-h-[38px] px-4 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold cursor-pointer"
              >
                {language === 'si' ? 'වසන්න' : 'Close'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
