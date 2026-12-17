import { useState, type DragEvent } from 'react';
import { Check, Pencil, Trash2 } from 'lucide-react';
import type {
  DaySummary,
  DistanceUnit,
  RoadTripStop,
  RouteLegSummary,
  TripDay,
} from '../types/trip';
import {
  formatDistance,
  formatDuration,
  getDayAccentColor,
} from '../utils/tripLogic';
import { LegConnector, StopCard } from './StopCard';

interface DaySectionProps {
  day: TripDay;
  dayIndex: number;
  totalDays: number;
  dayStops: RoadTripStop[];
  allStops: RoadTripStop[];
  days: TripDay[];
  daySummary?: DaySummary;
  legByToStopId: Record<string, RouteLegSummary>;
  selectedStopId: string | null;
  dragOverStopId: string | null;
  dragOverDayId: string | null;
  unit: DistanceUnit;
  onSelectStop: (stopId: string | null) => void;
  onUpdateDay: (dayId: string, patch: Partial<TripDay>) => void;
  onDeleteDay: (dayId: string) => void;
  onUpdateStop: (stopId: string, patch: Partial<RoadTripStop>) => void;
  onDeleteStop: (stopId: string) => void;
  onMoveStep: (stopId: string, direction: 'up' | 'down') => void;
  onMoveToDay: (stopId: string, targetDayId: string) => void;
  onDragStartStop: (e: DragEvent<HTMLDivElement>, stopId: string) => void;
  onDragOverStop: (e: DragEvent<HTMLDivElement>, stopId: string) => void;
  onDropOnStop: (e: DragEvent<HTMLDivElement>, targetStopId: string) => void;
  onDragOverDayZone: (e: DragEvent<HTMLDivElement>, dayId: string) => void;
  onDropOnDayZone: (e: DragEvent<HTMLDivElement>, dayId: string) => void;
  onDragEnd: () => void;
}

