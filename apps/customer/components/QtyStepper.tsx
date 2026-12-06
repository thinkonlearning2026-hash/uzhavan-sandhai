import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { colors, radius, createStyles } from '../constants/theme';

export function QtyStepper({
  qty,
  onIncrement,
  onDecrement,
  compact,
}: {
  qty: number;
  onIncrement: () => void;
  onDecrement: () => void;
  compact?: boolean;
}) {
  return (
    <View style={[styles.wrap, compact && styles.wrapCompact]}>
      <Pressable onPress={onDecrement} hitSlop={8} style={styles.btn}>
        <Text style={styles.btnText}>−</Text>
      </Pressable>
      <Text style={styles.qty}>{qty}</Text>
      <Pressable onPress={onIncrement} hitSlop={8} style={styles.btn}>
        <Text style={styles.btnText}>+</Text>
      </Pressable>
    </View>
  );
}

const styles = createStyles(() => ({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    paddingHorizontal: 4,
    height: 32,
    justifyContent: 'space-between',
    minWidth: 84,
  },
  wrapCompact: {
    height: 28,
    minWidth: 72,
  },
  btn: {
    width: 26,
    height: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  qty: { color: '#fff', fontWeight: '700', fontSize: 13 },
}));
