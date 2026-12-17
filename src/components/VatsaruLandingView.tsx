import { useState } from 'react';
import {
  ArrowRight,
  Compass,
  Map as MapIcon,
  Sparkles,
  Users,
  WifiOff,
} from 'lucide-react';
import heroGhatsImg from '../assets/images/vatsaru_hero_ghats_1797096609122.jpg';
import catFortsImg from '../assets/images/vatsaru_cat_forts_1797096607976.jpg';
import catWildlifeImg from '../assets/images/vatsaru_cat_wildlife_1797096607799.jpg';
import catCoastalImg from '../assets/images/vatsaru_cat_coastal_1797096610001.jpg';
import { STARTER_TRIP_TEMPLATES } from '../data/starterTrips';
import type { StarterTripTemplate, TripCategory } from '../types/trip';
import {
  filterStarterTemplatesByCategory,
  TRIP_CATEGORIES,
  TRIP_CATEGORY_META,
} from '../utils/categories';
import { TripCategoryIcon } from './CategoryIcon';
import { VatsaruFooter } from './VatsaruFooter';
import { VatsaruLogo } from './VatsaruLogo';

interface VatsaruLandingViewProps {
  hasActiveTrip: boolean;
  isHydrating: boolean;
  onOpenPlanner: () => void;
  onOpenAIBuilder: () => void;
  onOpenGroupModal: () => void;
  onOpenStarterModal: () => void;
  onSelectTemplate: (template: StarterTripTemplate) => void;
}

function getImageForCategory(category: TripCategory): string {
  switch (category) {
    case 'fort-heritage':
    case 'spiritual':
      return catFortsImg;
    case 'wildlife':
      return catWildlifeImg;
    case 'coastal':
      return catCoastalImg;
    case 'nature':
    case 'mountain':
    default:
      return heroGhatsImg;
  }
}