export function DaySection({
  day,
  dayIndex,
  totalDays,
  dayStops,
  allStops,
  days,
  daySummary,
  legByToStopId,
  selectedStopId,
  dragOverStopId,
  dragOverDayId,
  unit,
  onSelectStop,
  onUpdateDay,
  onDeleteDay,
  onUpdateStop,
  onDeleteStop,
  onMoveStep,
  onMoveToDay,
  onDragStartStop,
  onDragOverStop,
  onDropOnStop,
  onDragOverDayZone,
  onDropOnDayZone,
  onDragEnd,
}: DaySectionProps) {
  const [isEditingDay, setIsEditingDay] = useState(false);
  const [draftTitle, setDraftTitle] = useState(day.title);
  const [draftSubtitle, setDraftSubtitle] = useState(day.subtitle);

  const dayColor = getDayAccentColor(dayIndex);
  const stopCount = dayStops.length;
  const stopLabel = stopCount === 1 ? 'stop' : 'stops';

  const saveDayEdit = () => {
    onUpdateDay(day.id, {
      title: draftTitle.trim() || `Day ${day.dayNumber}`,
      subtitle: draftSubtitle.trim(),
    });
    setIsEditingDay(false);
  };

  return (
    <section
      aria-label={`Day ${day.dayNumber}: ${day.title}`}
      className="py-4 first:pt-2"
      data-testid={`day-section-${day.dayNumber}`}
    >
      {/* Day Header */}
      <div className="mb-3 flex items-start justify-between gap-3 px-4">
        {isEditingDay ? (
          <div className="flex-1 space-y-2 rounded-lg border border-[#E4DDD0] bg-white p-2.5">
            <input
              type="text"
              value={draftTitle}
              onChange={(e) => setDraftTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  saveDayEdit();
                } else if (e.key === 'Escape') {
                  setIsEditingDay(false);
                }
              }}
              aria-label={`Day ${day.dayNumber} title`}
              className="w-full rounded border border-[#E4DDD0] px-2.5 py-1.5 text-sm font-semibold text-[#1C1F22] focus:border-[#1E4D3B] focus:outline-none"
            />
            <input
              type="text"
              value={draftSubtitle}
              onChange={(e) => setDraftSubtitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  saveDayEdit();
                } else if (e.key === 'Escape') {
                  setIsEditingDay(false);
                }
              }}
              placeholder="Day summary or scenic theme"
              aria-label={`Day ${day.dayNumber} subtitle`}
              className="w-full rounded border border-[#E4DDD0] px-2.5 py-1.5 text-xs text-[#4A5058] focus:border-[#1E4D3B] focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsEditingDay(false)}
                className="min-h-[36px] rounded px-3 py-1 text-xs font-medium text-[#5C636B] hover:bg-[#F5F2EB]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={saveDayEdit}
                className="inline-flex min-h-[36px] items-center gap-1 rounded bg-[#1E4D3B] px-3 py-1 text-xs font-medium text-white hover:bg-[#163A2C]"
              >
                <Check className="h-3 w-3" aria-hidden="true" />
                Save
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: dayColor }}
                  aria-hidden="true"
                />
                <h3 className="truncate font-display text-sm sm:text-base font-semibold text-[#1C1F22]">
                  Day {day.dayNumber}: {day.title}
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setDraftTitle(day.title);
                    setDraftSubtitle(day.subtitle);
                    setIsEditingDay(true);
                  }}
                  aria-label={`Edit Day ${day.dayNumber} title`}
                  className="inline-flex min-h-[38px] min-w-[38px] shrink-0 items-center justify-center rounded-lg text-[#787F87] transition-colors hover:bg-[#EAE3D4] hover:text-[#1C1F22] sm:min-h-0 sm:min-w-0 sm:p-1"
                >
                  <Pencil className="h-3.5 w-3.5 sm:h-3 sm:w-3" aria-hidden="true" />
                </button>
                {totalDays > 1 && (
                  <button
                    type="button"
                    onClick={() => onDeleteDay(day.id)}
                    aria-label={`Remove Day ${day.dayNumber}`}
                    className="inline-flex min-h-[38px] min-w-[38px] shrink-0 items-center justify-center rounded-lg text-[#787F87] transition-colors hover:bg-rose-50 hover:text-rose-700 sm:min-h-0 sm:min-w-0 sm:p-1"
                  >
                    <Trash2 className="h-3.5 w-3.5 sm:h-3 sm:w-3" aria-hidden="true" />
                  </button>
                )}
              </div>
              {day.subtitle && (
                <p className="mt-0.5 pl-4 text-xs text-[#5C636B]">
                  {day.subtitle}
                </p>
              )}
            </div>

            <div className="shrink-0 pt-0.5 text-right text-xs text-slate-500 tabular-nums whitespace-nowrap">
              <span className="font-medium text-slate-700">
                {stopCount} {stopLabel}
              </span>
              {daySummary && daySummary.driveDistanceMeters > 0 && (
                <div className="font-mono text-[11px] text-slate-500">
                  {formatDuration(daySummary.driveDurationMillis)} ·{' '}
                  {formatDistance(daySummary.driveDistanceMeters, unit)}
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {/* Stops list + Leg connectors */}
      <div className="px-4">
        {dayStops.length === 0 ? (
          <div
            onDragOver={(e) => onDragOverDayZone(e, day.id)}
            onDrop={(e) => onDropOnDayZone(e, day.id)}
            className={`rounded-xl border border-dashed px-4 py-5 text-center text-xs transition-colors ${
              dragOverDayId === day.id
                ? 'border-teal-700 bg-teal-50/40 text-teal-800'
                : 'border-slate-300 bg-slate-50/60 text-slate-500'
            }`}
          >
            No stops on Day {day.dayNumber} yet. Search above with{' '}
            <span className="font-medium text-slate-700">
              Add to Day {day.dayNumber}
            </span>{' '}
            or drag a stop here.
          </div>
        ) : (
          <div
            onDragOver={(e) => onDragOverDayZone(e, day.id)}
            onDrop={(e) => onDropOnDayZone(e, day.id)}
            className="space-y-0.5"
          >
            {dayStops.map((stop, idxInDay) => {
              const globalIndex = allStops.findIndex((s) => s.id === stop.id);
              const incomingLeg = legByToStopId[stop.id];
              const isOvernightTransfer =
                idxInDay === 0 && dayIndex > 0 && Boolean(incomingLeg);

              return (
                <div key={stop.id}>
                  {incomingLeg && (
                    <LegConnector
                      leg={incomingLeg}
                      unit={unit}
                      labelPrefix={
                        isOvernightTransfer ? 'From previous stop ·' : undefined
                      }
                    />
                  )}
                  <StopCard
                    stop={stop}
                    globalIndex={globalIndex}
                    totalStops={allStops.length}
                    dayColor={dayColor}
                    days={days}
                    isSelected={selectedStopId === stop.id}
                    isDragOver={dragOverStopId === stop.id}
                    onSelect={() => onSelectStop(stop.id)}
                    onUpdateStop={onUpdateStop}
                    onDeleteStop={onDeleteStop}
                    onMoveStep={onMoveStep}
                    onMoveToDay={onMoveToDay}
                    onDragStart={onDragStartStop}
                    onDragOver={onDragOverStop}
                    onDrop={onDropOnStop}
                    onDragEnd={onDragEnd}
                  />
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
