import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  Linking,
  ActivityIndicator,
  RefreshControl,
  Platform,
} from 'react-native';
import { useLocalSearchParams, useRouter, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Constants from 'expo-constants';
import Ionicons from '@expo/vector-icons/Ionicons';
import { api, ApiError } from '../../lib/api';
import { ErrorState } from '../../components/ErrorState';
import { useCart } from '../../lib/cart-context';
import { useLocationContext } from '../../lib/location-context';
import { markWelcomeSeen } from '../../lib/session';
import { confirmAction } from '../../lib/confirm';
import { Order, Product } from '../../lib/types';
import { formatPaise, STATUS_LABELS, STATUS_ORDER } from '../../lib/format';
import { colors, radius, shadow, createStyles, useTheme } from '../../constants/theme';
import { TrackingMap } from '../../components/TrackingMap';

interface Tracking {
  available: boolean;
  rider?: { name: string | null; lat: number; lng: number };
  distanceKm?: number;
  etaMinutes?: number;
}

const TRACKING_POLL_MS = 15000;
const STATUS_POLL_MS = 20000;
const CAN_SHOW_MAP =
  Platform.OS === 'ios' || (Platform.OS === 'android' && !!Constants.expoConfig?.extra?.hasMapsKey);

export default function OrderTrackingScreen() {
  useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const { addItem } = useCart();
  const { storeId } = useLocationContext();
  const [loadError, setLoadError] = useState('');
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const [tracking, setTracking] = useState<Tracking | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const load = useCallback(async () => {
    try {
      const o = await api.get<Order>(`/orders/${id}`);
      setOrder(o);
      setLoadError('');
    } catch (err) {
      setLoadError(err instanceof ApiError ? err.message : 'Could not load this order.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [id]);

  const loadTracking = useCallback(async () => {
    try {
      const t = await api.get<Tracking>(`/orders/${id}/tracking`);
      setTracking(t);
    } catch (err) {
      // Non-fatal — the rest of the tracking screen still works without
      // this card; it just won't show while unavailable.
      console.warn('Failed to load rider tracking', err);
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  // Follow the order while it's still moving, so the page doesn't sit on
  // an old status until someone thinks to pull down.
  const moving = !!order && order.status !== 'DELIVERED' && order.status !== 'CANCELLED';
  useFocusEffect(
    useCallback(() => {
      if (!moving) return;
      const timer = setInterval(load, STATUS_POLL_MS);
      return () => clearInterval(timer);
    }, [moving, load]),
  );

  const cancelOrder = () => {
    confirmAction('Cancel order', 'Do you want to cancel this order?', 'Cancel order', async () => {
      setBusy(true);
      setActionError('');
      try {
        await api.post(`/orders/${id}/cancel`);
      } catch (err) {
        setActionError(err instanceof ApiError ? err.message : 'Could not cancel the order.');
      }
      await load();
      setBusy(false);
    });
  };

  // Puts the same items back in the cart at today's prices.
  const orderAgain = async () => {
    if (!order?.items) return;
    setBusy(true);
    setActionError('');
    try {
      const products = await api.get<Product[]>(`/catalog/products${storeId ? `?storeId=${storeId}` : ''}`, false);
      let added = 0;
      for (const item of order.items) {
        const product = products.find((p) => p.variants.some((v) => v.id === item.variantId));
        const variant = product?.variants.find((v) => v.id === item.variantId);
        if (!product || !variant) continue;
        added += 1;
        addItem(
          {
            variantId: variant.id,
            productId: product.id,
            productName: product.name,
            variantLabel: variant.label,
            unitPrice: variant.price,
            mrp: variant.mrp,
            imageUrl: product.imageUrl,
            isWeighed: variant.isWeighed,
            unitQty: variant.unitQty,
          },
          Number(item.qty),
        );
      }
      if (added === 0) setActionError('These items are not sold any more.');
      else {
        // Opened straight from a notification, the welcome page would come first.
        markWelcomeSeen();
        router.push('/(tabs)/cart');
      }
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Could not add the items.');
    } finally {
      setBusy(false);
    }
  };

  // Only worth polling while there's actually a rider en route — avoids
  // pointless requests for every other order status.
  useEffect(() => {
    if (order?.status !== 'OUT_FOR_DELIVERY') {
      setTracking(null);
      return;
    }
    loadTracking();
    pollRef.current = setInterval(loadTracking, TRACKING_POLL_MS);
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [order?.status, loadTracking]);

  const onRefresh = () => {
    setRefreshing(true);
    load();
  };

  if (!loading && !order) {
    return (
      <View style={styles.center}>
        <ErrorState message={loadError || 'Could not load this order.'} onRetry={load} />
        <Pressable onPress={() => router.replace('/(tabs)/orders')}>
          <Text style={styles.helpText}>Back to my orders</Text>
        </Pressable>
      </View>
    );
  }

  if (!order) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.primaryText} />
      </View>
    );
  }

  const isCancelled = order.status === 'CANCELLED';
  const currentIdx = STATUS_ORDER.indexOf(order.status);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      <View style={[styles.topHeader, { paddingTop: insets.top + 10 }]}>
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))}
          hitSlop={8}
        >
          <Ionicons name="arrow-back" size={22} color="#fff" />
        </Pressable>
        <View style={{ alignItems: 'center' }}>
          <Text style={styles.topHeaderSub}>ORDER TRACKING</Text>
          <Text style={styles.topHeaderTitle}>#{order.number}</Text>
        </View>
        <View style={{ width: 22 }} />
      </View>

      <View style={styles.heroBanner}>
        {isCancelled ? (
          <Text style={styles.heroTitle}>Order Cancelled</Text>
        ) : order.status === 'DELIVERED' ? (
          <Text style={styles.heroTitle}>Delivered ✓</Text>
        ) : (
          <Text style={styles.heroTitle}>
            Status: <Text style={{ textTransform: 'capitalize' }}>{STATUS_LABELS[order.status]}</Text>
          </Text>
        )}
        {order.address && (
          <View style={styles.heroAddrRow}>
            <Ionicons name="location" size={14} color="#D1FAE5" />
            <Text style={styles.heroAddr} numberOfLines={1}>
              {' '}
              Delivering to: {order.address.line1}, {order.address.city}
            </Text>
          </View>
        )}
      </View>

      {order.delivery?.rider?.user && (
        <View style={styles.riderCard}>
          <View style={styles.riderAvatar}>
            <Ionicons name="bicycle" size={20} color={colors.primaryText} />
          </View>
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={styles.riderName}>{order.delivery.rider.user.name || 'Delivery Partner'}</Text>
            <Text style={styles.riderSub}>Ulavan Santhai Express</Text>
          </View>
        </View>
      )}

      {order.status === 'OUT_FOR_DELIVERY' && (
        <View style={styles.trackingCard}>
          {tracking?.available && tracking.rider ? (
            <>
              {CAN_SHOW_MAP && order.address?.lat != null && order.address?.lng != null && (
                <TrackingMap
                  rider={{ lat: tracking.rider.lat, lng: tracking.rider.lng }}
                  destination={{ lat: order.address.lat, lng: order.address.lng }}
                />
              )}
              <View style={[styles.trackingRow, CAN_SHOW_MAP && { marginTop: 12 }]}>
                <View style={styles.trackingPulseOuter}>
                  <View style={styles.trackingPulseInner} />
                </View>
                <Text style={styles.trackingEta}>~{tracking.etaMinutes} mins away</Text>
              </View>
              <Text style={styles.trackingSub}>{tracking.distanceKm} km from your address · updates automatically</Text>
            </>
          ) : (
            <Text style={styles.trackingSub}>Waiting for your delivery partner's location…</Text>
          )}
        </View>
      )}

      {order.delivery?.otp && !isCancelled && order.status !== 'DELIVERED' && (
        <View style={styles.otpCard}>
          <Ionicons name="shield-checkmark" size={20} color={colors.onPrimaryLight} />
          <View style={{ marginLeft: 10, flex: 1 }}>
            <Text style={styles.otpLabel}>Give this code to your delivery partner</Text>
            <Text style={styles.otpValue}>{order.delivery.otp}</Text>
          </View>
        </View>
      )}

      <View style={styles.progressCard}>
        <Text style={styles.progressTitle}>Order Progress</Text>
        {STATUS_ORDER.map((status, idx) => {
          const done = !isCancelled && idx <= currentIdx;
          const active = !isCancelled && idx === currentIdx;
          return (
            <View key={status} style={styles.progressRow}>
              <View style={styles.progressIconCol}>
                <View
                  style={[
                    styles.progressDot,
                    done && styles.progressDotDone,
                    active && styles.progressDotActive,
                  ]}
                >
                  {done && <Ionicons name="checkmark" size={12} color="#fff" />}
                </View>
                {idx < STATUS_ORDER.length - 1 && (
                  <View style={[styles.progressLine, done && styles.progressLineDone]} />
                )}
              </View>
              <View style={{ flex: 1, paddingBottom: 18 }}>
                <Text style={[styles.progressLabel, done && styles.progressLabelDone]}>
                  {STATUS_LABELS[status]}
                </Text>
              </View>
            </View>
          );
        })}
        {isCancelled && (
          <View style={styles.cancelledBanner}>
            <Text style={styles.cancelledText}>This order was cancelled.</Text>
          </View>
        )}
      </View>

      <View style={styles.itemsCard}>
        <Text style={styles.itemsTitle}>
          Order Details ({order.items?.length ?? 0} items) · {formatPaise(order.total)}
        </Text>
        {order.items?.map((item) => (
          <View key={item.id} style={styles.itemRow}>
            <Text style={styles.itemName} numberOfLines={2}>
              {item.nameSnapshot} · Qty {item.qty}
            </Text>
            <Text style={styles.itemPrice}>{formatPaise(item.lineTotal)}</Text>
          </View>
        ))}
        <View style={styles.divider} />
        <View style={styles.itemRow}>
          <Text style={styles.itemName}>Item Total</Text>
          <Text style={styles.itemPrice}>{formatPaise(order.subtotal)}</Text>
        </View>
        {order.discount > 0 && (
          <View style={styles.itemRow}>
            <Text style={styles.itemName}>Discount</Text>
            <Text style={[styles.itemPrice, { color: colors.primaryText }]}>−{formatPaise(order.discount)}</Text>
          </View>
        )}
        <View style={styles.itemRow}>
          <Text style={styles.itemName}>Delivery Fee</Text>
          <Text style={styles.itemPrice}>{order.deliveryFee > 0 ? formatPaise(order.deliveryFee) : 'FREE'}</Text>
        </View>
        <View style={styles.divider} />
        <View style={styles.itemRow}>
          <Text style={styles.itemTotalLabel}>Total ({order.paymentMethod})</Text>
          <Text style={styles.itemTotalValue}>{formatPaise(order.total)}</Text>
        </View>
        <Text style={styles.paymentStatus}>Payment status: {order.paymentStatus}</Text>
      </View>

      <View style={styles.actions}>
        {!!actionError && <Text style={styles.actionError}>{actionError}</Text>}
        {order.source === 'ONLINE' && (
          <Pressable style={styles.againBtn} onPress={orderAgain} disabled={busy}>
            <Text style={styles.againText}>Order again</Text>
          </Pressable>
        )}
        {order.source === 'ONLINE' &&
          order.paymentMethod === 'COD' &&
          (order.status === 'PLACED' || order.status === 'CONFIRMED') && (
            <Pressable style={styles.cancelBtn} onPress={cancelOrder} disabled={busy}>
              <Text style={styles.cancelText}>Cancel order</Text>
            </Pressable>
          )}
        {order.store?.phone && (
          <Pressable onPress={() => Linking.openURL(`tel:${order.store!.phone}`)}>
            <Text style={styles.helpText}>Need help? Call the shop on {order.store.phone}</Text>
          </Pressable>
        )}
      </View>
    </ScrollView>
  );
}

const styles = createStyles(() => ({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg },
  topHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.primaryDark,
    paddingHorizontal: 16,
    paddingTop: 50,
    paddingBottom: 16,
  },
  topHeaderSub: { color: '#D1FAE5', fontSize: 10, fontWeight: '700' },
  topHeaderTitle: { color: '#fff', fontWeight: '800', fontSize: 16 },
  actions: { marginHorizontal: 16, marginTop: 16, gap: 10 },
  actionError: { color: colors.danger, fontSize: 13, textAlign: 'center' },
  againBtn: { backgroundColor: colors.primary, borderRadius: radius.pill, padding: 14, alignItems: 'center' },
  againText: { color: '#fff', fontWeight: '700' },
  cancelBtn: { borderWidth: 1, borderColor: colors.danger, borderRadius: radius.pill, padding: 13, alignItems: 'center' },
  cancelText: { color: colors.danger, fontWeight: '700' },
  helpText: { color: colors.primaryText, fontWeight: '600', fontSize: 13, textAlign: 'center', padding: 8 },
  heroBanner: { backgroundColor: colors.primaryDark, paddingHorizontal: 16, paddingBottom: 20 },
  heroTitle: { color: '#fff', fontSize: 20, fontWeight: '800' },
  heroAddrRow: { flexDirection: 'row', alignItems: 'center', marginTop: 8 },
  heroAddr: { color: '#D1FAE5', fontSize: 12 },
  riderCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    margin: 16,
    marginBottom: 0,
    padding: 14,
    borderRadius: radius.md,
    ...shadow,
  },
  riderAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  riderName: { fontWeight: '700', color: colors.text },
  riderSub: { color: colors.textMuted, fontSize: 11, marginTop: 2 },
  trackingCard: {
    backgroundColor: colors.card,
    margin: 16,
    marginBottom: 0,
    padding: 14,
    borderRadius: radius.md,
    ...shadow,
  },
  trackingRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  trackingPulseOuter: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trackingPulseInner: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary },
  trackingEta: { fontWeight: '800', color: colors.text, fontSize: 15 },
  trackingSub: { color: colors.textMuted, fontSize: 12, marginTop: 6 },
  otpCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.badgeBg,
    margin: 16,
    marginBottom: 0,
    padding: 14,
    borderRadius: radius.md,
  },
  otpLabel: { fontSize: 11, color: colors.badgeText, fontWeight: '600' },
  otpValue: { fontSize: 22, fontWeight: '800', color: colors.badgeText, letterSpacing: 4, marginTop: 2 },
  progressCard: { backgroundColor: colors.card, margin: 16, padding: 16, borderRadius: radius.md, ...shadow },
  progressTitle: { fontWeight: '700', fontSize: 15, color: colors.text, marginBottom: 14 },
  progressRow: { flexDirection: 'row' },
  progressIconCol: { alignItems: 'center', width: 28 },
  progressDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.card,
  },
  progressDotDone: { backgroundColor: colors.primary, borderColor: colors.primary },
  progressDotActive: { borderColor: colors.primary },
  progressLine: { width: 2, flex: 1, backgroundColor: colors.border, marginVertical: 2 },
  progressLineDone: { backgroundColor: colors.primary },
  progressLabel: { color: colors.textMuted, fontWeight: '600', marginLeft: 12, marginTop: 2 },
  progressLabelDone: { color: colors.text },
  cancelledBanner: { backgroundColor: '#FEE2E2', padding: 10, borderRadius: radius.sm },
  cancelledText: { color: colors.danger, fontWeight: '600', textAlign: 'center' },
  itemsCard: { backgroundColor: colors.card, margin: 16, marginTop: 0, padding: 16, borderRadius: radius.md, ...shadow },
  itemsTitle: { fontWeight: '700', color: colors.text, marginBottom: 10 },
  itemRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  itemName: { color: colors.text, fontSize: 13, flex: 1, marginRight: 8 },
  itemPrice: { color: colors.text, fontSize: 13, fontWeight: '600' },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: 6 },
  itemTotalLabel: { fontWeight: '700', color: colors.text },
  itemTotalValue: { fontWeight: '700', color: colors.text },
  paymentStatus: { color: colors.textMuted, fontSize: 11, marginTop: 8 },
}));
