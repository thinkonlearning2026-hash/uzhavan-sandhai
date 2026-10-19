import React, { useCallback, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { Card } from '../components/Card';
import { Badge } from '../components/Badge';
import { getMyHistory } from '../api/rider';
import { ApiError } from '../api/client';
import type { Delivery } from '../types/api';
import { colors, spacing, typography } from '../theme/theme';
import { formatMoney } from '../utils/format';

// Read-only — past deliveries don't have a "Complete delivery" action to
// offer, so this doesn't navigate into DeliveryDetailScreen (which assumes
// an active, not-yet-finished delivery).
export default function HistoryScreen() {
  const [history, setHistory] = useState<Delivery[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const data = await getMyHistory();
      setHistory(data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load delivery history');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const onRefresh = () => {
    setRefreshing(true);
    load();
  };

  return (
    <View style={styles.screen}>
      <Text style={[typography.h2, styles.title]}>Delivery History</Text>

      {error && <Text style={styles.error}>{error}</Text>}

      <FlatList
        data={history}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        ListEmptyComponent={
          !loading ? (
            <View style={styles.empty}>
              <Ionicons name="time-outline" size={40} color={colors.textMuted} style={{ marginBottom: spacing.sm }} />
              <Text style={typography.bodyBold}>No completed deliveries yet</Text>
            </View>
          ) : null
        }
        renderItem={({ item }) => (
          <Card style={styles.card}>
            <View style={styles.row}>
              <Text style={typography.bodyBold}>#{item.order.number}</Text>
              <Badge
                label={item.order.status === 'DELIVERED' ? 'Delivered' : 'Cancelled'}
                tone={item.order.status === 'DELIVERED' ? 'primary' : 'muted'}
              />
            </View>
            <Text style={styles.customerName}>{item.order.customer?.name || 'Customer'}</Text>
            <Text style={styles.address} numberOfLines={1}>
              {item.order.address
                ? `${item.order.address.line1}, ${item.order.address.city}`
                : 'No address'}
            </Text>
            <View style={styles.footer}>
              <Text style={styles.date}>
                {item.deliveredAt ? new Date(item.deliveredAt).toLocaleString('en-IN') : '—'}
              </Text>
              <Text style={typography.bodyBold}>{formatMoney(item.order.total)}</Text>
            </View>
          </Card>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg, padding: spacing.lg },
  title: { marginBottom: spacing.md },
  error: { color: colors.danger, fontWeight: '600', marginBottom: spacing.sm },
  listContent: { gap: spacing.md, paddingBottom: spacing.xl },
  card: { gap: 6 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  customerName: { ...typography.bodyBold },
  address: { ...typography.small },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: spacing.xs,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  date: { ...typography.small },
  empty: { alignItems: 'center', paddingVertical: spacing.xl, gap: 4 },
});
