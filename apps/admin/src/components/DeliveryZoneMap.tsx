import React, { useMemo } from 'react';
import { MapContainer, TileLayer, Polygon, Circle, Marker, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Button } from './ui';

// Default Leaflet marker icons reference image files by a relative path
// that Vite's bundler doesn't resolve — point them at the CDN copies
// instead, same fix everyone using react-leaflet + a bundler needs.
delete (L.Icon.Default.prototype as unknown as { _getIconUrl?: unknown })._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

export interface GeoPoint {
  lat: number;
  lng: number;
}

function ClickToAddPoint({ onAdd }: { onAdd: (p: GeoPoint) => void }) {
  useMapEvents({
    click(e) {
      onAdd({ lat: e.latlng.lat, lng: e.latlng.lng });
    },
  });
  return null;
}

export function DeliveryZoneMap({
  centerLat,
  centerLng,
  radiusKm,
  points,
  onChange,
}: {
  centerLat: number;
  centerLng: number;
  radiusKm: number;
  points: GeoPoint[];
  onChange: (points: GeoPoint[]) => void;
}) {
  const center = useMemo<[number, number]>(() => [centerLat, centerLng], [centerLat, centerLng]);

  return (
    <div>
      <div className="mb-2 overflow-hidden rounded-lg border border-gray-200" style={{ height: 380 }}>
        <MapContainer center={center} zoom={13} style={{ height: '100%', width: '100%' }}>
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <Marker position={center} />
          {points.length === 0 && (
            <Circle center={center} radius={radiusKm * 1000} pathOptions={{ color: '#9CA3AF', dashArray: '4 4' }} />
          )}
          {points.length > 0 && (
            <Polygon
              positions={points.map((p) => [p.lat, p.lng])}
              pathOptions={{ color: '#16A34A', fillColor: '#16A34A', fillOpacity: 0.15 }}
            />
          )}
          <ClickToAddPoint onAdd={(p) => onChange([...points, p])} />
        </MapContainer>
      </div>
      <div className="flex items-center justify-between">
        <p className="text-xs text-gray-400">
          {points.length === 0
            ? 'No custom boundary yet — the dashed circle (service radius) is used instead. Click on the map to start tracing your actual delivery area.'
            : `${points.length} point${points.length === 1 ? '' : 's'} placed${points.length < 3 ? ' — add at least 3 to form an area' : ''}. Click to add more.`}
        </p>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="secondary"
            className="px-3 py-1.5 text-xs"
            disabled={points.length === 0}
            onClick={() => onChange(points.slice(0, -1))}
          >
            Undo last point
          </Button>
          <Button
            type="button"
            variant="secondary"
            className="px-3 py-1.5 text-xs"
            disabled={points.length === 0}
            onClick={() => onChange([])}
          >
            Clear
          </Button>
        </div>
      </div>
    </div>
  );
}
