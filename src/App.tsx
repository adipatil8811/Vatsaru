import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
} from 'react';
import {
  Check,
  Compass,
  ListOrdered,
  Map as MapIcon,
  Pencil,
  Plus,
  RotateCcw,
  Sparkles,
  Users,
} from 'lucide-react';
import { AITripBuilderModal } from './components/AITripBuilderModal';
import { TripCategoryIcon } from './components/CategoryIcon';
import { DaySection } from './components/DaySection';
import { GroupPovPanel } from './components/GroupPovPanel';
import { GroupTripModal } from './components/GroupTripModal';
import { OfflineIndicator, PWAInstallButton } from './components/PWAControls';
import { RouteMapView } from './components/RouteMapView';
import { StopSearchBox } from './components/StopSearchBox';
import {
  ExportItineraryModal,
  TripsLibraryModal,
} from './components/TripModals';
import { VatsaruFooter } from './components/VatsaruFooter';
import { VatsaruInsightsPanel } from './components/VatsaruInsightsPanel';
import { VatsaruLandingView } from './components/VatsaruLandingView';
import { VatsaruLogo } from './components/VatsaruLogo';
import { VatsaruSplashScreen } from './components/VatsaruSplashScreen';
import { STARTER_TRIP_TEMPLATES } from './data/starterTrips';
import { useGroupTrips } from './hooks/useGroupTrips';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { useStarterTripHydrator } from './hooks/useStarterTripHydrator';
import { useTripStorage } from './hooks/useTripStorage';
import { useVatsaruAI } from './hooks/useVatsaruAI';
import type {
  RoadTrip,
  RoadTripStop,
  RouteLegSummary,
  StarterTripTemplate,
  TripCategory,
  TripDay,
} from './types/trip';
import {
  buildInsightsContextKey,
  type GenerateTripInput,
  type SuggestedPoint,
} from './utils/aiHelpers';
import {
  getDefaultStopCategoryForTrip,
  normalizeTripCategory,
  TRIP_CATEGORIES,
  TRIP_CATEGORY_META,
} from './utils/categories';
import {
  notifyQuotaExceededIfApplicable,
  QUOTA_EXCEEDED_EVENT,
} from './utils/quotaEvents';
import { resolveIndiaPlace } from './utils/resolveIndiaPlace';
import {
  computeDaySummaries,
  formatDistance,
  formatDuration,
  moveStopToDay,
  normalizeStopsByDayOrder,
  removeStopAndCleanup,
  reorderStops,
} from './utils/tripLogic';


