import React from 'react';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showText?: boolean;
  animated?: boolean;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 'md',
  showText = true,
  animated = false
}) => {
  const sizeMap = {
    sm: { icon: 'w-6 h-6', text: 'text-[13px]', sub: 'text-[9.5px]' },
    md: { icon: 'w-8 h-8', text: 'text-base', sub: 'text-[11px]' },
    lg: { icon: 'w-11 h-11', text: 'text-xl', sub: 'text-xs' },
    xl: { icon: 'w-16 h-16', text: 'text-3xl', sub: 'text-sm' }
  };

  const s = sizeMap[size];

  return (
    <div className="flex items-center gap-2 select-none shrink-0 group">
      {/* Precision Geometric Architectural Glyph */}
      <div className={`relative ${s.icon} shrink-0 flex items-center justify-center`}>
        {/* Subtle Ambient Glow */}
        {animated && (
          <div className="absolute inset-0 rounded-lg bg-gradient-to-br from-blue-500/20 to-indigo-500/20 blur-sm pointer-events-none" />
        )}

        {/* Clean Logo Container */}
        <div className="relative w-full h-full rounded-lg bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 border border-slate-700/60 dark:border-zinc-700/60 shadow-xs flex items-center justify-center overflow-hidden transition-transform duration-200 group-hover:scale-105">
          <svg
            viewBox="0 0 32 32"
            className="w-[72%] h-[72%]"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <defs>
              <linearGradient id="brandGrad" x1="2" y1="2" x2="30" y2="30" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#38bdf8" />
                <stop offset="50%" stopColor="#6366f1" />
                <stop offset="100%" stopColor="#a855f7" />
              </linearGradient>
            </defs>

            {/* Architectural Isometric Graph Shape */}
            <path
              d="M16 4L27 10.5V21.5L16 28L5 21.5V10.5L16 4Z"
              stroke="url(#brandGrad)"
              strokeWidth="1.8"
              strokeLinejoin="round"
              opacity="0.9"
            />
            <path
              d="M16 16L27 10.5M16 16V28M16 16L5 10.5"
              stroke="url(#brandGrad)"
              strokeWidth="1.5"
              strokeLinejoin="round"
              opacity="0.7"
            />

            {/* Central Node Hub */}
            <circle cx="16" cy="16" r="2.5" fill="#38bdf8" />
            <circle cx="16" cy="4" r="1.5" fill="#a855f7" />
            <circle cx="27" cy="10.5" r="1.5" fill="#6366f1" />
            <circle cx="27" cy="21.5" r="1.5" fill="#a855f7" />
            <circle cx="16" cy="28" r="1.5" fill="#38bdf8" />
            <circle cx="5" cy="21.5" r="1.5" fill="#6366f1" />
            <circle cx="5" cy="10.5" r="1.5" fill="#38bdf8" />
          </svg>
        </div>
      </div>

      {/* Brand Typography */}
      {showText && (
        <div className="flex flex-col min-w-0 shrink-0 justify-center leading-tight">
          <div className="flex items-center gap-1">
            <span className={`${s.text} font-bold tracking-tight text-slate-900 dark:text-[#f5f5f7] font-sans antialiased`}>
              Diagram
            </span>
            <span className={`${s.text} font-bold tracking-tight bg-gradient-to-r from-blue-500 via-indigo-500 to-violet-500 bg-clip-text text-transparent font-sans antialiased`}>
              AI
            </span>
            <span className="hidden sm:inline-flex items-center ml-1 px-1.5 py-0.2 rounded text-[9px] font-semibold bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
              Studio
            </span>
          </div>
          <span className={`${s.sub} text-slate-400 dark:text-zinc-400 font-medium tracking-normal hidden md:inline leading-none mt-0.5`}>
            Precision Architecture Engine
          </span>
        </div>
      )}
    </div>
  );
};
