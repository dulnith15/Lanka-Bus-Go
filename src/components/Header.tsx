import React from 'react';
import {
  Moon,
  Sun,
  Globe,
  QrCode,
  ShieldCheck,
  Lock,
  LogOut,
  UserCheck,
  LogIn,
  Home
} from 'lucide-react';
import { Language } from '../types/bus';
import { LankaBusLogo } from './LankaBusLogo';
import { MobileTabId } from './BottomNavBar';
import { useUserAuth } from '../contexts/UserAuthContext';

export type AppNavView = MobileTabId | 'admin';

interface HeaderProps {
  language: Language;
  activeView: AppNavView;
  isAdminAuthenticated: boolean;
  onSelectView: (view: AppNavView) => void;
  onAdminLogout: () => void;
  onToggleLanguage: () => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onOpenShareModal: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  language,
  activeView,
  isAdminAuthenticated,
  onSelectView,
  onAdminLogout,
  onToggleLanguage,
  darkMode,
  onToggleDarkMode,
  onOpenShareModal
}) => {
  const { user, signInWithGoogle, signOutUser } = useUserAuth();
  const navItems: { id: MobileTabId; labelSi: string; labelEn: string }[] = [
    { id: 'home', labelSi: 'මුල් පිටුව', labelEn: 'Home' },
    { id: 'routes', labelSi: 'සියලු මාර්ග', labelEn: 'Routes' },
    { id: 'urban', labelSi: 'COLOMBO URBAN SERVICES', labelEn: 'COLOMBO URBAN SERVICES' },
    { id: 'map', labelSi: 'සිතියම', labelEn: 'Map' },
    { id: 'more', labelSi: 'සැකසුම්', labelEn: 'More' }
  ];

  const isSubScreen = activeView !== 'home';

  return (
    <header className="sticky top-0 z-30 w-full border-b border-white/20 bg-[#042A27]/42 backdrop-blur-md pt-safe text-white transition-colors">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-[56px] lg:h-16 flex items-center justify-between gap-2 sm:gap-6">
        {/* Zone 1: Brand Wordmark + Clear "Back to Main Menu" Button on Sub-Screens */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0 shrink-0">
          <button
            type="button"
            onClick={() => onSelectView('home')}
            className="flex items-center gap-2 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2EE59D] rounded-xl shrink-0 cursor-pointer"
          >
            <LankaBusLogo size="sm" />
            <span className={`text-base sm:text-lg font-extrabold tracking-tight text-white whitespace-nowrap ${isSubScreen ? 'hidden sm:inline' : ''}`}>
              LankaBus <span className="text-[#2EE59D]">Go</span>
            </span>
          </button>

          {isSubScreen && (
            <button
              type="button"
              onClick={() => onSelectView('home')}
              className="min-h-[40px] px-3 sm:px-3.5 rounded-2xl bg-[#0D7A71] hover:bg-[#109186] text-white border border-white/20 text-xs font-extrabold flex items-center gap-1.5 shadow-md active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Home className="w-3.5 h-3.5 text-[#2EE59D] shrink-0" />
              <span>{language === 'si' ? 'මුල් මෙනුවට (Back to Main Menu)' : 'Back to Main Menu'}</span>
            </button>
          )}
        </div>

        {/* Zone 2: Desktop Single-Line Navigation Links */}
        <nav className="hidden lg:flex items-center gap-6 text-sm font-semibold">
          {navItems.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectView(item.id)}
                className={`py-1 whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
                  isActive
                    ? 'border-[#2EE59D] text-[#2EE59D]'
                    : 'border-transparent text-teal-100/75 hover:text-white'
                }`}
              >
                {language === 'si' ? item.labelSi : item.labelEn}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => onSelectView('admin')}
            className={`py-1 whitespace-nowrap shrink-0 border-b-2 flex items-center gap-1.5 transition-colors cursor-pointer ${
              activeView === 'admin'
                ? 'border-[#2EE59D] text-[#2EE59D]'
                : 'border-transparent text-teal-100/75 hover:text-white'
            }`}
          >
            {isAdminAuthenticated ? (
              <ShieldCheck className="w-3.5 h-3.5 text-[#2EE59D]" />
            ) : (
              <Lock className="w-3.5 h-3.5 text-teal-200/60" />
            )}
            <span>{language === 'si' ? 'පරිපාලක' : 'Admin'}</span>
          </button>
        </nav>

        {/* Zone 3: Compact Utility Controls (>=44px touch targets) */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onToggleLanguage}
            title={language === 'si' ? 'Switch to English' : 'සිංහල භාෂාවට මාරුවන්න'}
            className="min-h-[42px] min-w-[42px] px-2.5 rounded-xl text-xs font-bold text-white hover:bg-white/10 flex items-center justify-center gap-1 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Globe className="w-4 h-4 text-[#2EE59D]" />
            <span>{language === 'si' ? 'EN' : 'සිං'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleDarkMode}
            title={darkMode ? 'Light Mode' : 'Dark Mode'}
            aria-label="Toggle theme"
            className="min-h-[42px] min-w-[42px] rounded-xl text-white hover:bg-white/10 flex items-center justify-center transition-colors cursor-pointer"
          >
            {darkMode ? <Sun className="w-4 h-4 text-[#2EE59D]" /> : <Moon className="w-4 h-4 text-teal-100" />}
          </button>

          <button
            type="button"
            onClick={onOpenShareModal}
            title={language === 'si' ? 'QR කේතය / Share' : 'Share App & QR'}
            aria-label="Share App"
            className="min-h-[42px] min-w-[42px] px-2.5 rounded-xl bg-[#2EE59D] hover:bg-[#49EEA8] text-[#042422] text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
          >
            <QrCode className="w-4 h-4" />
            <span className="hidden sm:inline">{language === 'si' ? 'බෙදාගන්න' : 'Share'}</span>
          </button>

          {user ? (
            <button
              type="button"
              onClick={() => void signOutUser()}
              title={
                language === 'si'
                  ? `පිවිස ඇත: ${user.displayName || user.email} (ඉවත්වන්න)`
                  : `Signed in as ${user.displayName || user.email} (Sign out)`
              }
              className="hidden sm:flex min-h-[40px] px-2.5 rounded-xl bg-[#063A35] border border-white/15 hover:border-[#2EE59D]/60 text-white text-xs font-bold items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
            >
              <UserCheck className="w-3.5 h-3.5 text-[#2EE59D]" />
              <span className="max-w-[96px] truncate">
                {user.displayName?.split(' ')[0] || user.email?.split('@')[0] || 'User'}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              title={language === 'si' ? 'Google ගිණුමෙන් පිවිසෙන්න' : 'Sign in with Google'}
              className="hidden sm:flex min-h-[40px] px-2.5 rounded-xl bg-[#063A35] border border-white/15 hover:border-[#2EE59D] text-white text-xs font-bold items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5 text-[#2EE59D]" />
              <span>{language === 'si' ? 'පිවිසෙන්න' : 'Sign In'}</span>
            </button>
          )}

          {isAdminAuthenticated && (
            <button
              type="button"
              onClick={onAdminLogout}
              title={language === 'si' ? 'ඉවත්වන්න' : 'Logout Admin'}
              aria-label="Logout Admin"
              className="hidden lg:flex min-h-[42px] min-w-[42px] px-2.5 rounded-xl text-xs font-bold text-rose-300 hover:bg-rose-500/20 items-center justify-center gap-1 transition-colors whitespace-nowrap cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
