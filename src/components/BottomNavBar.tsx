import React from 'react';
import { Home, Route, Map, Menu, Building2 } from 'lucide-react';
import { Language } from '../types/bus';

export type MobileTabId = 'home' | 'routes' | 'urban' | 'map' | 'more';

interface BottomNavBarProps {
  activeTab: MobileTabId;
  language: Language;
  onSelectTab: (tab: MobileTabId) => void;
}

export const BottomNavBar: React.FC<BottomNavBarProps> = ({
  activeTab,
  language,
  onSelectTab
}) => {
  const tabs: { id: MobileTabId; labelSi: string; labelEn: string; icon: React.FC<{ className?: string }> }[] = [
    { id: 'home', labelSi: 'මුල් පිටුව', labelEn: 'Home', icon: Home },
    { id: 'routes', labelSi: 'මාර්ග', labelEn: 'Routes', icon: Route },
    { id: 'urban', labelSi: 'කොළඹ', labelEn: 'Colombo', icon: Building2 },
    { id: 'map', labelSi: 'සිතියම', labelEn: 'Map', icon: Map },
    { id: 'more', labelSi: 'තවත්', labelEn: 'More', icon: Menu }
  ];

  return (
    <nav
      aria-label="Mobile Primary Navigation"
      className="fixed bottom-0 left-0 right-0 z-40 lg:hidden bg-[#064A44]/55 backdrop-blur-lg rounded-t-3xl border-t border-white/25 pb-safe shadow-[0_-8px_28px_rgba(0,0,0,0.35)]"
    >
      <div className="grid grid-cols-5 h-16 max-w-lg mx-auto px-1">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center min-h-[44px] min-w-[44px] px-1 transition-colors active:scale-95 cursor-pointer ${
                isActive
                  ? 'text-white'
                  : 'text-teal-100/70 hover:text-white'
              }`}
            >
              {/* Crisp top active bar indicator */}
              {isActive && (
                <span className="absolute top-0 w-10 h-1 rounded-b-full bg-[#2EE59D]" />
              )}
              <Icon className={`w-[22px] h-[22px] transition-transform ${isActive ? 'scale-105 stroke-[2.4] text-[#2EE59D]' : 'stroke-[1.9]'}`} />
              <span className={`text-[10.5px] leading-none mt-1 whitespace-nowrap truncate max-w-full ${isActive ? 'font-extrabold text-white' : 'font-medium'}`}>
                {language === 'si' ? tab.labelSi : tab.labelEn}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
