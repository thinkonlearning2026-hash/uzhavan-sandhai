import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,

  ScrollView,
  Switch,
  ActivityIndicator,
} from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import * as Location from 'expo-location';
import Ionicons from '@expo/vector-icons/Ionicons';
import { api, ApiError } from '../../lib/api';
import { Address } from '../../lib/types';
import { colors, radius, shadow, createStyles, useTheme } from '../../constants/theme';
import { useLocationContext, DEFAULT_LAT, DEFAULT_LNG } from '../../lib/location-context';

type LocationStatus = 'idle' | 'detecting' | 'detected' | 'denied' | 'error';

export default function NewAddressScreen() {
  useTheme();
  const router = useRouter();
  // With an id this edits that address; without one it adds a new one.
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { selectAddress, selectedAddress } = useLocationContext();
  const [original, setOriginal] = useState<Address | null>(null);
  // Set once we've warned that the typed address couldn't be found on the map.
  const [pinWarned, setPinWarned] = useState(false);
  const [label, setLabel] = useState('Home');
  const [line1, setLine1] = useState('');
  const [line2, setLine2] = useState('');
  const [landmark, setLandmark] = useState('');
  const [city, setCity] = useState('Dindigul');
  const [pincode, setPincode] = useState('');
  const [lat, setLat] = useState(DEFAULT_LAT);
  const [lng, setLng] = useState(DEFAULT_LNG);
  const [locationStatus, setLocationStatus] = useState<LocationStatus>('idle');
  const [isDefault, setIsDefault] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!id) return;
    api
      .get<Address[]>('/addresses')
      .then((all) => {
        const a = all.find((x) => x.id === id);
        if (!a) return setError('This address no longer exists.');
        setOriginal(a);
        setLabel(a.label ?? 'Home');
        setLine1(a.line1);
        setLine2(a.line2 ?? '');
        setLandmark(a.landmark ?? '');
        setCity(a.city);
        setPincode(a.pincode);
        setLat(a.lat ?? DEFAULT_LAT);
        setLng(a.lng ?? DEFAULT_LNG);
        setIsDefault(a.isDefault);
      })
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Could not load the address.'));
  }, [id]);

  // Pins the exact GPS spot (far more reliable than a typed address alone)
  // and reverse-geocodes it to prefill city/area/pincode — the customer
  // still has to type the house/flat number themselves, since no amount of
  // GPS precision can know that. If permission is denied or detection
  // fails, the form just falls back to fully manual entry, same as before
  // this existed.
  const useCurrentLocation = async () => {
    setLocationStatus('detecting');
    setError('');
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setLocationStatus('denied');
        return;
      }
      const pos = await Location.getCurrentPositionAsync({});
      setLat(pos.coords.latitude);
      setLng(pos.coords.longitude);

      try {
        const [place] = await Location.reverseGeocodeAsync({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        });
        if (place) {
          if (place.city) setCity(place.city);
          if (place.postalCode) setPincode(place.postalCode);
          const street = [place.street, place.district].filter(Boolean).join(', ');
          if (street) setLine2(street);
        }
      } catch {
        // Position is still good even if reverse-geocoding (turning it into
        // a readable address) fails — just skip the field prefill.
      }
      setLocationStatus('detected');
    } catch {
      setLocationStatus('error');
    }
  };

  const save = async () => {
    setError('');
    if (!line1.trim() || !city.trim() || !pincode.trim()) {
      setError('House/flat number, city and pincode are required.');
      return;
    }
    if (!/^[1-9]\d{5}$/.test(pincode.trim())) {
      setError('Enter a valid 6-digit pincode.');
      return;
    }
    if (id && !original) return;
    setLoading(true);
    try {
      // lat/lng only came from real GPS if "Use my current location" was
      // used. Otherwise they're still sitting at the generic default
      // (effectively the shop's own location) — saving that as-is would
      // make every manually-typed address look like it's right next to the
      // store: the delivery-area check would always pass, and a rider's
      // live ETA would be measured against the wrong destination. So for a
      // manual entry, try to turn the typed address into a real pin first
      // (device-native, no API key) and only fall back to the default if
      // that genuinely can't be resolved.
      let finalLat = lat;
      let finalLng = lng;
      // Editing only the door number or landmark keeps the pin already saved.
      const samePlace =
        !!original &&
        original.lat != null &&
        (original.line2 ?? '') === line2.trim() &&
        original.city === city.trim() &&
        original.pincode === pincode.trim();
      if (locationStatus !== 'detected' && !samePlace) {
        let found = false;
        try {
          const query = [line2, landmark, city, pincode].filter(Boolean).join(', ');
          const [hit] = await Location.geocodeAsync(query);
          if (hit) {
            finalLat = hit.latitude;
            finalLng = hit.longitude;
            found = true;
          }
        } catch {
          // Handled below, the same as an address that wasn't found.
        }
        if (!found && !pinWarned) {
          setPinWarned(true);
          setError(
            "We couldn't find this address on the map, so the rider may not find you easily. If you are there now, tap \"Use my current location\". Otherwise tap save again and the rider will call you.",
          );
          return;
        }
      }

      const body = {
        label: label.trim(),
        line1: line1.trim(),
        // Sent even when empty, so clearing a field while editing sticks.
        line2: line2.trim(),
        landmark: landmark.trim(),
        city: city.trim(),
        pincode: pincode.trim(),
        lat: finalLat,
        lng: finalLng,
        isDefault,
      };
      const saved = original
        ? await api.patch<Address>(`/addresses/${original.id}`, body)
        : await api.post<Address>('/addresses', body);
      if (!original || selectedAddress?.id === original.id) await selectAddress(saved);
      router.canGoBack() ? router.back() : router.replace('/(tabs)');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save address.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps="handled">
      {id && <Stack.Screen options={{ title: 'Edit Address' }} />}
      <View style={styles.card}>
        <Text style={styles.sectionLabel}>LABEL</Text>
        <View style={styles.chipsRow}>
          {['Home', 'Work', 'Other'].map((l) => (
            <Pressable
              key={l}
              style={[styles.chip, label === l && styles.chipActive]}
              onPress={() => setLabel(l)}
            >
              <Text style={[styles.chipText, label === l && styles.chipTextActive]}>{l}</Text>
            </Pressable>
          ))}
        </View>

        <Pressable
          style={[styles.locationBtn, locationStatus === 'detected' && styles.locationBtnDetected]}
          onPress={useCurrentLocation}
          disabled={locationStatus === 'detecting'}
        >
          {locationStatus === 'detecting' ? (
            <ActivityIndicator color={colors.primaryText} size="small" />
          ) : (
            <Ionicons
              name={locationStatus === 'detected' ? 'checkmark-circle' : 'locate'}
              size={18}
              color={colors.primaryText}
            />
          )}
          <Text style={styles.locationBtnText}>
            {locationStatus === 'detected' ? 'Location detected — check the details below' : 'Use my current location'}
          </Text>
        </Pressable>
        {locationStatus === 'denied' && (
          <Text style={styles.locationHint}>
            Location permission denied — no problem, just fill in your address below.
          </Text>
        )}
        {locationStatus === 'error' && (
          <Text style={styles.locationHint}>
            Couldn't detect your location — fill in your address below instead.
          </Text>
        )}

        <Text style={[styles.sectionLabel, { marginTop: 16 }]}>ADDRESS DETAILS</Text>
        <Field label="House / flat number *" value={line1} onChangeText={setLine1} placeholder="e.g. 12A, Ground Floor" />
        <Field label="Street, area" value={line2} onChangeText={setLine2} placeholder="Street, Area" />
        <Field label="Landmark" value={landmark} onChangeText={setLandmark} placeholder="Near..." />
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Field label="City *" value={city} onChangeText={setCity} placeholder="Dindigul" />
          </View>
          <View style={{ flex: 1 }}>
            <Field
              label="Pincode *"
              value={pincode}
              onChangeText={setPincode}
              placeholder="624001"
              keyboardType="number-pad"
              maxLength={6}
            />
          </View>
        </View>

        <View style={styles.switchRow}>
          <Text style={styles.switchLabel}>Set as default address</Text>
          <Switch
            value={isDefault}
            onValueChange={setIsDefault}
            trackColor={{ true: colors.primary }}
          />
        </View>

        {!!error && <Text style={styles.error}>{error}</Text>}

        <Pressable style={styles.cta} onPress={save} disabled={loading}>
          {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.ctaText}>Save Address</Text>}
        </Pressable>
      </View>
    </ScrollView>
  );
}

