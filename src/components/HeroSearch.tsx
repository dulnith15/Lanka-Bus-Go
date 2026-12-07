import React, { useState, useMemo } from 'react';
import { ArrowUpDown, Search, MapPin, Hash, History, X, Compass, LocateFixed, Building2 } from 'lucide-react';
import { Language } from '../types/bus';
import { translations } from '../data/translations';
import { SRI_LANKA_TOWNS } from '../data/sriLankaTowns';
import { COLOMBO_INSTITUTIONS } from '../data/colomboUrbanDatabase';
import { getAllHomonymAutocompleteEntries } from '../utils/smartLocationVerifier';
import { RecentSearch } from '../utils/storage';
import { AdvertisementRecord } from '../types/advertisement';
import {
  FeatureBackgroundRecord,
  resolveFeatureBackgroundForCategory
} from '../types/featureBackground';
import { AdBanner } from './AdBanner';

interface HeroSearchProps {
  language: Language;
  advertisements?: AdvertisementRecord[];
  featureBackgrounds?: FeatureBackgroundRecord[];
  routeNumberQuery: string;
  origin: string;
  destination: string;
  selectedCategory: string;
  recentSearches: RecentSearch[];
  onRouteNumberChange: (val: string) => void;
  onOriginChange: (val: string) => void;
  onDestinationChange: (val: string) => void;
  onCategoryChange: (val: string) => void;
  onSwapLocations: () => void;
  onSearchSubmit: () => void;
  onQuickRouteSelect: (from: string, to: string) => void;
  onSelectRecentSearch: (search: RecentSearch) => void;
  onClearRecentSearches: () => void;
  onResetFilters: () => void;
  onOpenLocationFinder?: (locationQuery?: string) => void;
  onOpenColomboUrban?: () => void;
}

