import React, { useState } from 'react';
import { ArrowRight, Route, Clock, Map, Globe, LogIn, UserCheck, LogOut } from 'lucide-react';
import { LankaBusLogo } from './LankaBusLogo';
import { Language } from '../types/bus';
import { useUserAuth } from '../contexts/UserAuthContext';

interface WelcomeScreenProps {
  language: Language;
  onToggleLanguage: () => void;
  onGetStarted: () => void;
}

export const WelcomeScreen: React.FC<WelcomeScreenProps> = ({
  language,
  onToggleLanguage,
  onGetStarted
}) => {
  const [imageError, setImageError] = useState(false);
  const { user, signInWithGoogle, signOutUser, authError } = useUserAuth();

  return (
    <div className="relative min-h-[100dvh] w-full bg-[#042422] text-white flex flex-col animate-screen-enter overflow-hidden">
      {/* Full-Screen Uploaded Bus Photograph (Exact Reference, Clearly Visible & Undistorted) */}
      {!imageError && (
        <img
          src="/assets/aistudio/IMG_0454_c42dd616.jpeg"
          alt="Sri Lankan Express Coach Bus on Hill Country Highway"
          onError={() => setImageError(true)}
          className="absolute inset-0 w-full h-full object-cover object-[35%_72%] sm:object-[center_68%] pointer-events-none select-none"
        />
      )}

      {/* Light Atmospheric Transparent Gradient Overlays — Keeps Bus Clearly Visible & White Type Crisp */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(180deg, rgba(4,34,31,0.34) 0%, rgba(5,44,40,0.06) 38%, rgba(5,40,36,0.08) 58%, rgba(3,28,25,0.48) 100%)'
        }}
      />
      <div
        className="hidden lg:block absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(90deg, rgba(3,28,25,0.22) 0%, rgba(5,44,40,0.04) 48%, rgba(3,28,25,0.38) 100%)'
        }}
      />

      {/* Minimal Top Bar Directly Over Scenic Backdrop */}
      <div className="relative z-10 w-full max-w-6xl mx-auto px-5 pt-5 pt-safe flex items-center justify-between">
        <div className="flex items-center gap-2.5 bg-[#042A27]/38 backdrop-blur-md px-3.5 py-2 rounded-2xl border border-white/25 shadow-lg">
          <LankaBusLogo size="sm" />
          <span className="text-base font-extrabold tracking-tight text-white whitespace-nowrap">
            LankaBus <span className="text-[#2EE59D]">Go</span>
          </span>
        </div>

        <button
          type="button"
          onClick={onToggleLanguage}
          className="min-h-[44px] px-4 rounded-2xl border border-white/25 bg-[#042A27]/40 backdrop-blur-md text-xs font-semibold text-white flex items-center gap-1.5 shadow-lg hover:bg-[#084A44]/55 active:scale-[0.98] transition-all cursor-pointer"
        >
          <Globe className="w-3.5 h-3.5 text-[#2EE59D]" />
          <span>{language === 'si' ? 'English' : 'සිංහල'}</span>
        </button>
      </div>

      {/* Main Layout: Scenic Bus Showcase + Deep-Teal Rounded Action Surface */}
      <div className="relative z-10 flex-1 w-full max-w-6xl mx-auto px-5 py-6 lg:py-10 flex flex-col lg:grid lg:grid-cols-12 lg:gap-10 lg:items-center justify-between">
        {/* Direct White Typography Over Full-Screen Photography */}
        <div className="lg:col-span-6 flex flex-col justify-between lg:h-full lg:py-4">
          <div className="space-y-2.5 max-w-lg">
            <p className="text-2xl sm:text-3xl font-extrabold text-[#2EE59D] tracking-tight drop-shadow-[0_2px_12px_rgba(0,0,0,0.65)]">
              {language === 'si' ? 'ආයුබෝවන්!' : 'Welcome !'}
            </p>
            <h1 className="text-3xl sm:text-5xl font-extrabold text-white tracking-tight leading-tight text-balance drop-shadow-[0_3px_16px_rgba(0,0,0,0.75)]">
              LankaBus Go
            </h1>
            <p className="text-sm sm:text-base font-medium text-white/90 drop-shadow-[0_2px_10px_rgba(0,0,0,0.75)] max-w-md">
              {language === 'si'
                ? 'ශ්‍රී ලංකාව පුරා බස් මාර්ග, කාලසටහන් සහ ගමන් ගාස්තු එකම තැනකින් පහසුවෙන් සොයාගන්න.'
                : 'Your Journey. Our Information — Explore islandwide Sri Lankan bus routes, timetables, and fares.'}
            </p>
          </div>

          {/* Open Photographic Window Leaving Express Coach Clearly Visible */}
          <div className="min-h-[190px] sm:min-h-[240px] lg:min-h-[290px] flex items-end pb-2 lg:pb-0">
            <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-[#042A27]/38 backdrop-blur-md border border-white/25 text-xs font-semibold text-white/95 shadow-lg">
              <span>Your Journey. Our Information.</span>
              <span className="text-white/45" aria-hidden="true">·</span>
              <span className="font-mono text-[#2EE59D]">Islandwide Network</span>
            </div>
          </div>
        </div>

        {/* Right/Bottom Transparent Glass Card */}
        <div className="lg:col-span-6 w-full lg:max-w-lg lg:ml-auto">
          <div className="bg-[#042422]/36 backdrop-blur-md rounded-3xl p-5 sm:p-7 border border-white/25 shadow-2xl space-y-5">
            <div className="space-y-1">
              <p className="text-lg sm:text-xl font-extrabold text-white leading-snug drop-shadow-sm">
                {language === 'si' ? 'ඔබේ බස් ගමන දැන් වඩාත් පහසුයි!' : 'Smart Sri Lanka Bus Companion'}
              </p>
              <p className="text-xs sm:text-sm text-white/90 drop-shadow-sm">
                {language === 'si'
                  ? 'සෘජු බස් රථ, අතරමැදි මාර්ග සහ සජීවී සිතියම් තොරතුරු ක්ෂණිකව ලබාගන්න.'
                  : 'Instant schedules across SLTB & private operators across every province.'}
              </p>
            </div>

            {/* Clean Feature Highlights Over Translucent Glass Rows */}
            <div className="space-y-2.5 pt-3 border-t border-white/20">
              <div className="flex items-start gap-3 p-2.5 rounded-2xl bg-black/22 border border-white/15">
                <div className="w-9 h-9 rounded-xl bg-[#0D7A71]/80 text-white flex items-center justify-center shrink-0">
                  <Route className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-xs sm:text-sm font-bold text-white">
                    {language === 'si' ? 'ස්මාර්ට් අතරමැදි නගර සෙවුම' : 'Smart Intermediate Route Matching'}
                  </h2>
                  <p className="text-xs text-white/85">
                    {language === 'si'
                      ? 'සෘජු බස් රථ සහ හරහා යන සියලුම බස් ස්වයංක්‍රීයව හඳුනාගනී'
                      : 'Automatically detects both direct and passing-through buses'}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 p-2.5 rounded-2xl bg-black/22 border border-white/15">
                <div className="w-9 h-9 rounded-xl bg-[#0D7A71]/80 text-white flex items-center justify-center shrink-0">
                  <Clock className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-xs sm:text-sm font-bold text-white">
                    {language === 'si' ? 'කාලසටහන් සහ ගමන් ගාස්තු' : 'Chronological Timetables & Fares'}
                  </h2>
                  <p className="text-xs text-white/85">
                    {language === 'si'
                      ? '00:00 සිට 23:59 දක්වා පිළිවෙළට පිටත්වීමේ වේලාවන් සහ ගාස්තු'
                      : 'Departure schedules sorted chronologically across Sri Lanka'}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 p-2.5 rounded-2xl bg-black/22 border border-white/15">
                <div className="w-9 h-9 rounded-xl bg-[#0D7A71]/80 text-white flex items-center justify-center shrink-0">
                  <Map className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-xs sm:text-sm font-bold text-white">
                    {language === 'si' ? 'චන්ද්‍රිකා මාර්ග සිතියම' : 'Interactive Satellite Route Maps'}
                  </h2>
                  <p className="text-xs text-white/85">
                    {language === 'si'
                      ? 'සියලුම නැවතුම්පොළ සහ මාර්ග දුර සිතියමෙන් බලන්න'
                      : 'Explore route corridors, stops, and road distances anytime'}
                  </p>
                </div>
              </div>
            </div>

            {/* Rounded Deep-Teal & Mint Actions */}
            <div className="space-y-2.5 pt-2 pb-safe">
              <button
                type="button"
                onClick={onGetStarted}
                className="w-full min-h-[52px] px-6 rounded-2xl bg-[#0D7A71]/85 hover:bg-[#109186]/95 backdrop-blur-sm text-white font-extrabold text-base flex items-center justify-center gap-2.5 shadow-lg shadow-black/25 border border-white/25 active:scale-[0.98] transition-all cursor-pointer"
              >
                <span>{language === 'si' ? 'ආරම්භ කරන්න (Get Started)' : 'GET STARTED'}</span>
                <ArrowRight className="w-5 h-5 text-[#2EE59D]" />
              </button>

              {user ? (
                <div className="flex items-center justify-between gap-2 px-4 py-3 rounded-2xl bg-black/25 border border-white/20 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <UserCheck className="w-4 h-4 text-[#2EE59D] shrink-0" />
                    <span className="font-semibold text-white truncate">
                      {user.displayName || user.email}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void signOutUser()}
                    className="inline-flex items-center gap-1 text-teal-200 hover:text-white font-bold shrink-0"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>{language === 'si' ? 'ඉවත්වන්න' : 'Sign Out'}</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => void signInWithGoogle()}
                  className="w-full min-h-[48px] px-5 rounded-2xl bg-black/28 hover:bg-black/40 backdrop-blur-sm text-white font-bold text-sm border border-white/22 flex items-center justify-center gap-2 active:scale-[0.98] transition-all cursor-pointer"
                >
                  <LogIn className="w-4 h-4 text-[#2EE59D]" />
                  <span>
                    {language === 'si' ? 'පිවිසෙන්න / ලියාපදිංචි වන්න (Login / Sign Up)' : 'LOGIN / SIGN UP'}
                  </span>
                </button>
              )}

              {authError && (
                <p className="text-[11px] text-rose-300 text-center leading-snug">{authError}</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
