import React from 'react';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showText?: boolean;
  animated?: boolean;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 'md',
  showText = true,
  animated = true
}) => {
  const sizeMap = {
    sm: { icon: 'w-7 h-7', text: 'text-sm', sub: 'text-[8.5px]' },
    md: { icon: 'w-10 h-10', text: 'text-lg', sub: 'text-[10px]' },
    lg: { icon: 'w-14 h-14', text: 'text-2xl', sub: 'text-xs' },
    xl: { icon: 'w-20 h-20', text: 'text-4xl', sub: 'text-sm' }
  };

  const s = sizeMap[size];

  return (
    <div className="flex items-center gap-2.5 select-none shrink-0">
      {/* 3D Holographic Isometric Icon */}
      <div className={`relative ${s.icon} shrink-0 flex items-center justify-center`}>
        {/* Ambient Glow */}
        <div className={`absolute inset-0 rounded-2xl bg-gradient-to-tr from-indigo-600 via-violet-500 to-cyan-400 opacity-80 blur-lg ${animated ? 'animate-pulse' : ''}`} />
        
        {/* Core Glass Shield */}
        <div className="relative w-full h-full rounded-2xl bg-[#080d1a] border border-slate-300/80 dark:border-white/20 shadow-md flex items-center justify-center overflow-hidden">
          <svg viewBox="0 0 100 100" className="w-[85%] h-[85%]" fill="none" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <linearGradient id="neonGradient1" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#06b6d4" />
                <stop offset="50%" stopColor="#6366f1" />
                <stop offset="100%" stopColor="#ec4899" />
              </linearGradient>
              <linearGradient id="neonGradient2" x1="100%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#3b82f6" />
                <stop offset="100%" stopColor="#10b981" />
              </linearGradient>
              <filter id="glowFilter" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="3" result="blur" />
                <feComposite in="SourceGraphic" in2="blur" operator="over" />
              </filter>
            </defs>

            {/* Neural Connection Tracks */}
            <path d="M25 35 L50 20 L75 35 L75 65 L50 80 L25 65 Z" stroke="url(#neonGradient1)" strokeWidth="3" fill="none" opacity="0.4" />
            <path d="M50 20 L50 50 L25 65" stroke="url(#neonGradient1)" strokeWidth="3" fill="none" />
            <path d="M50 50 L75 65" stroke="url(#neonGradient2)" strokeWidth="3" fill="none" />

            {/* Glowing Central Processing Core */}
            <circle cx="50" cy="50" r="10" fill="url(#neonGradient1)" filter="url(#glowFilter)" />
            <circle cx="50" cy="50" r="4" fill="#ffffff" />

            {/* Satellite Nodes */}
            <circle cx="50" cy="20" r="5" fill="#06b6d4" filter="url(#glowFilter)" />
            <circle cx="75" cy="35" r="5" fill="#8b5cf6" filter="url(#glowFilter)" />
            <circle cx="75" cy="65" r="5" fill="#ec4899" filter="url(#glowFilter)" />
            <circle cx="50" cy="80" r="5" fill="#3b82f6" filter="url(#glowFilter)" />
            <circle cx="25" cy="65" r="5" fill="#10b981" filter="url(#glowFilter)" />
            <circle cx="25" cy="35" r="5" fill="#06b6d4" filter="url(#glowFilter)" />
          </svg>
        </div>
      </div>

      {/* Brand Typography */}
      {showText && (
        <div className="flex flex-col min-w-0 shrink-0 justify-center">
          <div className="flex items-center gap-1.5 leading-none">
            <span className={`${s.text} font-black tracking-tight text-slate-900 dark:text-white font-sans transition-colors`}>
              Diagram
            </span>
            <span className={`${s.text} font-black tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-cyan-500 via-indigo-600 to-violet-600 dark:from-cyan-400 dark:via-indigo-400 dark:to-violet-400`}>
              AI
            </span>
          </div>
          <span className={`${s.sub} font-mono uppercase tracking-wider text-indigo-600 dark:text-indigo-400 font-bold whitespace-nowrap leading-none mt-0.5`}>
            Neural Architecture Studio
          </span>
        </div>
      )}
    </div>
  );
};
