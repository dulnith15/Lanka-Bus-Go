import React, { useState } from 'react';
import { X, Calendar, Search, ArrowRight, ShieldCheck, Bus } from 'lucide-react';
import { BusService, Language } from '../types/bus';
import { translations } from '../data/translations';

interface TimetableModalProps {
  services: BusService[];
  language: Language;
  onClose: () => void;
  onSelectService: (service: BusService) => void;
}

export const TimetableModal: React.FC<TimetableModalProps> = ({
  services,
  language,
  onClose,
  onSelectService,
}) => {
  const t = translations[language];
  const [filterType, setFilterType] = useState<string>('ALL');
  const [search, setSearch] = useState('');

  const filtered = services.filter((s) => {
    if (filterType === 'HIGHWAY' && !s.isExpressway) return false;
    if (filterType === 'INTERCITY' && s.isExpressway) return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase().trim();
    return (
      s.routeNumber.toLowerCase().includes(q) ||
      s.origin.en.toLowerCase().includes(q) ||
      s.destination.en.toLowerCase().includes(q) ||
      s.origin.si.includes(q) ||
      s.destination.si.includes(q) ||
      s.intermediateCitiesEn.some((c) => c.toLowerCase().includes(q)) ||
      s.intermediateCitiesSi.some((c) => c.includes(q)) ||
      s.stops.some((st) => st.nameEn.toLowerCase().includes(q) || st.nameSi.includes(q))
    );
  });

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5">
      <div className="relative w-full max-w-4xl bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden my-6">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center">
              <Calendar className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                {language === 'si' ? 'ශ්‍රී ලංකා බස් සේවා නිල කාලසටහන' : 'Official Sri Lanka Bus Transit Timetable'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {language === 'si' ? 'අධිවේගී හා ප්‍රධාන නගරාන්තර දෛනික ධාවන වාර' : 'Daily Expressway and Intercity Service Frequencies'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Filter & Search Bar */}
        <div className="p-4 sm:p-6 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={language === 'si' ? 'මාර්ග අංකය හෝ නගරය...' : 'Search route number or city...'}
              className="w-full h-9 pl-9 pr-3 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 text-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg shrink-0">
            <button
              onClick={() => setFilterType('ALL')}
              className={`px-3 py-1 rounded text-xs font-medium transition-colors ${
                filterType === 'ALL'
                  ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-xs font-semibold'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {language === 'si' ? 'සියල්ල' : 'All Routes'}
            </button>
            <button
              onClick={() => setFilterType('HIGHWAY')}
              className={`px-3 py-1 rounded text-xs font-medium transition-colors ${
                filterType === 'HIGHWAY'
                  ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-xs font-semibold'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {language === 'si' ? 'අධිවේගී (E01/E02)' : 'Expressway'}
            </button>
            <button
              onClick={() => setFilterType('INTERCITY')}
              className={`px-3 py-1 rounded text-xs font-medium transition-colors ${
                filterType === 'INTERCITY'
                  ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-xs font-semibold'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {language === 'si' ? 'ප්‍රධාන මාර්ග' : 'Standard Highway'}
            </button>
          </div>
        </div>

        {/* Timetable Table */}
        <div className="p-4 sm:p-6 max-h-[60vh] overflow-y-auto">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 uppercase font-semibold">
                  <th className="py-2.5 px-3">Route</th>
                  <th className="py-2.5 px-3">From ➔ To</th>
                  <th className="py-2.5 px-3">Departure / Arrival</th>
                  <th className="py-2.5 px-3">Duration</th>
                  <th className="py-2.5 px-3">Frequency</th>
                  <th className="py-2.5 px-3">Fare</th>
                  <th className="py-2.5 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtered.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="py-3 px-3 font-semibold text-blue-600 dark:text-blue-400">
                      {s.routeNumber}
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-semibold text-slate-800 dark:text-slate-200">
                        {language === 'si' ? `${s.origin.si} ➔ ${s.destination.si}` : `${s.origin.en} ➔ ${s.destination.en}`}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        <span className="font-semibold text-blue-600 dark:text-blue-400">
                          {language === 'si' ? 'අතරමැදි නගර:' : 'Via:'}
                        </span>{' '}
                        {s.stops.slice(1, -1).map((st) => `${language === 'si' ? st.citySi : st.cityEn} (${st.time})`).join(' · ')}
                      </div>
                    </td>
                    <td className="py-3 px-3 font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      {s.departureTime} – {s.arrivalTime}
                    </td>
                    <td className="py-3 px-3 font-mono tabular-nums text-slate-600 dark:text-slate-400">
                      {s.duration}
                    </td>
                    <td className="py-3 px-3 text-slate-600 dark:text-slate-400">
                      {language === 'si' ? s.frequencySi : s.frequencyEn}
                    </td>
                    <td className="py-3 px-3 font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                      LKR {s.price.toLocaleString()}
                    </td>
                    <td className="py-3 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onSelectService(s);
                        }}
                        className="px-2.5 py-1 text-xs font-semibold rounded bg-blue-600 text-white hover:bg-blue-700 transition-colors whitespace-nowrap"
                      >
                        {t.selectSeats}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 dark:bg-slate-800/60 border-t border-slate-200 dark:border-slate-800 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 transition-colors"
          >
            {t.close}
          </button>
        </div>
      </div>
    </div>
  );
};
