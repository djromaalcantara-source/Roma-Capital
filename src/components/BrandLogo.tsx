import React from 'react';

interface BrandLogoProps {
  compact?: boolean;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ compact = false }) => {
  return (
    <div className="flex items-center gap-2.5 shrink-0 whitespace-nowrap select-none">
      <img
        src="/roma-capital-emblem.png"
        alt="Emblema Roma Capital"
        className={`${compact ? 'w-8 h-8' : 'w-9 h-9'} rounded-lg object-contain shrink-0 mix-blend-lighten`}
      />
      <span
        className={`font-display font-extrabold tracking-[0.06em] text-white ${
          compact ? 'text-[15px]' : 'text-[16px]'
        }`}
      >
        ROMA <span className="text-[#FACC15]">CAPITAL</span>
      </span>
    </div>
  );
};
