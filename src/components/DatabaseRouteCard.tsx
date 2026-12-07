import React, { useMemo, useState } from 'react';
import {
  BusRouteRecord,
  RouteStopRecord
} from '../types/database';
import {
  FeatureBackgroundRecord,
  resolveFeatureBackgroundForCategory
} from '../types/featureBackground';
import { RouteMatchResult } from '../utils/routeMatcher';
import { parseDepartureTimeToMinutes } from '../utils/directionBuilder';
import {
  countDirectionDepartures,
  formatCleanBusTitle,
  formatCleanDirectionTitle,
  formatCleanOperatorLabel,
  formatTimetableStopLabel,
  shouldHideDepartureCompanies,
  stripBusModelNames
} from '../utils/timetableDisplay';
import {
  Navigation,
  MapPin,
  Clock,
  Compass,
  Phone,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  Info,
  Route as RouteIcon
} from 'lucide-react';

interface DatabaseRouteCardProps {
  route: BusRouteRecord;
  allStops: RouteStopRecord[];
  matchResult?: RouteMatchResult;
  featureBackgrounds?: FeatureBackgroundRecord[];
  language: 'si' | 'en';
  onViewMap: (route: BusRouteRecord, matchResult?: RouteMatchResult) => void;
}

/**
 * Strips internal record numbers, source attributions, and document references
 * while preserving passenger-useful service details (bus names, operating days, fares, hospital info).
 */
export function sanitizePassengerNotes(notes?: string[]): string[] {
  if (!notes || notes.length === 0) return [];

  const cleaned: string[] = [];
  for (const raw of notes) {
    const parts = raw
      .split('|')
      .map((part) => {
        let s = part.trim();
        // Remove internal [RECORD: LBG-xxx], LBG-001 tags and "Record 001 (TXT) — " prefixes
        s = s.replace(/\[?\bRECORD\s*:\s*LBG-\d+\]?/gi, '');
        s = s.replace(/\bLBG-\d{3,}\b[:\s\-—–]*/gi, '');
        s = s.replace(/^Record\s+\d+\s*(?:\([^)]*\))?\s*[—–\-:]?\s*/i, '');
        // Remove photo dates / photo locations metadata
        s = s.replace(/(?:ඡායාරූප\s*දිනය|ඡායාරූප\s*ස්ථානය|Photo\s*Date|Photo\s*Location)\s*:\s*[^|]+/gi, '');
        // Remove "Source: ..."
        s = s.replace(/\bSource\s*:\s*[^|]+$/i, '');
        // Remove "Last Update: ..."
        s = s.replace(/\bLast\s*Update\s*:\s*[^.|]+\.?/gi, '');
        // Remove "(Special thanks: ...)"
        s = s.replace(/\(Special thanks:[^)]+\)/gi, '');
        // Remove source advertisement attributions
        s = s.replace(/\bin\s+source\s+advertisement\b/gi, '');
        s = s.replace(/\bAdvertisement\s+gives\b/gi, 'Schedule lists');
        // Remove any lingering PDF/TXT/DOCX/JPG/PNG document filenames
        s = s.replace(/\b[\w\-]+\.(?:pdf|txt|docx?|jpg|jpeg|png)\b/gi, '');
        // Clean stray separators/punctuation
        s = s.replace(/^[\s|—–\-•]+|[\s|—–\-]+$/g, '').trim();
        if (s === '.' || s === ',') return '';
        return s;
      })
      .filter((s) => s.length > 0);

    const joined = parts.join(' · ').replace(/\s{2,}/g, ' ').trim();
    const withoutModels = stripBusModelNames(joined);
    if (withoutModels) {
      cleaned.push(withoutModels);
    }
  }

  return cleaned;
}

