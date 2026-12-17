import type {
  StarterTripTemplate,
  StopCategory,
  TripCategory,
} from '../types/trip';

export interface TripCategoryMeta {
  id: TripCategory;
  label: string;
  shortLabel: string;
  description: string;
  defaultStopCategory: StopCategory;
}

export const TRIP_CATEGORIES: TripCategoryMeta[] = [
  {
    id: 'nature',
    label: 'Nature & Waterfalls',
    shortLabel: 'Nature',
    description: 'Forests, monsoon waterfalls, valleys & hill plateaus',
    defaultStopCategory: 'nature-waterfall',
  },
  {
    id: 'fort-heritage',
    label: 'Forts & Heritage',
    shortLabel: 'Forts & Heritage',
    description: 'Hill forts, royal palaces, stepwells & heritage towns',
    defaultStopCategory: 'fort-heritage',
  },
  {
    id: 'wildlife',
    label: 'Wildlife & Safaris',
    shortLabel: 'Wildlife',
    description: 'Tiger reserves, national parks & bird sanctuaries',
    defaultStopCategory: 'wildlife-safari',
  },
  {
    id: 'coastal',
    label: 'Coastal & Beaches',
    shortLabel: 'Coastal',
    description: 'Konkan sea forts, backwaters & palm-lined bays',
    defaultStopCategory: 'coastal-beach',
  },
  {
    id: 'mountain',
    label: 'Himalayan & Passes',
    shortLabel: 'Mountains',
    description: 'High mountain passes, alpine lakes & monasteries',
    defaultStopCategory: 'scenic-overlook',
  },
  {
    id: 'spiritual',
    label: 'Spiritual & Culture',
    shortLabel: 'Spiritual',
    description: 'Ancient temples, river ghats & pilgrimage circuits',
    defaultStopCategory: 'temple-spiritual',
  },
];

export const TRIP_CATEGORY_META: Record<TripCategory, TripCategoryMeta> =
  TRIP_CATEGORIES.reduce(
    (acc, item) => {
      acc[item.id] = item;
      return acc;
    },
    {} as Record<TripCategory, TripCategoryMeta>
  );

export interface StopCategoryMeta {
  id: StopCategory;
  label: string;
  notePlaceholder: string;
  bestTimePlaceholder: string;
}

export const STOP_CATEGORIES: StopCategoryMeta[] = [
  {
    id: 'nature-waterfall',
    label: 'Nature / Waterfall / Lake',
    notePlaceholder:
      'Monsoon water flow, viewpoint trail condition, parking near falls...',
    bestTimePlaceholder: 'e.g. Post-monsoon morning / Mist',
  },
  {
    id: 'scenic-overlook',
    label: 'Viewpoint / Ghat Pass',
    notePlaceholder:
      'Ghat hairpin alerts, sunrise fog timing, pullout parking spots...',
    bestTimePlaceholder: 'e.g. Early morning valley mist',
  },
  {
    id: 'fort-heritage',
    label: 'Fort / Palace / Heritage',
    notePlaceholder:
      'Fort entry timings, ticket counter, climb steps or guide tips...',
    bestTimePlaceholder: 'e.g. Golden hour ramparts',
  },
  {
    id: 'wildlife-safari',
    label: 'Wildlife Reserve / Safari Gate',
    notePlaceholder:
      'Core vs buffer zone permit, Gypsy safari gate reporting time, closed days...',
    bestTimePlaceholder: 'e.g. 6:00 AM morning safari',
  },
  {
    id: 'trailhead',
    label: 'Trek / Forest Trail',
    notePlaceholder:
      'Trailhead forest checkpost, shoe traction, water & permit notes...',
    bestTimePlaceholder: 'e.g. Morning cool trail',
  },
  {
    id: 'temple-spiritual',
    label: 'Temple / Spiritual Site',
    notePlaceholder:
      'Darshan timings, dress code, shoe counter & ghat aarti timing...',
    bestTimePlaceholder: 'e.g. Evening aarti / Dawn',
  },
  {
    id: 'coastal-beach',
    label: 'Beach / Backwater',
    notePlaceholder:
      'Ferry crossing timing, tide alert, shack or coastal highway turnoff...',
    bestTimePlaceholder: 'e.g. Sunset Arabian Sea breeze',
  },
  {
    id: 'food-coffee',
    label: 'Dhaba / Chai & Filter Coffee',
    notePlaceholder:
      'Must-try local thali, highway dhaba parking, fresh filter coffee spot...',
    bestTimePlaceholder: 'e.g. Midday lunch halt',
  },
  {
    id: 'overnight',
    label: 'Homestay / Jungle Lodge / Halt',
    notePlaceholder:
      'Check-in hours, EV/fuel station nearby, narrow approach road tips...',
    bestTimePlaceholder: 'e.g. Evening check-in',
  },
];

export const STOP_CATEGORY_META: Record<StopCategory, StopCategoryMeta> =
  STOP_CATEGORIES.reduce(
    (acc, item) => {
      acc[item.id] = item;
      return acc;
    },
    {} as Record<StopCategory, StopCategoryMeta>
  );

export function normalizeTripCategory(raw: unknown): TripCategory {
  if (typeof raw === 'string' && raw in TRIP_CATEGORY_META) {
    return raw as TripCategory;
  }
  return 'nature';
}

export function normalizeStopCategory(raw: unknown): StopCategory {
  if (raw === 'landmark') return 'fort-heritage';
  if (typeof raw === 'string' && raw in STOP_CATEGORY_META) {
    return raw as StopCategory;
  }
  return 'scenic-overlook';
}

export function getDefaultStopCategoryForTrip(
  tripCategory: TripCategory
): StopCategory {
  return TRIP_CATEGORY_META[tripCategory]?.defaultStopCategory ?? 'scenic-overlook';
}

export function filterStarterTemplatesByCategory(
  templates: StarterTripTemplate[],
  category: TripCategory | 'all'
): StarterTripTemplate[] {
  if (category === 'all') return templates;
  return templates.filter((t) => t.category === category);
}
