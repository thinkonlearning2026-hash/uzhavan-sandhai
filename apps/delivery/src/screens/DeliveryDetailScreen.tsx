import React, { useState } from 'react';
import { Linking, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Card } from '../components/Card';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { pickupDelivery, deliverOrder } from '../api/rider';
import { ApiError } from '../api/client';
import type { HomeStackParamList } from '../types/navigation';
import { colors, radius, spacing, typography } from '../theme/theme';
import { formatMoney, formatQty } from '../utils/format';

type Props = NativeStackScreenProps<HomeStackParamList, 'DeliveryDetail'>;

export default function DeliveryDetailScreen({ route, navigation }: Props) {
  const { delivery: initialDelivery } = route.params;
  const [delivery, setDelivery] = useState(initialDelivery);
  const [otp, setOtp] = useState('');
  const [collectedVia, setCollectedVia] = useState<'CASH' | 'UPI' | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const { order } = delivery;
  const pickedUp = order.status === 'OUT_FOR_DELIVERY' || !!delivery.pickedUpAt;
  const isCod = order.paymentMethod === 'COD';

  const handleNavigate = () => {
    const { address } = order;
    if (!address?.lat || !address?.lng) return;
    const label = encodeURIComponent(address.line1);
    const url = Platform.select({
      ios: `maps://?daddr=${address.lat},${address.lng}&q=${label}`,
      android: `google.navigation:q=${address.lat},${address.lng}`,
      default: `https://www.google.com/maps/dir/?api=1&destination=${address.lat},${address.lng}`,
    });
    Linking.openURL(url!).catch(() => {
      Linking.openURL(
        `https://www.google.com/maps/dir/?api=1&destination=${address.lat},${address.lng}`,
      );
    });
  };

  const handlePickup = async () => {
    setError(null);
    setActionLoading(true);
    try {
      await pickupDelivery(order.id);
      setDelivery({
        ...delivery,
        pickedUpAt: new Date().toISOString(),
        order: { ...order, status: 'OUT_FOR_DELIVERY' },
      });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not mark as picked up');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeliver = async () => {
    setError(null);
    if (otp.length !== 4) {
      setError('Enter the 4-digit OTP the customer reads out to you');
      return;
    }
    if (isCod && !collectedVia) {
      setError('Select how you collected payment: Cash or UPI/GPay');
      return;
    }
    setActionLoading(true);
    try {
      await deliverOrder(order.id, otp, collectedVia ?? undefined);
      setDone(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not complete delivery');
    } finally {
      setActionLoading(false);
    }
  };

  if (done) {
    return (
      <View style={styles.doneScreen}>
        <View style={styles.doneIconCircle}>
          <Ionicons name="checkmark" size={36} color="#fff" />
        </View>
        <Text style={typography.h2}>Delivered!</Text>
        <Text style={styles.subtitle}>Order #{order.number} is complete.</Text>
        <Button title="Back to deliveries" onPress={() => navigation.goBack()} />
      </View>
    );
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.headerRow}>
        <Text style={typography.h2}>#{order.number}</Text>
        <Badge
          label={pickedUp ? 'Out for delivery' : 'Ready for pickup'}
          tone={pickedUp ? 'primary' : 'accent'}
        />
      </View>

      <Card style={styles.section}>
        <View style={styles.customerRow}>
          <View style={{ flex: 1 }}>
            <Text style={typography.h3}>Customer</Text>
            <Text style={styles.line}>{order.customer?.name || 'Customer'}</Text>
            <Text style={styles.line}>{order.customer?.phone}</Text>
          </View>
          {order.customer?.phone && (
            <Pressable
              style={styles.callBtn}
              onPress={() => Linking.openURL(`tel:${order.customer!.phone}`)}
              hitSlop={8}
            >
              <Ionicons name="call" size={20} color="#fff" />
            </Pressable>
          )}
        </View>
      </Card>

      <Card style={styles.section}>
        <Text style={typography.h3}>Delivery address</Text>
        {order.address ? (
          <>
            {order.address.label && <Text style={styles.addressLabel}>{order.address.label}</Text>}
            <Text style={styles.line}>{order.address.line1}</Text>
            {order.address.line2 && <Text style={styles.line}>{order.address.line2}</Text>}
            {order.address.landmark && (
              <Text style={styles.landmark}>Landmark: {order.address.landmark}</Text>
            )}
            <Text style={styles.line}>
              {order.address.city} - {order.address.pincode}
            </Text>
          </>
        ) : (
          <Text style={styles.line}>No address on file</Text>
        )}
        <Button
          title="Navigate"
          variant="outline"
          onPress={handleNavigate}
          disabled={!order.address?.lat || !order.address?.lng}
          style={{ marginTop: spacing.sm }}
        />
      </Card>

      <Card style={styles.section}>
        <Text style={typography.h3}>Order items ({order.items.length})</Text>
        {order.items.map((item) => (
          <View key={item.id} style={styles.itemRow}>
            <Text style={styles.itemName}>
              {formatQty(item.qty)} × {item.nameSnapshot}
            </Text>
            <Text style={typography.bodyBold}>{formatMoney(item.lineTotal)}</Text>
          </View>
        ))}
        <View style={styles.totalRow}>
          <Text style={typography.h3}>Total</Text>
          <Text style={typography.h3}>{formatMoney(order.total)}</Text>
        </View>
      </Card>

      <View style={[styles.collect, !isCod && styles.collectPaid]}>
        <Text style={styles.collectLabel}>{isCod ? 'Collect from customer' : 'Already paid online'}</Text>
        <Text style={styles.collectAmount}>{isCod ? formatMoney(order.total) : 'Collect nothing'}</Text>
      </View>

      {order.store?.phone && (
        <Button
          title="Call the shop"
          variant="outline"
          onPress={() => Linking.openURL(`tel:${order.store!.phone}`)}
        />
      )}

      {error && <Text style={styles.error}>{error}</Text>}

      {!pickedUp ? (
        <Button title="Picked Up" onPress={handlePickup} loading={actionLoading} />
      ) : (
        <Card style={styles.section}>
          <Text style={typography.h3}>Complete delivery</Text>
          <Text style={styles.subtitle}>
            Ask the customer for the 4-digit delivery code and enter it below.
          </Text>
          <TextInput
            style={styles.otpInput}
            placeholder="0000"
            keyboardType="number-pad"
            maxLength={4}
            value={otp}
            onChangeText={(t) => setOtp(t.replace(/[^0-9]/g, ''))}
          />
          {isCod && (
            <>
              <Text style={styles.subtitle}>How did the customer pay?</Text>
              <View style={styles.collectionRow}>
                <Pressable
                  style={[styles.collectionOption, collectedVia === 'CASH' && styles.collectionOptionActive]}
                  onPress={() => setCollectedVia('CASH')}
                >
                  <Text
                    style={[
                      styles.collectionOptionText,
                      collectedVia === 'CASH' && styles.collectionOptionTextActive,
                    ]}
                  >
                    Cash
                  </Text>
                </Pressable>
                <Pressable
                  style={[styles.collectionOption, collectedVia === 'UPI' && styles.collectionOptionActive]}
                  onPress={() => setCollectedVia('UPI')}
                >
                  <Text
                    style={[
                      styles.collectionOptionText,
                      collectedVia === 'UPI' && styles.collectionOptionTextActive,
                    ]}
                  >
                    UPI / GPay
                  </Text>
                </Pressable>
              </View>
            </>
          )}
          <Button
            title="Confirm Delivery"
            variant="accent"
            onPress={handleDeliver}
            loading={actionLoading}
            style={{ marginTop: spacing.sm }}
          />
        </Card>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  collect: { backgroundColor: colors.accentLight, borderRadius: radius.md, padding: spacing.md, alignItems: 'center' },
  collectPaid: { backgroundColor: colors.primaryLight },
  collectLabel: { ...typography.small, color: colors.text },
  collectAmount: { ...typography.h1 },
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xl },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  section: { gap: 4 },
  customerRow: { flexDirection: 'row', alignItems: 'center' },
  callBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  line: { ...typography.body },
  addressLabel: { ...typography.bodyBold, color: colors.primaryDark },
  landmark: { ...typography.small },
  subtitle: { ...typography.small, marginBottom: spacing.sm },
  collectionRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.sm },
  collectionOption: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: radius.lg,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
    backgroundColor: colors.white,
  },
  collectionOptionActive: { borderColor: colors.primary, backgroundColor: colors.primaryLight },
  collectionOptionText: { ...typography.bodyBold, color: colors.textMuted },
  collectionOptionTextActive: { color: colors.primaryDark },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
    gap: spacing.sm,
  },
  itemName: { ...typography.body, flex: 1 },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.sm,
    marginTop: spacing.xs,
    marginBottom: spacing.sm,
  },
  error: { color: colors.danger, fontWeight: '600' },
  otpInput: {
    backgroundColor: colors.bg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 14,
    fontSize: 28,
    letterSpacing: 12,
    textAlign: 'center',
    marginVertical: spacing.sm,
  },
  doneScreen: {
    flex: 1,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    padding: spacing.lg,
  },
  doneIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
