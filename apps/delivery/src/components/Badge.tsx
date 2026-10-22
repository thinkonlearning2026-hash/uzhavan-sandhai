import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, radius } from '../theme/theme';

export function Badge({
  label,
  tone = 'primary',
}: {
  label: string;
  tone?: 'primary' | 'accent' | 'muted';
}) {
  return (
    <View style={[styles.badge, toneStyles[tone].bg]}>
      <Text style={[styles.label, toneStyles[tone].text]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
    alignSelf: 'flex-start',
  },
  label: { fontSize: 12, fontWeight: '700' },
});

const toneStyles = {
  primary: { bg: { backgroundColor: colors.primaryLight }, text: { color: colors.primaryDark } },
  accent: { bg: { backgroundColor: colors.accentLight }, text: { color: colors.accent } },
  muted: { bg: { backgroundColor: colors.border }, text: { color: colors.textMuted } },
};
