import { useState, type DragEvent } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Car,
  Check,
  GripVertical,
  MapPin,
  Pencil,
  Trash2,
} from 'lucide-react';
import type {
  DistanceUnit,
  RoadTripStop,
  RouteLegSummary,
  StopCategory,
  TripDay,
} from '../types/trip';
import {
  normalizeStopCategory,
  STOP_CATEGORIES,
  STOP_CATEGORY_META,
} from '../utils/categories';
import { formatDistance, formatDuration } from '../utils/tripLogic';
import { StopCategoryIcon } from './CategoryIcon';

interface LegConnectorProps {
  leg: RouteLegSummary;
  unit: DistanceUnit;
  labelPrefix?: string;
}

export function LegConnector({ leg, unit, labelPrefix }: LegConnectorProps) {
  return (
    <div
      className="flex items-center gap-2.5 px-4 py-1.5 text-xs text-slate-500"
      data-testid={`leg-summary-${leg.legIndex}`}
    >
      <div className="flex w-6 justify-center" aria-hidden="true">
        <div className="h-5 w-px bg-slate-200" />
      </div>
      <div className="flex items-center gap-1.5 tabular-nums">
        <Car className="h-3.5 w-3.5 text-[#1E4D3B]" aria-hidden="true" />
        {labelPrefix && <span className="text-[#5C636B]">{labelPrefix}</span>}
        <span className="font-mono font-medium text-[#1C1F22]">
          {formatDuration(leg.durationMillis)}
        </span>
        <span className="text-[#9E9585]" aria-hidden="true">
          ·
        </span>
        <span className="font-mono text-[#5C636B]">
          {formatDistance(leg.distanceMeters, unit)}
        </span>
      </div>
    </div>
  );
}

interface StopCardProps {
  stop: RoadTripStop;
  globalIndex: number;
  totalStops: number;
  dayColor: string;
  days: TripDay[];
  isSelected: boolean;
  isDragOver: boolean;
  onSelect: () => void;
  onUpdateStop: (stopId: string, patch: Partial<RoadTripStop>) => void;
  onDeleteStop: (stopId: string) => void;
  onMoveStep: (stopId: string, direction: 'up' | 'down') => void;
  onMoveToDay: (stopId: string, targetDayId: string) => void;
  onDragStart: (e: DragEvent<HTMLDivElement>, stopId: string) => void;
  onDragOver: (e: DragEvent<HTMLDivElement>, stopId: string) => void;
  onDrop: (e: DragEvent<HTMLDivElement>, targetStopId: string) => void;
  onDragEnd: () => void;
}

