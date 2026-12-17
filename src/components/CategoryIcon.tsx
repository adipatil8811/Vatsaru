import {
  BedDouble,
  Castle,
  Coffee,
  Droplets,
  Flame,
  Footprints,
  Mountain,
  PawPrint,
  Trees,
  Waves,
} from 'lucide-react';
import type { StopCategory, TripCategory } from '../types/trip';

export function TripCategoryIcon({
  category,
  className = 'h-3.5 w-3.5',
}: {
  category: TripCategory;
  className?: string;
}) {
  switch (category) {
    case 'nature':
      return <Trees className={className} aria-hidden="true" />;
    case 'fort-heritage':
      return <Castle className={className} aria-hidden="true" />;
    case 'wildlife':
      return <PawPrint className={className} aria-hidden="true" />;
    case 'coastal':
      return <Waves className={className} aria-hidden="true" />;
    case 'mountain':
      return <Mountain className={className} aria-hidden="true" />;
    case 'spiritual':
      return <Flame className={className} aria-hidden="true" />;
  }
}

export function StopCategoryIcon({
  category,
  className = 'h-3 w-3',
}: {
  category: StopCategory;
  className?: string;
}) {
  switch (category) {
    case 'nature-waterfall':
      return <Droplets className={className} aria-hidden="true" />;
    case 'scenic-overlook':
      return <Mountain className={className} aria-hidden="true" />;
    case 'fort-heritage':
      return <Castle className={className} aria-hidden="true" />;
    case 'wildlife-safari':
      return <PawPrint className={className} aria-hidden="true" />;
    case 'trailhead':
      return <Footprints className={className} aria-hidden="true" />;
    case 'temple-spiritual':
      return <Flame className={className} aria-hidden="true" />;
    case 'coastal-beach':
      return <Waves className={className} aria-hidden="true" />;
    case 'food-coffee':
      return <Coffee className={className} aria-hidden="true" />;
    case 'overnight':
      return <BedDouble className={className} aria-hidden="true" />;
  }
}
