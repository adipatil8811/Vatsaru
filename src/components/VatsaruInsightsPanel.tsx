import { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Compass,
  Plus,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import type { RoadTripStop } from '../types/trip';
import type { SuggestedPoint, TripInsightsResult } from '../utils/aiHelpers';
import { STOP_CATEGORY_META } from '../utils/categories';
import { StopCategoryIcon } from './CategoryIcon';

interface VatsaruInsightsPanelProps {
  insights: TripInsightsResult | null;
  selectedStop: RoadTripStop | null;
  isAnalyzing: boolean;
  error: string | null;
  addingSuggestionQuery: string | null;
  onRefresh: () => void;
  onAddSuggestedPoint: (point: SuggestedPoint) => void;
}

export function VatsaruInsightsPanel({
  insights,
  selectedStop,
  isAnalyzing,
  error,
  addingSuggestionQuery,
  onRefresh,
  onAddSuggestedPoint,
}: VatsaruInsightsPanelProps) {
  const [isExpanded, setIsExpanded] = useState(true);

  if (!insights && !isAnalyzing && !error) {
    return null;
  }

  return (
    <section
      aria-label="Vatsaru traveler read and point suggestions"
      className="border-b border-[#E4DDD0] bg-[#EAF1ED]/45"
    >
      <div className="flex items-center justify-between gap-2 px-4 py-2.5">
        <button
          type="button"
          onClick={() => setIsExpanded((v) => !v)}
          aria-expanded={isExpanded}
          className="flex min-h-[36px] min-w-0 flex-1 items-center gap-2 text-left"
        >
          <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#D97724]" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-semibold text-[#1C1F22]">
                Vatsaru Copilot
              </span>
              {selectedStop && (
                <span className="truncate text-[11px] font-medium text-[#1E4D3B]">
                  · Around {selectedStop.name}
                </span>
              )}
            </div>
            {!isExpanded && insights?.travelerGuess?.persona && (
              <p className="truncate text-[11px] text-[#5C636B]">
                Guess: {insights.travelerGuess.persona}
              </p>
            )}
          </div>
          {isExpanded ? (
            <ChevronUp className="h-3.5 w-3.5 shrink-0 text-[#787F87]" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#787F87]" aria-hidden="true" />
          )}
        </button>

        <button
          type="button"
          onClick={onRefresh}
          disabled={isAnalyzing}
          aria-label="Refresh Vatsaru traveler analysis and suggestions"
          className="inline-flex min-h-[34px] items-center gap-1 rounded-md border border-[#DED5C5] bg-white px-2.5 py-1 text-[11px] font-medium text-[#1C1F22] hover:bg-[#FAF8F3] disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <RefreshCw
            className={`h-3 w-3 text-[#1E4D3B] ${isAnalyzing ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          {isAnalyzing ? 'Reading...' : 'Refresh'}
        </button>
      </div>

      {isExpanded && (
        <div className="space-y-3 px-4 pb-3.5">
          {error ? (
            <div
              role="alert"
              className="rounded-lg border border-[#D97724]/40 bg-[#FFF8F0] px-3 py-2 text-xs text-[#7A3F0B]"
            >
              {error}
            </div>
          ) : isAnalyzing && !insights ? (
            <div className="space-y-2 rounded-xl border border-[#E4DDD0] bg-white p-3">
              <div className="h-3.5 w-44 animate-pulse rounded bg-[#EAE3D4]" />
              <div className="h-3 w-full animate-pulse rounded bg-[#F5F2EB]" />
              <div className="h-3 w-4/5 animate-pulse rounded bg-[#F5F2EB]" />
            </div>
          ) : (
            insights && (
              <>
                {/* Traveler Read ("What the traveler is doing") */}
                <div className="rounded-xl border border-[#E4DDD0] bg-white p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-[#1E4D3B]">
                        What you seem to be doing
                      </div>
                      <h3 className="mt-0.5 text-sm font-semibold text-[#1C1F22]">
                        {insights.travelerGuess.persona} —{' '}
                        <span className="font-medium text-[#4A5058]">
                          {insights.travelerGuess.intentTitle}
                        </span>
                      </h3>
                    </div>
                    <Compass
                      className="h-4 w-4 shrink-0 text-[#1E4D3B]"
                      aria-hidden="true"
                    />
                  </div>

                  {insights.travelerGuess.reasoning && (
                    <p className="mt-1 text-xs leading-relaxed text-[#4A5058]">
                      {insights.travelerGuess.reasoning}
                    </p>
                  )}

                  {insights.travelerGuess.vibeTags.length > 0 && (
                    <p className="mt-1.5 text-[11px] font-medium text-[#5C636B]">
                      Focus: {insights.travelerGuess.vibeTags.join(' · ')}
                    </p>
                  )}

                  {insights.travelerGuess.tips.length > 0 && (
                    <ul className="mt-2 space-y-1 border-t border-[#F0EAE0] pt-2 text-[11px] text-[#4A5058]">
                      {insights.travelerGuess.tips.map((tip, i) => (
                        <li key={i} className="leading-snug">
                          • {tip}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Suggested Points tailored to selection */}
                {insights.suggestedStops.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-semibold text-[#4A5058]">
                      {selectedStop
                        ? `Suggested stops around ${selectedStop.name}`
                        : 'Suggested stops for this route'}
                    </div>
                    <div className="space-y-1.5">
                      {insights.suggestedStops.map((point) => {
                        const isAdding =
                          addingSuggestionQuery === point.searchQuery;
                        return (
                          <div
                            key={point.searchQuery}
                            className="flex items-start justify-between gap-2.5 rounded-xl border border-[#E4DDD0] bg-white p-2.5"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <StopCategoryIcon
                                  category={point.category}
                                  className="h-3.5 w-3.5 shrink-0 text-[#1E4D3B]"
                                />
                                <span className="truncate text-xs font-semibold text-[#1C1F22]">
                                  {point.name}
                                </span>
                              </div>
                              <div className="mt-0.5 text-[11px] text-[#5C636B]">
                                {STOP_CATEGORY_META[point.category]?.label}
                                {point.bestTime ? ` · ${point.bestTime}` : ''}
                              </div>
                              {point.whyItFits && (
                                <p className="mt-1 text-[11px] leading-snug text-[#4A5058]">
                                  {point.whyItFits}
                                </p>
                              )}
                            </div>

                            <button
                              type="button"
                              disabled={Boolean(addingSuggestionQuery)}
                              onClick={() => onAddSuggestedPoint(point)}
                              aria-label={`Add suggested stop ${point.name}`}
                              className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#1E4D3B]/25 bg-[#EAF1ED] px-2.5 py-1.5 text-[11px] font-semibold text-[#1E4D3B] hover:bg-[#DCE8E1] disabled:opacity-50 whitespace-nowrap shrink-0"
                            >
                              <Plus className="h-3 w-3" aria-hidden="true" />
                              {isAdding ? 'Adding...' : 'Add'}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </>
            )
          )}
        </div>
      )}
    </section>
  );
}
