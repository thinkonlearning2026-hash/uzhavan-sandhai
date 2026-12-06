import React from 'react';
import { Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocationContext } from '../lib/location-context';
import { formatPaise } from '../lib/format';
import { colors, radius, createStyles } from '../constants/theme';

// Shows progress toward the store's free-delivery threshold — "₹69 more
// for free delivery" style nudge used by every quick-commerce app. Hidden
// entirely if the store hasn't resolved yet, or genuinely has no
// threshold set (flatDeliveryFee already 0, or freeDeliveryAboveAmount 0
// meaning "always free").
export function FreeDeliveryBanner({ subtotal }: { subtotal: number }) {
  const { freeDeliveryAboveAmount, flatDeliveryFee } = useLocationContext();

  if (!freeDeliveryAboveAmount || !flatDeliveryFee) return null;

  const remaining = freeDeliveryAboveAmount - subtotal;
  const progress = Math.min(1, subtotal / freeDeliveryAboveAmount);

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <Ionicons
          name={remaining <= 0 ? 'checkmark-circle' : 'bicycle'}
          size={16}
          color={colors.onPrimaryLight}
        />
        <Text style={styles.text}>
          {remaining <= 0
            ? "You've unlocked FREE delivery!"
            : `Add ${formatPaise(remaining)} more for FREE delivery`}
        </Text>
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${progress * 100}%` }]} />
      </View>
    </View>
  );
}

const styles = createStyles(() => ({
  wrap: {
    backgroundColor: colors.primaryLight,
    borderRadius: radius.md,
    padding: 10,
    marginBottom: 12,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  text: { fontSize: 12, fontWeight: '700', color: colors.onPrimaryLight, flex: 1 },
  track: {
    height: 5,
    borderRadius: 3,
    backgroundColor: 'rgba(0,0,0,0.08)',
    marginTop: 8,
    overflow: 'hidden',
  },
  fill: { height: '100%', backgroundColor: colors.primary, borderRadius: 3 },
}));