function Field(props: {
  label: string;
  value: string;
  onChangeText: (t: string) => void;
  placeholder?: string;
  keyboardType?: any;
  maxLength?: number;
}) {
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={styles.fieldLabel}>{props.label}</Text>
      <TextInput
        style={styles.input}
        value={props.value}
        onChangeText={props.onChangeText}
        placeholder={props.placeholder}
        placeholderTextColor={colors.textMuted}
        keyboardType={props.keyboardType}
        maxLength={props.maxLength}
      />
    </View>
  );
}

const styles = createStyles(() => ({
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 18, ...shadow },
  sectionLabel: { fontSize: 11, fontWeight: '700', color: colors.textMuted, marginTop: 6, marginBottom: 8, letterSpacing: 0.5 },
  chipsRow: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  chip: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, paddingHorizontal: 16, paddingVertical: 8 },
  chipActive: { backgroundColor: colors.primaryLight, borderColor: colors.primary },
  chipText: { color: colors.textMuted, fontWeight: '600', fontSize: 12 },
  chipTextActive: { color: colors.onPrimaryLight },
  locationBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: colors.primary,
    backgroundColor: colors.primaryLight,
    borderRadius: radius.md,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  locationBtnDetected: { borderStyle: 'dashed' },
  locationBtnText: { color: colors.onPrimaryLight, fontWeight: '700', fontSize: 13 },
  locationHint: { color: colors.textMuted, fontSize: 11, marginTop: 6, lineHeight: 16 },
  fieldLabel: { fontSize: 12, color: colors.textMuted, marginBottom: 6, fontWeight: '600' },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    height: 46,
    color: colors.text,
  },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 6, marginBottom: 10 },
  switchLabel: { color: colors.text, fontWeight: '600' },
  error: { color: colors.danger, marginBottom: 10, fontSize: 12 },
  cta: {
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  ctaText: { color: '#fff', fontWeight: '700' },
}));
