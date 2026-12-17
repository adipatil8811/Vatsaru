import { useEffect, useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import type { TripCategory } from '../types/trip';
import {
  validateGenerateTripInput,
  type GenerateTripInput,
  type TravelerGroup,
  type TripPace,
} from '../utils/aiHelpers';
import { TRIP_CATEGORIES } from '../utils/categories';

interface AITripBuilderModalProps {
  isOpen: boolean;
  isBusy: boolean;
  error: string | null;
  onClose: () => void;
  onGenerate: (input: GenerateTripInput) => Promise<void>;
}

const PROMPT_EXAMPLES = [
  '2-day Sahyadri hill forts and monsoon waterfall drive from Pune with local misal & chai stops',
  '3-day Rajasthan hill forts, stepwells and tiger reserve loop from Jaipur',
  '2-day Coorg coffee estates, misty peaks and Bandipur wildlife highway drive from Bengaluru',
  '3-day Himalayan monasteries, waterfalls and mountain passes from Manali',
];

export function AITripBuilderModal({
  isOpen,
  isBusy,
  error,
  onClose,
  onGenerate,
}: AITripBuilderModalProps) {
  const [prompt, setPrompt] = useState('');
  const [startCity, setStartCity] = useState('');
  const [daysCount, setDaysCount] = useState(2);
  const [category, setCategory] = useState<TripCategory | 'auto'>('auto');
  const [pace, setPace] = useState<TripPace>('balanced');
  const [travelers, setTravelers] = useState<TravelerGroup>('friends');
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isBusy) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isBusy, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateGenerateTripInput({
      prompt,
      startCity,
      daysCount,
      category,
      pace,
      travelers,
    });
    if (!check.valid) {
      setValidationError(check.error ?? 'Please enter trip details.');
      return;
    }
    setValidationError(null);
    await onGenerate({
      prompt: prompt.trim(),
      startCity: startCity.trim(),
      daysCount: check.normalizedDays,
      category,
      pace,
      travelers,
    });
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget && !isBusy) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1F22]/55 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-trip-modal-title"
    >
      <div className="max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#E4DDD0] bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-[#E4DDD0] px-5 py-4">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#D97724]" aria-hidden="true" />
            <h2
              id="ai-trip-modal-title"
              className="font-display text-lg font-semibold text-[#1C1F22]"
            >
              Vatsaru AI Trip Builder
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isBusy}
            aria-label="Close AI trip builder"
            className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-[#787F87] hover:bg-[#F5F2EB] hover:text-[#1C1F22] disabled:opacity-40"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4 p-5">
          {/* ChatGPT-style prompt input */}
          <div>
            <label
              htmlFor="ai-trip-prompt"
              className="mb-1.5 block text-xs font-semibold text-[#4A5058]"
            >
              Describe your ideal India road trip
            </label>
            <textarea
              id="ai-trip-prompt"
              rows={3}
              value={prompt}
              onChange={(e) => {
                setPrompt(e.target.value);
                setValidationError(null);
              }}
              placeholder="e.g. Plan a 3-day Fort & Wildlife drive starting from Nagpur covering Pench, Ramtek temples, and a heritage fort stay with good highway dhaba stops..."
              disabled={isBusy}
              className="w-full rounded-xl border border-[#E4DDD0] bg-[#FAF8F3] px-3.5 py-2.5 text-sm leading-relaxed text-[#1C1F22] placeholder:text-[#8E887D] focus:border-[#1E4D3B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E4D3B]/15"
            />

            <div className="mt-2 flex flex-wrap gap-1.5">
              {PROMPT_EXAMPLES.map((example, idx) => (
                <button
                  key={idx}
                  type="button"
                  disabled={isBusy}
                  onClick={() => {
                    setPrompt(example);
                    setValidationError(null);
                  }}
                  className="rounded-lg border border-[#E4DDD0] bg-[#FAF8F3] px-2.5 py-1.5 text-left text-[11px] text-[#4A5058] transition-colors hover:border-[#1E4D3B]/40 hover:bg-[#EAF1ED]/60 hover:text-[#1C1F22]"
                >
                  {example}
                </button>
              ))}
            </div>
          </div>

          {/* Structured Trip Inputs */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="ai-start-city"
                className="mb-1 block text-xs font-semibold text-[#3F454C]"
              >
                Starting city (optional)
              </label>
              <input
                id="ai-start-city"
                type="text"
                value={startCity}
                onChange={(e) => {
                  setStartCity(e.target.value);
                  setValidationError(null);
                }}
                placeholder="e.g. Pune, Jaipur, Kochi, Delhi"
                disabled={isBusy}
                className="w-full rounded-lg border border-[#E4DDD0] bg-[#FAF8F3] px-3 py-2 text-sm text-[#1C1F22] placeholder:text-[#8E887D] focus:border-[#1E4D3B] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="ai-trip-category"
                className="mb-1 block text-xs font-semibold text-[#3F454C]"
              >
                Trip category
              </label>
              <select
                id="ai-trip-category"
                value={category}
                onChange={(e) =>
                  setCategory(e.target.value as TripCategory | 'auto')
                }
                disabled={isBusy}
                className="w-full rounded-lg border border-[#E4DDD0] bg-white px-3 py-2 text-sm text-[#1C1F22] focus:border-[#1E4D3B] focus:outline-none"
              >
                <option value="auto">Auto-detect from prompt</option>
                {TRIP_CATEGORIES.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="ai-days-count"
                className="mb-1 block text-xs font-semibold text-[#3F454C]"
              >
                Duration (days)
              </label>
              <select
                id="ai-days-count"
                value={daysCount}
                onChange={(e) => setDaysCount(Number(e.target.value))}
                disabled={isBusy}
                className="w-full rounded-lg border border-[#E4DDD0] bg-white px-3 py-2 text-sm text-[#1C1F22] focus:border-[#1E4D3B] focus:outline-none"
              >
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <option key={n} value={n}>
                    {n} {n === 1 ? 'Day' : 'Days'}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label
                  htmlFor="ai-trip-pace"
                  className="mb-1 block text-xs font-semibold text-[#3F454C]"
                >
                  Pace
                </label>
                <select
                  id="ai-trip-pace"
                  value={pace}
                  onChange={(e) => setPace(e.target.value as TripPace)}
                  disabled={isBusy}
                  className="w-full rounded-lg border border-[#E4DDD0] bg-white px-2.5 py-2 text-sm text-[#1C1F22] focus:border-[#1E4D3B] focus:outline-none"
                >
                  <option value="relaxed">Relaxed</option>
                  <option value="balanced">Balanced</option>
                  <option value="packed">Packed</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="ai-travelers"
                  className="mb-1 block text-xs font-semibold text-[#3F454C]"
                >
                  Travelers
                </label>
                <select
                  id="ai-travelers"
                  value={travelers}
                  onChange={(e) => setTravelers(e.target.value as TravelerGroup)}
                  disabled={isBusy}
                  className="w-full rounded-lg border border-[#E4DDD0] bg-white px-2.5 py-2 text-sm text-[#1C1F22] focus:border-[#1E4D3B] focus:outline-none"
                >
                  <option value="solo">Solo</option>
                  <option value="couple">Couple</option>
                  <option value="family">Family</option>
                  <option value="friends">Friends</option>
                </select>
              </div>
            </div>
          </div>

          {(validationError || error) && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800"
            >
              {validationError || error}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E4DDD0] pt-3.5">
            <p className="text-[11px] text-[#5C636B]">
              Stops are resolved through Geoapify before live routing.
            </p>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onClose}
                disabled={isBusy}
                className="min-h-[38px] rounded-lg px-3.5 py-2 text-xs font-medium text-[#5C636B] hover:bg-[#EFE9DC] disabled:opacity-40"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isBusy}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#1E4D3B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#163A2C] disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                {isBusy ? 'Designing & Mapping Route...' : 'Generate Full Trip'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
