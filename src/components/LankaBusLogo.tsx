import React from 'react';

interface LankaBusLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

export const LankaBusLogo: React.FC<LankaBusLogoProps> = ({ size = 'md', className = '' }) => {
  const dimensions = {
    sm: 'w-9 h-9 rounded-xl',
    md: 'w-12 h-12 rounded-2xl',
    lg: 'w-20 h-20 rounded-[22px]',
    xl: 'w-24 h-24 rounded-[26px]'
  }[size];

  const svgSize = {
    sm: 'w-5 h-5',
    md: 'w-7 h-7',
    lg: 'w-11 h-11',
    xl: 'w-14 h-14'
  }[size];

  return (
    <div
      className={`${dimensions} bg-gradient-to-br from-[#0B1610] via-[#070E0A] to-[#040806] flex items-center justify-center shadow-lg shadow-emerald-950/40 border border-[#00E676]/35 relative overflow-hidden shrink-0 ${className}`}
    >
      {/* Subtle diagonal digital sheen */}
      <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-[#00E676]/5 to-[#00E676]/15 pointer-events-none" />
      <svg
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`${svgSize} relative z-10`}
        aria-hidden="true"
      >
        {/* Express Bus Outer Body */}
        <rect
          x="10"
          y="7"
          width="28"
          height="30"
          rx="6"
          fill="#F2F7F4"
          fillOpacity="0.96"
        />
        {/* Panoramic Windshield */}
        <rect
          x="13"
          y="11"
          width="22"
          height="13"
          rx="3"
          fill="#060D09"
        />
        {/* Neon Green Express Route Stripe */}
        <rect
          x="13"
          y="26.5"
          width="22"
          height="2.5"
          rx="1.25"
          fill="#00E676"
        />
        {/* Destination Display Bar */}
        <rect
          x="18"
          y="8.7"
          width="12"
          height="1.6"
          rx="0.8"
          fill="#00E676"
        />
        {/* Left & Right Headlights */}
        <circle cx="15.5" cy="32.5" r="2.2" fill="#00E676" />
        <circle cx="32.5" cy="32.5" r="2.2" fill="#00E676" />
        {/* Center Grille */}
        <rect x="20" y="31.7" width="8" height="1.6" rx="0.8" fill="#060D09" fillOpacity="0.45" />
        {/* Wheels */}
        <rect x="13" y="37" width="5" height="4" rx="1.5" fill="#4B6355" />
        <rect x="30" y="37" width="5" height="4" rx="1.5" fill="#4B6355" />
        {/* Side Mirrors */}
        <path d="M7.5 14C7.5 13.1716 8.17157 12.5 9 12.5H10V18.5H9C8.17157 18.5 7.5 17.8284 7.5 17V14Z" fill="#A7C4B5" />
        <path d="M38 12.5H39C39.8284 12.5 40.5 13.1716 40.5 14V17C40.5 17.8284 39.8284 18.5 39 18.5H38V12.5Z" fill="#A7C4B5" />
      </svg>
    </div>
  );
};
