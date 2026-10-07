import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, radius } from '../constants/theme';

// Seed data has no product photos, so every product/variant card falls back
// to this leafy placeholder instead of a broken image.
const PALETTE = ['#DCFCE7', '#FEF3C7', '#FFEDD5', '#E0F2FE', '#FCE7F3'];

function hashToIndex(seed: string, mod: number) {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) % 1000003;
  return h % mod;
}

export function ImagePlaceholder({
  seed,
  size = 64,
  style,
}: {
  seed: string;
  size?: number;
  style?: any;
}) {
  const bg = PALETTE[hashToIndex(seed, PALETTE.length)];
  return (
    <View
      style={[
        styles.wrap,
        { width: size, height: size, backgroundColor: bg, borderRadius: radius.md },
        style,
      ]}
    >
      <Ionicons name="leaf" size={size * 0.42} color={colors.primary} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center' },
});
