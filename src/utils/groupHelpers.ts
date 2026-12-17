import type { PovStance } from '../types/group';
import type { RoadTrip } from '../types/trip';
import { normalizeTripCategory } from './categories';

const VALID_POV_STANCES = new Set<PovStance>([
  'must-do',
  'scenic-tip',
  'caution',
  'food-pitstop',
  'vibe',
]);

const GROUP_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateGroupCode(length = 8): string {
  let code = 'VTS';
  for (let i = code.length; i < length; i++) {
    const idx = Math.floor(Math.random() * GROUP_CODE_CHARS.length);
    code += GROUP_CODE_CHARS[idx];
  }
  return code;
}

export function sanitizeGroupCodeInput(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';

  // Support pasting full invite URL such as https://.../ ?group=VTS4K9M2
  const urlMatch = trimmed.match(/[?&]group=([a-zA-Z0-9_\-]+)/i);
  const candidate = urlMatch ? urlMatch[1] : trimmed;

  return candidate
    .replace(/[^a-zA-Z0-9_\-]/g, '')
    .toUpperCase()
    .slice(0, 64);
}

export function isValidGroupCodeFormat(code: string): boolean {
  return code.length >= 6 && code.length <= 64 && /^[a-zA-Z0-9_\-]+$/.test(code);
}

export function buildGroupShareUrl(origin: string, groupCode: string): string {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const cleanCode = sanitizeGroupCodeInput(groupCode);
  return `${cleanOrigin}/?group=${encodeURIComponent(cleanCode)}`;
}

export function normalizePovStance(raw: unknown): PovStance {
  if (typeof raw === 'string' && VALID_POV_STANCES.has(raw as PovStance)) {
    return raw as PovStance;
  }
  return 'vibe';
}

export function validateGroupPovInput(comment: string, stance: unknown): {
  valid: boolean;
  cleanComment: string;
  cleanStance: PovStance;
  error?: string;
} {
  const cleanComment = comment.trim().slice(0, 600);
  const cleanStance = normalizePovStance(stance);
  if (!cleanComment) {
    return {
      valid: false,
      cleanComment: '',
      cleanStance,
      error: 'Write your point of view before posting.',
    };
  }
  return {
    valid: true,
    cleanComment,
    cleanStance,
  };
}

export function buildGroupTripPayloadFields(trip: RoadTrip): {
  name: string;
  subtitle: string;
  category: RoadTrip['category'];
  days: RoadTrip['days'];
  stops: RoadTrip['stops'];
} {
  const safeDays =
    trip.days.length > 0
      ? trip.days.slice(0, 10).map((d, idx) => ({
          id: String(d.id || `day_${idx + 1}`).slice(0, 80),
          dayNumber: idx + 1,
          title: String(d.title || `Day ${idx + 1}`).trim().slice(0, 100) || `Day ${idx + 1}`,
          subtitle: String(d.subtitle || '').trim().slice(0, 180),
        }))
      : [
          {
            id: 'day_1',
            dayNumber: 1,
            title: 'Day 1 Route',
            subtitle: '',
          },
        ];

  const validDayIds = new Set(safeDays.map((d) => d.id));
  const fallbackDayId = safeDays[0].id;

  const safeStops = trip.stops.slice(0, 25).map((s, idx) => ({
    id: String(s.id || `stop_${idx + 1}`).slice(0, 80),
    dayId: validDayIds.has(s.dayId) ? s.dayId : fallbackDayId,
    placeId: String(s.placeId || '').slice(0, 160),
    name: String(s.name || 'Stop').trim().slice(0, 120) || 'Stop',
    address: String(s.address || '').trim().slice(0, 220),
    location: {
      lat: Number(s.location?.lat) || 0,
      lng: Number(s.location?.lng) || 0,
    },
    category: s.category,
    scenicNotes: String(s.scenicNotes || '').trim().slice(0, 400),
    bestTime: String(s.bestTime || '').trim().slice(0, 80),
    cachedAt: Number(s.cachedAt) || Date.now(),
  }));

  return {
    name: String(trip.name || 'Vatsaru Group Trip').trim().slice(0, 120) || 'Vatsaru Group Trip',
    subtitle: String(trip.subtitle || '').trim().slice(0, 240),
    category: normalizeTripCategory(trip.category),
    days: safeDays,
    stops: safeStops,
  };
}
