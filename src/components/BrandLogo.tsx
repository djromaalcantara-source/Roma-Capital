import React from 'react';

interface BrandLogoProps {
  compact?: boolean;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ compact = false }) => {
  return (
    <div className="flex items-center gap-2.5 shrink-0 whitespace-nowrap select-none">
      <div
        className={`liquid-glass-icon flex items-center justify-center shrink-0 ${
          compact ? 'w-9 h-9 rounded-xl p-1' : 'w-10 h-10 rounded-xl p-1'
        }`}
      >
        <img
          src="/roma-capital-emblem.png"
          alt="Emblema Roma Capital"
          className="w-full h-full object-contain mix-blend-lighten"
        />
      </div>
      <span
        className={`font-display font-extrabold tracking-[0.06em] text-white ${
          compact ? 'text-[14px]' : 'text-[16px]'
        }`}
      >
        ROMA <span className="text-[#FACC15]">CAPITAL</span>
      </span>
    </div>
  );
};
