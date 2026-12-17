import { useEffect, useState } from 'react';
import { Check, Copy, Plus, Printer, Sparkles, Trash2, Users, X } from 'lucide-react';
import { STARTER_TRIP_TEMPLATES } from '../data/starterTrips';
import type {
  DistanceUnit,
  RoadTrip,
  RouteLegSummary,
  StarterTripTemplate,
  TripCategory,
} from '../types/trip';
import {
  filterStarterTemplatesByCategory,
  normalizeTripCategory,
  TRIP_CATEGORIES,
  TRIP_CATEGORY_META,
} from '../utils/categories';
import { exportTripToMarkdown } from '../utils/tripLogic';
import { TripCategoryIcon } from './CategoryIcon';

interface StarterTripsModalProps {
  isOpen: boolean;
  trips: RoadTrip[];
  activeTripId: string | null;
  isHydrating: boolean;
  onClose: () => void;
  onSelectSavedTrip: (tripId: string) => void;
  onDeleteTrip: (tripId: string) => void;
  onLoadStarter: (template: StarterTripTemplate) => void;
  onCreateBlankTrip: (name: string, category: TripCategory) => void;
  onOpenAIBuilder: () => void;
  onOpenGroupModal?: () => void;
}

export function TripsLibraryModal({
  isOpen,
  trips,
  activeTripId,
  isHydrating,
  onClose,
  onSelectSavedTrip,
  onDeleteTrip,
  onLoadStarter,
  onCreateBlankTrip,
  onOpenAIBuilder,
  onOpenGroupModal,
}: StarterTripsModalProps) {
  const [newTripName, setNewTripName] = useState('');
  const [nameError, setNameError] = useState<string | null>(null);
  const [newTripCategory, setNewTripCategory] =
    useState<TripCategory>('nature');
  const [categoryFilter, setCategoryFilter] = useState<TripCategory | 'all'>(
    'all'
  );

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isHydrating) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isHydrating, onClose]);

  if (!isOpen) return null;

  const filteredTemplates = filterStarterTemplatesByCategory(
    STARTER_TRIP_TEMPLATES,
    categoryFilter
  );

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newTripName.trim();
    if (!trimmed) {
      setNameError('Enter a name for your new road trip.');
      return;
    }
    setNameError(null);
    onCreateBlankTrip(trimmed, newTripCategory);
    setNewTripName('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1F22]/55 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="trips-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isHydrating) {
          onClose();
        }
      }}
    >
      <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#E4DDD0] bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-[#E4DDD0] px-5 py-4">
          <h2
            id="trips-modal-title"
            className="font-display text-lg font-semibold text-[#1C1F22]"
          >
            Vatsaru Trips &amp; Starter Routes
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close trips dialog"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#5C636B] hover:bg-[#EFE9DC] hover:text-[#1C1F22]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-6 p-5">
          {/* AI Trip Builder Callout */}
          <div className="flex flex-col justify-between gap-3 rounded-xl border border-[#1E4D3B]/20 bg-[#EAF1ED]/60 p-3.5 sm:flex-row sm:items-center">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-sm font-semibold text-[#1C1F22]">
                <Sparkles className="h-4 w-4 text-[#D97724]" aria-hidden="true" />
                Plan an entire trip with Vatsaru AI
              </div>
              <p className="mt-0.5 text-xs text-[#4A5058]">
                Describe your dream route, days, and style—Vatsaru builds the full day-by-day itinerary on the map.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenAIBuilder();
              }}
              className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg bg-[#1E4D3B] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#163A2C] whitespace-nowrap shrink-0"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Open AI Builder
            </button>
          </div>

          {onOpenGroupModal && (
            <div className="flex flex-col justify-between gap-3 rounded-xl border border-[#D6C3A5]/70 bg-[#FAF8F3] p-3.5 sm:flex-row sm:items-center">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-sm font-semibold text-[#1C1F22]">
                  <Users className="h-4 w-4 text-[#1E4D3B]" aria-hidden="true" />
                  Collaborate on a Group Trip &amp; Crew POVs
                </div>
                <p className="mt-0.5 text-xs text-[#5C636B]">
                  Invite friends via code or link so everyone can join and share their own POV on every stop.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenGroupModal();
                }}
                className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-[#1E4D3B]/30 bg-white px-3.5 py-2 text-xs font-semibold text-[#1E4D3B] hover:bg-[#EAF1ED] whitespace-nowrap shrink-0"
              >
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                Group Trips
              </button>
            </div>
          )}

          {/* Create Blank Trip */}
          <form onSubmit={handleCreate} className="space-y-2">
            <label
              htmlFor="new-trip-name-input"
              className="block text-xs font-semibold text-[#3F454C]"
            >
              Start a blank road trip
            </label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                id="new-trip-name-input"
                type="text"
                value={newTripName}
                onChange={(e) => {
                  setNewTripName(e.target.value);
                  setNameError(null);
                }}
                placeholder="e.g. Ranthambore & Bundi Forts Drive"
                className="min-h-[40px] flex-1 rounded-lg border border-[#E4DDD0] bg-[#FAF8F3] px-3 py-2 text-sm text-[#1C1F22] placeholder:text-[#8E887D] focus:border-[#1E4D3B] focus:bg-white focus:outline-none"
              />
              <select
                aria-label="New trip category"
                value={newTripCategory}
                onChange={(e) =>
                  setNewTripCategory(e.target.value as TripCategory)
                }
                className="min-h-[40px] rounded-lg border border-[#E4DDD0] bg-white px-2.5 py-2 text-xs font-medium text-[#1C1F22] focus:border-[#1E4D3B] focus:outline-none"
              >
                {TRIP_CATEGORIES.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.label}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg bg-[#1E4D3B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#163A2C] whitespace-nowrap shrink-0"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Create Trip
              </button>
            </div>
            {nameError && (
              <p role="alert" className="text-xs font-medium text-rose-700">
                {nameError}
              </p>
            )}
          </form>

          {/* Saved Trips */}
          {trips.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-[#3F454C]">
                Saved Trips
              </h3>
              <ul className="divide-y divide-[#F0EAE0] rounded-xl border border-[#E4DDD0]">
                {trips.map((trip) => {
                  const isActive = trip.id === activeTripId;
                  const catMeta =
                    TRIP_CATEGORY_META[normalizeTripCategory(trip.category)];
                  return (
                    <li
                      key={trip.id}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onSelectSavedTrip(trip.id);
                          onClose();
                        }}
                        className="min-w-0 flex-1 text-left"
                      >
                        <div className="flex items-center gap-2">
                          <TripCategoryIcon
                            category={catMeta.id}
                            className="h-3.5 w-3.5 shrink-0 text-[#1E4D3B]"
                          />
                          <span className="truncate text-sm font-semibold text-[#1C1F22]">
                            {trip.name}
                          </span>
                          {isActive && (
                            <span className="text-xs font-semibold text-[#1E4D3B]">
                              Active
                            </span>
                          )}
                        </div>
                        <div className="pl-5 text-xs text-[#5C636B] tabular-nums">
                          {catMeta.label} · {trip.days.length}{' '}
                          {trip.days.length === 1 ? 'day' : 'days'} ·{' '}
                          {trip.stops.length}{' '}
                          {trip.stops.length === 1 ? 'stop' : 'stops'}
                        </div>
                      </button>
                      {trips.length > 1 && (
                        <button
                          type="button"
                          onClick={() => onDeleteTrip(trip.id)}
                          aria-label={`Delete trip ${trip.name}`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#787F87] hover:bg-rose-50 hover:text-rose-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {/* Curated Starter Templates + Category Filter */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-[#3F454C]">
                Curated India Routes by Category
              </h3>
              <span className="text-xs text-[#787F87] tabular-nums">
                {filteredTemplates.length} routes
              </span>
            </div>

            <div
              className="flex flex-wrap items-center gap-1.5"
              role="tablist"
              aria-label="Filter starter routes by category"
            >
              <button
                type="button"
                role="tab"
                aria-selected={categoryFilter === 'all'}
                onClick={() => setCategoryFilter('all')}
                className={`min-h-[34px] rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  categoryFilter === 'all'
                    ? 'bg-[#1C1F22] text-white'
                    : 'bg-[#F5F2EB] text-[#4A5058] hover:bg-[#E8E2D5] hover:text-[#1C1F22]'
                }`}
              >
                All
              </button>
              {TRIP_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={categoryFilter === cat.id}
                  onClick={() => setCategoryFilter(cat.id)}
                  className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    categoryFilter === cat.id
                      ? 'bg-[#1C1F22] text-white'
                      : 'bg-[#F5F2EB] text-[#4A5058] hover:bg-[#E8E2D5] hover:text-[#1C1F22]'
                  }`}
                >
                  <TripCategoryIcon category={cat.id} className="h-3 w-3" />
                  {cat.shortLabel}
                </button>
              ))}
            </div>

            <div className="space-y-2">
              {filteredTemplates.map((template) => {
                const catMeta = TRIP_CATEGORY_META[template.category];
                return (
                  <div
                    key={template.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[#E4DDD0] px-3.5 py-3 hover:border-[#CBBFA8]"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <TripCategoryIcon
                          category={template.category}
                          className="h-4 w-4 shrink-0 text-[#1E4D3B]"
                        />
                        <span className="truncate text-sm font-semibold text-[#1C1F22]">
                          {template.name}
                        </span>
                      </div>
                      <p className="mt-0.5 pl-6 text-xs text-[#5C636B]">
                        <span className="font-medium text-[#3F454C]">
                          {catMeta.label}
                        </span>{' '}
                        · {template.subtitle} · {template.stops.length} stops
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={isHydrating}
                      onClick={() => onLoadStarter(template)}
                      className="min-h-[36px] rounded-lg border border-[#E4DDD0] bg-[#FAF8F3] px-3 py-1.5 text-xs font-semibold text-[#1C1F22] hover:bg-[#EFE9DC] disabled:opacity-50 whitespace-nowrap shrink-0"
                    >
                      {isHydrating ? 'Loading...' : 'Load Route'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

interface ExportModalProps {
  isOpen: boolean;
  trip: RoadTrip | null;
  legs: RouteLegSummary[];
  unit: DistanceUnit;
  onClose: () => void;
}

export function ExportItineraryModal({
  isOpen,
  trip,
  legs,
  unit,
  onClose,
}: ExportModalProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !trip) return null;

  const markdown = exportTripToMarkdown(trip, legs, unit);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(markdown);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch (e) {
      console.error('Copy failed:', e);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1F22]/55 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[85vh] w-full max-w-xl flex-col rounded-2xl border border-[#E4DDD0] bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-[#E4DDD0] px-5 py-4">
          <h2
            id="export-modal-title"
            className="font-display text-lg font-semibold text-[#1C1F22]"
          >
            Export Day-by-Day Itinerary
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export dialog"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#5C636B] hover:bg-[#EFE9DC] hover:text-[#1C1F22]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          <pre className="whitespace-pre-wrap rounded-xl border border-[#E4DDD0] bg-[#FAF8F3] p-4 font-mono text-xs leading-relaxed text-[#1C1F22]">
            {markdown}
          </pre>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[#E4DDD0] px-5 py-3.5">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#E4DDD0] bg-white px-3.5 py-2 text-xs font-semibold text-[#1C1F22] hover:bg-[#FAF8F3] whitespace-nowrap shrink-0"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            Print
          </button>
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#1E4D3B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#163A2C] whitespace-nowrap shrink-0"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                Copied Markdown
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                Copy Itinerary
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
