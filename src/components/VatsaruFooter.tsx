import { VatsaruLogo } from './VatsaruLogo';

interface VatsaruFooterProps {
  compact?: boolean;
  onNavigateOverview: () => void;
  onNavigatePlanner: () => void;
  onOpenAIBuilder: () => void;
  onOpenStarterRoutes: () => void;
  onOpenGroupModal: () => void;
}

export function VatsaruFooter({
  compact = false,
  onNavigateOverview,
  onNavigatePlanner,
  onOpenAIBuilder,
  onOpenStarterRoutes,
  onOpenGroupModal,
}: VatsaruFooterProps) {
  if (compact) {
    return (
      <footer
        aria-label="Vatsaru workspace footer"
        className="mt-4 border-t border-[#E4DDD0] bg-[#FAF8F3] px-4 py-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <VatsaruLogo variant="monochrome" tone="light" size={26} />
          <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium text-[#5C636B]">
            <button
              type="button"
              onClick={onNavigateOverview}
              className="hover:text-[#1E4D3B] hover:underline underline-offset-4"
            >
              Overview
            </button>
            <button
              type="button"
              onClick={onOpenStarterRoutes}
              className="hover:text-[#1E4D3B] hover:underline underline-offset-4"
            >
              Starter Routes
            </button>
            <button
              type="button"
              onClick={onOpenGroupModal}
              className="hover:text-[#1E4D3B] hover:underline underline-offset-4"
            >
              Group Account
            </button>
          </div>
        </div>
        <p className="mt-2 text-[11px] text-[#787F87]">
          India road-trip architecture · Offline PWA ready · Crew POV sync
        </p>
      </footer>
    );
  }

  return (
    <footer
      aria-label="Vatsaru brand footer"
      className="border-t border-[#2E3438] bg-[#1C1F22] text-[#E8DCC4]"
    >
      <div className="mx-auto max-w-6xl px-5 py-12 sm:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
          <div className="md:col-span-5">
            <VatsaruLogo
              variant="primary"
              tone="dark"
              size={44}
              showTagline
            />
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-[#C7BFA9]">
              Built for independent and crew-led road journeys across India—combining
              drivable multi-day maps, intelligent next-stop discovery, shared group POVs,
              and offline itinerary reliability.
            </p>
          </div>

          <div className="md:col-span-3">
            <h3 className="font-display text-xs font-semibold uppercase tracking-[0.16em] text-[#D97724]">
              Explore Vatsaru
            </h3>
            <ul className="mt-3 space-y-2.5 text-sm text-[#E8DCC4]/90">
              <li>
                <button
                  type="button"
                  onClick={onNavigateOverview}
                  className="hover:text-white hover:underline underline-offset-4"
                >
                  Overview &amp; Circuits
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onNavigatePlanner}
                  className="hover:text-white hover:underline underline-offset-4"
                >
                  Interactive Trip Planner
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onOpenAIBuilder}
                  className="hover:text-white hover:underline underline-offset-4"
                >
                  Vatsaru AI Trip Builder
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onOpenStarterRoutes}
                  className="hover:text-white hover:underline underline-offset-4"
                >
                  Curated India Routes
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-4">
            <h3 className="font-display text-xs font-semibold uppercase tracking-[0.16em] text-[#D97724]">
              Collaboration &amp; Offline
            </h3>
            <ul className="mt-3 space-y-2.5 text-sm text-[#E8DCC4]/90">
              <li>
                <button
                  type="button"
                  onClick={onOpenGroupModal}
                  className="hover:text-white hover:underline underline-offset-4"
                >
                  Sign In / Group Trips &amp; Crew POVs
                </button>
              </li>
              <li className="text-xs leading-relaxed text-[#A59D8D]">
                Works offline as an installable Progressive Web App so your stops,
                day plan, and field notes stay readable on mountain &amp; highway stretches.
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-4 border-t border-white/10 pt-6 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <VatsaruLogo variant="monochrome" tone="dark" size={28} />
            <span className="text-xs text-[#A59D8D]">
              Crafted for journeys across Bharat highways, ghats, forts &amp; trails.
            </span>
          </div>
          <span className="text-xs text-[#8D8677]">
            © {new Date().getFullYear()} Vatsaru. All routes verifiable via live maps.
          </span>
        </div>
      </div>
    </footer>
  );
}
