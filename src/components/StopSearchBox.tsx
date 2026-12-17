import { useCallback, useEffect, useRef, useState } from 'react';
import { MapPin, Plus, RotateCcw, Search, Sparkles, WifiOff } from 'lucide-react';
import { useAutocompleteSuggestions } from '../hooks/useAutocompleteSuggestions';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import type { RoadTrip, RoadTripStop, StopCategory, TripDay } from '../types/trip';
import type { PredictedStop } from '../utils/aiHelpers';
import { STOP_CATEGORIES, STOP_CATEGORY_META } from '../utils/categories';
import { resolveIndiaPlace } from '../utils/resolveIndiaPlace';
import { StopCategoryIcon } from './CategoryIcon';

interface StopSearchBoxProps {
  activeTrip: RoadTrip | null;
  days: TripDay[];
  selectedDayId: string;
  defaultCategory: StopCategory;
  onSelectDayId: (dayId: string) => void;
  onAddStop: (stop: RoadTripStop) => void;
  onPredictStops: (params: {
    prefix: string;
    trip: RoadTrip | null;
    targetDayTitle?: string;
  }) => Promise<PredictedStop[]>;
}

export function StopSearchBox({
  activeTrip,
  days,
  selectedDayId,
  defaultCategory,
  onSelectDayId,
  onAddStop,
  onPredictStops,
}: StopSearchBoxProps) {
  const isOnline = useOnlineStatus();
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState(defaultCategory);
  const [isSelecting, setIsSelecting] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [predictions, setPredictions] = useState<PredictedStop[]>([]);
  const [isPredicting, setIsPredicting] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => setSelectedCategory(defaultCategory), [defaultCategory]);

  useEffect(() => {
    const close = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) setIsOpen(false);
    };
    window.addEventListener('mousedown', close);
    return () => window.removeEventListener('mousedown', close);
  }, []);

  const { suggestions, isLoading, error, retry, resetSession } =
    useAutocompleteSuggestions(isOnline ? query : '');

  useEffect(() => {
    const trimmed = query.trim();
    if (!isOnline || trimmed.length < 2) {
      setPredictions([]);
      setIsPredicting(false);
      return;
    }
    let cancelled = false;
    setIsPredicting(true);
    const targetDay = days.find((day) => day.id === selectedDayId);
    const timer = window.setTimeout(() => {
      void onPredictStops({
        prefix: trimmed,
        trip: activeTrip,
        targetDayTitle: targetDay?.title,
      }).then((items) => {
        if (!cancelled) {
          setPredictions(items);
          setIsPredicting(false);
        }
      });
    }, 650);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [isOnline, query, activeTrip, days, selectedDayId, onPredictStops]);

  const targetDayId = useCallback(() =>
    days.some((day) => day.id === selectedDayId)
      ? selectedDayId
      : days[0]?.id ?? 'day_1',
  [days, selectedDayId]);

  const handlePickPlace = useCallback(async (place: {
    providerPlaceId: string;
    name: string;
    address: string;
    location: { lat: number; lng: number };
    category?: string;
  }) => {
    if (!isOnline) {
      setFetchError('Reconnect to add new places.');
      return;
    }
    setIsSelecting(true);
    setFetchError(null);
    const now = Date.now();
    onAddStop({
      id: `stop_${now}_${Math.random().toString(36).slice(2, 7)}`,
      dayId: targetDayId(),
      placeId: place.providerPlaceId,
      name: place.name,
      address: place.address,
      location: place.location,
      category: selectedCategory,
      scenicNotes: '',
      bestTime: '',
      cachedAt: now,
      provider: 'geoapify',
      providerPlaceId: place.providerPlaceId,
    });
    setQuery('');
    setPredictions([]);
    setIsOpen(false);
    resetSession();
    setIsSelecting(false);
  }, [isOnline, onAddStop, resetSession, selectedCategory, targetDayId]);

  const handlePickPrediction = useCallback(async (prediction: PredictedStop) => {
    setIsSelecting(true);
    setFetchError(null);
    try {
      const found = await resolveIndiaPlace({
        textQuery: prediction.searchQuery || `${prediction.displayName} India`,
        fallbackName: prediction.displayName,
      });
      if (!found) {
        setFetchError(`Could not locate "${prediction.displayName}".`);
        return;
      }
      const now = Date.now();
      onAddStop({
        id: `stop_${now}_${Math.random().toString(36).slice(2, 7)}`,
        dayId: targetDayId(),
        placeId: found.placeId,
        name: found.name,
        address: found.address,
        location: found.location,
        category: prediction.category || selectedCategory,
        scenicNotes: prediction.reason || '',
        bestTime: prediction.bestTime || '',
        cachedAt: now,
        provider: 'geoapify',
        providerPlaceId: found.placeId,
      });
      setQuery('');
      setPredictions([]);
      setIsOpen(false);
      resetSession();
    } finally {
      setIsSelecting(false);
    }
  }, [onAddStop, resetSession, selectedCategory, targetDayId]);

  const trimmedQuery = query.trim();
  const showDropdown = isOpen && trimmedQuery.length >= 2;

  return (
    <div ref={containerRef} className="relative border-b border-[#E4DDD0] bg-white px-4 py-3.5">
      <div className="space-y-2">
        <div className="relative">
          <label htmlFor="stop-search-input" className="sr-only">Search stops across India</label>
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            id="stop-search-input"
            type="text"
            value={query}
            onChange={(event) => { setQuery(event.target.value); setIsOpen(true); setFetchError(null); }}
            onFocus={() => setIsOpen(true)}
            onKeyDown={(event) => { if (event.key === 'Escape') setIsOpen(false); }}
            placeholder="Search places in India..."
            disabled={isSelecting}
            autoComplete="off"
            className="w-full rounded-lg border border-[#E4DDD0] bg-[#FAF8F3] py-2 pr-3 pl-9 text-sm text-[#1C1F22] placeholder:text-[#8E887D] focus:border-[#1E4D3B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E4D3B]/15"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Stop category"
            value={selectedCategory}
            onChange={(event) => setSelectedCategory(event.target.value as StopCategory)}
            className="min-w-0 flex-1 rounded-lg border border-[#E4DDD0] bg-white px-2.5 py-2 text-xs"
          >
            {STOP_CATEGORIES.map((category) => <option key={category.id} value={category.id}>{category.label}</option>)}
          </select>
          <select
            aria-label="Target day"
            value={selectedDayId}
            onChange={(event) => onSelectDayId(event.target.value)}
            className="rounded-lg border border-[#E4DDD0] bg-white px-2.5 py-2 text-xs"
          >
            {days.map((day) => <option key={day.id} value={day.id}>Add to Day {day.dayNumber}</option>)}
          </select>
        </div>
      </div>

      {(error || fetchError) && (
        <div role="alert" className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
          <span>{fetchError || 'Place search failed. Check your connection or quota.'}</span>
          {error && <button type="button" onClick={retry} className="inline-flex items-center gap-1 font-semibold underline"><RotateCcw className="h-3 w-3" />Retry</button>}
        </div>
      )}

      {showDropdown && (
        <div className="absolute right-4 left-4 z-30 mt-1.5 max-h-80 overflow-y-auto rounded-xl border border-[#E4DDD0] bg-white shadow-lg" role="listbox">
          {!isOnline ? (
            <div className="flex gap-2 px-3.5 py-3 text-xs text-[#5C636B]"><WifiOff className="h-4 w-4 text-[#D97724]" /><span>Offline. Reconnect to search destinations.</span></div>
          ) : (
            <>
              {(isPredicting || predictions.length > 0) && (
                <div className="border-b border-[#E4DDD0] bg-[#EAF1ED]/55">
                  <div className="flex items-center gap-1 px-3.5 py-1.5 text-[11px] font-semibold text-[#1E4D3B]"><Sparkles className="h-3 w-3 text-[#D97724]" />Vatsaru Next-Stop Predictions</div>
                  {predictions.map((prediction, index) => (
                    <button key={`${prediction.displayName}_${index}`} type="button" onClick={() => void handlePickPrediction(prediction)} disabled={isSelecting} className="flex min-h-[44px] w-full items-start gap-2.5 px-3.5 py-2 text-left hover:bg-[#EAF1ED]">
                      <StopCategoryIcon category={prediction.category} className="mt-0.5 h-4 w-4 text-[#1E4D3B]" />
                      <div className="min-w-0 flex-1"><div className="text-sm font-semibold">{prediction.displayName}</div><div className="truncate text-xs text-[#5C636B]">{prediction.reason}</div></div>
                      <Plus className="h-4 w-4 text-[#1E4D3B]" />
                    </button>
                  ))}
                </div>
              )}
              {isLoading && suggestions.length === 0 ? (
                <div className="px-3.5 py-3 text-xs text-[#5C636B]">Searching Geoapify destinations...</div>
              ) : suggestions.length > 0 ? (
                <div>
                  <div className="bg-[#FAF8F3] px-3.5 py-1 text-[11px] font-semibold text-[#5C636B]">Geoapify Matches</div>
                  {suggestions.map((suggestion, index) => (
                    <button key={suggestion.providerPlaceId || `${suggestion.name}_${index}`} type="button" onClick={() => void handlePickPlace(suggestion)} disabled={isSelecting} className="flex min-h-[44px] w-full items-start gap-2.5 px-3.5 py-2.5 text-left hover:bg-[#FAF8F3]">
                      <MapPin className="mt-0.5 h-4 w-4 text-[#1E4D3B]" />
                      <div className="min-w-0 flex-1"><div className="truncate text-sm font-medium">{suggestion.name}</div>{suggestion.address && <div className="truncate text-xs text-[#5C636B]">{suggestion.address}</div>}</div>
                      <Plus className="h-4 w-4 text-[#787F87]" />
                    </button>
                  ))}
                </div>
              ) : !isPredicting && predictions.length === 0 ? (
                <div className="px-3.5 py-3 text-xs text-[#5C636B]">No matching destinations found in India for “{trimmedQuery}”.</div>
              ) : null}
            </>
          )}
        </div>
      )}
    </div>
  );
}
