import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Briefcase,
  CreditCard,
  CupSoda,
  Headphones,
  KeyRound,
  Package,
  Watch,
} from 'lucide-react';

interface ItemVisualProps {
  src?: string;
  alt: string;
  category: string;
  className?: string;
}

function isSafeImageSrc(url?: string): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) return true;
  return /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(trimmed);
}

function getCategoryIcon(category: string) {
  switch (category) {
    case 'Electronics':
      return Headphones;
    case 'Bags & Sleeves':
      return Briefcase;
    case 'Wallets & IDs':
      return CreditCard;
    case 'Keys & Access':
      return KeyRound;
    case 'Drinkware':
      return CupSoda;
    case 'Books & Notes':
      return BookOpen;
    case 'Accessories':
      return Watch;
    default:
      return Package;
  }
}

export const ItemVisual: React.FC<ItemVisualProps> = ({ src, alt, category, className = '' }) => {
  const [failed, setFailed] = useState(false);
  const Icon = getCategoryIcon(category);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || !isSafeImageSrc(src) || failed) {
    return (
      <div
        className={`relative overflow-hidden bg-gradient-to-br from-[#F8F8F6] via-[#F1F0FA] to-[#EAEAF0] flex flex-col items-center justify-center text-[#202433]/75 ${className}`}
        role="img"
        aria-label={alt}
      >
        <div className="w-11 h-11 rounded-xl bg-white border border-[#EAEAF0] flex items-center justify-center mb-2 text-[#6558D3]">
          <Icon className="w-5 h-5" />
        </div>
        <span className="text-xs font-medium text-[#777D8C] px-3 text-center line-clamp-1">
          {category}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
    />
  );
};