export const HeroSearch: React.FC<HeroSearchProps> = ({
  language,
  advertisements = [],
  featureBackgrounds = [],
  routeNumberQuery,
  origin,
  destination,
  selectedCategory,
  recentSearches,
  onRouteNumberChange,
  onOriginChange,
  onDestinationChange,
  onCategoryChange,
  onSwapLocations,
  onSearchSubmit,
  onQuickRouteSelect,
  onSelectRecentSearch,
  onClearRecentSearches,
  onResetFilters,
  onOpenLocationFinder,
  onOpenColomboUrban
}) => {
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [originFocused, setOriginFocused] = useState(false);
  const [destFocused, setDestFocused] = useState(false);

  const t = translations[language];

  const featuredRoutes = [
    { from: 'Akuressa', to: 'Colombo', fromSi: 'අකුරැස්ස', toSi: 'කොළඹ' },
    { from: 'Deniyaya', to: 'Colombo', fromSi: 'දෙනියාය', toSi: 'කොළඹ' },
    { from: 'Urubokka', to: 'Colombo', fromSi: 'ඌරුබොක්ක', toSi: 'කොළඹ' },
    { from: 'Kaduruwela', to: 'Matara', fromSi: 'කදුරුවෙල', toSi: 'මාතර' },
    { from: 'Matara', to: 'Colombo', fromSi: 'මාතර', toSi: 'කොළඹ' },
    { from: 'Tangalle', to: 'Jaffna', fromSi: 'තංගල්ල', toSi: 'යාපනය' }
  ];

  interface SuggestionEntry {
    nameEn: string;
    nameSi: string;
    valueEn: string;
    valueSi: string;
    keywords?: string;
    badge?: string;
  }

  const allTowns = useMemo<SuggestionEntry[]>(() => {
    const list = Object.values(SRI_LANKA_TOWNS).map((t) => ({
      nameEn: t.nameEn,
      nameSi: t.nameSi,
      valueEn: t.nameEn,
      valueSi: t.nameSi,
      badge: t.district
    }));
    const extraTowns: SuggestionEntry[] = [
      { nameEn: 'Akuressa', nameSi: 'අකුරැස්ස', valueEn: 'Akuressa', valueSi: 'අකුරැස්ස' },
      { nameEn: 'Deniyaya', nameSi: 'දෙනියාය', valueEn: 'Deniyaya', valueSi: 'දෙනියාය' },
      { nameEn: 'Kurulubedda', nameSi: 'කුරුළුබැද්ද', valueEn: 'Kurulubedda', valueSi: 'කුරුළුබැද්ද' },
      { nameEn: 'Kamburupitiya', nameSi: 'කඹුරුපිටිය', valueEn: 'Kamburupitiya', valueSi: 'කඹුරුපිටිය' },
      { nameEn: 'Pasikudah', nameSi: 'පාසිකුඩා', valueEn: 'Pasikudah', valueSi: 'පාසිකුඩා' },
      { nameEn: 'Pelmadulla', nameSi: 'පැල්මඩුල්ල', valueEn: 'Pelmadulla', valueSi: 'පැල්මඩුල්ල' },
      { nameEn: 'Kahatagasdigiliya', nameSi: 'කහටගස්දිගිලිය', valueEn: 'Kahatagasdigiliya', valueSi: 'කහටගස්දිගිලිය' },
      { nameEn: 'Makumbura', nameSi: 'මාකුඹුර', valueEn: 'Makumbura', valueSi: 'මාකුඹුර' }
    ];

    const combined: SuggestionEntry[] = [...list];
    for (const extra of extraTowns) {
      if (!combined.some((town) => town.nameEn.toLowerCase() === extra.nameEn.toLowerCase())) {
        combined.push(extra);
      }
    }

    // Add Sri Lankan duplicate/homonym entries so users see exact district distinction
    for (const h of getAllHomonymAutocompleteEntries()) {
      combined.push({
        nameEn: h.nameEn,
        nameSi: h.nameSi,
        valueEn: `${h.queryValueEn} ${h.district}`,
        valueSi: `${h.queryValueSi.split('(')[0].trim()} ${h.district}`,
        keywords: `${h.queryValueEn} ${h.queryValueSi} ${h.district} ${h.province}`,
        badge: h.district
      });
    }

    // Add all 170 Colombo Urban Institutions
    for (const inst of Object.values(COLOMBO_INSTITUTIONS)) {
      combined.push({
        nameEn: inst.nameEn,
        nameSi: inst.nameSi,
        valueEn: inst.nameEn,
        valueSi: inst.nameEn,
        keywords: `${inst.nameEn} ${inst.nameSi} ${inst.areaEn} ${inst.areaSi} ${(inst.keywords || []).join(' ')}`,
        badge: 'Colombo Urban'
      });
    }

    return combined;
  }, []);

  const filterSuggestions = (query: string) => {
    const q = query.trim();
    if (!q) return [];
    const qNorm = q.toLowerCase().replace(/[\s-]+/g, '');
    const qTokens = q
      .toLowerCase()
      .split(/\s+/)
      .filter((tok) => tok.length >= 2);

    return allTowns
      .filter((town) => {
        const enNorm = town.nameEn.toLowerCase().replace(/[\s-]+/g, '');
        const siNorm = town.nameSi.replace(/[\s-]+/g, '');
        const hay = `${town.nameEn} ${town.nameSi} ${town.keywords || ''}`.toLowerCase();
        if (enNorm.includes(qNorm) || siNorm.includes(qNorm) || town.nameSi.includes(q)) {
          return true;
        }
        return qTokens.length >= 2 && qTokens.every((tok) => hay.includes(tok));
      })
      .sort((a, b) => {
        const aStarts = a.nameEn.toLowerCase().startsWith(q.toLowerCase()) || a.nameSi.startsWith(q) ? 0 : 1;
        const bStarts = b.nameEn.toLowerCase().startsWith(q.toLowerCase()) || b.nameSi.startsWith(q) ? 0 : 1;
        return aStarts - bStarts;
      })
      .slice(0, 7);
  };

  const activeCategoryBg = useMemo(
    () =>
      selectedCategory !== 'ALL'
        ? resolveFeatureBackgroundForCategory(selectedCategory, featureBackgrounds)
        : null,
    [selectedCategory, featureBackgrounds]
  );

  const originSuggestions = useMemo(() => filterSuggestions(origin), [origin, allTowns]);
  const destSuggestions = useMemo(() => filterSuggestions(destination), [destination, allTowns]);

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setOriginFocused(false);
    setDestFocused(false);
    onSearchSubmit();
  };

  return (
    <div className="relative overflow-hidden pt-5 sm:pt-8 pb-5">
      {/* Dynamic Homepage Advertisement Display Area (Exact Existing Banner Position) */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
        <AdBanner advertisements={advertisements} language={language} />

        {/* Transparent Frosted Glass Journey Search Card */}
        <div className="relative overflow-hidden bg-[#042A27]/38 backdrop-blur-md rounded-3xl p-4 sm:p-6 shadow-2xl border border-white/25 text-white">
          {activeCategoryBg && (
            <div className="absolute inset-0 z-0 pointer-events-none select-none overflow-hidden">
              <picture>
                {activeCategoryBg.mobileImageUrl && (
                  <source
                    media="(max-width: 639px)"
                    srcSet={activeCategoryBg.mobileImageUrl}
                  />
                )}
                <img
                  src={activeCategoryBg.imageUrl}
                  alt=""
                  className="w-full h-full object-cover opacity-35"
                />
              </picture>
              <div className="absolute inset-0 bg-gradient-to-br from-[#042A27]/85 via-[#042A27]/80 to-[#031F1D]/90" />
            </div>
          )}

          <div className="relative z-10">
          <form onSubmit={handleFormSubmit}>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-end relative">
              {/* Origin Input */}
              <div className="lg:col-span-5 relative min-w-0">
                <label className="block text-xs font-bold text-teal-100/90 mb-1.5 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#2EE59D]" />
                  <span>{language === 'si' ? 'ආරම්භක ස්ථානය (From)' : 'Starting Location (From)'}</span>
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={origin}
                    onChange={(e) => onOriginChange(e.target.value)}
                    onFocus={() => setOriginFocused(true)}
                    onBlur={() => setTimeout(() => setOriginFocused(false), 200)}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') setOriginFocused(false);
                    }}
                    placeholder={language === 'si' ? 'උදා: Akuressa, අකුරැස්ස, Matara' : 'e.g., Akuressa, Matara, Colombo'}
                    className="w-full h-12 pl-4 pr-10 text-sm font-semibold bg-[#031F1D]/45 border border-white/22 rounded-2xl focus:ring-2 focus:ring-[#2EE59D] focus:border-[#2EE59D] outline-none text-white placeholder:text-teal-100/55 transition-all"
                  />
                  {origin && (
                    <button
                      type="button"
                      onClick={() => onOriginChange('')}
                      aria-label="Clear origin"
                      className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] flex items-center justify-center text-teal-200/65 hover:text-[#2EE59D]"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {originFocused && originSuggestions.length > 0 && (
                  <div className="absolute left-0 right-0 top-full mt-1.5 z-30 bg-[#042A27]/95 backdrop-blur-xl rounded-2xl shadow-2xl border border-white/22 overflow-hidden divide-y divide-white/10 max-h-72 overflow-y-auto">
                    {originSuggestions.map((s, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          onOriginChange(language === 'si' ? s.valueSi : s.valueEn);
                          setOriginFocused(false);
                        }}
                        className="w-full text-left px-4 py-2.5 min-h-[44px] text-xs hover:bg-white/10 flex items-center justify-between gap-2 transition-colors"
                      >
                        <span className="font-bold text-white truncate">
                          {language === 'si' ? `${s.nameSi} (${s.nameEn})` : `${s.nameEn} (${s.nameSi})`}
                        </span>
                        <span className="flex items-center gap-1.5 shrink-0">
                          {s.badge && (
                            <span className="px-1.5 py-0.5 rounded bg-[#2EE59D]/15 text-[#2EE59D] text-[10px] font-bold">
                              {s.badge}
                            </span>
                          )}
                          <Compass className="w-3.5 h-3.5 text-[#2EE59D]" />
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Tactile Circular Swap Button */}
              <div className="lg:col-span-1 flex justify-end lg:justify-center -my-1.5 lg:my-0 lg:pb-0.5 z-10 pr-2 lg:pr-0">
                <button
                  type="button"
                  onClick={onSwapLocations}
                  title={t.swapLocations}
                  aria-label="Swap locations"
                  className="w-11 h-11 rounded-full border border-white/20 bg-[#0D7A71] text-white hover:bg-[#109186] flex items-center justify-center transition-transform active:rotate-180 shadow-lg cursor-pointer"
                >
                  <ArrowUpDown className="w-4 h-4 text-[#2EE59D]" />
                </button>
              </div>

              {/* Destination Input */}
              <div className="lg:col-span-4 relative min-w-0">
                <label className="block text-xs font-bold text-teal-100/90 mb-1.5 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-rose-400" />
                  <span>{language === 'si' ? 'ගමනාන්තය (To)' : 'Destination (To)'}</span>
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={destination}
                    onChange={(e) => onDestinationChange(e.target.value)}
                    onFocus={() => setDestFocused(true)}
                    onBlur={() => setTimeout(() => setDestFocused(false), 200)}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') setDestFocused(false);
                    }}
                    placeholder={language === 'si' ? 'උදා: Colombo, කොළඹ, Jaffna' : 'e.g., Colombo, Jaffna, Kandy'}
                    className="w-full h-12 pl-4 pr-10 text-sm font-semibold bg-[#031F1D]/45 border border-white/22 rounded-2xl focus:ring-2 focus:ring-[#2EE59D] focus:border-[#2EE59D] outline-none text-white placeholder:text-teal-100/55 transition-all"
                  />
                  {destination && (
                    <button
                      type="button"
                      onClick={() => onDestinationChange('')}
                      aria-label="Clear destination"
                      className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] flex items-center justify-center text-teal-200/65 hover:text-[#2EE59D]"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {destFocused && destSuggestions.length > 0 && (
                  <div className="absolute left-0 right-0 top-full mt-1.5 z-30 bg-[#042A27]/95 backdrop-blur-xl rounded-2xl shadow-2xl border border-white/22 overflow-hidden divide-y divide-white/10 max-h-72 overflow-y-auto">
                    {destSuggestions.map((s, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          onDestinationChange(language === 'si' ? s.valueSi : s.valueEn);
                          setDestFocused(false);
                        }}
                        className="w-full text-left px-4 py-2.5 min-h-[44px] text-xs hover:bg-white/10 flex items-center justify-between gap-2 transition-colors"
                      >
                        <span className="font-bold text-white truncate">
                          {language === 'si' ? `${s.nameSi} (${s.nameEn})` : `${s.nameEn} (${s.nameSi})`}
                        </span>
                        <span className="flex items-center gap-1.5 shrink-0">
                          {s.badge && (
                            <span className="px-1.5 py-0.5 rounded bg-[#2EE59D]/15 text-[#2EE59D] text-[10px] font-bold">
                              {s.badge}
                            </span>
                          )}
                          <Compass className="w-3.5 h-3.5 text-[#2EE59D]" />
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Primary Search Button */}
              <div className="lg:col-span-2 pt-1 lg:pt-0 min-w-0">
                <button
                  type="submit"
                  className="w-full min-h-[48px] h-12 rounded-2xl bg-[#2EE59D] hover:bg-[#49EEA8] text-[#042422] font-extrabold text-sm flex items-center justify-center gap-2 shadow-lg shadow-black/25 active:scale-[0.98] transition-all cursor-pointer"
                >
                  <Search className="w-4 h-4" />
                  <span>{language === 'si' ? 'බස් සොයන්න' : 'Search Buses'}</span>
                </button>
              </div>
            </div>

            {/* Filter & Class Bar */}
            <div className="mt-4 pt-3 border-t border-white/12 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-3 flex-wrap">
                <button
                  type="button"
                  onClick={() => setShowAdvanced(!showAdvanced)}
                  className="min-h-[36px] text-teal-100/85 hover:text-[#2EE59D] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Hash className="w-3.5 h-3.5 text-[#2EE59D]" />
                  <span>
                    {showAdvanced
                      ? language === 'si'
                        ? 'මාර්ග අංක පෙරහන සඟවන්න'
                        : 'Hide Route Filter'
                      : language === 'si'
                      ? 'මාර්ග අංකය අනුව සොයන්න'
                      : 'Filter by Route No.'}
                  </span>
                </button>

                {(origin || destination || routeNumberQuery || selectedCategory !== 'ALL') && (
                  <button
                    type="button"
                    onClick={onResetFilters}
                    className="min-h-[36px] text-rose-300 hover:text-rose-200 font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>{language === 'si' ? 'පෙරහන් ඉවත් කරන්න' : 'Reset'}</span>
                  </button>
                )}
              </div>

              {/* Segmented Class Filter Controls */}
              <div className="flex items-center gap-1 p-1 bg-[#031F1D]/45 border border-white/18 rounded-xl overflow-x-auto max-w-full">
                {[
                  { id: 'ALL', labelEn: 'All', labelSi: 'සියලුම' },
                  { id: 'Normal Fare', labelEn: 'Normal', labelSi: 'සාමාන්‍ය' },
                  { id: 'Semi-Luxury', labelEn: 'Semi-Lux', labelSi: 'අර්ධ සුඛෝපභෝගී' },
                  { id: 'Luxury A/C', labelEn: 'A/C', labelSi: 'වායුසමනය' },
                  { id: 'Super Luxury', labelEn: 'Super Lux', labelSi: 'අධි සුඛෝපභෝගී' }
                ].map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => onCategoryChange(cat.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 min-h-[34px] cursor-pointer ${
                      selectedCategory === cat.id
                        ? 'bg-[#2EE59D] text-[#042422] shadow-xs'
                        : 'text-teal-100/85 hover:text-white'
                    }`}
                  >
                    {language === 'si' ? cat.labelSi : cat.labelEn}
                  </button>
                ))}
              </div>
            </div>

            {showAdvanced && (
              <div className="mt-3 pt-3 border-t border-white/15 grid grid-cols-1 sm:grid-cols-2 gap-3 animate-screen-enter">
                <div>
                  <label className="block text-xs font-bold text-teal-100 mb-1 flex items-center gap-1">
                    <Hash className="w-3.5 h-3.5 text-[#2EE59D]" />
                    <span>{language === 'si' ? 'නිශ්චිත මාර්ග අංකය (Route No.)' : 'Specific Route Number'}</span>
                  </label>
                  <input
                    type="text"
                    value={routeNumberQuery}
                    onChange={(e) => onRouteNumberChange(e.target.value)}
                    placeholder="60, 03, 122, 48/02, 32/87..."
                    className="w-full h-11 px-3.5 text-sm font-mono font-bold bg-[#031F1D]/45 border border-white/22 rounded-xl focus:ring-2 focus:ring-[#2EE59D] outline-none text-white placeholder:text-teal-100/50"
                  />
                </div>
              </div>
            )}
          </form>

          {/* Recent Searches Row */}
          {recentSearches && recentSearches.length > 0 && (
            <div className="mt-4 pt-3 border-t border-white/15 flex items-center gap-2 overflow-x-auto pb-1 text-xs">
              <span className="font-semibold text-teal-100/80 flex items-center gap-1 shrink-0">
                <History className="w-3.5 h-3.5" />
                <span>{language === 'si' ? 'මෑත:' : 'Recent:'}</span>
              </span>
              {recentSearches.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onSelectRecentSearch(s)}
                  className="px-3 py-1.5 rounded-xl bg-[#031F1D]/42 border border-white/18 text-white hover:border-[#2EE59D]/60 hover:text-[#2EE59D] text-xs font-medium transition-colors whitespace-nowrap shrink-0 min-h-[34px] cursor-pointer"
                >
                  {s.from} ➔ {s.to}
                </button>
              ))}
              <button
                type="button"
                onClick={onClearRecentSearches}
                className="text-xs text-teal-100/75 hover:text-white underline ml-1 shrink-0 px-1 cursor-pointer"
              >
                {language === 'si' ? 'මකන්න' : 'Clear'}
              </button>
            </div>
          )}

          {/* Quick Popular Corridors */}
          <div className="mt-3 pt-3 border-t border-white/15 flex items-center gap-2 overflow-x-auto pb-1 text-xs">
            <span className="font-semibold text-teal-100/80 shrink-0">
              {language === 'si' ? 'ජනප්‍රිය:' : 'Popular:'}
            </span>
            {featuredRoutes.map((item, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => onQuickRouteSelect(item.from, item.to)}
                className="px-3 py-1.5 rounded-xl bg-[#031F1D]/42 border border-white/18 hover:border-[#2EE59D]/60 text-white hover:text-[#2EE59D] transition-colors font-medium whitespace-nowrap shrink-0 min-h-[34px] cursor-pointer"
              >
                {language === 'si' ? `${item.fromSi} ➔ ${item.toSi}` : `${item.from} ➔ ${item.to}`}
              </button>
            ))}
          </div>

          {/* Location Discovery Quick Launcher */}
          {onOpenLocationFinder && (
            <div className="mt-3 pt-3 border-t border-white/15 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 text-teal-50/90">
                <LocateFixed className="w-4 h-4 text-[#2EE59D] shrink-0" />
                <span>
                  {language === 'si'
                    ? 'ඔබ සිටින ස්ථානය හෝ ගමක් අසල නවත්වන සියලු බස් සොයාගන්න (උදා: කුමාරකන්ද)'
                    : 'Find all buses stopping near any village, town, or bus stop (e.g. Kumarakanda)'}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onOpenLocationFinder(origin.trim() || 'Kumarakanda')}
                  className="min-h-[40px] px-4 rounded-xl bg-[#0D7A71]/80 hover:bg-[#109186]/90 backdrop-blur-sm text-white border border-white/25 font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <LocateFixed className="w-3.5 h-3.5 text-[#2EE59D]" />
                  <span>{language === 'si' ? 'ස්ථාන සහ නැවතුම් බස් සොයන්න' : 'Location & Stop Bus Finder'}</span>
                </button>
              </div>
            </div>
          )}

          {/* Dedicated COLOMBO URBAN SERVICES Feature Launcher */}
          {onOpenColomboUrban && (
            <div className="mt-3 pt-3 border-t border-white/15 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
              <div className="flex items-center gap-2 text-teal-50/95">
                <Building2 className="w-4 h-4 text-[#2EE59D] shrink-0" />
                <span>
                  {language === 'si'
                    ? 'කොළඹ නාගරික බස් මාර්ග 26 සහ පාසල්, රෝහල්, රජයේ ආයතන Google Maps මත බලන්න'
                    : 'Explore 26 Colombo urban routes, schools, hospitals & public institutions on Google Maps'}
                </span>
              </div>
              <button
                type="button"
                onClick={onOpenColomboUrban}
                className="min-h-[42px] px-4 rounded-xl bg-[#2EE59D] hover:bg-[#49EEA8] text-[#042422] font-extrabold flex items-center justify-center gap-1.5 shadow-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Building2 className="w-4 h-4 shrink-0" />
                <span>COLOMBO URBAN SERVICES</span>
              </button>
            </div>
          )}
          </div>
        </div>
      </div>
    </div>
  );
};
