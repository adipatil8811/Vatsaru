import { useCallback, useRef, useState } from 'react';
import type {
  RoadTrip,
  RoadTripStop,
  StarterTripTemplate,
  TripDay,
} from '../types/trip';
import { notifyQuotaExceededIfApplicable } from '../utils/quotaEvents';
import { resolveIndiaPlace } from '../utils/resolveIndiaPlace';

export function useStarterTripHydrator() {
  const [isHydrating, setIsHydrating] = useState(false);
  const [hydrateError, setHydrateError] = useState<string | null>(null);
  const inFlightTemplateRef = useRef<string | null>(null);

  const hydrateTemplate = useCallback(
    async (template: StarterTripTemplate): Promise<RoadTrip | null> => {
      if (inFlightTemplateRef.current === template.id) return null;
      inFlightTemplateRef.current = template.id;

      setIsHydrating(true);
      setHydrateError(null);

      try {
        const days: TripDay[] = template.days.map((d, idx) => ({
          id: `day_${template.id}_${idx + 1}`,
          dayNumber: idx + 1,
          title: d.title,
          subtitle: d.subtitle,
        }));

        const resolvedStops: RoadTripStop[] = [];
        const now = Date.now();

        for (let i = 0; i < template.stops.length; i++) {
          const spec = template.stops[i];
          const found = await resolveIndiaPlace({
            textQuery: spec.searchQuery,
            fallbackName: spec.searchQuery,
          });

          if (found) {
            const targetDay = days[spec.dayIndex] ?? days[0];
            resolvedStops.push({
              id: `stop_${template.id}_${i}_${now}`,
              dayId: targetDay.id,
              placeId: found.placeId,
              name: found.name,
              address: found.address,
              location: found.location,
              category: spec.category,
              scenicNotes: spec.scenicNotes,
              bestTime: spec.bestTime,
              cachedAt: now,
              provider: 'geoapify',
              providerPlaceId: found.placeId,
            });
          } else {
            const targetDay = days[spec.dayIndex] ?? days[0];
            resolvedStops.push({
              id: `stop_unresolved_${template.id}_${i}_${now}`,
              dayId: targetDay.id,
              placeId: '',
              name: spec.searchQuery,
              address: 'Unresolved - verify this destination',
              location: { lat: 0, lng: 0 },
              category: spec.category,
              scenicNotes: spec.scenicNotes,
              bestTime: spec.bestTime,
              cachedAt: now,
              locationStatus: 'unresolved',
              resolutionError: 'No verified Geoapify location match was found.',
              resolvedAt: now,
            });
          }
        }

        if (resolvedStops.length === 0) {
          setHydrateError(
            'Could not resolve places for this starter route. Try searching stops manually.'
          );
          return null;
        }

        const unresolvedCount = resolvedStops.filter(
          (stop) => stop.locationStatus === 'unresolved'
        ).length;
        if (unresolvedCount > 0) {
          setHydrateError(
            `${unresolvedCount} of ${resolvedStops.length} destinations could not be verified. Review or replace unresolved stops before saving.`
          );
        }

        const trip: RoadTrip = {
          id: `trip_${template.id}_${now}`,
          name: template.name,
          subtitle: template.subtitle,
          category: template.category,
          days,
          stops: resolvedStops,
          updatedAt: now,
        };

        return trip;
      } catch (err: unknown) {
        notifyQuotaExceededIfApplicable(err);
        console.error('Failed to hydrate starter trip:', err);
        setHydrateError(
          err instanceof Error
            ? err.message
            : 'Unable to load starter route places right now.'
        );
        return null;
      } finally {
        inFlightTemplateRef.current = null;
        setIsHydrating(false);
      }
    },
    []
  );

  return {
    isHydrating,
    hydrateError,
    isPlacesReady: true,
    hydrateTemplate,
  };
}
