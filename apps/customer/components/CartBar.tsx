import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { useCart } from '../lib/cart-context';
import { formatPaise } from '../lib/format';
import { colors, radius } from '../constants/theme';

export function CartBar() {
  const { itemCount, subtotal } = useCart();
  const router = useRouter();

  if (itemCount === 0) return null;

  return (
    <Pressable style={styles.bar} onPress={() => router.push('/(tabs)/cart')}>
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
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 12,
    backgroundColor: colors.primaryDark,
    borderRadius: radius.lg,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
    elevation: 6,
  },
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
});