export function VatsaruLandingView({
  hasActiveTrip,
  isHydrating,
  onOpenPlanner,
  onOpenAIBuilder,
  onOpenGroupModal,
  onOpenStarterModal,
  onSelectTemplate,
}: VatsaruLandingViewProps) {
  const [selectedCategory, setSelectedCategory] = useState<TripCategory | 'all'>('all');

  const templates = filterStarterTemplatesByCategory(
    STARTER_TRIP_TEMPLATES,
    selectedCategory
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-[#F5F2EB] text-[#1C1F22]">
      {/* Editorial Hero Section */}
      <section className="border-b border-[#E4DDD0] bg-[#FAF8F3]">
        <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-8 px-5 py-10 sm:px-8 lg:grid-cols-12 lg:py-14">
          <div className="lg:col-span-6">
            <div className="mb-5 flex items-center gap-3.5">
              <VatsaruLogo variant="emblem" tone="light" size={64} />
              <div className="border-l border-[#D6C3A5] pl-3.5">
                <div className="font-display text-xs font-bold uppercase tracking-[0.2em] text-[#1E4D3B]">
                  Vatsaru India
                </div>
                <div className="text-xs font-medium text-[#5C636B]">
                  Your Journey, Your Story · Road Trip &amp; Crew Planner
                </div>
              </div>
            </div>

            <h1 className="font-display text-3xl font-bold tracking-tight text-[#1C1F22] sm:text-4xl lg:text-[42px] lg:leading-[1.12]">
              Map every ghat, fort, and forest trail across India.
            </h1>

            <p className="mt-4 max-w-xl text-base leading-relaxed text-[#4A5058]">
              Build drivable day-by-day itineraries with live route legs, predict your next stop
              from a few letters, gather friends on shared group trips with their own POVs, and keep
              your plan accessible even offline.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onOpenPlanner}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#1E4D3B] px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#163A2C] whitespace-nowrap"
              >
                <MapIcon className="h-4 w-4" aria-hidden="true" />
                {hasActiveTrip ? 'Open Trip Workspace' : 'Open Trip Planner'}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={onOpenAIBuilder}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#1E4D3B]/30 bg-white px-4 py-2.5 text-sm font-semibold text-[#1E4D3B] transition-colors hover:bg-[#EAF1ED] whitespace-nowrap"
              >
                <Sparkles className="h-4 w-4 text-[#D97724]" aria-hidden="true" />
                Generate with AI
              </button>

              <button
                type="button"
                onClick={onOpenGroupModal}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#D6C3A5] bg-[#EFE9DC] px-4 py-2.5 text-sm font-semibold text-[#1C1F22] transition-colors hover:bg-[#E5DEC9] whitespace-nowrap"
              >
                <Users className="h-4 w-4 text-[#1E4D3B]" aria-hidden="true" />
                Sign In / Group POV
              </button>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="overflow-hidden rounded-2xl border border-[#DED5C5] bg-[#E8DCC4] shadow-sm">
              <img
                src={heroGhatsImg}
                alt="Winding road across misty emerald Western Ghats mountains in India at golden hour"
                className="aspect-[16/10] w-full object-cover"
                referrerPolicy="no-referrer"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Core Platform Capabilities */}
      <section
        aria-label="Key travel capabilities"
        className="border-b border-[#E4DDD0] bg-[#F5F2EB]"
      >
        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-4 px-5 py-8 sm:grid-cols-2 sm:px-8 lg:grid-cols-4">
          <div className="rounded-xl border border-[#E4DDD0] bg-white p-4">
            <Compass className="h-5 w-5 text-[#1E4D3B]" aria-hidden="true" />
            <h2 className="mt-2.5 font-display text-sm font-semibold text-[#1C1F22]">
              Real Drive Legs &amp; Order
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#5C636B]">
              Drag stops across days, inspect highway travel times, and switch km or mi on the fly.
            </p>
          </div>

          <div className="rounded-xl border border-[#E4DDD0] bg-white p-4">
            <Sparkles className="h-5 w-5 text-[#D97724]" aria-hidden="true" />
            <h2 className="mt-2.5 font-display text-sm font-semibold text-[#1C1F22]">
              Next-Stop Prediction
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#5C636B]">
              Type 2+ letters to predict onward stops and see contextual suggestions tailored to your route.
            </p>
          </div>

          <div className="rounded-xl border border-[#E4DDD0] bg-white p-4">
            <Users className="h-5 w-5 text-[#1E4D3B]" aria-hidden="true" />
            <h2 className="mt-2.5 font-display text-sm font-semibold text-[#1C1F22]">
              Group Trips &amp; Crew POVs
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#5C636B]">
              Share a live invite code so friends can co-edit routes and drop Must-Do or Food POVs per stop.
            </p>
          </div>

          <div className="rounded-xl border border-[#E4DDD0] bg-white p-4">
            <WifiOff className="h-5 w-5 text-[#D97724]" aria-hidden="true" />
            <h2 className="mt-2.5 font-display text-sm font-semibold text-[#1C1F22]">
              Offline PWA Ready
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#5C636B]">
              Install Vatsaru on mobile or desktop so cached itineraries and scenic notes work in zero-network zones.
            </p>
          </div>
        </div>
      </section>

      {/* Curated India Circuits by Category */}
      <section className="mx-auto w-full max-w-6xl flex-1 px-5 py-10 sm:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <span className="font-display text-xs font-bold uppercase tracking-[0.18em] text-[#D97724]">
              Curated India Circuits
            </span>
            <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-[#1C1F22]">
              Start from a verified scenic corridor
            </h2>
          </div>

          <div
            className="flex flex-wrap items-center gap-1.5"
            role="tablist"
            aria-label="Filter curated India routes by category"
          >
            <button
              type="button"
              role="tab"
              aria-selected={selectedCategory === 'all'}
              onClick={() => setSelectedCategory('all')}
              className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                selectedCategory === 'all'
                  ? 'bg-[#1C1F22] text-white'
                  : 'border border-[#DDD5C7] bg-white text-[#4A5058] hover:bg-[#EFE9DC]'
              }`}
            >
              All ({STARTER_TRIP_TEMPLATES.length})
            </button>
            {TRIP_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={selectedCategory === cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  selectedCategory === cat.id
                    ? 'bg-[#1C1F22] text-white'
                    : 'border border-[#DDD5C7] bg-white text-[#4A5058] hover:bg-[#EFE9DC]'
                }`}
              >
                <TripCategoryIcon category={cat.id} className="h-3.5 w-3.5" />
                {cat.shortLabel}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {templates.map((template) => {
            const catMeta = TRIP_CATEGORY_META[template.category];
            const cardImage = getImageForCategory(template.category);

            return (
              <article
                key={template.id}
                className="flex flex-col overflow-hidden rounded-2xl border border-[#E4DDD0] bg-white shadow-xs transition-shadow hover:shadow-md"
              >
                <div className="relative bg-[#E8DCC4]">
                  <img
                    src={cardImage}
                    alt={`${template.name} — ${catMeta.label}`}
                    className="aspect-[4/3] w-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                </div>

                <div className="flex flex-1 flex-col p-4">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#1E4D3B]">
                    <TripCategoryIcon
                      category={template.category}
                      className="h-3.5 w-3.5"
                    />
                    <span>{catMeta.label}</span>
                  </div>

                  <h3 className="mt-1 font-display text-base font-bold text-[#1C1F22]">
                    {template.name}
                  </h3>
                  <p className="mt-1 flex-1 text-xs leading-relaxed text-[#5C636B]">
                    {template.subtitle}
                  </p>

                  <div className="mt-4 flex items-center justify-between border-t border-[#F0EAE0] pt-3">
                    <span className="font-mono text-xs font-medium text-[#5C636B]">
                      {template.days.length} days · {template.stops.length} stops
                    </span>

                    <button
                      type="button"
                      disabled={isHydrating}
                      onClick={() => onSelectTemplate(template)}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#1E4D3B] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#163A2C] disabled:opacity-50 whitespace-nowrap"
                    >
                      {isHydrating ? 'Loading...' : 'Load on Map'}
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <VatsaruFooter
        onNavigateOverview={() => {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onNavigatePlanner={onOpenPlanner}
        onOpenAIBuilder={onOpenAIBuilder}
        onOpenStarterRoutes={onOpenStarterModal}
        onOpenGroupModal={onOpenGroupModal}
      />
    </div>
  );
}
