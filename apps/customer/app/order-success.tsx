import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, ActivityIndicator } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { api } from '../lib/api';
import { Order } from '../lib/types';
import { formatPaise } from '../lib/format';
import { colors, radius, shadow, createStyles, useTheme } from '../constants/theme';

export default function OrderSuccessScreen() {
  useTheme();
  const { orderId } = useLocalSearchParams<{ orderId: string }>();
  const router = useRouter();
  const [order, setOrder] = useState<Order | null>(null);

  useEffect(() => {
    if (orderId) {
      api.get<Order>(`/orders/${orderId}`).then(setOrder).catch(console.warn);
    }
  }, [orderId]);

  return (
    <View style={styles.wrap}>
      <View style={styles.iconCircle}>
        <Ionicons name="checkmark" size={48} color="#fff" />
      </View>
      <Text style={styles.title}>Order Placed!</Text>
      <Text style={styles.sub}>Your fresh groceries are being packed</Text>

      {order ? (
        <View style={styles.card}>
          <Text style={styles.orderNumber}>#{order.number}</Text>
          <Text style={styles.total}>{formatPaise(order.total)} · {order.paymentMethod}</Text>
          {order.delivery?.otp && (
            <View style={styles.otpBox}>
              <Text style={styles.otpLabel}>Give this code to your delivery partner</Text>
              <Text style={styles.otpValue}>{order.delivery.otp}</Text>
            </View>
          )}
        </View>
      ) : (
        <ActivityIndicator color={colors.primaryText} style={{ marginTop: 20 }} />
      )}

      <Pressable
        style={styles.primaryBtn}
        onPress={() => order && router.replace(`/order/${order.id}`)}
      >
        <Text style={styles.primaryBtnText}>Track Order</Text>
      </Pressable>
      <Pressable style={styles.secondaryBtn} onPress={() => router.replace('/(tabs)')}>
        <Text style={styles.secondaryBtnText}>Continue Shopping</Text>
      </Pressable>
    </View>
  );
}

const styles = createStyles(() => ({
  wrap: { flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', padding: 24 },
  iconCircle: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  title: { fontSize: 22, fontWeight: '800', color: colors.text },
  sub: { color: colors.textMuted, marginTop: 6 },
  card: {
    width: '100%',
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: 20,
    marginTop: 24,
    alignItems: 'center',
    ...shadow,
  },
  orderNumber: { fontSize: 16, fontWeight: '700', color: colors.text },
  total: { color: colors.textMuted, marginTop: 4 },
  otpBox: {
    marginTop: 16,
    backgroundColor: colors.primaryLight,
    borderRadius: radius.md,
    padding: 14,
    alignItems: 'center',
    width: '100%',
  },
  otpLabel: { fontSize: 11, color: colors.onPrimaryLight, fontWeight: '600', textAlign: 'center' },
  otpValue: { fontSize: 28, fontWeight: '800', color: colors.onPrimaryLight, letterSpacing: 6, marginTop: 6 },
  primaryBtn: {
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    paddingHorizontal: 40,
    paddingVertical: 14,
    marginTop: 28,
    width: '100%',
    alignItems: 'center',
  },
  primaryBtnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  secondaryBtn: { marginTop: 14, padding: 10 },
  secondaryBtnText: { color: colors.primaryText, fontWeight: '600' },
}));
