import React from 'react';

interface BrandLogoProps {
  compact?: boolean;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ compact = false }) => {
  return (
    <div className="flex items-center gap-2.5 shrink-0 whitespace-nowrap select-none">
      <svg
        width={compact ? 28 : 32}
        height={compact ? 28 : 32}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="64" height="64" rx="14" fill="#111114" stroke="#FACC15" strokeOpacity="0.45" strokeWidth="2" />
        <path
          d="M15 20h12c6.2 0 10 3.3 10 8.6 0 4.1-2.3 7-6.1 8.1L38 48h-7.4l-5.9-9.9h-2.8V48H15V20zm6.9 5.6v7.1h4.8c2.6 0 4.1-1.3 4.1-3.5 0-2.3-1.5-3.6-4.1-3.6h-4.8z"
          fill="#FACC15"
        />
        <path
          d="M44.5 19.6c-2.2 0-4.1.6-5.7 1.7v6.4c1.6-1.4 3.4-2.1 5.3-2.1 3.5 0 5.8 2.2 5.8 6s-2.3 6-5.8 6c-1.9 0-3.7-.7-5.3-2.1v6.4c1.6 1.1 3.5 1.7 5.7 1.7 7 0 12.2-4.8 12.2-12s-5.2-12-12.2-12z"
          fill="#F4F4F5"
        />
        <rect x="15" y="52.5" width="34" height="2.4" rx="1.2" fill="#FACC15" />
      </svg>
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
