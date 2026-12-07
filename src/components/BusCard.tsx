import React, { useState } from 'react';
import {
  Clock,
  MapPin,
  ChevronDown,
  ChevronUp,
  Radio,
  Check,
  Wifi,
  Wind,
  Zap,
  Briefcase,
  Coffee,
  Navigation,
  ArrowRight,
} from 'lucide-react';
import { BusService, Language, RouteStop } from '../types/bus';
import { translations } from '../data/translations';

interface BusCardProps {
  bus: BusService;
  language: Language;
  onSelectSeats: (bus: BusService, preferredBoarding?: string) => void;
  onTrackBus: (bus: BusService) => void;
}

export const BusCard: React.FC<BusCardProps> = ({ bus, language, onSelectSeats, onTrackBus }) => {
  const [showStops, setShowStops] = useState(false);
  const t = translations[language];

  const availableSeatsCount = bus.totalSeats - bus.bookedSeats.length;

  const renderAmenityIcon = (name: string) => {
    if (name.toLowerCase().includes('air') || name.toLowerCase().includes('a/c')) return <Wind className="w-3.5 h-3.5" />;
    if (name.toLowerCase().includes('wifi')) return <Wifi className="w-3.5 h-3.5" />;
    if (name.toLowerCase().includes('usb') || name.toLowerCase().includes('charging')) return <Zap className="w-3.5 h-3.5" />;
    if (name.toLowerCase().includes('luggage')) return <Briefcase className="w-3.5 h-3.5" />;
    return <Check className="w-3.5 h-3.5" />;
  };

  const intermediateStopsOnly = bus.stops.slice(1, -1);

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl transition-all duration-200 hover:border-slate-300 dark:hover:border-slate-700 shadow-xs overflow-hidden">
      <div className="p-5 sm:p-6">
        {/* Top Header: Route number, Category & Operator */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            {/* Clean unboxed metadata with bullet separators */}
            <div className="flex items-center gap-2 text-xs font-semibold text-blue-600 dark:text-blue-400">
              <span className="font-mono text-sm">{bus.routeNumber}</span>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
              <span className="text-slate-700 dark:text-slate-300">{bus.busType}</span>
              {bus.isExpressway && (
                <>
                  <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
                  <span className="text-emerald-600 dark:text-emerald-400 font-medium">{t.highwayBadge}</span>
                </>
              )}
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
              <span className="text-slate-500 font-mono tabular-nums">{bus.totalDistanceKm} km</span>
            </div>

            <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white mt-1">
              {language === 'si' ? bus.serviceName.si : bus.serviceName.en}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {t.operator}: <span className="font-medium text-slate-700 dark:text-slate-300">{bus.operator}</span> · {t.plateNo}: <span className="font-mono font-medium">{bus.plateNumber}</span>
            </p>
          </div>

          {/* Action pills */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onTrackBus(bus)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-lg hover:bg-emerald-100 dark:hover:bg-emerald-900/40 transition-colors"
            >
              <Radio className="w-3.5 h-3.5 text-emerald-600 animate-pulse" />
              <span>{language === 'si' ? 'සජීවී ධාවනය' : 'Live Transit'}</span>
            </button>
          </div>
        </div>

        {/* Journey Start & Destination Anchor Section */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 py-5 items-center">
          {/* Journey Start (Origin) */}
          <div className="md:col-span-3">
            <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 block mb-0.5">
              {t.journeyOrigin}
            </span>
            <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
              {bus.departureTime}
            </div>
            <div className="text-sm font-bold text-slate-900 dark:text-slate-100 mt-0.5">
              {language === 'si' ? bus.origin.si : bus.origin.en}
            </div>
            <div
              className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5"
              title={language === 'si' ? bus.origin.terminalSi : bus.origin.terminalEn}
            >
              <MapPin className="w-3 h-3 inline mr-1 text-slate-400" />
              {language === 'si' ? bus.origin.terminalSi : bus.origin.terminalEn}
            </div>
          </div>

          {/* Central Route Journey Visualization */}
          <div className="md:col-span-4 flex flex-col items-center justify-center text-center px-2">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
              <Clock className="w-3.5 h-3.5 text-slate-400" />
              <span className="font-mono tabular-nums font-semibold">{bus.duration}</span>
              <span aria-hidden="true">·</span>
              <span>{bus.stops.length} {t.stopsCount}</span>
            </div>

            {/* Visual Route Line */}
            <div className="w-full flex items-center gap-1">
              <div className="w-2.5 h-2.5 rounded-full border-2 border-blue-600 bg-white dark:bg-slate-900 shrink-0" />
              <div className="h-0.5 w-full bg-slate-200 dark:bg-slate-700 relative">
                {bus.isExpressway && <div className="absolute inset-0 bg-blue-500/50" />}
              </div>
              <div className="w-2.5 h-2.5 rounded-full bg-blue-600 shrink-0" />
            </div>

            {/* Intermediate towns toggle */}
            <button
              type="button"
              onClick={() => setShowStops(!showStops)}
              className="mt-2 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 flex items-center gap-1 transition-colors"
            >
              <span>{showStops ? t.hideStopSchedule : t.viewFullStopSchedule}</span>
              {showStops ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </div>

          {/* Final Destination */}
          <div className="md:col-span-3">
            <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 block mb-0.5">
              {t.journeyDestination}
            </span>
            <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
              {bus.arrivalTime}
            </div>
            <div className="text-sm font-bold text-slate-900 dark:text-slate-100 mt-0.5">
              {language === 'si' ? bus.destination.si : bus.destination.en}
            </div>
            <div
              className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5"
              title={language === 'si' ? bus.destination.terminalSi : bus.destination.terminalEn}
            >
              <MapPin className="w-3 h-3 inline mr-1 text-slate-400" />
              {language === 'si' ? bus.destination.terminalSi : bus.destination.terminalEn}
            </div>
          </div>

          {/* Pricing & CTA */}
          <div className="md:col-span-2 flex flex-col items-start md:items-end justify-center border-t md:border-t-0 pt-3 md:pt-0 border-slate-100 dark:border-slate-800">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {t.perSeat}
            </div>
            <div className="text-2xl font-bold font-mono tabular-nums text-blue-600 dark:text-blue-400">
              LKR {bus.price.toLocaleString()}
            </div>
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-0.5">
              <span className="text-emerald-600 dark:text-emerald-400 font-semibold">{availableSeatsCount}</span> {t.seatsAvailable}
            </div>

            <button
              type="button"
              onClick={() => onSelectSeats(bus)}
              className="mt-3 w-full md:w-auto px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 active:bg-blue-800 rounded-lg transition-colors shadow-xs flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <span>{t.selectSeats}</span>
            </button>
          </div>
        </div>

        {/* PROMINENT INTERMEDIATE CITIES & ARRIVAL TIMES STRIP */}
        <div className="mt-1 p-3 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-700/80">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
              <Navigation className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              {t.intermediateCities}:
            </span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              {intermediateStopsOnly.length} {language === 'si' ? 'අතරමැදි නැවතුම්' : 'intermediate stops'}
            </span>
          </div>

          {/* Intermediate towns arrival pills / flow */}
          <div className="flex flex-wrap items-center gap-2">
            {intermediateStopsOnly.map((stop, idx) => (
              <div
                key={idx}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs shadow-2xs hover:border-blue-400 transition-colors"
              >
                {stop.stopType === 'rest_area' && (
                  <span title={t.restStopNotice} className="inline-flex">
                    <Coffee className="w-3 h-3 text-amber-500 shrink-0" />
                  </span>
                )}
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {language === 'si' ? stop.citySi : stop.cityEn}
                </span>
                <span className="font-mono text-blue-600 dark:text-blue-400 font-bold tabular-nums text-[11px]">
                  ({stop.time})
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Amenities Bar */}
        <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex flex-wrap items-center gap-3">
            {bus.amenities.map((item, idx) => (
              <span key={idx} className="flex items-center gap-1">
                {renderAmenityIcon(item)}
                <span>{item}</span>
              </span>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <span className="text-slate-400">·</span>
            <span>{language === 'si' ? bus.frequencySi : bus.frequencyEn}</span>
          </div>
        </div>

        {/* EXPANDED FULL INTERMEDIATE TOWNS TIMETABLE TABLE */}
        {showStops && (
          <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/60 -mx-5 -mb-5 sm:-mx-6 sm:-mb-6 p-4 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                  {language === 'si'
                    ? 'සම්පූර්ණ ගමන් මාර්ගය, අතරමැදි නගර වලට ළඟාවන වේලාවන් සහ නැවතුම් කාලය'
                    : 'Complete Intermediate Towns Timetable, Arrival Times & Halt Durations'}
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {t.journeyOrigin}: <span className="font-semibold text-slate-700 dark:text-slate-300">{language === 'si' ? bus.origin.si : bus.origin.en} ({bus.departureTime})</span> ➔ {t.journeyDestination}: <span className="font-semibold text-slate-700 dark:text-slate-300">{language === 'si' ? bus.destination.si : bus.destination.en} ({bus.arrivalTime})</span>
                </p>
              </div>
            </div>

            <div className="overflow-x-auto bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-700 shadow-xs">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-700 bg-slate-100/70 dark:bg-slate-800 text-slate-500 uppercase font-semibold">
                    <th className="py-2.5 px-3">#</th>
                    <th className="py-2.5 px-3">{language === 'si' ? 'නගරය / නැවතුම' : 'Town / Station'}</th>
                    <th className="py-2.5 px-3 text-blue-600 dark:text-blue-400">{t.arrivalTimeAtStop}</th>
                    <th className="py-2.5 px-3">{t.departureTimeFromStop}</th>
                    <th className="py-2.5 px-3">{t.haltDuration}</th>
                    <th className="py-2.5 px-3">{t.distanceFromStart}</th>
                    <th className="py-2.5 px-3">{t.intermediateFare}</th>
                    <th className="py-2.5 px-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {bus.stops.map((stop, idx) => {
                    const isOrigin = idx === 0;
                    const isDest = idx === bus.stops.length - 1;

                    return (
                      <tr
                        key={idx}
                        className={`hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors ${
                          isOrigin || isDest ? 'bg-blue-50/30 dark:bg-blue-950/20 font-medium' : ''
                        }`}
                      >
                        <td className="py-2.5 px-3 font-mono font-bold text-slate-400">
                          {idx + 1}
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="flex items-center gap-1.5">
                            {stop.stopType === 'rest_area' && (
                              <span title={t.restStopNotice} className="inline-flex">
                                <Coffee className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                              </span>
                            )}
                            <span className="font-bold text-slate-900 dark:text-white">
                              {language === 'si' ? stop.nameSi : stop.nameEn}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {language === 'si' ? stop.landmarkSi : stop.landmarkEn}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 font-mono font-bold text-blue-600 dark:text-blue-400 tabular-nums">
                          {stop.time}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-slate-600 dark:text-slate-400 tabular-nums">
                          {stop.departureTime || stop.time}
                        </td>
                        <td className="py-2.5 px-3">
                          {stop.haltDurationMin && stop.haltDurationMin > 0 ? (
                            <span className="px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 font-mono font-semibold text-[11px]">
                              {stop.haltDurationMin} mins
                            </span>
                          ) : (
                            <span className="text-slate-400 text-[11px]">—</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-slate-600 dark:text-slate-400 tabular-nums">
                          {stop.distanceKm} km
                        </td>
                        <td className="py-2.5 px-3 font-mono font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
                          {stop.fareFromStart ? `LKR ${stop.fareFromStart.toLocaleString()}` : '—'}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          {!isDest && (
                            <button
                              type="button"
                              onClick={() => onSelectSeats(bus, language === 'si' ? stop.nameSi : stop.nameEn)}
                              className="px-2 py-1 text-[11px] font-semibold rounded bg-slate-100 hover:bg-blue-600 hover:text-white dark:bg-slate-800 dark:hover:bg-blue-600 text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap"
                            >
                              {language === 'si' ? 'මෙතනින් නගින්න' : 'Board here'}
                            </button>
                          )}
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
};
