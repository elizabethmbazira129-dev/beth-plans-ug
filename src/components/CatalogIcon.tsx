import {
  Building2,
  Cake,
  Camera,
  ClipboardList,
  Flower2,
  Music,
  Tent,
  UtensilsCrossed,
  Wine,
} from 'lucide-react';
import type { CatalogId } from '../shared/types';

interface CatalogIconProps {
  catalogId: CatalogId;
  className?: string;
}

export function CatalogIcon({ catalogId, className = 'w-4 h-4' }: CatalogIconProps) {
  switch (catalogId) {
    case 'food':
      return <UtensilsCrossed className={className} aria-hidden="true" />;
    case 'bakery':
      return <Cake className={className} aria-hidden="true" />;
    case 'decor':
      return <Flower2 className={className} aria-hidden="true" />;
    case 'drinks':
      return <Wine className={className} aria-hidden="true" />;
    case 'venues':
      return <Building2 className={className} aria-hidden="true" />;
    case 'music':
      return <Music className={className} aria-hidden="true" />;
    case 'planners':
      return <ClipboardList className={className} aria-hidden="true" />;
    case 'photo':
      return <Camera className={className} aria-hidden="true" />;
    case 'rentals':
      return <Tent className={className} aria-hidden="true" />;
  }
}
