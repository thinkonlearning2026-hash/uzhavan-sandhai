import React from 'react';
import { View, Text, Pressable } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, radius, spacing, createStyles } from '../constants/theme';

// A friendly, controlled error message with a retry button — the
// opposite of two bad extremes: a raw technical message (or no message
// at all, just a blank screen) on one side, and a scary stack trace on
// the other. Nothing shown to the user here ever includes the actual
// error object — that's for the console only (see apiErrorMessage/log
// call sites), so no internal detail ever leaks into the UI.
export function ErrorState({
  message = "Couldn't load this. Check your connection and try again.",
  onRetry,
}: {
  message?: string;
  onRetry?: () => void;
}) {
  return (
    <View style={styles.wrap}>
      <View style={styles.iconCircle}>
        <Ionicons name="cloud-offline-outline" size={28} color={colors.textMuted} />
      </View>
      <Text style={styles.message}>{message}</Text>
      {onRetry && (
        <Pressable style={styles.retryBtn} onPress={onRetry}>
          <Text style={styles.retryText}>Try again</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = createStyles(() => ({
  wrap: { alignItems: 'center', justifyContent: 'center', padding: spacing(8), gap: spacing(3) },
  iconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  message: { color: colors.textMuted, fontSize: 14, textAlign: 'center', maxWidth: 260 },
  retryBtn: {
    marginTop: spacing(1),
    paddingHorizontal: spacing(5),
    paddingVertical: spacing(2.5),
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
  },
  retryText: { color: '#fff', fontWeight: '700', fontSize: 14 },
}));
