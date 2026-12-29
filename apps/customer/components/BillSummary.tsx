import React from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { Quote } from '../lib/use-quote';
import { formatPaise } from '../lib/format';
import { colors, createStyles } from '../constants/theme';

// Item total, coupon, delivery fee and the amount to pay.
export function BillSummary({
  quote,
  subtotal,
  error,
  onRetry,
}: {
  quote: Quote | null;
  subtotal: number;
  error: string;
  onRetry: () => void;
}) {
  return (
    <View>
      <Row label="Item total" value={formatPaise(quote?.subtotal ?? subtotal)} />
      {quote && quote.discount > 0 && (
        <Row label="Coupon discount" value={`−${formatPaise(quote.discount)}`} highlight />
      )}
      {quote ? (
        <>
          <Row
            label="Delivery fee"
            value={quote.deliveryFee > 0 ? formatPaise(quote.deliveryFee) : 'FREE'}
            highlight={quote.deliveryFee === 0}
          />
          <View style={styles.divider} />
          <View style={styles.row}>
            <Text style={styles.total}>To pay</Text>
            <Text style={styles.total}>{formatPaise(quote.total)}</Text>
          </View>
        </>
      ) : error ? (
        <Pressable onPress={onRetry}>
          <Text style={styles.error}>{error} Tap to retry.</Text>
        </Pressable>
      ) : (
        <ActivityIndicator color={colors.primaryText} style={{ marginTop: 8 }} />
      )}
    </View>
  );
}

function Row({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Text style={[styles.value, highlight && { color: colors.primaryText }]}>{value}</Text>
    </View>
  );
}

const styles = createStyles(() => ({
  row: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  label: { color: colors.textMuted, fontSize: 13 },
  value: { color: colors.text, fontSize: 13, fontWeight: '600' },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: 6 },
  total: { color: colors.text, fontSize: 15, fontWeight: '800' },
  error: { color: colors.danger, fontSize: 12, marginTop: 6 },
}));
