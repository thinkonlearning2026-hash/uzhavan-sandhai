import React, { useEffect, useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import { useRouter } from 'expo-router';
import { useCart } from '../lib/cart-context';
import { useAuth } from '../lib/auth-context';
import { useLocationContext } from '../lib/location-context';
import { api } from '../lib/api';
import { formatPaise, STATUS_LABELS } from '../lib/format';
import { Order } from '../lib/types';
import { colors, radius, createStyles } from '../constants/theme';

const ACTIVE_STATUSES = ['PLACED', 'CONFIRMED', 'PACKED', 'OUT_FOR_DELIVERY'];
const ACTIVE_ORDER_POLL_MS = 20000;

export function CartBar() {
  const { itemCount, subtotal } = useCart();
  const { user } = useAuth();
  const { freeDeliveryAboveAmount } = useLocationContext();
  const router = useRouter();
  const [activeOrder, setActiveOrder] = useState<Order | null>(null);

  // While an order is still on its way, this bar tracks IT instead of the
  // cart — there's nothing useful about "View Cart" when the customer is
  // actually waiting on a delivery already in progress.
  useEffect(() => {
    if (!user) {
      setActiveOrder(null);
      return;
    }
    let active = true;
    async function poll() {
      try {
        const orders = await api.get<Order[]>('/orders');
        if (!active) return;
        setActiveOrder(orders.find((o) => ACTIVE_STATUSES.includes(o.status)) ?? null);
      } catch {
        // Non-fatal — the bar just falls back to the normal cart view.
      }
    }
    poll();
    const interval = setInterval(poll, ACTIVE_ORDER_POLL_MS);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [user?.id]);

  if (activeOrder) {
    return (
      <Pressable style={styles.bar} onPress={() => router.push(`/order/${activeOrder.id}`)}>
        <View style={styles.left}>
          <View style={styles.basketDot} />
          <View>
            <Text style={styles.itemsText}>ORDER #{activeOrder.number}</Text>
            <Text style={styles.priceText}>{STATUS_LABELS[activeOrder.status]}</Text>
          </View>
        </View>
        <View style={styles.right}>
          <Text style={styles.cta}>Track Order</Text>
          <Text style={styles.arrow}>{'→'}</Text>
        </View>
      </Pressable>
    );
  }

  if (itemCount === 0) return null;

  const remaining = freeDeliveryAboveAmount ? freeDeliveryAboveAmount - subtotal : null;
  const progress = freeDeliveryAboveAmount ? Math.min(1, subtotal / freeDeliveryAboveAmount) : null;

  return (
    <Pressable style={styles.bar} onPress={() => router.push('/(tabs)/cart')}>
      {remaining !== null && (
        <View style={styles.freeDeliveryWrap}>
          <Text style={styles.freeDeliveryText}>
            {remaining <= 0
              ? "You've unlocked FREE delivery!"
              : `Add ${formatPaise(remaining)} more for FREE delivery`}
          </Text>
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${(progress ?? 0) * 100}%` }]} />
          </View>
        </View>
      )}
      <View style={styles.row}>
        <View style={styles.left}>
          <View style={styles.basketDot} />
          <View>
            <Text style={styles.itemsText}>{itemCount} ITEM{itemCount > 1 ? 'S' : ''}</Text>
            <Text style={styles.priceText}>{formatPaise(subtotal)}</Text>
          </View>
        </View>
        <View style={styles.right}>
          <Text style={styles.cta}>View Cart</Text>
          <Text style={styles.arrow}>{'→'}</Text>
        </View>
      </View>
    </Pressable>
  );
}

const styles = createStyles(() => ({
  bar: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 12,
    backgroundColor: colors.primaryDark,
    borderRadius: radius.lg,
    paddingHorizontal: 16,
    paddingVertical: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
    elevation: 6,
  },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  freeDeliveryWrap: { marginBottom: 10 },
  freeDeliveryText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  track: {
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.25)',
    marginTop: 6,
    overflow: 'hidden',
  },
  fill: { height: '100%', backgroundColor: '#fff', borderRadius: 2 },
  left: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  basketDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  itemsText: { color: '#D1FAE5', fontSize: 10, fontWeight: '700', letterSpacing: 0.5 },
  priceText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  right: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  cta: { color: '#fff', fontWeight: '700' },
  arrow: { color: '#fff', fontWeight: '700' },
}));
