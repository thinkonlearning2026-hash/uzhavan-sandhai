import React from 'react';
import { StyleSheet } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { radius } from '../constants/theme';

// Native-only (iOS/Android) — react-native-maps has no web renderer, so the
// order screen falls back to a text-only distance/ETA card on web instead
// of importing this component there. Uses the platform default map
// provider (Apple Maps on iOS, Google on Android) so only an Android Maps
// API key is needed, not a separate iOS one.
export function TrackingMap({
  rider,
  destination,
}: {
  rider: { lat: number; lng: number };
  destination: { lat: number; lng: number };
}) {
  const midLat = (rider.lat + destination.lat) / 2;
  const midLng = (rider.lng + destination.lng) / 2;
  const latDelta = Math.max(Math.abs(rider.lat - destination.lat) * 1.8, 0.01);
  const lngDelta = Math.max(Math.abs(rider.lng - destination.lng) * 1.8, 0.01);

  return (
    <MapView
      style={styles.map}
      region={{ latitude: midLat, longitude: midLng, latitudeDelta: latDelta, longitudeDelta: lngDelta }}
    >
      <Marker coordinate={{ latitude: rider.lat, longitude: rider.lng }} title="Delivery partner" pinColor="#16A34A" />
      <Marker coordinate={{ latitude: destination.lat, longitude: destination.lng }} title="Your address" pinColor="#F97316" />
    </MapView>
  );
}

const styles = StyleSheet.create({
  map: { width: '100%', height: 180, borderRadius: radius.md, overflow: 'hidden' },
});
