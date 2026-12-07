import React, { useEffect, useState } from 'react';
import { LankaBusLogo } from './LankaBusLogo';

interface SplashScreenProps {
  onComplete: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ onComplete }) => {
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const visibleDuration = prefersReducedMotion ? 550 : 1750;
    const exitFadeDuration = prefersReducedMotion ? 150 : 350;

    const exitTimer = setTimeout(() => {
      setExiting(true);
    }, visibleDuration);

    const completeTimer = setTimeout(() => {
      onComplete();
    }, visibleDuration + exitFadeDuration);

    return () => {
      clearTimeout(exitTimer);
      clearTimeout(completeTimer);
    };
  }, [onComplete]);

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col items-center justify-between px-6 py-12 pt-safe pb-safe bg-gradient-to-b from-[#042422] via-[#063A35] to-[#04211F] text-white overflow-hidden transition-opacity duration-350 ${
        exiting ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      role="status"
      aria-label="Loading LankaBus Go"
    >
      {/* Ambient Emerald-Teal Atmosphere */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div
          className="absolute -top-32 left-1/2 -translate-x-1/2 w-[540px] h-[540px] rounded-full opacity-30 blur-3xl"
          style={{
            background: 'radial-gradient(circle, rgba(20,184,166,0.5) 0%, rgba(4,36,34,0) 70%)'
          }}
        />
        <div
          className="absolute -bottom-40 left-1/2 -translate-x-1/2 w-[480px] h-[480px] rounded-full opacity-25 blur-3xl"
          style={{
            background: 'radial-gradient(circle, rgba(46,229,157,0.35) 0%, rgba(4,36,34,0) 70%)'
          }}
        />
        {/* Subtle Route Curve Illustration */}
        <svg
          className="absolute inset-0 w-full h-full opacity-[0.14]"
          viewBox="0 0 400 800"
          fill="none"
          preserveAspectRatio="xMidYMid slice"
        >
          <path
            d="M-40 680 C 80 560, 290 610, 380 430 C 450 290, 140 240, 220 40"
            stroke="#FFFFFF"
            strokeWidth="2.5"
            strokeDasharray="8 8"
          />
          <path
            d="M40 760 C 160 650, 340 690, 420 510"
            stroke="#2EE59D"
            strokeWidth="1.5"
          />
        </svg>
      </div>

      {/* Top Spacer */}
      <div className="h-8" aria-hidden="true" />

      {/* Center Brand Lockup */}
      <div className="relative z-10 flex flex-col items-center text-center max-w-sm">
        <div className="animate-splash-logo mb-6 relative">
          <div className="absolute -inset-3 rounded-[32px] bg-teal-400/25 blur-xl pointer-events-none" />
          <LankaBusLogo size="xl" className="relative ring-1 ring-white/25" />
        </div>

        <div className="animate-splash-text space-y-2">
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
            LankaBus <span className="text-[#2EE59D]">Go</span>
          </h1>
          <p className="text-sm sm:text-base font-medium text-teal-100/85 tracking-wide">
            Your Journey. Our Information.
          </p>
        </div>
      </div>

      {/* Bottom Sleek Loading Indicator */}
      <div className="relative z-10 w-full max-w-[200px] flex flex-col items-center gap-3 pb-4">
        <div className="w-full h-1.5 rounded-full bg-[#042C29] overflow-hidden border border-white/15">
          <div className="w-1/2 h-full rounded-full bg-gradient-to-r from-teal-400 via-[#2EE59D] to-emerald-300 animate-loading-sweep" />
        </div>
        <span className="text-xs font-medium text-teal-100/80 tracking-wide">
          ශ්‍රී ලංකා බස් මාර්ග ජාලය
        </span>
      </div>
    </div>
  );
};
