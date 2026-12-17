export function isValidCoordinate(lat: number, lng: number): boolean {
  return Number.isFinite(lat) && Number.isFinite(lng)
    && lat >= -90 && lat <= 90
    && lng >= -180 && lng <= 180;
}

export function geoJsonPosition(location: { lat: number; lng: number }): [number, number] {
  return [location.lng, location.lat];
}
