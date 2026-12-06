import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  Pressable,

  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { api, ApiError } from '../lib/api';
import { Address, Order, PaymentMethod } from '../lib/types';
import { useCart } from '../lib/cart-context';
import { useCartCoupon } from '../lib/coupon-context';
import { useAuth } from '../lib/auth-context';
import { formatPaise } from '../lib/format';
import { colors, radius, shadow, createStyles, useTheme } from '../constants/theme';

export default function CheckoutScreen() {
  useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { lines, subtotal, clear } = useCart();
  const { couponCode, setCouponCode } = useCartCoupon();
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null);
  const [method, setMethod] = useState<PaymentMethod>('COD');
  const [loadingAddresses, setLoadingAddresses] = useState(true);
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user) {
      router.replace({ pathname: '/login', params: { returnTo: '/checkout' } });
    }
  }, [user]);

  // Refetch on every focus (not just first mount) -- the "Add a delivery
  // address" button pushes /address/new and pops back to this same screen
  // instance via router.back(), which doesn't remount it. Without this, a
  // freshly added address is saved to the server but never appears here
  // until the user manually reloads the page.
  useFocusEffect(
    useCallback(() => {
      if (!user) return;
      setLoadingAddresses(true);
      api
        .get<Address[]>('/addresses')
        .then((addrs) => {
          setAddresses(addrs);
          setSelectedAddressId((prev) => {
            if (prev && addrs.some((a) => a.id === prev)) return prev;
            const def = addrs.find((a) => a.isDefault) ?? addrs[0];
            return def ? def.id : null;
          });
        })
        .catch((err) => console.warn(err))
        .finally(() => setLoadingAddresses(false));
    }, [user]),
  );

  const selectedAddress = addresses.find((a) => a.id === selectedAddressId) ?? null;

  const placeOrder = async () => {
    setError('');
    if (!selectedAddress) {
      setError('Please add or select a delivery address.');
      return;
    }
    if (lines.length === 0) {
      setError('Your cart is empty.');
      return;
    }
    setPlacing(true);
    try {
      const res = await api.post<{ order: Order }>('/orders', {
        items: lines.map((l) => ({ variantId: l.variantId, qty: l.qty })),
        addressId: selectedAddress.id,
        paymentMethod: method,
        ...(couponCode ? { couponCode } : {}),
      });
      clear();
      setCouponCode('');
      router.replace({ pathname: '/order-success', params: { orderId: res.order.id } });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not place order. Try again.');
    } finally {
      setPlacing(false);
    }
  };

  if (!user) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.primaryText} />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 140 }}>
        <Text style={styles.sectionTitle}>Deliver to</Text>
        {loadingAddresses ? (
          <ActivityIndicator color={colors.primaryText} style={{ marginVertical: 20 }} />
        ) : selectedAddress ? (
          <View style={styles.addressCard}>
            <Ionicons name="home" size={20} color={colors.primaryText} />
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={styles.addressLabel}>{selectedAddress.label || 'Address'}</Text>
              <Text style={styles.addressLines} numberOfLines={3}>
                {[selectedAddress.line1, selectedAddress.line2, selectedAddress.landmark]
                  .filter(Boolean)
                  .join(', ')}
                {`, ${selectedAddress.city} - ${selectedAddress.pincode}`}
              </Text>
            </View>
            <Pressable onPress={() => router.push({ pathname: '/address/list', params: { pick: '1' } })}>
              <Text style={styles.change}>Change</Text>
            </Pressable>
          </View>
        ) : (
          <Pressable
            style={styles.noAddress}
            onPress={() => router.push('/address/new')}
          >
            <Ionicons name="add-circle-outline" size={20} color={colors.primaryText} />
            <Text style={styles.noAddressText}>Add a delivery address</Text>
          </Pressable>
        )}

        <Text style={styles.sectionTitle}>Order Summary</Text>
        <View style={styles.summaryCard}>
          {lines.map((l) => (
            <View key={l.variantId} style={styles.summaryRow}>
              <Text style={styles.summaryName} numberOfLines={1}>
                {l.productName} ({l.variantLabel}) × {l.qty}
              </Text>
              <Text style={styles.summaryValue}>{formatPaise(l.unitPrice * l.qty)}</Text>
            </View>
          ))}
          <View style={styles.divider} />
          <View style={styles.summaryRow}>
            <Text style={styles.summaryTotalLabel}>Item Total</Text>
            <Text style={styles.summaryTotalValue}>{formatPaise(subtotal)}</Text>
          </View>
          <Text style={styles.summaryNote}>
            Delivery fee, coupon discount and tax are calculated by the server when the order is
            placed.
          </Text>
        </View>

        <Text style={styles.sectionTitle}>Payment Method</Text>
        <View style={styles.paymentCard}>
          <PaymentOption
            icon="cash-outline"
            label="Cash on Delivery"
            active={method === 'COD'}
            onPress={() => setMethod('COD')}
          />
          <PaymentOption icon="logo-google" label="UPI / Google Pay" disabled />
          <PaymentOption icon="card-outline" label="Credit / Debit Card" disabled />
        </View>

        {!!error && <Text style={styles.error}>{error}</Text>}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: 14 + insets.bottom }]}>
        <View>
          <Text style={styles.footerLabel}>ITEM TOTAL</Text>
          <Text style={styles.footerPrice}>{formatPaise(subtotal)}</Text>
        </View>
        <Pressable style={styles.placeBtn} onPress={placeOrder} disabled={placing}>
          {placing ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.placeBtnText}>Place Order</Text>
          )}
        </Pressable>
      </View>
    </View>
  );
}

