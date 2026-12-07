import React, { useMemo, useState } from 'react';
import { Language } from '../types/bus';
import { BusRouteRecord } from '../types/database';
import { TransferItinerary, TransferLeg, TransferSearchResult } from '../utils/transferFinder';
import { formatCleanBusTitle } from '../utils/timetableDisplay';
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  MapPin,
  Navigation,
  Repeat,
  RotateCcw,
  Route as RouteIcon
} from 'lucide-react';

interface SmartTransferFinderSectionProps {
  result: TransferSearchResult;
  language: Language;
  routeFilterActive?: boolean;
  onViewRouteMap: (route: BusRouteRecord) => void;
  onResetFilters: () => void;
}

function formatDurationText(totalMinutes: number, language: Language): string {
  const hrs = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (language === 'si') {
    if (hrs > 0 && mins > 0) return `පැය ${hrs} විනාඩි ${mins}`;
    if (hrs > 0) return `පැය ${hrs}`;
    return `විනාඩි ${mins}`;
  }
  if (hrs > 0 && mins > 0) return `${hrs}h ${mins}m`;
  if (hrs > 0) return `${hrs}h`;
  return `${mins}m`;
}

function formatOptionCode(num: number): string {
  return String(num).padStart(2, '0');
}

function LegRowCard({
  leg,
  isLastLeg,
  language,
  onViewRouteMap
}: {
  leg: TransferLeg;
  isLastLeg: boolean;
  language: Language;
  onViewRouteMap: (route: BusRouteRecord) => void;
}) {
  const [showStops, setShowStops] = useState(false);

  const boardingName =
    language === 'si' ? leg.boardingStop.townSi : leg.boardingStop.townEn;
  const dropoffName =
    language === 'si' ? leg.dropoffStop.townSi : leg.dropoffStop.townEn;

  const busLabel = formatCleanBusTitle(leg.route, language);
  const routeSpanLabel =
    language === 'si'
      ? `${leg.direction.originSi} ➔ ${leg.direction.destinationSi}`
      : `${leg.direction.originEn} ➔ ${leg.direction.destinationEn}`;

  return (
    <div className="space-y-2.5">
      <div className="rounded-2xl bg-[#031F1D]/40 backdrop-blur-sm border border-white/18 p-3.5 sm:p-4 transition-colors text-white">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          {/* Left: Leg Index + Route Info + Segment Path */}
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex items-center flex-wrap gap-2">
              <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-teal-100/75 tabular-nums">
                {language === 'si' ? `බස් රථය ${leg.legIndex + 1}` : `Bus ${leg.legIndex + 1}`}
              </span>

              <span className="px-2 py-0.5 rounded-md font-mono font-extrabold text-xs bg-[#2EE59D] text-[#042422] tabular-nums">
                {leg.route.routeNumber}
              </span>

              <span className="text-xs font-semibold text-white truncate max-w-full">
                {busLabel}
              </span>

              <span className="text-white/25" aria-hidden="true">·</span>

              <span className="text-[11px] font-semibold text-teal-100/80">
                {leg.route.operatorType} · {leg.route.category}
              </span>
            </div>

            {/* Boarding -> Dropoff Heading */}
            <div className="flex items-center flex-wrap gap-1.5 text-sm sm:text-base font-extrabold text-white">
              <span>{boardingName}</span>
              <ArrowRight className="w-4 h-4 text-[#2EE59D] shrink-0" />
              <span>{dropoffName}</span>
              <span className="text-[11px] font-normal text-teal-100/75 ml-1">
                ({language === 'si' ? `මාර්ගය: ${routeSpanLabel}` : `Route: ${routeSpanLabel}`})
              </span>
            </div>

            {/* Verified Leg Details: Departure, Arrival (only if verified), Fare, Distance, Duration */}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-teal-100/85 tabular-nums">
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-[#2EE59D] shrink-0" />
                <span className="text-teal-100/75">
                  {language === 'si' ? 'පිටත්වීම:' : 'Dep:'}
                </span>
                {leg.departureTime ? (
                  <strong className="font-mono text-white">
                    {leg.departureTime}
                  </strong>
                ) : (
                  <span className="text-teal-100/55">
                    {language === 'si' ? 'සඳහන් නැත' : 'Not recorded'}
                  </span>
                )}
              </span>

              {leg.arrivalTime && (
                <>
                  <span className="text-white/25" aria-hidden="true">·</span>
                  <span>
                    <span className="text-teal-100/75">
                      {language === 'si' ? 'ළඟාවීම:' : 'Arr:'}{' '}
                    </span>
                    <strong className="font-mono text-white">
                      {leg.arrivalTime}
                    </strong>
                  </span>
                </>
              )}

              <span className="text-white/25" aria-hidden="true">·</span>

              <span>
                <span className="text-teal-100/75">
                  {language === 'si' ? 'ගාස්තුව:' : 'Fare:'}{' '}
                </span>
                {leg.fareLkr !== null && leg.fareLkr !== undefined ? (
                  <strong className="font-mono text-[#2EE59D]">
                    {language === 'si'
                      ? `රු. ${leg.fareLkr.toLocaleString()}`
                      : `LKR ${leg.fareLkr.toLocaleString()}`}
                  </strong>
                ) : (
                  <span className="text-teal-100/55">
                    {language === 'si' ? 'සඳහන් නැත' : 'Not recorded'}
                  </span>
                )}
              </span>

              {leg.segmentDistanceKm !== null && leg.segmentDistanceKm > 0 && (
                <>
                  <span className="text-white/25" aria-hidden="true">·</span>
                  <span className="font-mono text-white">
                    {leg.segmentDistanceKm} km
                  </span>
                </>
              )}

              {leg.estimatedLegMinutes !== null && (
                <>
                  <span className="text-white/25" aria-hidden="true">·</span>
                  <span className="text-teal-100/85">
                    {leg.isExactTimedDuration ? '' : '~'}
                    {formatDurationText(leg.estimatedLegMinutes, language)}
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Right: Map & Intermediate Stops Controls */}
          <div className="flex items-center gap-2 shrink-0">
            {leg.intermediateStops.length > 0 && (
              <button
                type="button"
                onClick={() => setShowStops((v) => !v)}
                className="min-h-[44px] px-3 rounded-xl bg-[#042E2A] border border-white/15 hover:border-[#2EE59D]/60 text-teal-50 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <span>
                  {leg.intermediateStops.length}{' '}
                  {language === 'si' ? 'නැවතුම්' : 'stops'}
                </span>
                {showStops ? (
                  <ChevronUp className="w-3.5 h-3.5 text-[#2EE59D]" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5 text-[#2EE59D]" />
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => onViewRouteMap(leg.route)}
              aria-label={`View route map for ${leg.route.routeNumber}`}
              className="min-h-[44px] px-3.5 rounded-xl bg-[#0D7A71] hover:bg-[#109186] border border-white/20 text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <MapPin className="w-3.5 h-3.5 text-[#2EE59D]" />
              <span>{language === 'si' ? 'සිතියම' : 'View Map'}</span>
            </button>
          </div>
        </div>

        {/* Optional Intermediate Stops Expansion */}
        {showStops && leg.intermediateStops.length > 0 && (
          <div className="mt-3 pt-3 border-t border-white/12 text-xs text-teal-100/85 leading-relaxed">
            <span className="font-bold text-white mr-1.5">
              {language === 'si' ? 'මෙම කොටසේ අතරමැදි නැවතුම්:' : 'Stops along this bus:'}
            </span>
            {leg.intermediateStops
              .map((s) => (language === 'si' ? s.townSi : s.townEn))
              .join(' → ')}
          </div>
        )}
      </div>

      {/* Physical Transfer Connector Row */}
      {!isLastLeg && (
        <div className="flex items-center gap-2 px-3 py-1.5 text-xs font-bold text-[#2EE59D]">
          <Repeat className="w-3.5 h-3.5 shrink-0" />
          <span>
            {language === 'si'
              ? `${dropoffName} නගරයේදී මීළඟ බස් රථයට මාරු වන්න`
              : `Transfer at ${dropoffName} to next bus`}
          </span>
        </div>
      )}
    </div>
  );
}

function TransferOptionCard({
  itinerary,
  language,
  onViewRouteMap
}: {
  itinerary: TransferItinerary;
  language: Language;
  onViewRouteMap: (route: BusRouteRecord) => void;
}) {
  const transferLabel =
    language === 'si'
      ? `බස් මාරු ${itinerary.transfersCount}`
      : itinerary.transfersCount === 1
      ? '1 Transfer'
      : `${itinerary.transfersCount} Transfers`;

  const fareText = useMemo(() => {
    if (itinerary.totalKnownFareLkr === null) {
      return language === 'si' ? 'ගාස්තු දත්ත නැත' : 'Fare not recorded';
    }
    const base =
      language === 'si'
        ? `රු. ${itinerary.totalKnownFareLkr.toLocaleString()}`
        : `LKR ${itinerary.totalKnownFareLkr.toLocaleString()}`;
    if (itinerary.fareCompleteness === 'PARTIAL') {
      return language === 'si' ? `${base} + (කොටසක් පමණි)` : `${base}+ (partial)`;
    }
    return base;
  }, [itinerary.totalKnownFareLkr, itinerary.fareCompleteness, language]);

  return (
    <article className="bg-[#042A27]/38 backdrop-blur-md border border-white/22 rounded-3xl p-4 sm:p-6 shadow-xl hover:border-[#2EE59D]/65 transition-colors space-y-4 text-white">
      {/* Option Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-white/12">
        <div className="space-y-1.5 min-w-0">
          <div className="flex items-center flex-wrap gap-2">
            <span className="px-2.5 py-0.5 rounded-md font-mono font-extrabold text-xs bg-[#2EE59D] text-[#042422] tracking-wider tabular-nums">
              OPTION {formatOptionCode(itinerary.optionNumber)}
            </span>

            <span className="text-xs font-bold text-[#2EE59D] inline-flex items-center gap-1 tabular-nums">
              <Repeat className="w-3.5 h-3.5" />
              {transferLabel}
            </span>

            <span className="text-white/25" aria-hidden="true">·</span>

            <span className="text-xs text-teal-100/80 font-medium tabular-nums">
              {itinerary.legs.length} {language === 'si' ? 'බස් ගමන් කොටස්' : 'bus legs'}
            </span>
          </div>

          {/* Visual Path Chain: Origin -> Transfer 1 -> ... -> Destination */}
          <div className="flex items-center flex-wrap gap-1.5 text-sm sm:text-base font-extrabold text-white">
            {itinerary.pathTowns.map((town, idx) => {
              const label = language === 'si' ? town.townSi : town.townEn;
              return (
                <React.Fragment key={`${town.canonicalKey}_${idx}`}>
                  {idx > 0 && (
                    <ArrowRight className="w-4 h-4 text-teal-200/60 shrink-0" />
                  )}
                  <span
                    className={
                      town.isTransfer
                        ? 'px-2 py-0.5 rounded-lg bg-[#2EE59D]/15 text-[#2EE59D] border border-[#2EE59D]/35'
                        : ''
                    }
                  >
                    {label}
                  </span>
                </React.Fragment>
              );
            })}
          </div>
        </div>

        {/* Summary Totals (Fare + Distance + Duration) */}
        <div className="flex sm:flex-col items-start sm:items-end justify-between gap-1.5 shrink-0 text-right tabular-nums">
          <div className="text-sm sm:text-base font-mono font-extrabold text-[#2EE59D]">
            {fareText}
          </div>
          <div className="text-xs text-teal-100/75 flex items-center gap-2 flex-wrap">
            {itinerary.totalKnownDistanceKm !== null && (
              <span className="font-mono font-semibold">
                {itinerary.distanceCompleteness === 'PARTIAL' ? '~' : ''}
                {itinerary.totalKnownDistanceKm} km
              </span>
            )}
            {itinerary.estimatedJourneyMinutes !== null && (
              <>
                {itinerary.totalKnownDistanceKm !== null && (
                  <span aria-hidden="true">·</span>
                )}
                <span className="font-semibold">
                  ~{formatDurationText(itinerary.estimatedJourneyMinutes, language)}
                </span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Transfer Location Highlight */}
      <div className="flex flex-wrap items-center gap-2 text-xs text-teal-100/85">
        <Compass className="w-3.5 h-3.5 text-[#2EE59D] shrink-0" />
        <span className="font-semibold text-white">
          {language === 'si' ? 'බස් මාරු ස්ථාන:' : 'Transfer Location:'}
        </span>
        <span className="font-bold text-[#2EE59D]">
          {itinerary.transferHubs
            .map((h) => (language === 'si' ? h.townSi : h.townEn))
            .join(' → ')}
        </span>
      </div>

      {/* Step-by-Step Bus Legs */}
      <div className="space-y-2.5">
        {itinerary.legs.map((leg, idx) => (
          <LegRowCard
            key={`${itinerary.id}_leg_${idx}_${leg.route.id}`}
            leg={leg}
            isLastLeg={idx === itinerary.legs.length - 1}
            language={language}
            onViewRouteMap={onViewRouteMap}
          />
        ))}
      </div>
    </article>
  );
}

export function SmartTransferFinderSection({
  result,
  language,
  routeFilterActive = false,
  onViewRouteMap,
  onResetFilters
}: SmartTransferFinderSectionProps) {
  const [transferFilter, setTransferFilter] = useState<'ALL' | 1 | 2 | 3>('ALL');

  const availableTierCounts = useMemo(() => {
    const counts = { 1: 0, 2: 0, 3: 0 };
    for (const opt of result.options) {
      if (opt.transfersCount === 1) counts[1]++;
      else if (opt.transfersCount === 2) counts[2]++;
      else if (opt.transfersCount === 3) counts[3]++;
    }
    return counts;
  }, [result.options]);

  const filteredOptions = useMemo(() => {
    if (transferFilter === 'ALL') return result.options;
    return result.options.filter((o) => o.transfersCount === transferFilter);
  }, [result.options, transferFilter]);

  const distinctTierCount =
    (availableTierCounts[1] > 0 ? 1 : 0) +
    (availableTierCounts[2] > 0 ? 1 : 0) +
    (availableTierCounts[3] > 0 ? 1 : 0);

  return (
    <section className="space-y-4">
      {/* Direct Bus Not Available Status Header */}
      <div className="bg-[#042A27]/42 backdrop-blur-md border border-amber-300/45 rounded-3xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-white shadow-xl">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-400/15 border border-amber-300/35 flex items-center justify-center shrink-0 mt-0.5">
            <RouteIcon className="w-5 h-5 text-amber-300" />
          </div>
          <div>
            <div className="flex items-center flex-wrap gap-2">
              <span className="text-xs font-extrabold uppercase tracking-wide text-amber-300">
                {language === 'si' ? 'සෘජු බස් රථයක් නොමැත' : 'Direct Bus Not Available'}
              </span>
              {result.options.length > 0 && (
                <>
                  <span className="text-white/25" aria-hidden="true">·</span>
                  <span className="text-xs font-bold text-[#2EE59D] tabular-nums">
                    {language === 'si'
                      ? `විකල්ප මාරු ගමන් මාර්ග ${result.options.length}ක් හමු විය`
                      : `${result.options.length} Alternative Connection${result.options.length > 1 ? 's' : ''} Found`}
                  </span>
                </>
              )}
            </div>

            <h3 className="text-base sm:text-lg font-extrabold text-white mt-0.5">
              {language === 'si'
                ? 'Smart Bus Transfer Finder — විකල්ප ගමන් මාර්ග'
                : 'Smart Bus Transfer Finder — Alternative Routes'}
            </h3>

            <p className="text-xs text-teal-100/80 mt-0.5">
              {routeFilterActive
                ? language === 'si'
                  ? 'තෝරාගත් මාර්ග අංකය සඳහා සෘජු බස් රථයක් නොමැති බැවින් අතරමැදි මාරු සේවා පරීක්ෂා කෙරේ.'
                  : 'Clear the route number filter to search all connecting bus transfers across the network.'
                : language === 'si'
                ? `${result.fromQuery} සිට ${result.toQuery} දක්වා පවතින බස් දත්ත අනුව අඩුම බස් මාරු සංඛ්‍යාවකින් ගමන් කළ හැකි සම්බන්ධතා.`
                : `Verified multi-bus connections from ${result.fromQuery} to ${result.toQuery} ordered by fewest transfers.`}
            </p>
          </div>
        </div>

        {/* Optional Transfer-Count Filter Pills when multiple tiers exist */}
        {distinctTierCount > 1 && (
          <div className="flex items-center gap-1.5 flex-wrap shrink-0">
            <button
              type="button"
              onClick={() => setTransferFilter('ALL')}
              className={`min-h-[38px] px-3 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                transferFilter === 'ALL'
                  ? 'bg-[#2EE59D] text-[#042422] border-transparent'
                  : 'bg-[#03211F]/90 text-teal-100/80 border-white/15'
              }`}
            >
              {language === 'si' ? 'සියල්ල' : 'All'} ({result.options.length})
            </button>
            {([1, 2, 3] as const).map((tier) =>
              availableTierCounts[tier] > 0 ? (
                <button
                  key={tier}
                  type="button"
                  onClick={() => setTransferFilter(tier)}
                  className={`min-h-[38px] px-3 rounded-xl text-xs font-bold border transition-colors tabular-nums cursor-pointer ${
                    transferFilter === tier
                      ? 'bg-[#2EE59D] text-[#042422] border-transparent'
                      : 'bg-[#03211F]/90 text-teal-100/80 border-white/15'
                  }`}
                >
                  {tier} {language === 'si' ? 'මාරු' : tier === 1 ? 'Transfer' : 'Transfers'} ({availableTierCounts[tier]})
                </button>
              ) : null
            )}
          </div>
        )}
      </div>

      {/* Results List or Strict Empty Fallback */}
      {filteredOptions.length === 0 ? (
        <div className="text-center py-12 px-4 bg-[#042A27]/38 backdrop-blur-md rounded-3xl border border-white/22 shadow-xl text-white">
          <Navigation className="w-10 h-10 text-teal-200/40 mx-auto mb-3" />
          <h4 className="text-base font-bold text-white">
            {language === 'si'
              ? 'වත්මන් දත්ත සමුදාය තුළ විකල්ප බස් සම්බන්ධතා හමු නොවීය.'
              : 'No alternative bus connections found in the current database.'}
          </h4>
          <p className="text-xs text-teal-100/75 max-w-md mx-auto mt-1.5 mb-5">
            {language === 'si'
              ? 'No alternative bus connections found in the current database. නගර නාමයන් පරීක්ෂා කර නැවත උත්සාහ කරන්න.'
              : 'Up to 3 bus transfers across existing routes were checked. Try nearby major towns or view all available routes.'}
          </p>
          <button
            type="button"
            onClick={onResetFilters}
            className="min-h-[44px] px-5 py-2.5 text-xs font-extrabold rounded-xl bg-[#2EE59D] text-[#042422] hover:bg-[#49EEA8] inline-flex items-center gap-2 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{language === 'si' ? 'සියලුම මාර්ග පෙන්වන්න' : 'Show All Routes'}</span>
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredOptions.map((option) => (
            <TransferOptionCard
              key={option.id}
              itinerary={option}
              language={language}
              onViewRouteMap={onViewRouteMap}
            />
          ))}
        </div>
      )}
    </section>
  );
}
