import React, { useCallback, useState } from 'react';
import { View, Text, FlatList, Pressable, ActivityIndicator, RefreshControl } from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { ErrorState } from '../../components/ErrorState';
import { api } from '../../lib/api';
import { Order } from '../../lib/types';
import { useAuth } from '../../lib/auth-context';
import { formatPaise, STATUS_LABELS } from '../../lib/format';
import { colors, radius, shadow, createStyles, useTheme } from '../../constants/theme';

export default function OrdersScreen() {
  useTheme();
  const { user } = useAuth();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    api
      .get<Order[]>('/orders')
      .then((o) => {
        setOrders(o);
        setFailed(false);
      })
      .catch(() => setFailed(true))
      .finally(() => {
        setLoading(false);
        setRefreshing(false);
      });
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  if (!user) {
    return (
      <View style={styles.emptyWrap}>
        <Ionicons name="receipt-outline" size={64} color={colors.border} />
        <Text style={styles.emptyTitle}>Login to see your orders</Text>
        <Pressable style={styles.loginBtn} onPress={() => router.push('/login')}>
          <Text style={styles.loginBtnText}>Login</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <Text style={styles.headerTitle}>My Orders</Text>
      </View>
      {loading ? (
        <ActivityIndicator style={{ marginTop: 40 }} color={colors.primaryText} />
      ) : (
        <FlatList
          data={orders}
          keyExtractor={(o) => o.id}
          contentContainerStyle={{ padding: 16, paddingBottom: 120 }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                load();
              }}
            />
          }
          ListEmptyComponent={
            failed ? (
              <ErrorState message="Couldn't load your orders. Check your connection and try again." onRetry={load} />
            ) : (
              <Text style={styles.empty}>You haven't placed any orders yet.</Text>
            )
          }
          renderItem={({ item }) => (
            <Pressable style={styles.card} onPress={() => router.push(`/order/${item.id}`)}>
              <View style={{ flex: 1 }}>
                <Text style={styles.orderNumber}>#{item.number}</Text>
                <Text style={styles.orderDate}>
                  {new Date(item.placedAt).toLocaleString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </Text>
                <View style={[styles.statusBadge, item.status === 'DELIVERED' && styles.statusDelivered, item.status === 'CANCELLED' && styles.statusCancelled]}>
                  <Text style={styles.statusText}>{STATUS_LABELS[item.status]}</Text>
                </View>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={styles.orderTotal}>{formatPaise(item.total)}</Text>
                <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
              </View>
            </Pressable>
          )}
        />
      )}
    </View>
  );
}

const styles = createStyles(() => ({
  header: { padding: 16, paddingBottom: 4 },
  headerTitle: { fontSize: 20, fontWeight: '800', color: colors.text },
  card: {
    flexDirection: 'row',
    backgroundColor: colors.card,
    borderRadius: radius.md,
    padding: 14,
    marginBottom: 12,
    ...shadow,
  },
  orderNumber: { fontWeight: '700', color: colors.text },
  orderDate: { color: colors.textMuted, fontSize: 11, marginTop: 2 },
  statusBadge: {
    alignSelf: 'flex-start',
    backgroundColor: colors.badgeBg,
    borderRadius: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    marginTop: 8,
  },
  statusDelivered: { backgroundColor: colors.primaryLight },
  statusCancelled: { backgroundColor: '#FEE2E2' },
  statusText: { fontSize: 10, fontWeight: '700', color: colors.badgeText },
  orderTotal: { fontWeight: '700', color: colors.text, marginBottom: 6 },
  empty: { textAlign: 'center', color: colors.textMuted, marginTop: 40 },
  emptyWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg, padding: 24 },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: colors.text, marginTop: 14, marginBottom: 20 },
  loginBtn: { backgroundColor: colors.primary, borderRadius: radius.pill, paddingHorizontal: 32, paddingVertical: 12 },
  loginBtnText: { color: '#fff', fontWeight: '700' },
}));
