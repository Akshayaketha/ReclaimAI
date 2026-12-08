import React from 'react';
import { Search } from 'lucide-react';

interface BrandLogoProps {
  compact?: boolean;
  onClick?: () => void;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ compact = false, onClick }) => {
  const content = (
    <span className="inline-flex items-center gap-2.5 select-none">
      <span className="relative flex h-8 w-8 items-center justify-center rounded-lg bg-[#6558D3] text-white shadow-xs">
        <Search className="h-4 w-4 stroke-[2.25]" aria-hidden="true" />
      </span>
      <span className="flex flex-col text-left leading-none">
        <span className="font-display text-[15px] font-bold tracking-tight text-[#202433]">
          RECLAIM <span className="text-[#6558D3]">AI</span>
        </span>
        {!compact && (
          <span className="mt-0.5 text-[10px] font-medium tracking-wide text-[#777D8C]">
            Campus Recovery
          </span>
        )}
      </span>
    </span>
  );

  if (!onClick) {
    return content;
  }

  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-[#6558D3]/40"
    >
      {content}
    </button>
  );
};
