import { Store } from '@prisma/client';

const EARTH_RADIUS_KM = 6371;

// Great-circle distance between two lat/lng points, in kilometres.
export function distanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_KM * c;
}

// Ray-casting point-in-polygon test, for the precise delivery-area
// boundary an admin traces on the map (as opposed to the radius-circle
// fallback below). `polygon` is an ordered ring of {lat,lng} vertices.
function pointInPolygon(lat: number, lng: number, polygon: { lat: number; lng: number }[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].lng;
    const yi = polygon[i].lat;
    const xj = polygon[j].lng;
    const yj = polygon[j].lat;
    const intersects =
      yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi;
    if (intersects) inside = !inside;
  }
  return inside;
}

function isValidZone(zone: unknown): zone is { lat: number; lng: number }[] {
  return (
    Array.isArray(zone) &&
    zone.length >= 3 &&
    zone.every((p) => p && typeof p.lat === 'number' && typeof p.lng === 'number')
  );
}

// The nearest open store that delivers to a point, or null. Used both for
// "do you deliver here?" and when the order is placed, so the two can't
// give a customer different answers.
export function nearestServingStore(
  stores: Store[],
  lat: number,
  lng: number,
): { store: Store; distanceKm: number } | null {
  let nearest: { store: Store; distanceKm: number } | null = null;
  for (const store of stores) {
    const d = distanceKm(lat, lng, store.lat, store.lng);
    const serves = isValidZone(store.deliveryZone)
      ? pointInPolygon(lat, lng, store.deliveryZone)
      : d <= store.serviceRadiusKm;
    if (serves && (!nearest || d < nearest.distanceKm)) nearest = { store, distanceKm: d };
  }
  return nearest;
}
