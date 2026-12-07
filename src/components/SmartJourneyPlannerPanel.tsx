import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  Copy,
  MapPin,
  Navigation,
  Repeat,
  RotateCcw,
  Ruler
} from 'lucide-react';
import { Language } from '../types/bus';
import { BusRouteRecord } from '../types/database';
import {
  formatDurationCompact,
  formatSmartJourneyPlanPlainText,
  PlannedJourneyOption,
  PlannedLegDetail,
  PlannedTransferStep,
  SmartJourneyPlan
} from '../utils/smartJourneyPlanner';

interface SmartJourneyPlannerPanelProps {
  plan: SmartJourneyPlan;
  language: Language;
  onViewRouteMap: (route: BusRouteRecord) => void;
  onViewUrbanRoute?: (urbanRouteId: string, institutionId?: string) => void;
  onResetFilters: () => void;
}

function LegDetailBlock({
  leg,
  totalLegs,
  language,
  isBestOption,
  onViewRouteMap,
  onViewUrbanRoute
}: {
  leg: PlannedLegDetail;
  totalLegs: number;
  language: Language;
  isBestOption: boolean;
  onViewRouteMap: (route: BusRouteRecord) => void;
  onViewUrbanRoute?: (urbanRouteId: string, institutionId?: string) => void;
}) {
  const [showStops, setShowStops] = useState(false);

  const isUrbanLeg = leg.legServiceType === 'COLOMBO_URBAN' && Boolean(leg.urbanRouteId);
  const stepLabel = `STEP ${String(leg.legIndex + 1).padStart(2, '0')}`;

  const legTitle = useMemo(() => {
    if (language === 'si') {
      const names = ['පළමු බස් රථය', 'දෙවන බස් රථය', 'තෙවන බස් රථය', 'සිව්වන බස් රථය'];
      return names[leg.legIndex] || `බස් රථය ${leg.legIndex + 1}`;
    }
    const namesEn = ['First Bus', 'Second Bus', 'Third Bus', 'Fourth Bus'];
    return namesEn[leg.legIndex] || `Bus ${leg.legIndex + 1}`;
  }, [leg.legIndex, language]);

  const boardingLabel = language === 'si' ? leg.boardingTownSi : leg.boardingTownEn;
  const dropoffLabel = language === 'si' ? leg.dropoffTownSi : leg.dropoffTownEn;
  const arrivalHeading =
    leg.legIndex === totalLegs - 1 && leg.legIndex > 0
      ? language === 'si'
        ? 'ගමනාන්තයට පැමිණීම'
        : 'Arrival at Destination'
      : language === 'si'
      ? 'පැමිණීම'
      : 'Arrival';

  return (
    <div
      className={`rounded-2xl p-3.5 sm:p-4 border transition-colors ${
        isBestOption
          ? 'bg-[#2A090B]/55 border-red-400/35'
          : 'bg-emerald-950/60 border-emerald-400/35'
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex items-center flex-wrap gap-2">
            <span
              className={`px-2 py-0.5 rounded-md font-mono font-extrabold text-[11px] ${
                isBestOption
                  ? 'bg-red-500/25 text-red-100 border border-red-400/40'
                  : 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/40'
              }`}
            >
              {stepLabel}
            </span>
            <span
              className={`text-xs font-extrabold ${
                isBestOption ? 'text-red-200' : 'text-emerald-300'
              }`}
            >
              {legTitle}
            </span>
            <span className="text-white/25" aria-hidden="true">·</span>
            <span
              className={`px-2 py-0.5 rounded-md font-mono font-extrabold text-xs tabular-nums ${
                isBestOption
                  ? 'bg-red-500 text-white'
                  : 'bg-emerald-400 text-[#042422]'
              }`}
            >
              {leg.routeNumber}
            </span>
            <span
              className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wide border ${
                isUrbanLeg
                  ? 'bg-teal-500/25 text-teal-100 border-teal-300/40'
                  : 'bg-white/10 text-white/85 border-white/20'
              }`}
            >
              {isUrbanLeg
                ? language === 'si'
                  ? 'කොළඹ නාගරික සේවාව'
                  : 'Colombo Urban Service'
                : language === 'si'
                ? 'සාමාන්‍ය / දුර ගමන් සේවාව'
                : 'Normal / Intercity Bus'}
            </span>
            <span className="text-xs font-semibold text-white truncate max-w-full">
              {leg.busTitle}
            </span>
          </div>

          <div className="flex items-center flex-wrap gap-1.5 text-sm sm:text-base font-extrabold text-white">
            <span>{boardingLabel}</span>
            <ArrowRight
              className={`w-4 h-4 shrink-0 ${
                isBestOption ? 'text-red-300' : 'text-[#2EE59D]'
              }`}
            />
            <span>{dropoffLabel}</span>
            <span className="text-[11px] font-normal text-white/70 ml-1">
              ({leg.route.operatorType} · {leg.route.category})
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5 text-xs tabular-nums pt-0.5">
            <div className="flex items-center gap-1.5 text-white/90">
              <Clock
                className={`w-3.5 h-3.5 shrink-0 ${
                  isBestOption ? 'text-red-300' : 'text-[#2EE59D]'
                }`}
              />
              <span className="text-white/70">
                {language === 'si' ? 'පිටත්වීම:' : 'Departure:'}
              </span>
              {leg.departureTime24h ? (
                <span className="font-mono font-bold text-white">
                  {leg.departureTime24h}{' '}
                  <span className="font-sans font-semibold text-emerald-300 text-[11px]">
                    ({language === 'si' ? 'නිශ්චිත' : 'Verified'})
                  </span>
                </span>
              ) : (
                <span className="text-amber-200/90 font-medium">
                  {language === 'si'
                    ? 'සඳහන් නැත (කාලසටහනක් නොමැත)'
                    : 'Not recorded in DB'}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5 text-white/90">
              <Clock
                className={`w-3.5 h-3.5 shrink-0 ${
                  isBestOption ? 'text-red-300' : 'text-[#2EE59D]'
                }`}
              />
              <span className="text-white/70">{arrivalHeading}:</span>
              {leg.arrivalTime24h ? (
                <span className="font-mono font-bold text-white">
                  {leg.arrivalTime24h}{' '}
                  <span
                    className={`font-sans font-semibold text-[11px] ${
                      leg.isArrivalEstimated ? 'text-amber-300' : 'text-emerald-300'
                    }`}
                  >
                    (
                    {leg.isArrivalEstimated
                      ? language === 'si'
                        ? 'ඇස්තමේන්තුගත'
                        : 'Estimated'
                      : language === 'si'
                      ? 'නිශ්චිත'
                      : 'Verified'}
                    )
                  </span>
                </span>
              ) : leg.legDurationMinutes !== null ? (
                <span className="font-semibold text-amber-200">
                  {language === 'si'
                    ? `පිටත්වීමෙන් ${leg.isDurationEstimated ? 'ඇස්තමේන්තුගත ' : ''}${formatDurationCompact(leg.legDurationMinutes, 'si')} පසු`
                    : `${leg.isDurationEstimated ? 'Est. ' : ''}${formatDurationCompact(leg.legDurationMinutes, 'en')} after dep`}
                </span>
              ) : (
                <span className="text-white/60">
                  {language === 'si' ? 'සඳහන් නැත' : 'Not recorded'}
                </span>
              )}
            </div>

            {leg.legDurationMinutes !== null && (
              <div className="flex items-center gap-1.5 text-white/85">
                <span className="text-white/65">
                  {language === 'si' ? 'බස් ගමන් කාලය:' : 'Leg Duration:'}
                </span>
                <span className="font-mono font-semibold text-white">
                  {leg.isDurationEstimated ? '~' : ''}
                  {formatDurationCompact(leg.legDurationMinutes, language)}
                </span>
                <span className="text-[11px] text-white/65">
                  (
                  {leg.isDurationEstimated
                    ? language === 'si'
                      ? 'ඇස්තමේන්තුගත'
                      : 'Est.'
                    : language === 'si'
                    ? 'නිශ්චිත'
                    : 'Exact'}
                  )
                </span>
              </div>
            )}

            {leg.segmentDistanceKm !== null && (
              <div className="flex items-center gap-1.5 text-white/85">
                <span className="text-white/65">
                  {language === 'si' ? 'කොටසේ දුර:' : 'Distance:'}
                </span>
                <span className="font-mono font-semibold text-white">
                  {leg.isDistanceEstimated ? '~' : ''}
                  {leg.segmentDistanceKm} km
                </span>
                {leg.isDistanceEstimated && (
                  <span className="text-[11px] text-amber-200/85">
                    ({language === 'si' ? 'ඇස්තමේන්තුගත' : 'Est.'})
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {leg.intermediateStops.length > 0 && (
            <button
              type="button"
              onClick={() => setShowStops((v) => !v)}
              className="min-h-[44px] px-3 rounded-xl bg-black/30 hover:bg-black/45 border border-white/20 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <span>
                {leg.intermediateStops.length}{' '}
                {language === 'si' ? 'නැවතුම්' : 'stops'}
              </span>
              {showStops ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              if (isUrbanLeg && leg.urbanRouteId && onViewUrbanRoute) {
                onViewUrbanRoute(leg.urbanRouteId, leg.targetInstitutionId);
              } else {
                onViewRouteMap(leg.route);
              }
            }}
            aria-label={`View map for route ${leg.routeNumber}`}
            className={`min-h-[44px] px-3.5 rounded-xl border border-white/20 text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              isBestOption
                ? 'bg-red-600 hover:bg-red-500'
                : 'bg-emerald-600 hover:bg-emerald-500'
            }`}
          >
            <MapPin className="w-3.5 h-3.5 shrink-0" />
            <span>{language === 'si' ? 'සිතියම' : 'Map'}</span>
          </button>
        </div>
      </div>

      {showStops && leg.intermediateStops.length > 0 && (
        <div className="mt-3 pt-3 border-t border-white/12 text-xs text-white/85 leading-relaxed">
          <span className="font-bold text-white mr-1.5">
            {language === 'si' ? 'අතරමැදි නැවතුම්:' : 'Intermediate stops:'}
          </span>
          {leg.intermediateStops
            .map((s) => (language === 'si' ? s.townSi : s.townEn))
            .join(' → ')}
        </div>
      )}
    </div>
  );
}

function BusTransferCard({
  transfer,
  language,
  isBestOption
}: {
  transfer: PlannedTransferStep;
  language: Language;
  isBestOption: boolean;
}) {
  const hubName = language === 'si' ? transfer.hubTownSi : transfer.hubTownEn;

  return (
    <div
      className={`rounded-2xl p-3.5 sm:p-4 border text-xs space-y-2 ${
        isBestOption
          ? 'bg-red-950/55 border-red-400/45 text-red-50'
          : 'bg-emerald-950/70 border-emerald-400/40 text-emerald-50'
      }`}
    >
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1.5 font-extrabold text-xs sm:text-sm text-white">
          <Repeat
            className={`w-4 h-4 shrink-0 ${
              isBestOption ? 'text-red-300' : 'text-[#2EE59D]'
            }`}
          />
          <span>🔄 BUS TRANSFER</span>
          <span className="text-white/30" aria-hidden="true">·</span>
          <span className={isBestOption ? 'text-red-200' : 'text-[#2EE59D]'}>
            {hubName}
          </span>
        </div>

        <span
          className={`text-[11px] font-bold ${
            transfer.easeLevel === 'HIGH'
              ? 'text-emerald-300'
              : transfer.easeLevel === 'MODERATE'
              ? 'text-amber-300'
              : 'text-rose-300'
          }`}
        >
          {transfer.easeLevel === 'HIGH'
            ? language === 'si'
              ? 'පහසු මාරුවක්'
              : 'Easy Transfer'
            : transfer.easeLevel === 'MODERATE'
            ? language === 'si'
              ? 'සාමාන්‍ය මාරුවක්'
              : 'Scheduled Transfer'
            : language === 'si'
            ? 'සීමිත වාර'
            : 'Limited Trips'}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 tabular-nums">
        <div>
          <span className="text-white/70">
            {language === 'si' ? 'මාරු වන ස්ථානය:' : 'Transfer Hub:'}{' '}
          </span>
          <strong className="text-white">
            {transfer.hubTownSi} ({transfer.hubTownEn})
          </strong>
        </div>

        <div>
          <span className="text-white/70">
            {language === 'si' ? 'පළමු බසය පැමිණෙන වේලාව:' : '1st Bus Arrival:'}{' '}
          </span>
          {transfer.firstBusArrivalTime24h ? (
            <strong className="font-mono text-white">
              {transfer.firstBusArrivalTime24h}{' '}
              <span
                className={`font-sans text-[11px] ${
                  transfer.isFirstBusArrivalEstimated ? 'text-amber-300' : 'text-emerald-300'
                }`}
              >
                (
                {transfer.isFirstBusArrivalEstimated
                  ? language === 'si'
                    ? 'ඇස්තමේන්තුගත'
                    : 'Est.'
                  : language === 'si'
                  ? 'නිශ්චිත'
                  : 'Exact'}
                )
              </span>
            </strong>
          ) : (
            <span className="text-white/65">
              {language === 'si' ? 'සඳහන් නැත' : 'Not recorded'}
            </span>
          )}
        </div>

        <div>
          <span className="text-white/70">
            {language === 'si' ? 'ඊළඟ බසය පිටත්වන වේලාව:' : 'Next Bus Departure:'}{' '}
          </span>
          {transfer.nextBusDepartureTime24h ? (
            <strong className="font-mono text-white">
              {transfer.nextBusDepartureTime24h}{' '}
              <span className="font-sans text-[11px] text-emerald-300">
                ({language === 'si' ? 'නිශ්චිත' : 'Verified'})
              </span>
            </strong>
          ) : (
            <span className="text-amber-200/90">
              {language === 'si' ? 'සඳහන් නැත (කාලසටහනක් නොමැත)' : 'Not recorded in DB'}
            </span>
          )}
        </div>

        <div>
          <span className="text-white/70">
            {language === 'si' ? 'බලා සිටින කාලය:' : 'Waiting Time:'}{' '}
          </span>
          {transfer.waitingMinutes !== null ? (
            <strong className="font-mono text-white">
              {formatDurationCompact(transfer.waitingMinutes, language)}{' '}
              <span
                className={`font-sans text-[11px] ${
                  transfer.isWaitingEstimated ? 'text-amber-300' : 'text-emerald-300'
                }`}
              >
                (
                {transfer.isWaitingEstimated
                  ? language === 'si'
                    ? 'ඇස්තමේන්තුගත පැමිණීම මත'
                    : 'Based on est. arrival'
                  : language === 'si'
                  ? 'නිශ්චිත'
                  : 'Exact'}
                )
              </span>
            </strong>
          ) : (
            <span className="text-amber-200/90">
              {language === 'si'
                ? 'නිශ්චිත නැත (ඊළඟ බස් පැමිණීම මත රඳා පවතී)'
                : 'Depends on next bus schedule'}
            </span>
          )}
        </div>
      </div>

      <div className="pt-1 text-white/90 flex items-start gap-1.5">
        <Compass
          className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
            isBestOption ? 'text-red-300' : 'text-emerald-300'
          }`}
        />
        <span>
          <strong className="text-white">
            {language === 'si' ? 'ඊළඟ බසය ලබාගැනීමේ පහසුව:' : 'Transfer Ease:'}
          </strong>{' '}
          {language === 'si' ? transfer.easeTextSi : transfer.easeTextEn}
        </span>
      </div>

      {(transfer.transferWalkNoteSi || transfer.transferWalkNoteEn) && (
        <div className="pt-1.5 border-t border-white/10 text-[11.5px] text-emerald-200 font-medium">
          🚶 {language === 'si' ? transfer.transferWalkNoteSi : transfer.transferWalkNoteEn}
        </div>
      )}
    </div>
  );
}

function AlternativeOptionCard({
  option,
  language,
  onViewRouteMap,
  onViewUrbanRoute
}: {
  option: PlannedJourneyOption;
  tierIndex?: number;
  language: Language;
  onViewRouteMap: (route: BusRouteRecord) => void;
  onViewUrbanRoute?: (urbanRouteId: string, institutionId?: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);

  const code = String(option.rank).padStart(2, '0');
  const pathStr = option.pathTowns
    .map((t) => (language === 'si' ? t.townSi : t.townEn))
    .join(' → ');
  const routesUsed = option.legs.map((l) => l.routeNumber).join(' + ');

  return (
    <div
      className="rounded-2xl bg-emerald-950/60 backdrop-blur-md border-2 border-emerald-400/75 hover:border-emerald-300 p-4 space-y-3 text-white transition-colors shadow-lg"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center flex-wrap gap-2">
            <span className="px-2.5 py-0.5 rounded-lg bg-emerald-600/90 text-white text-xs sm:text-sm font-extrabold">
              🟢 OPTION {code}
            </span>
            <span className="text-white/25" aria-hidden="true">·</span>
            <span className="font-mono text-xs font-bold text-emerald-200 tabular-nums">
              {routesUsed}
            </span>
            <span className="text-white/25" aria-hidden="true">·</span>
            <span className="text-xs text-teal-100/80 tabular-nums">
              {option.transfersCount === 0
                ? language === 'si'
                  ? 'සෘජු (මාරු නැත)'
                  : 'Direct (0 transfers)'
                : language === 'si'
                ? `බස් මාරු ${option.transfersCount}`
                : `${option.transfersCount} transfer${option.transfersCount > 1 ? 's' : ''}`}
            </span>
          </div>

          <div className="text-sm font-bold text-white break-words">{pathStr}</div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-teal-100/85 tabular-nums">
            <span>
              <span className="text-white/65">
                {language === 'si' ? 'මුළු ගමන් කාලය:' : 'Total Time:'}{' '}
              </span>
              <strong className="text-white">
                {option.totalJourneyMinutes !== null
                  ? `${option.isTotalTimeEstimated ? '~' : ''}${formatDurationCompact(option.totalJourneyMinutes, language)}`
                  : language === 'si'
                  ? 'සඳහන් නැත'
                  : 'N/A'}
              </strong>
            </span>
            <span className="text-white/25" aria-hidden="true">·</span>
            <span>
              <span className="text-white/65">
                {language === 'si' ? 'බලා සිටීමේ කාලය:' : 'Waiting:'}{' '}
              </span>
              <strong className="text-white">
                {option.transfersCount === 0
                  ? language === 'si'
                    ? 'විනාඩි 0'
                    : '0m'
                  : option.totalWaitingMinutes !== null
                  ? `${option.transfers.some((t) => t.isWaitingEstimated) ? '~' : ''}${formatDurationCompact(option.totalWaitingMinutes, language)}`
                  : language === 'si'
                  ? 'කාලසටහන් මත'
                  : 'Schedule dependent'}
              </strong>
            </span>
            {option.totalDistanceKm !== null && (
              <>
                <span className="text-white/25" aria-hidden="true">·</span>
                <span className="font-mono">
                  {option.isTotalDistanceEstimated ? '~' : ''}
                  {option.totalDistanceKm} km
                </span>
              </>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="min-h-[42px] px-3.5 rounded-xl bg-emerald-600/85 hover:bg-emerald-500 border border-emerald-300/40 text-xs font-bold text-white flex items-center gap-1.5 whitespace-nowrap shrink-0 self-start sm:self-center cursor-pointer transition-colors"
        >
          <span>
            {expanded
              ? language === 'si'
                ? 'විස්තර සඟවන්න'
                : 'Hide Details'
              : language === 'si'
              ? 'විස්තර බලන්න'
              : 'View Details'}
          </span>
          {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
      </div>

      {expanded && (
        <div className="pt-3 border-t border-emerald-400/25 space-y-2.5">
          {option.legs.map((leg, idx) => (
            <React.Fragment key={`${option.id}_leg_${idx}`}>
              <LegDetailBlock
                leg={leg}
                totalLegs={option.legs.length}
                language={language}
                isBestOption={false}
                onViewRouteMap={onViewRouteMap}
                onViewUrbanRoute={onViewUrbanRoute}
              />
              {option.transfers[idx] && (
                <BusTransferCard
                  transfer={option.transfers[idx]}
                  language={language}
                  isBestOption={false}
                />
              )}
            </React.Fragment>
          ))}
        </div>
      )}
    </div>
  );
}

export function SmartJourneyPlannerPanel({
  plan,
  language,
  onViewRouteMap,
  onViewUrbanRoute,
  onResetFilters
}: SmartJourneyPlannerPanelProps) {
  const [copied, setCopied] = useState(false);
  const [showAllExtras, setShowAllExtras] = useState(false);

  const handleCopyPlan = async () => {
    const text = formatSmartJourneyPlanPlainText(plan, language);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  const best = plan.bestOption;

  return (
    <section
      aria-label="LankaBus Go Smart Journey Planner"
      className="bg-[#042A27]/42 backdrop-blur-md border border-white/22 rounded-3xl p-4 sm:p-6 shadow-2xl space-y-5 text-white"
    >
      {/* Top Planner Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/15">
        <div className="space-y-1">
          <div className="text-xs font-extrabold tracking-wide text-[#2EE59D] uppercase">
            🚌 LANKABUS GO – SMART JOURNEY PLANNER
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm sm:text-base font-bold text-white">
            <span>
              📍{' '}
              <span className="text-teal-100/75 text-xs font-semibold">
                {language === 'si' ? 'ආරම්භක ස්ථානය:' : 'From:'}
              </span>{' '}
              <span className="text-white">{plan.originQuery}</span>
            </span>
            <span>
              🏁{' '}
              <span className="text-teal-100/75 text-xs font-semibold">
                {language === 'si' ? 'ගමනාන්තය:' : 'To:'}
              </span>{' '}
              <span className="text-white">{plan.destinationQuery}</span>
            </span>
            <span>
              🚌{' '}
              <span className="text-teal-100/75 text-xs font-semibold">
                {language === 'si' ? 'සෘජු බස් සේවාව:' : 'Direct Bus:'}
              </span>{' '}
              <span
                className={`font-extrabold ${
                  plan.hasDirectBus ? 'text-[#2EE59D]' : 'text-red-300'
                }`}
              >
                {plan.hasDirectBus
                  ? language === 'si'
                    ? 'තිබේ (Direct Bus Available)'
                    : 'Available'
                  : 'තනි බස් රථ නොමැත · No Direct Bus Available'}
              </span>
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={handleCopyPlan}
          className="min-h-[44px] px-4 rounded-xl bg-[#0D7A71] hover:bg-[#109186] border border-white/20 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer self-start sm:self-center"
        >
          {copied ? (
            <>
              <Check className="w-4 h-4 text-[#2EE59D]" />
              <span>{language === 'si' ? 'පිටපත් විය!' : 'Copied!'}</span>
            </>
          ) : (
            <>
              <Copy className="w-4 h-4 text-[#2EE59D]" />
              <span>{language === 'si' ? 'සැලසුම පිටපත් කරන්න' : 'Copy Plan'}</span>
            </>
          )}
        </button>
      </div>

      {/* Explicit Bilingual Notice when No Direct Bus is Available */}
      {!plan.hasDirectBus && (
        <div className="rounded-2xl bg-red-950/65 border-2 border-red-400/70 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 shadow-lg">
          <div className="space-y-0.5">
            <div className="text-base sm:text-lg font-extrabold text-white">
              තනි බස් රථ නොමැත
            </div>
            <div className="text-xs sm:text-sm font-bold text-red-200 tracking-wide">
              No Direct Bus Available
            </div>
          </div>
          <div className="text-xs text-red-100/90 font-semibold">
            {language === 'si'
              ? '🔴 හොඳම විසඳුම සහ 🟢 විකල්ප සම්බන්ධතා පහතින් දැක්වේ'
              : 'Showing 🔴 Best Solution & 🟢 Other Verified Alternatives'}
          </div>
        </div>
      )}

      {/* Empty State when no direct or transfer connection exists in DB */}
      {!best ? (
        <div className="text-center py-10 px-4 rounded-2xl bg-[#031F1D]/45 border border-white/15 space-y-3">
          <Navigation className="w-10 h-10 text-teal-200/45 mx-auto" />
          <h3 className="text-base font-bold text-white">
            {language === 'si'
              ? 'වත්මන් දත්ත ගබඩාවේ ගැලපෙන සෘජු හෝ අතරමැදි බස් මාර්ග හමු නොවීය.'
              : 'No matching direct or transfer routes found in the current database.'}
          </h3>
          <p className="text-xs text-teal-100/80 max-w-lg mx-auto">
            {language === 'si' ? plan.finalRecommendationSi : plan.finalRecommendationEn}
          </p>
          <button
            type="button"
            onClick={onResetFilters}
            className="min-h-[44px] px-5 py-2 rounded-xl bg-[#2EE59D] hover:bg-[#49EEA8] text-[#042422] text-xs font-extrabold inline-flex items-center gap-2 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{language === 'si' ? 'සියලුම මාර්ග පෙන්වන්න' : 'Show All Routes'}</span>
          </button>
        </div>
      ) : (
        <>
          {/* 🔴 BEST SOLUTION – RECOMMENDED (Strictly styled in RED per specification) */}
          <div className="rounded-3xl bg-gradient-to-br from-red-950/75 via-red-900/55 to-[#2A080A]/80 border-2 border-red-500/80 shadow-2xl overflow-hidden">
            {/* Red Banner Header */}
            <div className="bg-red-600/95 px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-white">
              <div className="flex items-center gap-2 font-extrabold text-sm sm:text-base tracking-wide">
                <span>🔴 BEST SOLUTION – RECOMMENDED</span>
              </div>
              <span className="text-xs font-bold text-red-50 tabular-nums">
                {best.transfersCount === 0
                  ? language === 'si'
                    ? 'සෘජු බස් සේවාව (බස් මාරු නැත)'
                    : 'Direct Service (0 Transfers)'
                  : language === 'si'
                  ? `බස් මාරු ${best.transfersCount} (${best.legs.length} බස් රථ)`
                  : `${best.transfersCount} Transfer${best.transfersCount > 1 ? 's' : ''} (${best.legs.length} Buses)`}
              </span>
            </div>

            <div className="p-4 sm:p-5 space-y-3">
              {/* Step-by-Step Bus Legs + Bus Transfers */}
              {best.legs.map((leg, idx) => (
                <React.Fragment key={`${best.id}_leg_${idx}`}>
                  <LegDetailBlock
                    leg={leg}
                    totalLegs={best.legs.length}
                    language={language}
                    isBestOption={true}
                    onViewRouteMap={onViewRouteMap}
                    onViewUrbanRoute={onViewUrbanRoute}
                  />
                  {best.transfers[idx] && (
                    <BusTransferCard
                      transfer={best.transfers[idx]}
                      language={language}
                      isBestOption={true}
                    />
                  )}
                </React.Fragment>
              ))}

              {/* Totals Row (Duration, Waiting Time, Distance — NO FARE SECTION) */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 tabular-nums">
                <div className="rounded-2xl bg-black/35 border border-red-400/35 px-4 py-3">
                  <div className="text-[11px] font-semibold text-red-200 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-red-300" />
                    <span>{language === 'si' ? '⏱️ මුළු ගමන් කාලය' : '⏱️ Total Journey Time'}</span>
                  </div>
                  <div className="text-sm sm:text-base font-extrabold text-white mt-0.5">
                    {best.totalJourneyMinutes !== null
                      ? formatDurationCompact(best.totalJourneyMinutes, language)
                      : language === 'si'
                      ? 'සඳහන් නැත'
                      : 'Not recorded'}
                    {best.totalJourneyMinutes !== null && (
                      <span className="text-[11px] font-semibold text-amber-200 ml-1.5">
                        (
                        {best.isTotalTimeEstimated
                          ? language === 'si'
                            ? 'ඇස්තමේන්තුගත'
                            : 'Estimated'
                          : language === 'si'
                          ? 'නිශ්චිත'
                          : 'Verified'}
                        )
                      </span>
                    )}
                  </div>
                </div>

                <div className="rounded-2xl bg-black/35 border border-red-400/35 px-4 py-3">
                  <div className="text-[11px] font-semibold text-red-200 flex items-center gap-1.5">
                    <Repeat className="w-3.5 h-3.5 text-red-300" />
                    <span>
                      {language === 'si' ? '⏳ මුළු බලා සිටීමේ කාලය' : '⏳ Total Waiting Time'}
                    </span>
                  </div>
                  <div className="text-sm sm:text-base font-extrabold text-white mt-0.5">
                    {best.transfersCount === 0 ? (
                      <span>{language === 'si' ? 'විනාඩි 0 (සෘජු)' : '0m (Direct)'}</span>
                    ) : best.totalWaitingMinutes !== null ? (
                      <>
                        <span>{formatDurationCompact(best.totalWaitingMinutes, language)}</span>
                        <span className="text-[11px] font-semibold text-amber-200 ml-1.5">
                          (
                          {best.transfers.some((t) => t.isWaitingEstimated)
                            ? language === 'si'
                              ? 'ඇස්තමේන්තුගත'
                              : 'Estimated'
                            : language === 'si'
                            ? 'නිශ්චිත'
                            : 'Verified'}
                          )
                        </span>
                      </>
                    ) : (
                      <span className="text-xs font-semibold text-amber-200">
                        {language === 'si'
                          ? 'කාලසටහන් මත රඳා පවතී'
                          : 'Schedule dependent'}
                      </span>
                    )}
                  </div>
                </div>

                <div className="rounded-2xl bg-black/35 border border-red-400/35 px-4 py-3">
                  <div className="text-[11px] font-semibold text-red-200 flex items-center gap-1.5">
                    <Ruler className="w-3.5 h-3.5 text-red-300" />
                    <span>{language === 'si' ? '📏 මුළු ගමන් දුර' : '📏 Total Distance'}</span>
                  </div>
                  <div className="text-sm sm:text-base font-mono font-extrabold text-white mt-0.5">
                    {best.totalDistanceKm !== null ? (
                      <>
                        {best.isTotalDistanceEstimated ? '~' : ''}
                        {best.totalDistanceKm} km
                        {best.isTotalDistanceEstimated && (
                          <span className="font-sans text-[11px] font-semibold text-amber-200 ml-1.5">
                            ({language === 'si' ? 'ඇස්තමේන්තුගත' : 'Est.'})
                          </span>
                        )}
                      </>
                    ) : (
                      <span className="font-sans text-xs text-white/70">
                        {language === 'si' ? 'සඳහන් නැත' : 'Not recorded'}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 🟢 OTHER ALTERNATIVES (All valid alternative journeys styled strictly in GREEN) */}
          {plan.alternativeOptions.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-xs sm:text-sm font-extrabold uppercase tracking-wider text-emerald-300">
                🟢 {language === 'si' ? 'වෙනත් විකල්ප ගමන් මාර්ග (OTHER ALTERNATIVES)' : 'OTHER ALTERNATIVES'}
              </h3>
              <div className="space-y-3">
                {plan.alternativeOptions.map((opt, idx) => (
                  <AlternativeOptionCard
                    key={opt.id}
                    option={opt}
                    tierIndex={idx}
                    language={language}
                    onViewRouteMap={onViewRouteMap}
                    onViewUrbanRoute={onViewUrbanRoute}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Extra Ranked Options if > 3 exist (also strictly GREEN) */}
          {plan.extraOptions.length > 0 && (
            <div className="space-y-3">
              <button
                type="button"
                onClick={() => setShowAllExtras((v) => !v)}
                className="min-h-[42px] px-4 rounded-xl bg-emerald-950/70 hover:bg-emerald-900/75 border border-emerald-400/45 text-xs font-bold text-emerald-300 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <span>
                  {showAllExtras
                    ? language === 'si'
                      ? 'අමතර විකල්ප සඟවන්න'
                      : 'Hide Additional Alternatives'
                    : language === 'si'
                    ? `🟢 තවත් විකල්ප ${plan.extraOptions.length}ක් පෙන්වන්න`
                    : `🟢 Show ${plan.extraOptions.length} More Alternatives`}
                </span>
                {showAllExtras ? (
                  <ChevronUp className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
              </button>

              {showAllExtras && (
                <div className="space-y-3">
                  {plan.extraOptions.map((opt, idx) => (
                    <AlternativeOptionCard
                      key={opt.id}
                      option={opt}
                      tierIndex={idx + 2}
                      language={language}
                      onViewRouteMap={onViewRouteMap}
                      onViewUrbanRoute={onViewUrbanRoute}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 🔴 06. FINAL RECOMMENDATION */}
          <div className="rounded-2xl bg-red-950/45 border border-red-500/55 p-4 sm:p-5 space-y-1.5">
            <div className="text-xs sm:text-sm font-extrabold text-red-300 tracking-wide">
              🔴 FINAL RECOMMENDATION
            </div>
            <p className="text-xs sm:text-sm text-white/95 leading-relaxed">
              {language === 'en' ? plan.finalRecommendationEn : plan.finalRecommendationSi}
            </p>
          </div>
        </>
      )}
    </section>
  );
}