export function StopCard({
  stop,
  globalIndex,
  totalStops,
  dayColor,
  days,
  isSelected,
  isDragOver,
  onSelect,
  onUpdateStop,
  onDeleteStop,
  onMoveStep,
  onMoveToDay,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
}: StopCardProps) {
  const normalizedCategory = normalizeStopCategory(stop.category);
  const categoryMeta = STOP_CATEGORY_META[normalizedCategory];

  const [isEditingNotes, setIsEditingNotes] = useState(false);
  const [draftNotes, setDraftNotes] = useState(stop.scenicNotes);
  const [draftBestTime, setDraftBestTime] = useState(stop.bestTime);
  const [draftCategory, setDraftCategory] =
    useState<StopCategory>(normalizedCategory);

  const openEditor = () => {
    setDraftNotes(stop.scenicNotes);
    setDraftBestTime(stop.bestTime);
    setDraftCategory(normalizedCategory);
    setIsEditingNotes(true);
  };

  const saveEditor = () => {
    onUpdateStop(stop.id, {
      scenicNotes: draftNotes.trim(),
      bestTime: draftBestTime.trim(),
      category: draftCategory,
    });
    setIsEditingNotes(false);
  };

  return (
    <div
      draggable={!isEditingNotes}
      onDragStart={(e) => onDragStart(e, stop.id)}
      onDragOver={(e) => onDragOver(e, stop.id)}
      onDrop={(e) => onDrop(e, stop.id)}
      onDragEnd={onDragEnd}
      data-testid={`stop-card-${stop.id}`}
      className={`group rounded-xl border bg-white transition-colors duration-150 ${
        isDragOver
          ? 'border-[#1E4D3B] ring-2 ring-[#1E4D3B]/20'
          : isSelected
            ? 'border-[#1E4D3B] bg-[#EAF1ED]/35'
            : 'border-[#E4DDD0] hover:border-[#C9BFA9]'
      }`}
    >
      <div className="flex items-start gap-2.5 p-3">
        {/* Drag handle + stop number */}
        <div className="flex shrink-0 items-center gap-1 pt-0.5">
          <span
            className="cursor-grab text-[#B3AA99] transition-colors group-hover:text-[#5C636B] active:cursor-grabbing"
            title="Drag to reorder stop"
            aria-hidden="true"
          >
            <GripVertical className="h-4 w-4" />
          </span>
          <span
            className="flex h-6 w-6 items-center justify-center rounded-full font-mono text-xs font-semibold text-white tabular-nums"
            style={{ backgroundColor: dayColor }}
          >
            {globalIndex + 1}
          </span>
        </div>

        {/* Main stop info & scenic notes */}
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <button
              type="button"
              onClick={onSelect}
              className="min-h-[36px] text-left focus:outline-none focus-visible:underline"
            >
              <h4 className="text-sm font-semibold leading-snug text-[#1C1F22] hover:text-[#1E4D3B]">
                {stop.name}
              </h4>
            </button>

            {/* Reorder & Remove action cluster (touch-friendly on mobile) */}
            <div className="flex shrink-0 items-center gap-0.5">
              <button
                type="button"
                onClick={() => onMoveStep(stop.id, 'up')}
                disabled={globalIndex === 0}
                aria-label={`Move ${stop.name} earlier`}
                className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-[#787F87] transition-colors hover:bg-[#F5F2EB] hover:text-[#1C1F22] disabled:opacity-30 disabled:hover:bg-transparent sm:min-h-0 sm:min-w-0 sm:p-1.5"
              >
                <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onMoveStep(stop.id, 'down')}
                disabled={globalIndex === totalStops - 1}
                aria-label={`Move ${stop.name} later`}
                className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-[#787F87] transition-colors hover:bg-[#F5F2EB] hover:text-[#1C1F22] disabled:opacity-30 disabled:hover:bg-transparent sm:min-h-0 sm:min-w-0 sm:p-1.5"
              >
                <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onDeleteStop(stop.id)}
                aria-label={`Remove ${stop.name}`}
                className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-[#787F87] transition-colors hover:bg-rose-50 hover:text-rose-700 sm:min-h-0 sm:min-w-0 sm:p-1.5"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-[#5C636B]">
            <span className="inline-flex items-center gap-1 text-[#4A5058]">
              <StopCategoryIcon category={normalizedCategory} className="h-3 w-3 text-[#1E4D3B]" />
              {categoryMeta.label}
            </span>
            {stop.bestTime && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#4A5058]">{stop.bestTime}</span>
              </>
            )}
          </div>

          {stop.address && (
            <p className="mt-1 truncate text-xs text-[#787F87]">
              {stop.address}
            </p>
          )}

          {/* Scenic Stop Notes display or editor */}
          {isEditingNotes ? (
            <div className="mt-2.5 space-y-2 border-t border-[#F0EAE0] pt-2.5">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <div>
                  <label
                    htmlFor={`cat-${stop.id}`}
                    className="mb-1 block text-[11px] font-medium text-[#5C636B]"
                  >
                    Stop type
                  </label>
                  <select
                    id={`cat-${stop.id}`}
                    value={draftCategory}
                    onChange={(e) =>
                      setDraftCategory(e.target.value as StopCategory)
                    }
                    className="w-full rounded-lg border border-[#E4DDD0] bg-white px-2 py-1.5 text-xs text-[#1C1F22] focus:border-[#1E4D3B] focus:outline-none"
                  >
                    {STOP_CATEGORIES.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor={`time-${stop.id}`}
                    className="mb-1 block text-[11px] font-medium text-[#5C636B]"
                  >
                    Best time
                  </label>
                  <input
                    id={`time-${stop.id}`}
                    type="text"
                    value={draftBestTime}
                    onChange={(e) => setDraftBestTime(e.target.value)}
                    placeholder={
                      STOP_CATEGORY_META[draftCategory].bestTimePlaceholder
                    }
                    className="w-full rounded-lg border border-[#E4DDD0] bg-white px-2.5 py-1.5 text-xs text-[#1C1F22] placeholder:text-[#8E887D] focus:border-[#1E4D3B] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor={`day-${stop.id}`}
                    className="mb-1 block text-[11px] font-medium text-[#5C636B]"
                  >
                    Assign day
                  </label>
                  <select
                    id={`day-${stop.id}`}
                    value={stop.dayId}
                    onChange={(e) => onMoveToDay(stop.id, e.target.value)}
                    className="w-full rounded-lg border border-[#E4DDD0] bg-white px-2 py-1.5 text-xs text-[#1C1F22] focus:border-[#1E4D3B] focus:outline-none"
                  >
                    {days.map((d) => (
                      <option key={d.id} value={d.id}>
                        Day {d.dayNumber}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor={`notes-${stop.id}`}
                  className="mb-1 block text-[11px] font-medium text-[#5C636B]"
                >
                  Scenic stop notes
                </label>
                <textarea
                  id={`notes-${stop.id}`}
                  rows={2}
                  value={draftNotes}
                  onChange={(e) => setDraftNotes(e.target.value)}
                  placeholder={
                    STOP_CATEGORY_META[draftCategory].notePlaceholder
                  }
                  className="w-full rounded-lg border border-[#E4DDD0] bg-[#FAF8F3] px-2.5 py-1.5 text-xs leading-relaxed text-[#1C1F22] placeholder:text-[#8E887D] focus:border-[#1E4D3B] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsEditingNotes(false)}
                  className="min-h-[36px] rounded-lg px-3 py-1 text-xs font-medium text-[#5C636B] hover:bg-[#F5F2EB] whitespace-nowrap shrink-0"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={saveEditor}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-[#1E4D3B] px-3 py-1 text-xs font-medium text-white hover:bg-[#163A2C] whitespace-nowrap shrink-0"
                >
                  <Check className="h-3 w-3" aria-hidden="true" />
                  Save Note
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-2 flex items-start justify-between gap-2 border-t border-[#F0EAE0] pt-2">
              {stop.scenicNotes.trim() ? (
                <p className="text-xs leading-relaxed text-[#4A5058]">
                  {stop.scenicNotes}
                </p>
              ) : (
                <span className="text-xs italic text-[#8E887D]">
                  No scenic notes yet
                </span>
              )}
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={onSelect}
                  aria-label={`Locate ${stop.name} on map`}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-[#5C636B] hover:bg-[#F5F2EB] hover:text-[#1C1F22] sm:min-h-0 sm:py-0.5 whitespace-nowrap shrink-0"
                >
                  <MapPin className="h-3 w-3" aria-hidden="true" />
                  Map
                </button>
                <button
                  type="button"
                  onClick={openEditor}
                  aria-label={`Edit scenic note for ${stop.name}`}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-[#1E4D3B] hover:bg-[#EAF1ED] sm:min-h-0 sm:py-0.5 whitespace-nowrap shrink-0"
                >
                  <Pencil className="h-3 w-3" aria-hidden="true" />
                  {stop.scenicNotes.trim() ? 'Edit' : 'Add note'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
