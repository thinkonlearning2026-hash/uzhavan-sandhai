import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  ScrollView,
  Switch,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { api, ApiError } from '../../lib/api';
import { Address } from '../../lib/types';
import { colors, radius, shadow } from '../../constants/theme';
import { useLocationContext, DEFAULT_LAT, DEFAULT_LNG } from '../../lib/location-context';

export default function NewAddressScreen() {
  const router = useRouter();
  const { selectAddress } = useLocationContext();
  const [label, setLabel] = useState('Home');
  const [line1, setLine1] = useState('');
  const [line2, setLine2] = useState('');
  const [landmark, setLandmark] = useState('');
  const [city, setCity] = useState('Bengaluru');
  const [pincode, setPincode] = useState('');
  const [lat, setLat] = useState(String(DEFAULT_LAT));
  const [lng, setLng] = useState(String(DEFAULT_LNG));
  const [isDefault, setIsDefault] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const save = async () => {
    setError('');
    if (!line1.trim() || !city.trim() || !pincode.trim()) {
      setError('Address line, city and pincode are required.');
      return;
    }
    setLoading(true);
    try {
      const created = await api.post<Address>('/addresses', {
        label: label.trim() || undefined,
        line1: line1.trim(),
        line2: line2.trim() || undefined,
        landmark: landmark.trim() || undefined,
        city: city.trim(),
        pincode: pincode.trim(),
        lat: lat ? Number(lat) : undefined,
        lng: lng ? Number(lng) : undefined,
        isDefault,
      });
      await selectAddress(created);
      router.canGoBack() ? router.back() : router.replace('/(tabs)');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save address.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ padding: 16 }}>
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

        <Field label="Address line 1 *" value={line1} onChangeText={setLine1} placeholder="Flat / House no, Building" />
        <Field label="Address line 2" value={line2} onChangeText={setLine2} placeholder="Street, Area" />
        <Field label="Landmark" value={landmark} onChangeText={setLandmark} placeholder="Near..." />
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Field label="City *" value={city} onChangeText={setCity} placeholder="Bengaluru" />
          </View>
          <View style={{ flex: 1 }}>
            <Field
              label="Pincode *"
              value={pincode}
              onChangeText={setPincode}
              placeholder="560038"
              keyboardType="number-pad"
              maxLength={6}
            />
          </View>
        </View>

        <Text style={styles.sectionLabel}>LOCATION (for delivery distance)</Text>
        <Text style={styles.hint}>
          No live map is wired up yet — defaults to the store's own coordinates
          (Indiranagar, Bengaluru) so delivery works out of the box. Edit if you want to
          test a location outside the service radius.
        </Text>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Field label="Latitude" value={lat} onChangeText={setLat} keyboardType="numbers-and-punctuation" />
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Longitude" value={lng} onChangeText={setLng} keyboardType="numbers-and-punctuation" />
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

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 18, ...shadow },
  sectionLabel: { fontSize: 11, fontWeight: '700', color: colors.textMuted, marginTop: 6, marginBottom: 8, letterSpacing: 0.5 },
  hint: { color: colors.textMuted, fontSize: 11, marginBottom: 10, lineHeight: 16 },
  chipsRow: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  chip: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, paddingHorizontal: 16, paddingVertical: 8 },
  chipActive: { backgroundColor: colors.primaryLight, borderColor: colors.primary },
  chipText: { color: colors.textMuted, fontWeight: '600', fontSize: 12 },
  chipTextActive: { color: colors.primaryDark },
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
});