export function DatabaseRouteCard({
  route,
  allStops,
  matchResult,
  featureBackgrounds = [],
  language,
  onViewMap
}: DatabaseRouteCardProps) {
  const [showStopsTable, setShowStopsTable] = useState(false);
  const [showTimetable, setShowTimetable] = useState(false);

  // Use matched direction ordered stops (forward or reverse) when available, else primary forward stops
  const matchedDir = matchResult?.matchedDirection;
  const routeStops = matchedDir
    ? matchedDir.stops.map((s) => ({
        id: `${matchedDir.direction_id}_${s.stop_sequence}`,
        routeId: route.id,
        stopOrder: s.stop_sequence,
        townSi: s.townSi,
        townEn: s.townEn,
        distanceKmFromStart: s.distance_km_from_start,
        latitude: s.latitude,
        longitude: s.longitude,
        departureTime: s.departure_time,
        arrivalTime: s.arrival_time
      }))
    : allStops
        .filter((s) => s.routeId === route.id)
        .sort((a, b) => a.stopOrder - b.stopOrder)
        .map((s) => ({
          ...s,
          departureTime: null as string | null,
          arrivalTime: null as string | null
        }));

  const intermediateStops = routeStops.slice(1, -1);

  const passengerNotes = useMemo(() => sanitizePassengerNotes(route.sourceNotes), [route.sourceNotes]);

  const sortedTimetables = useMemo(() => {
    if (!route.timetables || route.timetables.length === 0) return [];
    return [...route.timetables].sort((a, b) => {
      const aFirst = a.times[0]?.time ? parseDepartureTimeToMinutes(a.times[0].time) : null;
      const bFirst = b.times[0]?.time ? parseDepartureTimeToMinutes(b.times[0].time) : null;
      if (aFirst !== null && bFirst !== null) return aFirst - bFirst;
      if (aFirst !== null) return -1;
      if (bFirst !== null) return 1;
      return 0;
    });
  }, [route.timetables]);

  const hasMatchedSegment =
    matchResult && (matchResult.matchedFromQuery || matchResult.matchedToQuery);

  const isDirect = matchResult ? matchResult.isDirectRoute : true;
  const boardingTime = matchResult?.boardingDepartureTime;
  const hasExplicitArrivalTimes = Boolean(
    route.timetables?.some((tt) => tt.times.some((t) => t.timeType === 'ARRIVAL'))
  );
  const explicitArrivalTime = hasExplicitArrivalTimes
    ? matchResult?.dropoffArrivalTime ||
      routeStops[routeStops.length - 1]?.arrivalTime ||
      null
    : null;
  const segmentDistance = matchResult?.segmentDistanceKm;

  const displayBusTitle = useMemo(() => formatCleanBusTitle(route, language), [route, language]);
  const displayOperator = useMemo(() => formatCleanOperatorLabel(route, language), [route, language]);
  const displayServiceType = useMemo(
    () => stripBusModelNames(language === 'si' ? route.serviceTypeSi : route.serviceTypeEn),
    [route.serviceTypeSi, route.serviceTypeEn, language]
  );

  const categoryBg = useMemo(
    () => resolveFeatureBackgroundForCategory(route.category, featureBackgrounds),
    [route.category, featureBackgrounds]
  );

  return (
    <div className="relative bg-[#042A27]/42 backdrop-blur-sm md:backdrop-blur-md border border-white/22 rounded-3xl p-5 sm:p-6 shadow-xl hover:border-[#2EE59D]/65 transition-colors duration-200 overflow-hidden text-white">
      {categoryBg && (
        <div className="absolute inset-0 z-0 pointer-events-none select-none overflow-hidden">
          <picture>
            {categoryBg.mobileImageUrl && (
              <source
                media="(max-width: 639px)"
                srcSet={categoryBg.mobileImageUrl}
              />
            )}
            <img
              src={categoryBg.imageUrl}
              alt=""
              loading="lazy"
              className="w-full h-full object-cover opacity-55"
            />
          </picture>
          <div className="absolute inset-0 bg-gradient-to-br from-[#042A27]/88 via-[#042A27]/84 to-[#031F1D]/92" />
        </div>
      )}

      <div className="relative z-10">
      {/* Top Header: Route Number, Concise Metadata, Direct/Passing Badge */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/15">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="px-2.5 py-0.5 rounded-lg font-mono font-extrabold text-xs bg-[#2EE59D] text-[#042422] tabular-nums shadow-xs">
              {route.routeNumber}
            </span>

            <span className="text-xs font-semibold text-teal-100/80 flex items-center gap-1.5 flex-wrap">
              <span
                className={
                  route.operatorType === 'SLTB'
                    ? 'text-rose-300 font-bold'
                    : 'text-[#2EE59D] font-bold'
                }
              >
                {route.operatorType}
              </span>
              <span aria-hidden="true" className="text-white/25">·</span>
              <span>{route.category}</span>
            </span>

            {/* Direct Route vs Passing-Through Route Status */}
            {hasMatchedSegment && (
              <span
                className={`px-2.5 py-0.5 rounded-xl text-[11px] font-bold flex items-center gap-1 border ${
                  isDirect
                    ? 'bg-[#2EE59D]/15 text-[#2EE59D] border-[#2EE59D]/35'
                    : 'bg-amber-400/15 text-amber-200 border-amber-300/35'
                }`}
              >
                {isDirect ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {language === 'si' ? 'සෘජු බස් රථය' : 'Direct Service'}
                    </span>
                  </>
                ) : (
                  <>
                    <RouteIcon className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {language === 'si'
                        ? `හරහා ගමන් කරන (${matchedDir ? `${matchedDir.originSi} ➔ ${matchedDir.destinationSi}` : `${route.originSi} ➔ ${route.destinationSi}`})`
                        : `Via (${matchedDir ? matchedDir.direction_name : `${route.originEn} ➔ ${route.destinationEn}`})`}
                    </span>
                  </>
                )}
              </span>
            )}

            {route.fareLkr !== null && route.fareLkr !== undefined && (
              <span className="text-xs font-mono font-extrabold text-[#2EE59D] tabular-nums ml-auto sm:ml-1">
                {language === 'si'
                  ? `රු. ${route.fareLkr.toLocaleString()}`
                  : `LKR ${route.fareLkr.toLocaleString()}`}
              </span>
            )}

            {route.maxApprovedFareLkr !== null && route.maxApprovedFareLkr !== undefined && (
              <span className="px-2 py-0.5 rounded-md bg-[#031F1D]/45 border border-white/20 text-[10px] font-mono font-bold text-teal-50 tabular-nums">
                {language === 'si'
                  ? `උපරිම ගාස්තුව: රු. ${route.maxApprovedFareLkr.toLocaleString()}`
                  : `Max Fare: LKR ${route.maxApprovedFareLkr.toLocaleString()}`}
              </span>
            )}
          </div>

          <h3 className="text-base sm:text-lg font-extrabold text-white mt-1.5">
            {displayBusTitle}
          </h3>

          <div className="text-xs text-teal-100/80 mt-0.5 flex items-center gap-2 flex-wrap">
            {displayOperator && (
              <>
                <span className="font-semibold text-white">
                  {displayOperator}
                </span>
                <span aria-hidden="true">·</span>
              </>
            )}
            <span>{displayServiceType}</span>
            {route.operatingPattern && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#2EE59D] font-semibold">
                  {route.operatingPattern}
                </span>
              </>
            )}
            {matchedDir && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-teal-50/90 font-medium">
                  {language === 'si'
                    ? `${matchedDir.originSi} ➔ ${matchedDir.destinationSi}`
                    : `${matchedDir.originEn} ➔ ${matchedDir.destinationEn}`}
                </span>
              </>
            )}
          </div>
        </div>

        {/* View on Map Primary Action */}
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => onViewMap(route, matchResult)}
            className="w-full sm:w-auto min-h-[44px] px-4 py-2 rounded-2xl bg-[#0D7A71]/80 hover:bg-[#109186]/90 backdrop-blur-sm text-white text-xs font-bold border border-white/25 flex items-center justify-center gap-2 transition-all active:scale-[0.98] group cursor-pointer"
          >
            <Navigation className="w-4 h-4 text-[#2EE59D] group-hover:rotate-45 transition-transform" />
            <span>{language === 'si' ? 'සිතියමේ බලන්න' : 'View on Map'}</span>
          </button>
        </div>
      </div>

      {/* Origin, Direction Visualization, and Destination */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 py-5 items-center">
        {/* Origin / Boarding Location */}
        <div className="md:col-span-3">
          <span className="text-[10px] uppercase font-bold tracking-wider text-teal-200/70 block mb-0.5">
            {matchResult?.matchedFromQuery
              ? language === 'si'
                ? 'ගොඩවන නැවතුම'
                : 'Boarding Stop'
              : language === 'si'
              ? 'ආරම්භක ස්ථානය'
              : 'Origin'}
          </span>
          <div className="text-lg sm:text-xl font-extrabold text-white">
            {matchResult?.boardingStop
              ? language === 'si'
                ? matchResult.boardingStop.townSi
                : matchResult.boardingStop.townEn
              : matchedDir
              ? language === 'si'
                ? matchedDir.originSi
                : matchedDir.originEn
              : language === 'si'
              ? route.originSi
              : route.originEn}
          </div>
          <div className="text-xs text-teal-100/75 mt-0.5">
            {matchResult?.boardingStop
              ? language === 'si'
                ? matchResult.boardingStop.townEn
                : matchResult.boardingStop.townSi
              : matchedDir
              ? language === 'si'
                ? matchedDir.originEn
                : matchedDir.originSi
              : language === 'si'
              ? route.originEn
              : route.originSi}
          </div>
        </div>

        {/* Center: Departure Time, Distance & Route Bar */}
        <div className="md:col-span-6 flex flex-col items-center justify-center text-center px-2">
          <div className="mb-2.5 flex flex-wrap items-center justify-center gap-2">
            {boardingTime ? (
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-[#2EE59D]/15 border border-[#2EE59D]/40 text-[#2EE59D] text-xs font-bold">
                <Clock className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {language === 'si' ? 'පිටත්වීම:' : 'Departs:'}{' '}
                  <span className="font-mono font-extrabold tabular-nums text-sm text-white">{boardingTime}</span>
                </span>
              </div>
            ) : (
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[#031F1D]/45 border border-white/20 text-teal-50/90 text-xs font-semibold">
                <Clock className="w-3.5 h-3.5 opacity-85" />
                <span>{language === 'si' ? 'වේලාවන් සටහන්ව නොමැත' : 'Schedule Varies'}</span>
              </div>
            )}

            {explicitArrivalTime && (
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-500/15 border border-rose-400/35 text-rose-200 text-xs font-bold">
                <Clock className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {language === 'si' ? 'ළඟාවීම:' : 'Arrives:'}{' '}
                  <span className="font-mono font-extrabold tabular-nums">{explicitArrivalTime}</span>
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-3 text-xs text-teal-50/90 font-semibold mb-2 tabular-nums">
            {segmentDistance !== undefined && segmentDistance !== null ? (
              <span className="flex items-center gap-1 font-mono text-[#2EE59D] font-bold">
                <Compass className="w-3.5 h-3.5" />
                <span>{segmentDistance} km</span>
              </span>
            ) : (
              <span className="flex items-center gap-1 font-mono">
                <Compass className="w-3.5 h-3.5 text-[#2EE59D]" />
                <span>{route.distanceKm ? `${route.distanceKm} km` : language === 'si' ? 'දත්ත නොමැත' : 'Distance N/A'}</span>
              </span>
            )}

            <span className="text-white/25">·</span>
            <span className="flex items-center gap-1 font-mono">
              <Clock className="w-3.5 h-3.5 text-teal-200/70" />
              <span>{route.travelTimeText}</span>
            </span>
          </div>

          {/* Road Visual Bar */}
          <div className="w-full flex items-center gap-1.5">
            <div className="w-3 h-3 rounded-full bg-[#2EE59D] border-2 border-[#042E2A] shadow-sm shrink-0" />
            <div className="h-1 flex-1 bg-gradient-to-r from-[#2EE59D] via-teal-300 to-rose-400 rounded-full" />
            <div className="w-3 h-3 rounded-full bg-rose-400 border-2 border-[#042E2A] shadow-sm shrink-0" />
          </div>

          <div className="text-[11px] text-teal-100/75 mt-1.5 font-medium tabular-nums">
            {routeStops.length} {language === 'si' ? 'නැවතුම්' : 'Stops'}
            {matchResult?.stopsBetweenCount !== undefined && matchResult.stopsBetweenCount >= 0 && (
              <span className="ml-1 text-[#2EE59D] font-semibold">
                · {matchResult.stopsBetweenCount} {language === 'si' ? 'අතරමැදි නැවතුම්' : 'stops along journey'}
              </span>
            )}
          </div>
        </div>

        {/* Destination / Dropoff Location */}
        <div className="md:col-span-3 md:text-right">
          <span className="text-[10px] uppercase font-bold tracking-wider text-teal-200/70 block mb-0.5">
            {matchResult?.matchedToQuery
              ? language === 'si'
                ? 'බසින නැවතුම'
                : 'Drop-off Stop'
              : language === 'si'
              ? 'ගමනාන්තය'
              : 'Destination'}
          </span>
          <div className="text-lg sm:text-xl font-extrabold text-white">
            {matchResult?.dropoffStop
              ? language === 'si'
                ? matchResult.dropoffStop.townSi
                : matchResult.dropoffStop.townEn
              : matchedDir
              ? language === 'si'
                ? matchedDir.destinationSi
                : matchedDir.destinationEn
              : language === 'si'
              ? route.destinationSi
              : route.destinationEn}
          </div>
          <div className="text-xs text-teal-100/75 mt-0.5">
            {matchResult?.dropoffStop
              ? language === 'si'
                ? matchResult.dropoffStop.townEn
                : matchResult.dropoffStop.townSi
              : matchedDir
              ? language === 'si'
                ? matchedDir.destinationEn
                : matchedDir.destinationSi
              : language === 'si'
              ? route.destinationEn
              : route.destinationSi}
          </div>
        </div>
      </div>

      {/* Passenger Service Notes */}
      {passengerNotes.length > 0 && (
        <div className="mb-3 px-3.5 py-2.5 bg-[#031F1D]/36 backdrop-blur-sm rounded-2xl border border-white/15 text-[11px] text-white/90 space-y-1">
          <div className="font-bold text-[#2EE59D] flex items-center gap-1.5">
            <Info className="w-3.5 h-3.5 shrink-0" />
            <span>{language === 'si' ? 'සේවා සටහන්:' : 'Service Notes:'}</span>
          </div>
          {passengerNotes.map((note, nIdx) => (
            <div key={nIdx} className="leading-snug">
              • {note}
            </div>
          ))}
        </div>
      )}

      {/* Section Fares */}
      {route.sectionFares && route.sectionFares.length > 0 && (
        <div className="mb-3 px-3.5 py-2.5 bg-[#031F1D]/36 backdrop-blur-sm rounded-2xl border border-white/15 text-xs space-y-1.5">
          <div className="font-bold text-[#2EE59D] text-[11px]">
            {language === 'si' ? 'කොටස් ගාස්තු (Section Fares):' : 'Section Fares:'}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {route.sectionFares.map((sf, idx) => (
              <span
                key={idx}
                className="px-2.5 py-1 rounded-lg bg-[#042A27]/45 border border-white/20 text-[11px] font-semibold text-white"
              >
                {sf.fromStop} ➔ {sf.toStop}:{' '}
                <span className="font-mono font-bold text-[#2EE59D]">
                  LKR {sf.fareLkr.toLocaleString()}
                </span>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Roads & Highways Used */}
      {route.roadsUsed && route.roadsUsed.length > 0 && (
        <div className="mb-3 px-3.5 py-2.5 bg-[#031F1D]/36 backdrop-blur-sm rounded-2xl border border-white/15 flex flex-wrap items-center gap-2 text-xs">
          <span className="text-[11px] font-bold text-teal-50/90 flex items-center gap-1.5 shrink-0">
            <RouteIcon className="w-3.5 h-3.5 text-[#2EE59D]" />
            <span>{language === 'si' ? 'ගමන් ගන්නා මාර්ග / අධිවේග:' : 'Roads & Highways:'}</span>
          </span>
          <div className="flex flex-wrap gap-1.5">
            {route.roadsUsed.map((road, rIdx) => (
              <span
                key={rIdx}
                className="px-2 py-0.5 rounded-md bg-[#042A27]/45 border border-[#2EE59D]/35 text-[11px] font-semibold text-[#2EE59D]"
              >
                {road}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Inquiries, Depot & Categorized Contact Details */}
      {((route.inquiries && !route.inquiries.includes('දත්ත නොමැත')) ||
        (route.contactDetails &&
          Boolean(
            route.contactDetails.driver?.length ||
              route.contactDetails.conductor?.length ||
              route.contactDetails.owner?.length ||
              route.contactDetails.depot?.length ||
              route.contactDetails.other?.length
          ))) && (
        <div className="mb-3 px-3.5 py-2.5 bg-[#031F1D]/36 backdrop-blur-sm rounded-2xl border border-white/15 space-y-2 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-teal-50/90 flex items-center gap-1.5">
              <Phone className="w-3.5 h-3.5 text-[#2EE59D] shrink-0" />
              <span>{language === 'si' ? 'විමසීම් හා දුරකථන:' : 'Inquiries & Contact:'}</span>
            </span>
            {route.inquiries && !route.inquiries.includes('දත්ත නොමැත') && (
              <span className="font-mono font-bold text-white tabular-nums">
                {route.inquiries}
              </span>
            )}
          </div>
          {route.contactDetails && (
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {(
                [
                  { key: 'driver', labelEn: 'Driver', labelSi: 'රියදුරු' },
                  { key: 'conductor', labelEn: 'Conductor', labelSi: 'කොන්දොස්තර' },
                  { key: 'owner', labelEn: 'Owner', labelSi: 'හිමිකරු' },
                  { key: 'depot', labelEn: 'Depot', labelSi: 'ඩිපෝව' },
                  { key: 'other', labelEn: 'Contact', labelSi: 'වෙනත්' }
                ] as const
              ).flatMap(({ key, labelEn, labelSi }) =>
                (route.contactDetails?.[key] || []).map((num, cIdx) => (
                  <a
                    key={`${key}_${cIdx}`}
                    href={`tel:${num.replace(/[^\d+]/g, '')}`}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#042A27]/45 border border-white/20 hover:border-[#2EE59D] text-[11px] transition-colors"
                  >
                    <span className="font-bold text-[#2EE59D]">
                      {language === 'si' ? labelSi : labelEn}:
                    </span>
                    <span className="font-mono font-bold text-white tabular-nums">
                      {num}
                    </span>
                  </a>
                ))
              )}
            </div>
          )}
        </div>
      )}

      {/* Intermediate Towns & Timetable Controls */}
      <div className="p-3.5 bg-[#031F1D]/36 backdrop-blur-sm rounded-2xl border border-white/15">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
          <span className="text-xs font-bold text-white flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-[#2EE59D]" />
            <span>
              {language === 'si'
                ? 'මාර්ගයේ ප්‍රධාන නගර හා නැවතුම්:'
                : 'Route Stops & Towns:'}
            </span>
          </span>
          <div className="flex items-center gap-2 flex-wrap">
            {sortedTimetables.length > 0 && (
              <button
                type="button"
                onClick={() => setShowTimetable(!showTimetable)}
                className="min-h-[36px] text-xs font-bold text-[#2EE59D] hover:bg-[#2EE59D]/15 flex items-center gap-1 bg-[#042A27]/45 px-3 py-1 rounded-lg border border-[#2EE59D]/40 transition-colors cursor-pointer"
              >
                <Clock className="w-3.5 h-3.5" />
                <span>
                  {showTimetable
                    ? language === 'si'
                      ? 'කාලසටහන සඟවන්න'
                      : 'Hide Timetable'
                    : language === 'si'
                    ? 'කාලසටහන හා වේලාවන්'
                    : 'View Full Timetable'}
                </span>
                {showTimetable ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowStopsTable(!showStopsTable)}
              className="min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-bold text-teal-100/90 hover:text-[#2EE59D] bg-[#042A27]/40 border border-white/15 flex items-center gap-1 transition-colors cursor-pointer"
            >
              <span>
                {showStopsTable
                  ? language === 'si'
                    ? 'නැවතුම් සඟවන්න'
                    : 'Hide Stops'
                  : language === 'si'
                  ? 'නැවතුම් ලැයිස්තුව'
                  : 'Full Stops List'}
              </span>
              {showStopsTable ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {/* Town tags */}
        <div className="flex flex-wrap items-center gap-1.5">
          {intermediateStops.map((stop, sIdx) => {
            const isBoarding =
              matchResult?.boardingStop &&
              (matchResult.boardingStop.townEn === stop.townEn ||
                matchResult.boardingStop.townSi === stop.townSi);
            const isDropoff =
              matchResult?.dropoffStop &&
              (matchResult.dropoffStop.townEn === stop.townEn ||
                matchResult.dropoffStop.townSi === stop.townSi);

            let pillStyle =
              'bg-[#042A27]/45 border-white/20 text-white';
            if (isBoarding) {
              pillStyle =
                'bg-[#2EE59D]/25 text-[#2EE59D] border-[#2EE59D]/60 font-bold';
            } else if (isDropoff) {
              pillStyle =
                'bg-rose-500/25 text-rose-200 border-rose-400/55 font-bold';
            }

            return (
              <span
                key={stop.id}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition-colors ${pillStyle}`}
              >
                <span className="text-[#2EE59D] font-mono text-[10px] font-bold">
                  {sIdx + 2}
                </span>
                <span>{language === 'si' ? stop.townSi : stop.townEn}</span>
                {route.distanceKm !== null && stop.distanceKmFromStart > 0 && (
                  <span className="text-teal-100/75 font-mono text-[10px] tabular-nums">
                    ({stop.distanceKmFromStart}km)
                  </span>
                )}
              </span>
            );
          })}
        </div>

        {/* Timetables Section (Time-first passenger layout; >10 departures omit per-departure company names & strip all bus models) */}
        {showTimetable && sortedTimetables.length > 0 && (
          <div className="mt-3 pt-3 border-t border-white/15">
            <div className="text-[11px] text-teal-50/90 mb-2.5 font-semibold flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#2EE59D]" />
              <span>
                {language === 'si'
                  ? 'පිටත්වීමේ වේලාවන් (වේලා අනුපිළිවෙලින්):'
                  : 'Scheduled Departures (Chronological Order):'}
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {sortedTimetables.map((tt, tIdx) => {
                const hideCompanies = shouldHideDepartureCompanies(tt);
                const depCount = countDirectionDepartures(tt);
                const cleanDirection = formatCleanDirectionTitle(tt);

                return (
                  <div
                    key={tIdx}
                    className="bg-[#042422]/45 backdrop-blur-sm border border-white/18 rounded-2xl p-3.5"
                  >
                    <div className="text-xs font-bold text-white pb-2 mb-2.5 border-b border-white/15 flex items-center justify-between gap-2">
                      <span className="text-[#2EE59D] flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 shrink-0" />
                        <span>{cleanDirection}</span>
                      </span>
                      <span className="text-[10px] font-mono text-teal-100/80 font-semibold tabular-nums shrink-0">
                        {hideCompanies
                          ? `${depCount} ${language === 'si' ? 'පිටත්වීම්' : 'departures'}`
                          : `${tt.times.length} ${language === 'si' ? 'නැවතුම්' : 'stops'}`}
                      </span>
                    </div>

                    {hideCompanies ? (
                      <div className="space-y-2.5">
                        <div className="px-2.5 py-2 rounded-xl bg-[#0D7A71]/35 border border-white/15 text-[11px] text-teal-50 leading-snug">
                          {language === 'si'
                            ? `මෙම දිශාවට දෛනික පිටත්වීම් ${depCount}ක් ඇති බැවින් බස් සමාගම් මාරු ක්‍රමය (Roster Rotation) යටතේ ධාවනය වේ. වේලාවන් සහ මාර්ග තොරතුරු ප්‍රමුඛ කර ඇත.`
                            : `High-frequency roster rotation (${depCount} departures). Individual company names are omitted per departure to avoid confusion.`}
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-64 overflow-y-auto pr-1">
                          {tt.times.map((item, iIdx) => {
                            const cleanStop = formatTimetableStopLabel(item.stopName, true);
                            return (
                              <div
                                key={iIdx}
                                className="rounded-xl bg-[#042A27]/45 border border-white/18 px-2.5 py-2 flex flex-col justify-between gap-0.5"
                              >
                                <span className="font-mono font-extrabold text-[#2EE59D] text-xs sm:text-sm tabular-nums">
                                  {item.time}
                                </span>
                                {cleanStop && (
                                  <span className="text-[10px] text-teal-50/85 leading-tight line-clamp-2">
                                    {cleanStop}
                                  </span>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
                        {tt.times.map((item, iIdx) => {
                          const cleanStop = formatTimetableStopLabel(item.stopName, false);
                          return (
                            <div
                              key={iIdx}
                              className="flex items-center justify-between text-xs py-1.5 border-b border-white/12 last:border-0 gap-2"
                            >
                              <span className="text-white/95 font-medium">
                                {cleanStop}
                                {item.timeType === 'ARRIVAL' && (
                                  <span className="ml-1.5 text-[10px] font-bold text-rose-300">
                                    ({language === 'si' ? 'ළඟාවීම' : 'Arrival'})
                                  </span>
                                )}
                                {item.timeType === 'DEPARTURE' && (
                                  <span className="ml-1.5 text-[10px] font-bold text-[#2EE59D]">
                                    ({language === 'si' ? 'පිටත්වීම' : 'Departure'})
                                  </span>
                                )}
                              </span>
                              <span className="font-mono font-bold text-[#042422] bg-[#2EE59D] px-2 py-0.5 rounded text-[11px] tabular-nums shrink-0">
                                {item.time}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Expanded Stops Table */}
      {showStopsTable && (
        <div className="mt-4 pt-4 border-t border-white/15">
          <div className="overflow-x-auto rounded-2xl border border-white/18 bg-[#031F1D]/45 backdrop-blur-sm">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#042A27]/55 text-teal-50 uppercase text-[10px] font-bold">
                <tr>
                  <th className="px-3 py-2">#</th>
                  <th className="px-3 py-2">{language === 'si' ? 'නගරය / නැවතුම' : 'Town / Stop'}</th>
                  <th className="px-3 py-2">{language === 'si' ? 'ඉංග්‍රීසි නම' : 'English'}</th>
                  <th className="px-3 py-2">{language === 'si' ? 'වේලාව' : 'Dep. Time'}</th>
                  <th className="px-3 py-2">{language === 'si' ? 'දුර' : 'Distance'}</th>
                  <th className="px-3 py-2">{language === 'si' ? 'ඛණ්ඩාංක' : 'Coordinates'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {routeStops.map((stop, idx) => {
                  const isStart = idx === 0;
                  const isEnd = idx === routeStops.length - 1;
                  return (
                    <tr
                      key={stop.id}
                      className={`hover:bg-white/5 transition-colors ${
                        isStart || isEnd ? 'bg-[#2EE59D]/10 font-bold' : ''
                      }`}
                    >
                      <td className="px-3 py-2 font-mono text-teal-200/70 tabular-nums">{stop.stopOrder}</td>
                      <td className="px-3 py-2 font-bold text-white">
                        {stop.townSi}
                        {isStart && <span className="ml-1.5 text-[10px] text-[#2EE59D]">(ආරම්භය)</span>}
                        {isEnd && <span className="ml-1.5 text-[10px] text-rose-300">(ගමනාන්තය)</span>}
                      </td>
                      <td className="px-3 py-2 text-teal-100/80">{stop.townEn}</td>
                      <td className="px-3 py-2 font-mono text-[#2EE59D] font-semibold tabular-nums">
                        {hasExplicitArrivalTimes && isEnd && stop.arrivalTime
                          ? `${stop.arrivalTime} (Arr)`
                          : stop.departureTime || '—'}
                      </td>
                      <td className="px-3 py-2 font-mono text-white font-bold tabular-nums">
                        {route.distanceKm !== null ? `${stop.distanceKmFromStart} km` : '—'}
                      </td>
                      <td className="px-3 py-2 font-mono text-[10px] text-teal-200/65 tabular-nums">
                        {stop.latitude.toFixed(4)}, {stop.longitude.toFixed(4)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
      </div>
    </div>
  );
}