function RoadTripPlannerWorkspace() {
  const {
    trips,
    activeTrip: localActiveTrip,
    activeTripId: localActiveTripId,
    setActiveTripId: setLocalActiveTripId,
    updateActiveTrip: updateLocalActiveTrip,
    addOrReplaceTrip,
    deleteTrip,
    unit,
    setUnit,
    hasSavedTrips,
  } = useTripStorage();

  const isOnline = useOnlineStatus();

  const {
    user,
    isSigningIn,
    authError,
    signInWithGoogle,
    signOutUser,
    pendingInviteCode,
    activeGroupId,
    setActiveGroupId,
    activeGroupDoc,
    activeGroupAsRoadTrip,
    userGroupRefs,
    members,
    povs,
    groupBusy,
    groupError,
    clearGroupError,
    createGroupTrip,
    joinGroupTripByCode,
    leaveGroupTrip,
    syncActiveGroupChanges,
    addGroupPov,
    updateGroupPov,
    deleteGroupPov,
  } = useGroupTrips();

  const { isHydrating, hydrateError, isPlacesReady, hydrateTemplate } =
    useStarterTripHydrator();

  const {
    insights,
    insightsKey,
    isAnalyzing,
    insightsError,
    fetchTripInsights,
    predictNextStops,
    generateFullTrip,
    isGeneratingTrip,
    generateError,
    clearGenerateError,
  } = useVatsaruAI();

  const didAutoHydrateRef = useRef(false);
  const didOpenInviteRef = useRef(false);
  const [optimisticGroupTrip, setOptimisticGroupTrip] =
    useState<RoadTrip | null>(null);
  const currentGroupTripRef = useRef<RoadTrip | null>(null);

  const [viewMode, setViewMode] = useState<'overview' | 'planner'>(() =>
    hasSavedTrips || Boolean(pendingInviteCode) || Boolean(activeGroupId)
      ? 'planner'
      : 'overview'
  );

  const [legs, setLegs] = useState<RouteLegSummary[]>([]);
  const [fullTripLegs, setFullTripLegs] = useState<RouteLegSummary[]>([]);
  const [selectedDayLegs, setSelectedDayLegs] = useState<RouteLegSummary[]>([]);
  const [selectedStopId, setSelectedStopId] = useState<string | null>(null);
  const [activeDayFilter, setActiveDayFilter] = useState<string>('all');
  const [addTargetDayId, setAddTargetDayId] = useState<string>('');
  const [mobilePane, setMobilePane] = useState<'itinerary' | 'map'>('itinerary');

  const [isTripsModalOpen, setIsTripsModalOpen] = useState(false);
  const [isAIBuilderOpen, setIsAIBuilderOpen] = useState(false);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [isGroupModalOpen, setIsGroupModalOpen] = useState(false);
  const [addingSuggestionQuery, setAddingSuggestionQuery] = useState<
    string | null
  >(null);

  const [isEditingTripTitle, setIsEditingTripTitle] = useState(false);
  const [draftTripTitle, setDraftTripTitle] = useState('');
  const [draftTripCategory, setDraftTripCategory] =
    useState<TripCategory>('nature');

  // Drag & Drop state
  const [draggedStopId, setDraggedStopId] = useState<string | null>(null);
  const [dragOverStopId, setDragOverStopId] = useState<string | null>(null);
  const [dragOverDayId, setDragOverDayId] = useState<string | null>(null);

  // Keep optimistic group trip synced with Firestore snapshots
  useEffect(() => {
    currentGroupTripRef.current = activeGroupAsRoadTrip;
    setOptimisticGroupTrip(activeGroupAsRoadTrip);
  }, [activeGroupAsRoadTrip]);

  // Open Group Trip modal & switch to planner automatically when landing via ?group=CODE invite link
  useEffect(() => {
    if (pendingInviteCode && !didOpenInviteRef.current) {
      didOpenInviteRef.current = true;
      setViewMode('planner');
      setIsGroupModalOpen(true);
    }
  }, [pendingInviteCode]);

  const isGroupSession = Boolean(user && activeGroupId);
  const activeTrip = isGroupSession
    ? optimisticGroupTrip ?? activeGroupAsRoadTrip
    : localActiveTrip;
  const isWaitingForGroupLoad = Boolean(isGroupSession && !activeTrip);

  const updateActiveTrip = useCallback(
    (updater: (prev: RoadTrip) => RoadTrip) => {
      if (user && activeGroupId) {
        const base = currentGroupTripRef.current;
        if (!base) return;
        const nextTrip = { ...updater(base), updatedAt: Date.now() };
        currentGroupTripRef.current = nextTrip;
        setOptimisticGroupTrip(nextTrip);
        syncActiveGroupChanges(nextTrip);
        return;
      }
      updateLocalActiveTrip(updater);
    },
    [user, activeGroupId, syncActiveGroupChanges, updateLocalActiveTrip]
  );

  // Hydrate initial scenic road trip via Places API on first visit (zero hardcoded coords)
  useEffect(() => {
    if (
      didAutoHydrateRef.current ||
      hasSavedTrips ||
      trips.length > 0 ||
      activeGroupId ||
      !isOnline ||
      !isPlacesReady
    ) {
      return;
    }
    didAutoHydrateRef.current = true;
    void hydrateTemplate(STARTER_TRIP_TEMPLATES[0]).then((hydrated) => {
      if (hydrated) {
        addOrReplaceTrip(hydrated);
      }
    });
  }, [
    hasSavedTrips,
    trips.length,
    activeGroupId,
    isOnline,
    isPlacesReady,
    hydrateTemplate,
    addOrReplaceTrip,
  ]);

  // Keep addTargetDayId synced with activeTrip's days
  useEffect(() => {
    if (!activeTrip) return;
    if (
      activeDayFilter !== 'all' &&
      activeTrip.days.some((d) => d.id === activeDayFilter)
    ) {
      setAddTargetDayId(activeDayFilter);
    } else if (!activeTrip.days.some((d) => d.id === addTargetDayId)) {
      setAddTargetDayId(activeTrip.days[0]?.id ?? '');
    }
  }, [activeTrip, activeDayFilter, addTargetDayId]);

  const selectedStop = useMemo(
    () => activeTrip?.stops.find((s) => s.id === selectedStopId) ?? null,
    [activeTrip, selectedStopId]
  );

  // Auto-analyze active route & selected stop with Vatsaru Copilot when workspace is visible
  const desiredInsightsKey = useMemo(
    () => buildInsightsContextKey(activeTrip, selectedStopId),
    [activeTrip, selectedStopId]
  );

  useEffect(() => {
    if (
      viewMode !== 'planner' ||
      !activeTrip ||
      !desiredInsightsKey ||
      desiredInsightsKey === insightsKey
    ) {
      return;
    }
    const timer = window.setTimeout(() => {
      void fetchTripInsights(activeTrip, selectedStop);
    }, 900);
    return () => window.clearTimeout(timer);
  }, [
    viewMode,
    activeTrip,
    selectedStop,
    desiredInsightsKey,
    insightsKey,
    fetchTripInsights,
  ]);

  const handleLoadStarter = useCallback(
    async (template: StarterTripTemplate) => {
      setViewMode('planner');
      const hydrated = await hydrateTemplate(template);
      if (hydrated) {
        setActiveGroupId(null);
        setLegs([]);
        addOrReplaceTrip(hydrated);
        setActiveDayFilter('all');
        setSelectedStopId(null);
        setIsTripsModalOpen(false);
      }
    },
    [hydrateTemplate, addOrReplaceTrip, setActiveGroupId]
  );

  const handleGenerateAITrip = useCallback(
    async (input: GenerateTripInput) => {
      const generated = await generateFullTrip(input);
      if (!generated) return;
      const hydrated = await hydrateTemplate(generated.template);
      if (hydrated) {
        const unresolved = hydrated.stops.filter(
          (stop) => stop.locationStatus === 'unresolved'
        );
        if (unresolved.length > 0) {
          // Keep the modal open and expose the hydration count/error instead
          // of silently saving a partially resolved AI itinerary.
          return;
        }
        setActiveGroupId(null);
        setLegs([]);
        addOrReplaceTrip(hydrated);
        setActiveDayFilter('all');
        setSelectedStopId(null);
        setViewMode('planner');
        setIsAIBuilderOpen(false);
      }
    },
    [generateFullTrip, hydrateTemplate, addOrReplaceTrip, setActiveGroupId]
  );

  const handleCreateBlankTrip = useCallback(
    (name: string, category: TripCategory = 'nature') => {
      const now = Date.now();
      const catMeta = TRIP_CATEGORY_META[category];
      const blankTrip: RoadTrip = {
        id: `trip_custom_${now}`,
        name,
        subtitle: `Custom ${catMeta.label.toLowerCase()} road trip`,
        category,
        days: [
          {
            id: `day_${now}_1`,
            dayNumber: 1,
            title: 'Departure & Highlights',
            subtitle: '',
          },
        ],
        stops: [],
        updatedAt: now,
      };
      setActiveGroupId(null);
      addOrReplaceTrip(blankTrip);
      setActiveDayFilter('all');
      setSelectedStopId(null);
      setLegs([]);
      setViewMode('planner');
    },
    [addOrReplaceTrip, setActiveGroupId]
  );

  const handleAddDay = useCallback(() => {
    setViewMode('planner');
    if (!activeTrip) {
      handleCreateBlankTrip('My Road Trip');
      return;
    }
    const nextNumber = activeTrip.days.length + 1;
    const newDayId = `day_${Date.now()}_${nextNumber}`;
    updateActiveTrip((prev) => ({
      ...prev,
      days: [
        ...prev.days,
        {
          id: newDayId,
          dayNumber: nextNumber,
          title: `Leg ${nextNumber}`,
          subtitle: '',
        },
      ],
    }));
    setAddTargetDayId(newDayId);
  }, [activeTrip, handleCreateBlankTrip, updateActiveTrip]);

  const handleUpdateDay = useCallback(
    (dayId: string, patch: Partial<TripDay>) => {
      updateActiveTrip((prev) => ({
        ...prev,
        days: prev.days.map((d) => (d.id === dayId ? { ...d, ...patch } : d)),
      }));
    },
    [updateActiveTrip]
  );

  const handleDeleteDay = useCallback(
    (dayId: string) => {
      if (!activeTrip || activeTrip.days.length <= 1) return;
      updateActiveTrip((prev) => {
        const remainingDays = prev.days
          .filter((d) => d.id !== dayId)
          .map((d, idx) => ({ ...d, dayNumber: idx + 1 }));
        const fallbackDayId = remainingDays[0].id;
        const reassignedStops = prev.stops.map((s) =>
          s.dayId === dayId ? { ...s, dayId: fallbackDayId } : s
        );
        return {
          ...prev,
          days: remainingDays,
          stops: normalizeStopsByDayOrder(reassignedStops, remainingDays),
        };
      });
      if (activeDayFilter === dayId) {
        setActiveDayFilter('all');
      }
    },
    [activeTrip, activeDayFilter, updateActiveTrip]
  );

  const handleAddStop = useCallback(
    (newStop: RoadTripStop) => {
      if (!activeTrip) {
        const now = Date.now();
        const trip: RoadTrip = {
          id: `trip_custom_${now}`,
          name: 'My Vatsaru Road Trip',
          subtitle: 'Custom multi-stop India itinerary',
          category: 'nature',
          days: [
            {
              id: newStop.dayId,
              dayNumber: 1,
              title: 'Day 1 Route',
              subtitle: '',
            },
          ],
          stops: [newStop],
          updatedAt: now,
        };
        addOrReplaceTrip(trip);
        setSelectedStopId(newStop.id);
        return;
      }

      updateActiveTrip((prev) => ({
        ...prev,
        stops: normalizeStopsByDayOrder([...prev.stops, newStop], prev.days),
      }));
      setSelectedStopId(newStop.id);
    },
    [activeTrip, addOrReplaceTrip, updateActiveTrip]
  );

  const handleAddSuggestedPoint = useCallback(
    async (point: SuggestedPoint) => {
      if (addingSuggestionQuery) return;
      setAddingSuggestionQuery(point.searchQuery);

      try {
        const found = await resolveIndiaPlace({
          textQuery: point.searchQuery || `${point.name} India`,
          fallbackName: point.name,
        });

        if (!found) {
          return;
        }

        const targetDayId =
          activeTrip?.days.some((d) => d.id === addTargetDayId)
            ? addTargetDayId
            : activeTrip?.days[0]?.id ?? 'day_1';

        const now = Date.now();
        const newStop: RoadTripStop = {
          id: `stop_${now}_${Math.random().toString(36).slice(2, 7)}`,
          dayId: targetDayId,
          placeId: found.placeId,
          name: found.name,
          address: found.address,
          location: found.location,
          category: point.category,
          scenicNotes: point.scenicNotes || point.whyItFits,
          bestTime: point.bestTime,
          cachedAt: now,
        };

        handleAddStop(newStop);
      } catch (err: unknown) {
        notifyQuotaExceededIfApplicable(err);
        console.error('Failed to add suggested stop:', err);
      } finally {
        setAddingSuggestionQuery(null);
      }
    },
    [
      addingSuggestionQuery,
      activeTrip,
      addTargetDayId,
      handleAddStop,
    ]
  );

  const handleUpdateStop = useCallback(
    (stopId: string, patch: Partial<RoadTripStop>) => {
      updateActiveTrip((prev) => ({
        ...prev,
        stops: prev.stops.map((s) =>
          s.id === stopId ? { ...s, ...patch } : s
        ),
      }));
    },
    [updateActiveTrip]
  );

  const handleDeleteStop = useCallback(
    (stopId: string) => {
      updateActiveTrip((prev) => ({
        ...prev,
        stops: removeStopAndCleanup(prev.stops, stopId),
      }));
      if (selectedStopId === stopId) {
        setSelectedStopId(null);
      }
    },
    [updateActiveTrip, selectedStopId]
  );

  const handleMoveStep = useCallback(
    (stopId: string, direction: 'up' | 'down') => {
      updateActiveTrip((prev) => {
        const idx = prev.stops.findIndex((s) => s.id === stopId);
        if (idx === -1) return prev;
        const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
        if (targetIdx < 0 || targetIdx >= prev.stops.length) return prev;
        const targetDayId = prev.stops[targetIdx].dayId;
        const nextStops = reorderStops(prev.stops, idx, targetIdx, targetDayId);
        return {
          ...prev,
          stops: normalizeStopsByDayOrder(nextStops, prev.days),
        };
      });
    },
    [updateActiveTrip]
  );

  const handleMoveToDay = useCallback(
    (stopId: string, targetDayId: string) => {
      updateActiveTrip((prev) => ({
        ...prev,
        stops: moveStopToDay(prev.stops, prev.days, stopId, targetDayId),
      }));
    },
    [updateActiveTrip]
  );

  // Drag & Drop handlers
  const handleDragStartStop = useCallback(
    (e: DragEvent<HTMLDivElement>, stopId: string) => {
      setDraggedStopId(stopId);
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', stopId);
    },
    []
  );

  const handleDragOverStop = useCallback(
    (e: DragEvent<HTMLDivElement>, stopId: string) => {
      e.preventDefault();
      e.stopPropagation();
      e.dataTransfer.dropEffect = 'move';
      if (dragOverStopId !== stopId) {
        setDragOverStopId(stopId);
      }
    },
    [dragOverStopId]
  );

  const handleDropOnStop = useCallback(
    (e: DragEvent<HTMLDivElement>, targetStopId: string) => {
      e.preventDefault();
      e.stopPropagation();
      const sourceId = draggedStopId || e.dataTransfer.getData('text/plain');
      setDragOverStopId(null);
      setDragOverDayId(null);
      setDraggedStopId(null);

      if (!sourceId || sourceId === targetStopId) return;

      updateActiveTrip((prev) => {
        const fromIdx = prev.stops.findIndex((s) => s.id === sourceId);
        const toIdx = prev.stops.findIndex((s) => s.id === targetStopId);
        if (fromIdx === -1 || toIdx === -1) return prev;
        const targetDayId = prev.stops[toIdx].dayId;
        const reordered = reorderStops(prev.stops, fromIdx, toIdx, targetDayId);
        return {
          ...prev,
          stops: normalizeStopsByDayOrder(reordered, prev.days),
        };
      });
    },
    [draggedStopId, updateActiveTrip]
  );

  const handleDragOverDayZone = useCallback(
    (e: DragEvent<HTMLDivElement>, dayId: string) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      if (dragOverDayId !== dayId) {
        setDragOverDayId(dayId);
      }
    },
    [dragOverDayId]
  );

  const handleDropOnDayZone = useCallback(
    (e: DragEvent<HTMLDivElement>, dayId: string) => {
      e.preventDefault();
      const sourceId = draggedStopId || e.dataTransfer.getData('text/plain');
      setDragOverStopId(null);
      setDragOverDayId(null);
      setDraggedStopId(null);

      if (!sourceId) return;
      updateActiveTrip((prev) => ({
        ...prev,
        stops: moveStopToDay(prev.stops, prev.days, sourceId, dayId),
      }));
    },
    [draggedStopId, updateActiveTrip]
  );

  const handleDragEnd = useCallback(() => {
    setDraggedStopId(null);
    setDragOverStopId(null);
    setDragOverDayId(null);
  }, []);

  const tripSummary = useMemo(() => {
    if (!activeTrip) return null;
    return computeDaySummaries(
      activeTrip.days,
      activeTrip.stops,
      activeDayFilter === 'all' ? legs : fullTripLegs
    );
  }, [activeTrip, legs, fullTripLegs, activeDayFilter]);

  const legByToStopId = useMemo(() => {
    const map: Record<string, RouteLegSummary> = {};
    legs.forEach((leg) => {
      map[leg.toStopId] = leg;
    });
    return map;
  }, [legs]);

  const visibleDays = useMemo(() => {
    if (!activeTrip) return [];
    if (activeDayFilter === 'all') return activeTrip.days;
    return activeTrip.days.filter((d) => d.id === activeDayFilter);
  }, [activeTrip, activeDayFilter]);

  const visibleMapStops = useMemo(() => {
    if (!activeTrip) return [];
    if (activeDayFilter === 'all') return activeTrip.stops;
    return activeTrip.stops.filter((s) => s.dayId === activeDayFilter);
  }, [activeTrip, activeDayFilter]);

  return (
    <div id="top" className="flex min-h-0 flex-1 flex-col">
      {/* Top Bar Contract: 3 zones */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-[#E4DDD0] bg-white px-3.5 sm:px-5 lg:gap-8">
        {/* Zone 1: Vatsaru Brand Wordmark + Custom Traveller Emblem */}
        <button
          type="button"
          onClick={() => setViewMode('overview')}
          aria-label="Go to Vatsaru Overview"
          className="text-left transition-opacity hover:opacity-85 whitespace-nowrap shrink-0"
        >
          <span className="hidden sm:inline-flex">
            <VatsaruLogo variant="primary" tone="light" size={36} />
          </span>
          <span className="inline-flex items-center gap-2 sm:hidden">
            <VatsaruLogo variant="compact" tone="light" size={30} />
            <span className="font-display text-base font-bold uppercase tracking-[0.06em] text-[#1C1F22]">
              Vatsaru
            </span>
          </span>
        </button>

        {/* Zone 2: Single-line navigation links */}
        <nav
          aria-label="Workspace actions"
          className="hidden md:flex items-center gap-3.5 lg:gap-5 text-[13px] lg:text-sm font-medium text-[#4A5058]"
        >
          <button
            type="button"
            onClick={() => setViewMode('overview')}
            className={`hover:text-[#1E4D3B] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 ${
              viewMode === 'overview' ? 'font-semibold text-[#1E4D3B] underline' : ''
            }`}
          >
            Overview
          </button>
          <button
            type="button"
            onClick={() => setViewMode('planner')}
            className={`hover:text-[#1E4D3B] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 ${
              viewMode === 'planner' ? 'font-semibold text-[#1E4D3B] underline' : ''
            }`}
          >
            <span className="hidden lg:inline">Trip </span>Planner
          </button>
          <button
            type="button"
            onClick={() => {
              clearGenerateError();
              setIsAIBuilderOpen(true);
            }}
            className="inline-flex items-center gap-1 font-semibold text-[#1E4D3B] hover:text-[#163A2C] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#D97724]" aria-hidden="true" />
            AI<span className="hidden lg:inline"> Trip</span> Builder
          </button>
          <button
            type="button"
            onClick={() => setIsTripsModalOpen(true)}
            className="hover:text-[#1E4D3B] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            <span className="hidden lg:inline">Starter </span>Routes
          </button>
          <button
            type="button"
            onClick={() => {
              clearGroupError();
              setIsGroupModalOpen(true);
            }}
            className={`inline-flex items-center gap-1 hover:text-[#1E4D3B] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 ${
              activeGroupId ? 'font-semibold text-[#1E4D3B]' : ''
            }`}
          >
            <Users className="h-3.5 w-3.5" aria-hidden="true" />
            {activeGroupId
              ? `Group (${members.length || 1})`
              : user
                ? 'Group Trip'
                : 'Sign In / Crew'}
          </button>
          <button
            type="button"
            onClick={() => setIsExportModalOpen(true)}
            disabled={!activeTrip}
            className="hover:text-[#1E4D3B] hover:underline underline-offset-4 transition-colors disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            Export
          </button>
        </nav>

        {/* Zone 3: Install App + Mobile Switch + Primary Action */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() =>
              setViewMode((prev) => (prev === 'overview' ? 'planner' : 'overview'))
            }
            className="inline-flex min-h-[34px] items-center rounded-lg border border-[#E4DDD0] bg-[#FAF8F3] px-2.5 py-1 text-xs font-semibold text-[#1C1F22] hover:bg-[#EFE9DC] md:hidden whitespace-nowrap shrink-0"
          >
            {viewMode === 'overview' ? 'Planner' : 'Overview'}
          </button>
          <PWAInstallButton />
          <button
            type="button"
            onClick={() => setIsTripsModalOpen(true)}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#1E4D3B] px-3 sm:px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#163A2C] whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            New Trip
          </button>
        </div>
      </header>

      {/* Mobile Planner View Switcher (keeps sticky bar minimal under 15% mobile height) */}
      {viewMode === 'planner' && (
        <div className="flex items-center justify-between gap-2 border-b border-[#E4DDD0] bg-white px-3.5 py-2 lg:hidden">
          <div
            className="flex items-center gap-1 rounded-lg bg-[#F5F2EB] p-1"
            role="tablist"
            aria-label="Mobile workspace view"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mobilePane === 'itinerary'}
              onClick={() => setMobilePane('itinerary')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                mobilePane === 'itinerary'
                  ? 'bg-white text-[#1C1F22] shadow-xs'
                  : 'text-[#5C636B]'
              }`}
            >
              <ListOrdered className="h-3.5 w-3.5" aria-hidden="true" />
              Itinerary
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mobilePane === 'map'}
              onClick={() => setMobilePane('map')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                mobilePane === 'map'
                  ? 'bg-white text-[#1C1F22] shadow-xs'
                  : 'text-[#5C636B]'
              }`}
            >
              <MapIcon className="h-3.5 w-3.5" aria-hidden="true" />
              Map
            </button>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                clearGroupError();
                setIsGroupModalOpen(true);
              }}
              className={`inline-flex items-center gap-1 text-xs font-semibold hover:underline whitespace-nowrap shrink-0 ${
                activeGroupId ? 'text-[#1E4D3B]' : 'text-[#3F454C]'
              }`}
            >
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
              {activeGroupId ? `Crew (${members.length || 1})` : 'Crew'}
            </button>
            <button
              type="button"
              onClick={() => {
                clearGenerateError();
                setIsAIBuilderOpen(true);
              }}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#1E4D3B] hover:underline whitespace-nowrap shrink-0"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#D97724]" aria-hidden="true" />
              AI
            </button>
            <button
              type="button"
              onClick={() => setIsExportModalOpen(true)}
              disabled={!activeTrip}
              className="text-xs font-semibold text-[#1E4D3B] hover:underline disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              Export
            </button>
          </div>
        </div>
      )}

      {viewMode === 'overview' ? (
        <VatsaruLandingView
          hasActiveTrip={Boolean(activeTrip)}
          isHydrating={isHydrating}
          onOpenPlanner={() => setViewMode('planner')}
          onOpenAIBuilder={() => {
            clearGenerateError();
            setIsAIBuilderOpen(true);
          }}
          onOpenGroupModal={() => {
            clearGroupError();
            setIsGroupModalOpen(true);
          }}
          onOpenStarterModal={() => setIsTripsModalOpen(true)}
          onSelectTemplate={(tpl) => void handleLoadStarter(tpl)}
        />
      ) : (
        /* Main Split-Pane Workspace */
        <main className="flex min-h-0 flex-1 flex-col lg:flex-row">
          {/* Left Itinerary Pane */}
          <aside
            aria-label="Road trip itinerary planner"
            className={`${
              mobilePane === 'itinerary' ? 'flex' : 'hidden'
            } min-h-0 w-full flex-col border-r border-[#E4DDD0] bg-[#FAF8F3] lg:flex lg:w-[460px] xl:w-[500px] lg:shrink-0`}
          >
            {/* Active Trip Overview & Toolbar */}
            {activeTrip ? (
              <div className="border-b border-[#E4DDD0] bg-white px-4 pt-3.5 pb-3">
                <div className="flex items-start justify-between gap-3">
                  {isEditingTripTitle ? (
                    <div className="flex flex-1 flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={draftTripTitle}
                        onChange={(e) => setDraftTripTitle(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Escape') {
                            setIsEditingTripTitle(false);
                          } else if (e.key === 'Enter') {
                            updateActiveTrip((prev) => ({
                              ...prev,
                              name: draftTripTitle.trim() || prev.name,
                              category: draftTripCategory,
                            }));
                            setIsEditingTripTitle(false);
                          }
                        }}
                        aria-label="Trip name"
                        className="min-w-[160px] flex-1 rounded-lg border border-[#E4DDD0] px-2.5 py-1 font-display text-base font-semibold text-[#1C1F22] focus:border-[#1E4D3B] focus:outline-none"
                      />
                      <select
                        aria-label="Trip category"
                        value={draftTripCategory}
                        onChange={(e) =>
                          setDraftTripCategory(e.target.value as TripCategory)
                        }
                        className="rounded-lg border border-[#E4DDD0] bg-white px-2 py-1 text-xs font-medium text-[#1C1F22] focus:border-[#1E4D3B] focus:outline-none"
                      >
                        {TRIP_CATEGORIES.map((cat) => (
                          <option key={cat.id} value={cat.id}>
                            {cat.label}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => {
                          updateActiveTrip((prev) => ({
                            ...prev,
                            name: draftTripTitle.trim() || prev.name,
                            category: draftTripCategory,
                          }));
                          setIsEditingTripTitle(false);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#1E4D3B] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#163A2C]"
                      >
                        <Check className="h-3 w-3" aria-hidden="true" />
                        Save
                      </button>
                    </div>
                  ) : (
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <h1 className="truncate font-display text-lg font-semibold text-[#1C1F22]">
                          {activeTrip.name}
                        </h1>
                        <button
                          type="button"
                          onClick={() => {
                            setDraftTripTitle(activeTrip.name);
                            setDraftTripCategory(
                              normalizeTripCategory(activeTrip.category)
                            );
                            setIsEditingTripTitle(true);
                          }}
                          aria-label="Edit trip title and category"
                          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#787F87] hover:bg-[#FAF8F3] hover:text-[#1C1F22]"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                      {tripSummary && (
                        <p className="mt-0.5 flex flex-wrap items-center text-xs text-[#5C636B] tabular-nums">
                          <span className="inline-flex items-center gap-1 font-medium text-[#1E4D3B]">
                            <TripCategoryIcon
                              category={normalizeTripCategory(activeTrip.category)}
                              className="h-3 w-3"
                            />
                            {
                              TRIP_CATEGORY_META[
                                normalizeTripCategory(activeTrip.category)
                              ].shortLabel
                            }
                          </span>
                          <span className="mx-1.5 text-[#9E978B]" aria-hidden="true">
                            {' '}·{' '}
                          </span>
                          {tripSummary.totalStops}{' '}
                          {tripSummary.totalStops === 1 ? 'stop' : 'stops'}
                          <span className="mx-1.5 text-[#9E978B]" aria-hidden="true">
                            {' '}·{' '}
                          </span>
                          {tripSummary.totalDays}{' '}
                          {tripSummary.totalDays === 1 ? 'day' : 'days'}
                          {tripSummary.totalDistanceMeters > 0 && (
                            <>
                              <span
                                className="mx-1.5 text-[#9E978B]"
                                aria-hidden="true"
                              >
                                {' '}·{' '}
                              </span>
                              <span className="font-mono text-[#1C1F22]">
                                {formatDuration(tripSummary.totalDurationMillis)}
                              </span>
                              <span
                                className="mx-1.5 text-[#9E978B]"
                                aria-hidden="true"
                              >
                                {' '}·{' '}
                              </span>
                              <span className="font-mono text-[#1C1F22]">
                                {formatDistance(
                                  tripSummary.totalDistanceMeters,
                                  unit
                                )}
                              </span>
                            </>
                          )}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Distance unit segmented toggle */}
                  <div
                    className="flex shrink-0 items-center rounded-lg bg-[#F5F2EB] p-0.5"
                    role="group"
                    aria-label="Distance units"
                  >
                    {(['km', 'mi'] as const).map((u) => (
                      <button
                        key={u}
                        type="button"
                        onClick={() => setUnit(u)}
                        className={`rounded-md px-2 py-1 font-mono text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                          unit === u
                            ? 'bg-white text-[#1C1F22] shadow-xs'
                            : 'text-[#5C636B] hover:text-[#1C1F22]'
                        }`}
                      >
                        {u}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Day filter segmented bar + Add Day */}
                <div className="mt-3 flex items-center justify-between gap-2">
                  <div
                    className="flex items-center gap-1 overflow-x-auto pb-0.5"
                    role="tablist"
                    aria-label="Filter itinerary by day"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={activeDayFilter === 'all'}
                      onClick={() => setActiveDayFilter('all')}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        activeDayFilter === 'all'
                          ? 'bg-[#1C1F22] text-white'
                          : 'bg-[#F5F2EB] text-[#4A5058] hover:bg-[#E8E2D5] hover:text-[#1C1F22]'
                      }`}
                    >
                      All Days
                    </button>
                    {activeTrip.days.map((day) => (
                      <button
                        key={day.id}
                        type="button"
                        role="tab"
                        aria-selected={activeDayFilter === day.id}
                        onClick={() => setActiveDayFilter(day.id)}
                        className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                          activeDayFilter === day.id
                            ? 'bg-[#1C1F22] text-white'
                            : 'bg-[#F5F2EB] text-[#4A5058] hover:bg-[#E8E2D5] hover:text-[#1C1F22]'
                        }`}
                      >
                        Day {day.dayNumber}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={handleAddDay}
                    className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-[#1E4D3B] hover:bg-[#EAF1ED] whitespace-nowrap shrink-0"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    Add Day
                  </button>
                </div>
              </div>
            ) : (
              <div className="border-b border-[#E4DDD0] bg-white px-4 py-4">
                <h1 className="font-display text-lg font-semibold text-[#1C1F22]">
                  Road Trip Planner
                </h1>
                <p className="mt-0.5 text-xs text-[#5C636B]">
                  Search a destination below or load a curated scenic route.
                </p>
              </div>
            )}

            {/* Place Autocomplete & AI Next-Stop Predictor */}
            <StopSearchBox
              activeTrip={activeTrip}
              days={
                activeTrip?.days ?? [
                  {
                    id: 'day_1',
                    dayNumber: 1,
                    title: 'Day 1',
                    subtitle: '',
                  },
                ]
              }
              selectedDayId={addTargetDayId}
              defaultCategory={getDefaultStopCategoryForTrip(
                normalizeTripCategory(activeTrip?.category)
              )}
              onSelectDayId={setAddTargetDayId}
              onAddStop={handleAddStop}
              onPredictStops={predictNextStops}
            />

            {/* Scrollable Day-by-Day Itinerary + Group POVs + Vatsaru Copilot Insights */}
            <div className="itinerary-scroll flex-1 overflow-y-auto">
              {user && activeGroupId && activeTrip && (
                <GroupPovPanel
                  groupId={activeGroupId}
                  currentUid={user.uid}
                  ownerId={activeGroupDoc?.ownerId || ''}
                  members={members}
                  povs={povs}
                  stops={activeTrip.stops}
                  selectedStop={selectedStop}
                  onAddPov={addGroupPov}
                  onUpdatePov={updateGroupPov}
                  onDeletePov={deleteGroupPov}
                  onExitGroupMode={() => {
                    setLegs([]);
                    setActiveDayFilter('all');
                    setSelectedStopId(null);
                    setActiveGroupId(null);
                  }}
                />
              )}

              {activeTrip &&
                activeTrip.stops.length > 0 &&
                !isHydrating &&
                !isWaitingForGroupLoad && (
                  <VatsaruInsightsPanel
                    insights={insights}
                    selectedStop={selectedStop}
                    isAnalyzing={isAnalyzing}
                    error={insightsError}
                    addingSuggestionQuery={addingSuggestionQuery}
                    onRefresh={() => {
                      if (activeTrip) {
                        void fetchTripInsights(activeTrip, selectedStop, true);
                      }
                    }}
                    onAddSuggestedPoint={(point) =>
                      void handleAddSuggestedPoint(point)
                    }
                  />
                )}

              {isHydrating || isWaitingForGroupLoad ? (
                <VatsaruSplashScreen
                  message={
                    isWaitingForGroupLoad
                      ? 'Syncing shared group route and crew POVs...'
                      : 'Mapping Indian routes and preparing your workspace...'
                  }
                />
              ) : hydrateError && !activeTrip ? (
                <div className="m-4 rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800">
                  <p className="font-medium">{hydrateError}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void handleLoadStarter(STARTER_TRIP_TEMPLATES[0])}
                      className="inline-flex items-center gap-1 rounded-lg bg-white px-3 py-1.5 font-semibold text-rose-900 shadow-xs hover:bg-rose-100"
                    >
                      <RotateCcw className="h-3 w-3" aria-hidden="true" />
                      Retry Starter Route
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCreateBlankTrip('My Road Trip')}
                      className="rounded-lg border border-rose-200 px-3 py-1.5 font-semibold text-rose-900 hover:bg-rose-100"
                    >
                      Start Blank Trip
                    </button>
                  </div>
                </div>
              ) : !activeTrip ? (
                <div className="m-4 rounded-xl border border-dashed border-[#D6C3A5] bg-white p-6 text-center">
                  <Compass
                    className="mx-auto h-7 w-7 text-[#1E4D3B]"
                    aria-hidden="true"
                  />
                  <h2 className="mt-2 font-display text-base font-semibold text-[#1C1F22]">
                    Start mapping your road trip
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-[#5C636B]">
                    Add scenic stops using the search bar above, or load a curated
                    multi-day route to customize.
                  </p>
                  <div className="mt-4 flex flex-wrap justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        clearGenerateError();
                        setIsAIBuilderOpen(true);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E4D3B] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#163A2C]"
                    >
                      <Sparkles className="h-3.5 w-3.5 text-[#D97724]" aria-hidden="true" />
                      Generate Trip with Vatsaru AI
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void handleLoadStarter(STARTER_TRIP_TEMPLATES[0])
                      }
                      className="rounded-lg border border-[#E4DDD0] bg-[#FAF8F3] px-3.5 py-2 text-xs font-semibold text-[#1C1F22] hover:bg-[#EFE9DC]"
                    >
                      Load Konkan Route
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCreateBlankTrip('My Vatsaru Road Trip')}
                      className="rounded-lg border border-[#E4DDD0] bg-white px-3.5 py-2 text-xs font-semibold text-[#1C1F22] hover:bg-[#FAF8F3]"
                    >
                      Create Blank Trip
                    </button>
                  </div>
                </div>
              ) : (
                <div className="divide-y divide-[#E4DDD0]/80">
                  {visibleDays.map((day) => {
                    const dayIndex = activeTrip.days.findIndex(
                      (d) => d.id === day.id
                    );
                    const dayStops = activeTrip.stops.filter(
                      (s) => s.dayId === day.id
                    );
                    return (
                      <DaySection
                        key={day.id}
                        day={day}
                        dayIndex={dayIndex}
                        totalDays={activeTrip.days.length}
                        dayStops={dayStops}
                        allStops={activeTrip.stops}
                        days={activeTrip.days}
                        daySummary={tripSummary?.byDay[day.id]}
                        legByToStopId={legByToStopId}
                        selectedStopId={selectedStopId}
                        dragOverStopId={dragOverStopId}
                        dragOverDayId={dragOverDayId}
                        unit={unit}
                        onSelectStop={(id) => {
                          setSelectedStopId(id);
                          if (id && window.innerWidth < 1024) {
                            setMobilePane('map');
                          }
                        }}
                        onUpdateDay={handleUpdateDay}
                        onDeleteDay={handleDeleteDay}
                        onUpdateStop={handleUpdateStop}
                        onDeleteStop={handleDeleteStop}
                        onMoveStep={handleMoveStep}
                        onMoveToDay={handleMoveToDay}
                        onDragStartStop={handleDragStartStop}
                        onDragOverStop={handleDragOverStop}
                        onDropOnStop={handleDropOnStop}
                        onDragOverDayZone={handleDragOverDayZone}
                        onDropOnDayZone={handleDropOnDayZone}
                        onDragEnd={handleDragEnd}
                      />
                    );
                  })}
                </div>
              )}

              <VatsaruFooter
                compact
                onNavigateOverview={() => setViewMode('overview')}
                onNavigatePlanner={() => setViewMode('planner')}
                onOpenAIBuilder={() => {
                  clearGenerateError();
                  setIsAIBuilderOpen(true);
                }}
                onOpenStarterRoutes={() => setIsTripsModalOpen(true)}
                onOpenGroupModal={() => {
                  clearGroupError();
                  setIsGroupModalOpen(true);
                }}
              />
            </div>
          </aside>

          {/* Right Interactive Google Map Pane */}
          <section
            aria-label="Interactive road trip map"
            className={`${
              mobilePane === 'map' ? 'flex' : 'hidden'
            } min-h-[360px] flex-1 lg:flex`}
          >
            <RouteMapView
              days={activeTrip?.days ?? []}
              stops={visibleMapStops}
              visibleStops={visibleMapStops}
              legs={activeDayFilter === 'all' ? legs : selectedDayLegs}
              selectedStopId={selectedStopId}
              unit={unit}
              onSelectStop={setSelectedStopId}
              routeScope={activeDayFilter === 'all' ? 'all' : 'day'}
              onLegsComputed={(nextLegs) => {
                setLegs(nextLegs);
                if (activeDayFilter === 'all') {
                  setFullTripLegs(nextLegs);
                } else {
                  setSelectedDayLegs(nextLegs);
                }
              }}
            />
          </section>
        </main>
      )}

      {/* Modals */}
      <TripsLibraryModal
        isOpen={isTripsModalOpen}
        trips={trips}
        activeTripId={activeGroupId ? null : localActiveTripId}
        isHydrating={isHydrating}
        onClose={() => setIsTripsModalOpen(false)}
        onSelectSavedTrip={(id) => {
          setActiveGroupId(null);
          setLegs([]);
          setLocalActiveTripId(id);
          setActiveDayFilter('all');
          setSelectedStopId(null);
          setViewMode('planner');
        }}
        onDeleteTrip={deleteTrip}
        onLoadStarter={(tpl) => void handleLoadStarter(tpl)}
        onCreateBlankTrip={handleCreateBlankTrip}
        onOpenAIBuilder={() => {
          clearGenerateError();
          setIsAIBuilderOpen(true);
        }}
        onOpenGroupModal={() => {
          clearGroupError();
          setIsGroupModalOpen(true);
        }}
      />

      <AITripBuilderModal
        isOpen={isAIBuilderOpen}
        isBusy={isGeneratingTrip || isHydrating}
        error={generateError || hydrateError}
        onClose={() => setIsAIBuilderOpen(false)}
        onGenerate={handleGenerateAITrip}
      />

      <ExportItineraryModal
        isOpen={isExportModalOpen}
        trip={activeTrip}
        legs={legs}
        unit={unit}
        onClose={() => setIsExportModalOpen(false)}
      />

      <GroupTripModal
        key={isGroupModalOpen ? pendingInviteCode || 'open' : 'closed'}
        isOpen={isGroupModalOpen}
        user={user}
        isSigningIn={isSigningIn}
        authError={authError}
        activeLocalTrip={localActiveTrip}
        activeGroupId={activeGroupId}
        userGroupRefs={userGroupRefs}
        groupBusy={groupBusy}
        groupError={groupError}
        pendingInviteCode={pendingInviteCode}
        onClose={() => setIsGroupModalOpen(false)}
        onSignIn={() => void signInWithGoogle()}
        onSignOut={() => void signOutUser()}
        onHostGroupTrip={() => {
          const base = activeTrip || localActiveTrip;
          if (!base) return;
          void createGroupTrip(base).then(() => {
            setViewMode('planner');
          });
        }}
        onJoinByCode={(codeOrUrl) => {
          void joinGroupTripByCode(codeOrUrl).then((ok) => {
            if (ok) {
              setLegs([]);
              setActiveDayFilter('all');
              setSelectedStopId(null);
              setViewMode('planner');
            }
          });
        }}
        onSelectGroupTrip={(nextGroupId) => {
          setLegs([]);
          setActiveDayFilter('all');
          setSelectedStopId(null);
          setActiveGroupId(nextGroupId);
          setViewMode('planner');
        }}
        onLeaveGroupTrip={(gid) => leaveGroupTrip(gid)}
      />
    </div>
  );
}

export default function App() {
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  useEffect(() => {
    const onQuotaExceeded = () => setQuotaExceeded(true);
    window.addEventListener(QUOTA_EXCEEDED_EVENT, onQuotaExceeded);
    return () => {
      window.removeEventListener(QUOTA_EXCEEDED_EVENT, onQuotaExceeded);
    };
  }, []);

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[#F5F2EB] text-[#1C1F22]">
      {quotaExceeded && (
        <div className="sticky top-0 z-50 border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-center text-xs text-amber-900 shadow-sm md:text-sm">
          Geoapify quota or service availability limit reached. Please wait before retrying location or routing requests.
        </div>
      )}

      <RoadTripPlannerWorkspace />

      <OfflineIndicator />
    </div>
  );
}
