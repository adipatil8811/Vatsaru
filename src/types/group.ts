import type { RoadTrip, TripCategory } from './trip';

export type PovStance =
  | 'must-do'
  | 'scenic-tip'
  | 'caution'
  | 'food-pitstop'
  | 'vibe';

export interface PovStanceMeta {
  id: PovStance;
  label: string;
  badgeClass: string;
}

export const POV_STANCES: PovStanceMeta[] = [
  {
    id: 'must-do',
    label: 'Must-Do',
    badgeClass: 'bg-teal-50 text-teal-800 border-teal-200',
  },
  {
    id: 'scenic-tip',
    label: 'Scenic Tip',
    badgeClass: 'bg-sky-50 text-sky-800 border-sky-200',
  },
  {
    id: 'food-pitstop',
    label: 'Food / Chai',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  {
    id: 'caution',
    label: 'Watch Out',
    badgeClass: 'bg-rose-50 text-rose-800 border-rose-200',
  },
  {
    id: 'vibe',
    label: 'Trip Vibe',
    badgeClass: 'bg-violet-50 text-violet-800 border-violet-200',
  },
];

export const POV_STANCE_MAP: Record<PovStance, PovStanceMeta> = POV_STANCES.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<PovStance, PovStanceMeta>
);

export interface GroupTripDoc {
  id: string;
  name: string;
  subtitle: string;
  category: TripCategory;
  ownerId: string;
  ownerName: string;
  days: RoadTrip['days'];
  stops: RoadTrip['stops'];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface GroupMember {
  uid: string;
  displayName: string;
  role: 'owner' | 'member';
  joinedAt?: unknown;
}

export interface GroupPov {
  id: string;
  groupTripId: string;
  stopId: string;
  stopName: string;
  authorUid: string;
  authorName: string;
  stance: PovStance;
  comment: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserGroupRef {
  groupTripId: string;
  tripName: string;
  role: 'owner' | 'member';
  joinedAt?: unknown;
}
