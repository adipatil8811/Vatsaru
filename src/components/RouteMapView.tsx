import { useEffect, useMemo, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import { Compass, RotateCcw, WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import type { DistanceUnit, RoadTripStop, RouteLegSummary, TripDay } from '../types/trip';
import { calculateRoute } from '../services/maps/routing';
import { formatDistance, formatDuration, getDayAccentColor } from '../utils/tripLogic';

interface RouteMapViewProps {
  days: TripDay[];
  stops: RoadTripStop[];
  visibleStops: RoadTripStop[];
  legs: RouteLegSummary[];
  selectedStopId: string | null;
  unit: DistanceUnit;
  onSelectStop: (stopId: string | null) => void;
  onLegsComputed: (legs: RouteLegSummary[]) => void;
  routeScope?: 'all' | 'day';
}

export function RouteMapView({
  days,
  stops,
  visibleStops,
  legs,
  selectedStopId,
  unit,
  onSelectStop,
  onLegsComputed,
  routeScope = 'all',
}: RouteMapViewProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const popupRef = useRef<maplibregl.Popup | null>(null);
  const requestIdRef = useRef(0);
  const isOnline = useOnlineStatus();
  const [retryTrigger, setRetryTrigger] = useState(0);
  const [routeState, setRouteState] = useState({
    loading: false,
    error: null as string | null,
    totalDistanceMeters: 0,
    totalDurationMillis: 0,
  });

  const mapKey = import.meta.env.VITE_GEOAPIFY_MAP_KEY || '';

  const dayInfoById = useMemo(() => {
    const result: Record<string, { dayNumber: number; color: string }> = {};
    days.forEach((day, index) => {
      result[day.id] = { dayNumber: day.dayNumber, color: getDayAccentColor(index) };
    });
    return result;
  }, [days]);

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current || !mapKey) return;
    const map = new maplibregl.Map({
      container: mapContainerRef.current,
      style: `https://maps.geoapify.com/v1/styles/osm-bright/style.json?apiKey=${encodeURIComponent(mapKey)}`,
      center: [79.0882, 21.1458],
      zoom: 4.5,
      attributionControl: {
        customAttribution: '© Geoapify © OpenStreetMap contributors',
      },
    });
    map.addControl(new maplibregl.NavigationControl({ showCompass: true }), 'top-right');
    map.addControl(
      new maplibregl.ScaleControl({ unit: unit === 'mi' ? 'imperial' : 'metric' }),
      'bottom-left'
    );
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [mapKey, unit]);

  useEffect(() => {
    if (!mapRef.current) return;
    markersRef.current.forEach((marker) => marker.remove());
    markersRef.current = [];

    visibleStops.forEach((stop, index) => {
      if (!Number.isFinite(stop.location.lat) || !Number.isFinite(stop.location.lng)) return;
      const dayMeta = dayInfoById[stop.dayId] ?? { dayNumber: 1, color: '#1E4D3B' };
      const element = document.createElement('button');
      element.type = 'button';
      element.className = `vatsaru-marker${selectedStopId === stop.id ? ' vatsaru-marker-selected' : ''}`;
      element.style.backgroundColor = dayMeta.color;
      element.setAttribute('aria-label', `${index + 1}. ${stop.name}, Day ${dayMeta.dayNumber}`);
      element.textContent = String(index + 1);
      element.onclick = () => onSelectStop(selectedStopId === stop.id ? null : stop.id);
      const marker = new maplibregl.Marker({ element })
        .setLngLat([stop.location.lng, stop.location.lat])
        .addTo(mapRef.current!);
      markersRef.current.push(marker);
    });

    if (visibleStops.length > 0) {
      const bounds = new maplibregl.LngLatBounds();
      visibleStops.forEach((stop) => bounds.extend([stop.location.lng, stop.location.lat]));
      if (!bounds.isEmpty()) mapRef.current.fitBounds(bounds, { padding: 70, maxZoom: 12 });
    }
  }, [visibleStops, dayInfoById, selectedStopId, onSelectStop]);

  useEffect(() => {
    if (!selectedStopId || !mapRef.current) {
      popupRef.current?.remove();
      return;
    }
    const stop = visibleStops.find((item) => item.id === selectedStopId);
    if (!stop) return;
    popupRef.current?.remove();
    const popup = new maplibregl.Popup({ closeButton: true, closeOnClick: false, offset: 18 })
      .setLngLat([stop.location.lng, stop.location.lat])
      .setHTML(`<div style="max-width:260px;color:#1C1F22"><strong>${stop.name.replace(/[<>]/g, '')}</strong><br/><span style="font-size:12px">${stop.address.replace(/[<>]/g, '')}</span></div>`)
      .addTo(mapRef.current);
    popup.on('close', () => onSelectStop(null));
    popupRef.current = popup;
  }, [selectedStopId, visibleStops, onSelectStop]);

  useEffect(() => {
    if (!mapRef.current) return;
    const map = mapRef.current;
    if (visibleStops.length < 2) {
      requestIdRef.current += 1;
      if (map.getLayer('vatsaru-route')) map.removeLayer('vatsaru-route');
      if (map.getSource('vatsaru-route')) map.removeSource('vatsaru-route');
      onLegsComputed([]);
      setRouteState({ loading: false, error: null, totalDistanceMeters: 0, totalDurationMillis: 0 });
      return;
    }
    if (!isOnline || !mapKey) {
      setRouteState({
        loading: false,
        error: isOnline ? 'Geoapify map key is not configured.' : 'Reconnect to calculate live route legs.',
        totalDistanceMeters: 0,
        totalDurationMillis: 0,
      });
      return;
    }

    const requestId = ++requestIdRef.current;
    setRouteState({ loading: true, error: null, totalDistanceMeters: 0, totalDurationMillis: 0 });
    onLegsComputed([]);

    const segmentSize = 26;
    void (async () => {
      try {
        const nextLegs: RouteLegSummary[] = [];
        const combinedGeometry: [number, number][] = [];
        let totalDistance = 0;
        let totalDuration = 0;

        for (let start = 0; start < visibleStops.length - 1; start += segmentSize - 1) {
          const segment = visibleStops.slice(start, Math.min(start + segmentSize, visibleStops.length));
          if (segment.length < 2) break;
          const route = await calculateRoute(
            segment.map((stop) => stop.location),
            'drive'
          );
          if (!route) continue;
          totalDistance += route.distanceMeters;
          totalDuration += route.durationMillis;
          if (route.geometry?.coordinates) combinedGeometry.push(...route.geometry.coordinates as [number, number][]);

          route.legs.forEach((leg, legIndex) => {
            const fromIndex = start + legIndex;
            const toIndex = fromIndex + 1;
            if (fromIndex >= visibleStops.length || toIndex >= visibleStops.length) return;
            nextLegs.push({
              legIndex: nextLegs.length,
              fromStopId: visibleStops[fromIndex].id,
              toStopId: visibleStops[toIndex].id,
              distanceMeters: leg.distanceMeters,
              durationMillis: leg.durationMillis,
            });
          });
        }

        if (requestId !== requestIdRef.current) return;
        if (nextLegs.length !== visibleStops.length - 1) {
          throw new Error('The route could not be calculated for every destination.');
        }

        const applySource = () => {
          if (!map.isStyleLoaded()) return;
          if (map.getLayer('vatsaru-route')) map.removeLayer('vatsaru-route');
          if (map.getSource('vatsaru-route')) map.removeSource('vatsaru-route');
          if (combinedGeometry.length > 1) {
            map.addSource('vatsaru-route', {
              type: 'geojson',
              data: { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: combinedGeometry } },
            });
            map.addLayer({
              id: 'vatsaru-route',
              type: 'line',
              source: 'vatsaru-route',
              layout: { 'line-join': 'round', 'line-cap': 'round' },
              paint: { 'line-color': '#1E4D3B', 'line-width': 5, 'line-opacity': 0.92 },
            });
            const bounds = new maplibregl.LngLatBounds();
            combinedGeometry.forEach((coordinate) => bounds.extend(coordinate));
            map.fitBounds(bounds, { padding: 70, maxZoom: 12 });
          }
        };
        if (map.isStyleLoaded()) applySource();
        else map.once('load', applySource);

        onLegsComputed(nextLegs);
        setRouteState({
          loading: false,
          error: null,
          totalDistanceMeters: totalDistance,
          totalDurationMillis: totalDuration,
        });
      } catch (error) {
        if (requestId !== requestIdRef.current) return;
        onLegsComputed([]);
        setRouteState({
          loading: false,
          error: error instanceof Error ? error.message : 'Unable to calculate route legs.',
          totalDistanceMeters: 0,
          totalDurationMillis: 0,
        });
      }
    })();
  }, [visibleStops, isOnline, mapKey, onLegsComputed, retryTrigger]);

  if (!mapKey) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-[#F5F2EB] p-6">
        <div className="max-w-md rounded-2xl border border-[#E4DDD0] bg-white p-6 text-center">
          <h2 className="text-base font-semibold">Map configuration required</h2>
          <p className="mt-2 text-sm text-[#5C636B]">
            Saved itineraries remain available. Configure <code>VITE_GEOAPIFY_MAP_KEY</code> and <code>GEOAPIFY_API_KEY</code>.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-full w-full bg-[#EAE4D7]" data-testid="map-container">
      <div ref={mapContainerRef} className="h-full w-full" />
      <div className="pointer-events-none absolute top-3 left-3 right-3 z-10">
        <div className="pointer-events-auto inline-flex items-center gap-2 rounded-xl border border-[#DED5C5] bg-white/95 px-3 py-2 text-xs shadow-sm">
          {!isOnline ? <WifiOff className="h-4 w-4 text-[#D97724]" /> : <Compass className="h-4 w-4 text-[#1E4D3B]" />}
          {routeState.loading ? <span>Calculating route legs...</span> : routeState.error ? (
            <span className="flex items-center gap-2 text-rose-700">{routeState.error}<button type="button" onClick={() => setRetryTrigger((count) => count + 1)} className="inline-flex items-center gap-1 rounded border px-2 py-0.5"><RotateCcw className="h-3 w-3" />Retry</button></span>
          ) : visibleStops.length >= 2 ? (
            <span className="font-semibold">{routeScope === 'day' ? 'Day route' : 'Full trip'} · {formatDuration(routeState.totalDurationMillis)} · {formatDistance(routeState.totalDistanceMeters, unit)}</span>
          ) : <span>{visibleStops.length} destination{visibleStops.length === 1 ? '' : 's'}</span>}
        </div>
      </div>
    </div>
  );
}
