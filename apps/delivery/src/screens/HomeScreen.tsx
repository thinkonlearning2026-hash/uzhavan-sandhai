import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  FlatList,
  Image,
  Pressable,
  RefreshControl,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';
import { Card } from '../components/Card';
import { Badge } from '../components/Badge';
import { useAuth } from '../context/AuthContext';
import { getMyDeliveries, getMyRiderStatus, getMyToday, setOnline, type TodaySummary } from '../api/rider';
import { startTracking, stopTracking } from '../lib/tracking';
import { ApiError } from '../api/client';
import type { Delivery } from '../types/api';
import type { HomeStackParamList } from '../types/navigation';
import { colors, spacing, typography } from '../theme/theme';
import { formatMoney } from '../utils/format';

const POLL_INTERVAL_MS = 20000;

type Props = NativeStackScreenProps<HomeStackParamList, 'HomeList'>;

export default function HomeScreen({ navigation }: Props) {
  const { user } = useAuth();
  const [online, setIsOnline] = useState(false);
  const [togglingOnline, setTogglingOnline] = useState(false);
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [today, setToday] = useState<TodaySummary | null>(null);
  const [noLocation, setNoLocation] = useState(false);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const loadDeliveries = useCallback(async (opts?: { silent?: boolean }) => {
    if (!opts?.silent) setError(null);
    getMyToday().then(setToday).catch(() => {});
    try {
      const data = await getMyDeliveries();
      setDeliveries(data);
    } catch (err) {
      if (!opts?.silent) {
        setError(err instanceof ApiError ? err.message : 'Could not load deliveries');
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // Restore the real online/offline state on launch or re-login instead of
  // always assuming "offline" — the toggle used to be purely local state.
  useEffect(() => {
    getMyRiderStatus()
      .then((status) => setIsOnline(status.isOnline))
      .catch(() => {
        // Non-fatal — the toggle just stays at its default (offline) if
        // this fails, same as before this status endpoint existed.
      });
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadDeliveries();
      pollRef.current = setInterval(() => loadDeliveries({ silent: true }), POLL_INTERVAL_MS);
      return () => {
        if (pollRef.current) clearInterval(pollRef.current);
      };
    }, [loadDeliveries]),
  );

  const getFix = async (): Promise<{ lat?: number; lng?: number }> => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') return {};
      const pos = await Location.getCurrentPositionAsync({});
      return { lat: pos.coords.latitude, lng: pos.coords.longitude };
    } catch {
      // Location is a nice-to-have ping, not required to go online.
      return {};
    }
  };

  const handleToggleOnline = async (next: boolean) => {
    setTogglingOnline(true);
    try {
      const { lat, lng } = next ? await getFix() : {};
      if (!next) await stopTracking().catch(() => {});
      await setOnline({ online: next, lat, lng });
      setIsOnline(next);
      if (next) loadDeliveries();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not update status');
    } finally {
      setTogglingOnline(false);
    }
  };

  // Keep the rider's position fresh while they're online, so a customer
  // watching their delivery sees where the rider actually is. See tracking.ts.
  useEffect(() => {
    if (!online) return;
    startTracking()
      .then((allowed) => setNoLocation(!allowed))
      .catch(() => setNoLocation(true));
  }, [online]);

  const onRefresh = () => {
    setRefreshing(true);
    loadDeliveries();
  };

  return (
    <View style={styles.screen}>
      <View style={styles.brandRow}>
        <Image source={require('../../assets/brand/icon.png')} style={styles.brandIcon} />
        <Text style={styles.brandText} allowFontScaling={false} numberOfLines={1}>
          Ulavan Santhai
        </Text>
      </View>

      <View style={styles.header}>
        <View>
          <Text style={typography.h2}>Hi, {user?.name || 'Rider'}</Text>
          <Text style={styles.subtitle}>{online ? 'You are online' : 'You are offline'}</Text>
        </View>
      </View>

      <Card style={styles.onlineCard}>
        <View style={styles.onlineRow}>
          <View style={styles.onlineDotRow}>
            <View style={[styles.dot, { backgroundColor: online ? colors.primary : colors.textMuted }]} />
            <Text style={typography.h3}>{online ? 'ONLINE' : 'OFFLINE'}</Text>
          </View>
          <Switch
            value={online}
            onValueChange={handleToggleOnline}
            disabled={togglingOnline}
            trackColor={{ false: colors.border, true: colors.primaryLight }}
            thumbColor={online ? colors.primary : '#f4f3f4'}
          />
        </View>
        <Text style={styles.onlineHelp}>
          {online
            ? "You'll receive deliveries assigned to you below."
            : 'Go online to start receiving deliveries.'}
        </Text>
        {online && noLocation && (
          <Text style={styles.locationWarning}>
            Location is off, so customers can't see you coming. Allow location for this app in your
            phone's settings.
          </Text>
        )}
      </Card>

      {today && (
        <View style={styles.todayRow}>
          <TodayBox label="Delivered today" value={String(today.delivered)} />
          <TodayBox label="Cash to hand over" value={formatMoney(today.cash)} />
          <TodayBox label="Paid by UPI" value={formatMoney(today.upi)} />
        </View>
      )}

      <Text style={[typography.h3, styles.sectionTitle]}>Your deliveries</Text>

      {error && <Text style={styles.error}>{error}</Text>}

      <FlatList
        data={deliveries}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        ListEmptyComponent={
          !loading ? (
            <View style={styles.empty}>
              <Ionicons name="cube-outline" size={40} color={colors.textMuted} style={styles.emptyIcon} />
              <Text style={typography.bodyBold}>No deliveries assigned yet</Text>
              <Text style={styles.subtitle}>
                Pull down to refresh, or wait — new orders appear automatically.
              </Text>
            </View>
          ) : null
        }
        renderItem={({ item }) => (
          <Pressable onPress={() => navigation.navigate('DeliveryDetail', { delivery: item })}>
            <Card style={styles.deliveryCard}>
              <View style={styles.deliveryHeader}>
                <Text style={typography.bodyBold}>#{item.order.number}</Text>
                <Badge
                  label={item.order.status === 'PACKED' ? 'Ready for pickup' : 'Out for delivery'}
                  tone={item.order.status === 'PACKED' ? 'accent' : 'primary'}
                />
              </View>
              <Text style={styles.customerName}>{item.order.customer?.name || 'Customer'}</Text>
              <Text style={styles.address} numberOfLines={2}>
                {item.order.address
                  ? `${item.order.address.line1}, ${item.order.address.city}`
                  : 'No address'}
              </Text>
              <View style={styles.deliveryFooter}>
                <Text style={styles.itemCount}>{item.order.items.length} items</Text>
                <Text style={typography.bodyBold}>
                  {item.order.paymentMethod === 'COD'
                    ? `Collect ${formatMoney(item.order.total)}`
                    : 'Already paid'}
                </Text>
              </View>
            </Card>
          </Pressable>
        )}
      />
    </View>
  );
}

function TodayBox({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.todayBox}>
      <Text style={styles.todayValue} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text style={styles.todayLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  locationWarning: { color: colors.danger, fontSize: 13, marginTop: spacing.sm },
  todayRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.lg },
  todayBox: { flex: 1, backgroundColor: colors.card, borderRadius: 14, padding: 10, alignItems: 'center' },
  todayValue: { fontSize: 18, fontWeight: '800', color: colors.text },
  todayLabel: { fontSize: 11, color: colors.textMuted, textAlign: 'center', marginTop: 2 },
  screen: { flex: 1, backgroundColor: colors.bg, padding: spacing.lg },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: spacing.md },
  brandIcon: { width: 26, height: 26, borderRadius: 6 },
  brandText: { fontSize: 18, fontWeight: '800', color: colors.primaryDark },
  header: { marginBottom: spacing.md },
  subtitle: { ...typography.small },
  onlineCard: { marginBottom: spacing.lg },
  onlineRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  onlineDotRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 12, height: 12, borderRadius: 6 },
  onlineHelp: { ...typography.small, marginTop: spacing.sm },
  sectionTitle: { marginBottom: spacing.sm },
  error: { color: colors.danger, fontWeight: '600', marginBottom: spacing.sm },
  listContent: { gap: spacing.md, paddingBottom: spacing.xl },
  deliveryCard: { gap: 6 },
  deliveryHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  customerName: { ...typography.bodyBold },
  address: { ...typography.small },
  deliveryFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: spacing.xs,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  itemCount: { ...typography.small },
  empty: { alignItems: 'center', paddingVertical: spacing.xl, gap: 4 },
  emptyIcon: { marginBottom: spacing.sm },
});