function PaymentOption({
  icon,
  label,
  active,
  disabled,
  onPress,
}: {
  icon: any;
  label: string;
  active?: boolean;
  disabled?: boolean;
  onPress?: () => void;
}) {
  return (
    <Pressable
      style={[styles.paymentRow, active && styles.paymentRowActive, disabled && styles.paymentRowDisabled]}
      onPress={disabled ? undefined : onPress}
      disabled={disabled}
    >
      <Ionicons name={icon} size={20} color={disabled ? colors.textMuted : colors.text} />
      <Text style={[styles.paymentLabel, disabled && { color: colors.textMuted }]}>{label}</Text>
      {disabled ? (
        <View style={styles.comingSoon}>
          <Text style={styles.comingSoonText}>Coming soon</Text>
        </View>
      ) : (
        <Ionicons
          name={active ? 'radio-button-on' : 'radio-button-off'}
          size={20}
          color={active ? colors.primary : colors.border}
        />
      )}
    </Pressable>
  );
}

const styles = createStyles(() => ({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg },
  sectionTitle: { fontWeight: '700', color: colors.text, fontSize: 14, marginTop: 18, marginBottom: 10 },
  addressCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: radius.md,
    padding: 14,
    ...shadow,
  },
  addressLabel: { fontWeight: '700', color: colors.text },
  addressLines: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
  change: { color: colors.primaryText, fontWeight: '700', fontSize: 12 },
  noAddress: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    borderStyle: 'dashed',
  },
  noAddressText: { color: colors.primaryText, fontWeight: '700' },
  summaryCard: { backgroundColor: colors.card, borderRadius: radius.md, padding: 14, ...shadow },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8, gap: 8 },
  summaryName: { flex: 1, color: colors.text, fontSize: 13 },
  summaryValue: { color: colors.text, fontSize: 13, fontWeight: '600' },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: 6 },
  summaryTotalLabel: { fontWeight: '700', color: colors.text },
  summaryTotalValue: { fontWeight: '700', color: colors.text },
  summaryNote: { color: colors.textMuted, fontSize: 11, marginTop: 8 },
  paymentCard: { backgroundColor: colors.card, borderRadius: radius.md, padding: 6, ...shadow },
  paymentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: radius.sm,
  },
  paymentRowActive: { backgroundColor: colors.primaryLight },
  paymentRowDisabled: { opacity: 0.6 },
  paymentLabel: { flex: 1, color: colors.text, fontWeight: '600', fontSize: 13 },
  comingSoon: { backgroundColor: colors.border, borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2 },
  comingSoonText: { fontSize: 10, color: colors.textMuted, fontWeight: '700' },
  error: { color: colors.danger, marginTop: 14, fontSize: 13, textAlign: 'center' },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.card,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  footerLabel: { fontSize: 10, color: colors.textMuted, fontWeight: '700' },
  footerPrice: { fontSize: 18, fontWeight: '800', color: colors.text },
  placeBtn: {
    backgroundColor: colors.accent,
    borderRadius: radius.pill,
    paddingHorizontal: 28,
    paddingVertical: 14,
  },
  placeBtnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
}));
