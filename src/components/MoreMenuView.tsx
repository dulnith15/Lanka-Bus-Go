import React from 'react';
import {
  ShieldCheck,
  Lock,
  LogOut,
  Globe,
  Moon,
  Sun,
  Database,
  QrCode,
  Phone,
  ChevronRight,
  RotateCcw,
  UserCheck,
  LogIn,
  Building2
} from 'lucide-react';
import { Language } from '../types/bus';
import { LankaBusLogo } from './LankaBusLogo';
import { useUserAuth } from '../contexts/UserAuthContext';

interface MoreMenuViewProps {
  language: Language;
  darkMode: boolean;
  isAdminAuthenticated: boolean;
  totalRoutes: number;
  totalStops: number;
  onToggleLanguage: () => void;
  onToggleDarkMode: () => void;
  onOpenAdmin: () => void;
  onAdminLogout: () => void;
  onOpenSupabaseSync: () => void;
  onOpenShareModal: () => void;
  onReplayWelcome: () => void;
  onOpenColomboUrban: () => void;
}

export const MoreMenuView: React.FC<MoreMenuViewProps> = ({
  language,
  darkMode,
  isAdminAuthenticated,
  totalRoutes,
  totalStops,
  onToggleLanguage,
  onToggleDarkMode,
  onOpenAdmin,
  onAdminLogout,
  onOpenSupabaseSync,
  onOpenShareModal,
  onReplayWelcome,
  onOpenColomboUrban
}) => {
  const { user, signInWithGoogle, signOutUser, authError } = useUserAuth();

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-5 sm:py-8 space-y-6 animate-screen-enter text-white">
      {/* App Identity Card */}
      <div className="bg-[#042A27]/38 backdrop-blur-md rounded-3xl p-5 border border-white/22 flex items-center justify-between gap-4 shadow-xl">
        <div className="flex items-center gap-3.5">
          <LankaBusLogo size="md" />
          <div>
            <h1 className="text-lg font-extrabold text-white tracking-tight">
              LankaBus Go
            </h1>
            <p className="text-xs text-teal-100/80">
              Your Journey. Our Information.
            </p>
            <p className="text-xs text-[#2EE59D] font-mono tabular-nums mt-0.5 font-semibold">
              {totalRoutes} {language === 'si' ? 'මාර්ග' : 'Routes'} · {totalStops} {language === 'si' ? 'නැවතුම්' : 'Stops'}
            </p>
          </div>
        </div>
      </div>

      {/* Colombo Urban Services Quick Access */}
      <section className="space-y-2">
        <h2 className="text-xs font-bold text-teal-100/90 px-1 drop-shadow-sm">
          {language === 'si' ? 'විශේෂ කොළඹ නාගරික සේවාව' : 'Special Urban Explorer'}
        </h2>
        <div className="bg-[#042A27]/38 backdrop-blur-md rounded-3xl border border-[#2EE59D]/40 overflow-hidden shadow-xl">
          <button
            type="button"
            onClick={onOpenColomboUrban}
            className="w-full px-4 py-3.5 min-h-[60px] flex items-center justify-between gap-3 text-left hover:bg-white/5 transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3.5">
              <div className="w-9 h-9 rounded-full bg-[#2EE59D] text-[#042422] flex items-center justify-center shrink-0">
                <Building2 className="w-4 h-4" />
              </div>
              <div>
                <div className="text-sm font-extrabold text-white">
                  COLOMBO URBAN SERVICES
                </div>
                <div className="text-xs text-teal-100/75">
                  {language === 'si'
                    ? 'කොළඹ නාගරික මාර්ග 26 සහ පාසල්, රෝහල්, රජයේ ආයතන සිතියම'
                    : '26 Colombo routes with schools, hospitals & landmarks on Google Maps'}
                </div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-[#2EE59D] shrink-0" />
          </button>
        </div>
      </section>

      {/* Passenger Google Account */}
      <section className="space-y-2">
        <h2 className="text-xs font-bold text-teal-100/90 px-1 drop-shadow-sm">
          {language === 'si' ? 'මගී ගිණුම (Passenger Account)' : 'Passenger Account'}
        </h2>
        <div className="bg-[#042A27]/38 backdrop-blur-md rounded-3xl border border-white/22 overflow-hidden shadow-xl">
          {user ? (
            <div className="px-4 py-3.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-9 h-9 rounded-full bg-[#2EE59D]/15 border border-[#2EE59D]/40 text-[#2EE59D] flex items-center justify-center shrink-0">
                  <UserCheck className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-white truncate">
                    {user.displayName || user.email}
                  </div>
                  <div className="text-xs text-teal-100/75 truncate">
                    {user.email}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void signOutUser()}
                className="px-3 py-1.5 rounded-xl bg-rose-500/20 border border-rose-400/35 text-rose-200 text-xs font-bold shrink-0 cursor-pointer"
              >
                {language === 'si' ? 'ඉවත්වන්න' : 'Sign Out'}
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="w-full px-4 py-3.5 min-h-[60px] flex items-center justify-between gap-3 text-left hover:bg-white/5 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3.5">
                <div className="w-9 h-9 rounded-full bg-[#0D7A71] text-[#2EE59D] flex items-center justify-center shrink-0">
                  <LogIn className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-sm font-bold text-white">
                    {language === 'si' ? 'Google ගිණුමෙන් පිවිසෙන්න' : 'Sign In with Google'}
                  </div>
                  <div className="text-xs text-teal-100/75">
                    {language === 'si'
                      ? 'ඔබගේ මගී පැතිකඩ සුරකින්න'
                      : 'Register your verified LankaBus Go passenger profile'}
                  </div>
                </div>
              </div>
              <span className="text-xs font-extrabold text-[#2EE59D] shrink-0">
                {language === 'si' ? 'පිවිසෙන්න' : 'Continue'}
              </span>
            </button>
          )}
          {authError && (
            <div className="px-4 py-2 bg-rose-950/50 border-t border-rose-400/30 text-[11px] text-rose-200">
              {authError}
            </div>
          )}
        </div>
      </section>

      {/* Preferences Section */}
      <section className="space-y-2">
        <h2 className="text-xs font-bold text-teal-100/90 px-1 drop-shadow-sm">
          {language === 'si' ? 'යෙදුම් සැකසුම්' : 'App Preferences'}
        </h2>
        <div className="bg-[#042A27]/38 backdrop-blur-md rounded-3xl border border-white/22 divide-y divide-white/10 overflow-hidden shadow-xl">
          {/* Language Switch */}
          <button
            type="button"
            onClick={onToggleLanguage}
            className="w-full px-4 py-3.5 min-h-[60px] flex items-center justify-between gap-3 text-left hover:bg-white/5 transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3.5">
              <div className="w-9 h-9 rounded-full bg-[#0D7A71] text-[#2EE59D] flex items-center justify-center shrink-0">
                <Globe className="w-4 h-4" />
              </div>
              <div>
                <div className="text-sm font-bold text-white">
                  {language === 'si' ? 'භාෂාව (Language)' : 'Language Preference'}
                </div>
                <div className="text-xs text-teal-100/75">
                  {language === 'si' ? 'දැනට: සිංහල (Switch to English)' : 'Current: English (සිංහලට මාරුවන්න)'}
                </div>
              </div>
            </div>
            <span className="text-xs font-bold text-[#2EE59D] shrink-0">
              {language === 'si' ? 'EN' : 'සිං'}
            </span>
          </button>

          {/* Dark / Light Mode */}
          <button
            type="button"
            onClick={onToggleDarkMode}
            className="w-full px-4 py-3.5 min-h-[60px] flex items-center justify-between gap-3 text-left hover:bg-white/5 transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3.5">
              <div className="w-9 h-9 rounded-full bg-[#0D7A71] text-[#2EE59D] flex items-center justify-center shrink-0">
                {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </div>
              <div>
                <div className="text-sm font-bold text-white">
                  {language === 'si' ? 'තේමාව (Appearance)' : 'Theme Appearance'}
                </div>
                <div className="text-xs text-teal-100/75">
                  {darkMode
                    ? language === 'si'
                      ? 'අඳුරු තේමාව සක්‍රීයයි'
                      : 'Deep Atmospheric Mode Active'
                    : language === 'si'
                    ? 'ආලෝක තේමාව සක්‍රීයයි'
                    : 'Daylight Glass Mode Active'}
                </div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-teal-200/60 shrink-0" />
          </button>

          {/* Replay Welcome Screen */}
          <button
            type="button"
            onClick={onReplayWelcome}
            className="w-full px-4 py-3.5 min-h-[60px] flex items-center justify-between gap-3 text-left hover:bg-white/5 transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3.5">
              <div className="w-9 h-9 rounded-full bg-[#03211F] text-teal-100 border border-white/15 flex items-center justify-center shrink-0">
                <RotateCcw className="w-4 h-4" />
              </div>
              <div>
                <div className="text-sm font-bold text-white">
                  {language === 'si' ? 'පිළිගැනීමේ තිරය නරඹන්න' : 'View Welcome Guide'}
                </div>
                <div className="text-xs text-teal-100/75">
                  {language === 'si' ? 'LankaBus Go හඳුන්වාදීමේ තිරය යළි බලන්න' : 'Revisit the LankaBus Go welcome screen'}
                </div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-teal-200/60 shrink-0" />
          </button>
        </div>
      </section>

      {/* Administration & Share Section */}
      <section className="space-y-2">
        <h2 className="text-xs font-bold text-teal-100/90 px-1 drop-shadow-sm">
          {language === 'si' ? 'බෙදාගැනීම සහ පරිපාලනය' : 'Sharing & Administration'}
        </h2>
        <div className="bg-[#042A27]/38 backdrop-blur-md rounded-3xl border border-white/22 divide-y divide-white/10 overflow-hidden shadow-xl">
          {/* Share & QR Code */}
          <button
            type="button"
            onClick={onOpenShareModal}
            className="w-full px-4 py-3.5 min-h-[60px] flex items-center justify-between gap-3 text-left hover:bg-white/5 transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3.5">
              <div className="w-9 h-9 rounded-full bg-[#0D7A71] text-[#2EE59D] flex items-center justify-center shrink-0">
                <QrCode className="w-4 h-4" />
              </div>
              <div>
                <div className="text-sm font-bold text-white">
                  {language === 'si' ? 'යෙදුම බෙදාගන්න (QR / Link)' : 'Share LankaBus Go'}
                </div>
                <div className="text-xs text-teal-100/75">
                  {language === 'si' ? 'මිතුරන් සමඟ QR කේතය බෙදාගන්න' : 'Scan QR code or copy direct mobile link'}
                </div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-teal-200/60 shrink-0" />
          </button>

          {/* Admin Dashboard / Login */}
          <button
            type="button"
            onClick={onOpenAdmin}
            className="w-full px-4 py-3.5 min-h-[60px] flex items-center justify-between gap-3 text-left hover:bg-white/5 transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3.5">
              <div
                className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 border ${
                  isAdminAuthenticated
                    ? 'bg-[#2EE59D]/15 border-[#2EE59D]/40 text-[#2EE59D]'
                    : 'bg-[#03211F] border-white/15 text-teal-100'
                }`}
              >
                {isAdminAuthenticated ? <ShieldCheck className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
              </div>
              <div>
                <div className="text-sm font-bold text-white">
                  {language === 'si'
                    ? isAdminAuthenticated
                      ? 'පරිපාලන පුවරුව (Admin Dashboard)'
                      : 'පරිපාලක පිවිසුම (Admin Login)'
                    : isAdminAuthenticated
                    ? 'Admin Dashboard (Signed In)'
                    : 'Admin Portal Login'}
                </div>
                <div className="text-xs text-teal-100/75">
                  {language === 'si'
                    ? 'බස් මාර්ග, කාලසටහන් සහ ගාස්තු කළමනාකරණය කරන්න'
                    : 'Add, edit, or update bus routes, timetables & stops'}
                </div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-teal-200/60 shrink-0" />
          </button>

          {/* Admin-only SQL Sync & Export */}
          {isAdminAuthenticated && (
            <button
              type="button"
              onClick={onOpenSupabaseSync}
              className="w-full px-4 py-3.5 min-h-[60px] flex items-center justify-between gap-3 text-left hover:bg-white/5 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3.5">
                <div className="w-9 h-9 rounded-full bg-[#0D7A71] text-[#2EE59D] flex items-center justify-center shrink-0">
                  <Database className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-sm font-bold text-white">
                    {language === 'si' ? 'දත්ත සමුදා අපනයනය (Sync & Backup)' : 'Database Sync & Backup'}
                  </div>
                  <div className="text-xs text-teal-100/75">
                    {language === 'si' ? 'JSON / SQL දත්ත ගොනු ලබාගන්න හෝ සුරකින්න' : 'Export JSON backup or sync database'}
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-teal-200/60 shrink-0" />
            </button>
          )}

          {isAdminAuthenticated && (
            <button
              type="button"
              onClick={onAdminLogout}
              className="w-full px-4 py-3.5 min-h-[56px] flex items-center justify-between gap-3 text-left hover:bg-rose-500/15 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3.5">
                <div className="w-9 h-9 rounded-full bg-rose-500/20 text-rose-300 flex items-center justify-center shrink-0">
                  <LogOut className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-sm font-bold text-rose-300">
                    {language === 'si' ? 'පරිපාලකගෙන් ඉවත්වන්න' : 'Logout of Admin Session'}
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-rose-300 shrink-0" />
            </button>
          )}
        </div>
      </section>

      {/* Official Hotlines */}
      <section className="space-y-2">
        <h2 className="text-xs font-bold text-teal-100/90 px-1 drop-shadow-sm">
          {language === 'si' ? 'නිල ප්‍රවාහන දුරකථන අංක' : 'Official Transport Hotlines'}
        </h2>
        <div className="bg-[#042A27]/38 backdrop-blur-md rounded-3xl border border-white/22 divide-y divide-white/10 overflow-hidden shadow-xl">
          {[
            { nameSi: 'ශ්‍රී ලංකා ගමනාගමන මණ්ඩලය (SLTB)', nameEn: 'Sri Lanka Transport Board (SLTB)', phone: '0112581120', display: '011 258 1120' },
            { nameSi: 'දක්ෂිණ අධිවේගී මාර්ග හදිසි ඇමතුම්', nameEn: 'Expressway Emergency Hotline', phone: '1969' }
          ].map((item) => (
            <a
              key={item.phone}
              href={`tel:${item.phone}`}
              className="w-full px-4 py-3.5 min-h-[56px] flex items-center justify-between gap-3 hover:bg-white/5 transition-colors"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-[#0D7A71] text-[#2EE59D] flex items-center justify-center shrink-0">
                  <Phone className="w-4 h-4" />
                </div>
                <span className="text-xs sm:text-sm font-semibold text-white">
                  {language === 'si' ? item.nameSi : item.nameEn}
                </span>
              </div>
              <span className="font-mono font-bold text-sm text-[#2EE59D] tabular-nums shrink-0">
                {item.display || item.phone}
              </span>
            </a>
          ))}
        </div>
      </section>
    </div>
  );
};
