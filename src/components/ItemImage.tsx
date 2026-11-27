import { useState } from 'react';
import {
  BatteryCharging,
  BookOpen,
  Calculator,
  FlaskConical,
  Umbrella,
} from 'lucide-react';
import type { ItemCategory } from '../types/borrowbuddy';

interface ItemImageProps {
  src: string;
  alt: string;
  category: ItemCategory;
  className?: string;
}

export function CategoryIcon({
  category,
  className = 'w-5 h-5',
}: {
  category: ItemCategory;
  className?: string;
}) {
  switch (category) {
    case 'Charger':
      return <BatteryCharging className={className} />;
    case 'Umbrella':
      return <Umbrella className={className} />;
    case 'Notes':
      return <BookOpen className={className} />;
    case 'Lab Coat':
      return <FlaskConical className={className} />;
    case 'Calculator':
      return <Calculator className={className} />;
  }
}

export function ItemImage({ src, alt, category, className = '' }: ItemImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-violet-50 via-white to-violet-100/70 text-violet-700 ${className}`}
        role="img"
        aria-label={alt}
      >
        <CategoryIcon category={category} className="w-8 h-8 mb-1.5 text-violet-600" />
        <span className="text-xs font-medium text-violet-800">{category}</span>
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
}
