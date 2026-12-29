import React, { useState } from 'react';
import { View, Text, Pressable, StyleProp, ViewStyle } from 'react-native';
import { useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Product } from '../lib/types';
import { useCart } from '../lib/cart-context';
import { formatPaise, discountPercent, formatWeighedQty } from '../lib/format';
import { colors, radius, shadow, createStyles } from '../constants/theme';
import { isOutOfStock } from '../lib/stock';
import { ImagePlaceholder } from './ImagePlaceholder';
import { QtyStepper } from './QtyStepper';
import { HeartButton } from './HeartButton';
import { WeightPickerModal } from './WeightPickerModal';

export function ProductCard({
  product,
  width = 150,
  style,
}: {
  product: Product;
  width?: number;
  // The default marginRight is meant for horizontal scroll rows (trailing
  // space is harmless there). A 2-column wrapped grid using
  // justifyContent: 'space-between' needs that zeroed out, or the margin
  // adds on top of the computed gap and can push the second column past
  // the screen edge — pass style={{ marginRight: 0 }} for that case.
  style?: StyleProp<ViewStyle>;
}) {
  const router = useRouter();
  const { addItem, setQty, getQty } = useCart();
  const [pickerOpen, setPickerOpen] = useState(false);
  const variant = product.variants[0];
  if (!variant) return null;

  const qty = getQty(variant.id);
  const soldOut = qty === 0 && isOutOfStock(product, variant.unitQty, variant.isWeighed);
  const pct = discountPercent(variant.mrp, variant.price);

  const addLine = {
    variantId: variant.id,
    productId: product.id,
    productName: product.name,
    variantLabel: variant.label,
    unitPrice: variant.price,
    mrp: variant.mrp,
    imageUrl: product.imageUrl,
    isWeighed: variant.isWeighed,
    unitQty: variant.unitQty,
  };

  return (
    <Pressable
      onPress={() => router.push(`/product/${product.slug}`)}
      style={[styles.card, { width }, style]}
    >
      <View style={styles.imageWrap}>
        <ImagePlaceholder seed={product.slug} imageUrl={product.imageUrl} size={width - 24} />
        <HeartButton product={product} size={16} style={{ position: 'absolute', top: 4, right: 4 }} />
        {pct > 0 && (
          <View style={styles.discountBadge}>
            <Text style={styles.discountText}>{pct}% OFF</Text>
          </View>
        )}
      </View>
      <View style={styles.timeBadge}>
        <Ionicons name="flash" size={9} color={colors.badgeText} />
        <Text style={styles.timeBadgeText}>10 mins</Text>
      </View>
      <Text style={styles.name} numberOfLines={2}>
        {product.name}
      </Text>
      <Text style={styles.variantLabel}>{variant.label}</Text>
      <View style={styles.bottomRow}>
        <View>
          <Text style={styles.price}>{formatPaise(variant.price)}</Text>
          {pct > 0 && <Text style={styles.mrp}>{formatPaise(variant.mrp)}</Text>}
        </View>
        {soldOut ? (
          <Text style={styles.soldOut}>Sold out</Text>
        ) : variant.isWeighed ? (
          qty > 0 ? (
            <Pressable style={styles.weightBtn} onPress={() => setPickerOpen(true)}>
              <Text style={styles.weightBtnText}>{formatWeighedQty(qty, variant.unitQty)}</Text>
            </Pressable>
          ) : (
            <Pressable style={styles.addBtn} onPress={() => setPickerOpen(true)}>
              <Text style={styles.addBtnText}>ADD</Text>
            </Pressable>
          )
        ) : qty > 0 ? (
          <QtyStepper
            compact
            qty={qty}
            onIncrement={() => setQty(variant.id, qty + 1)}
            onDecrement={() => setQty(variant.id, qty - 1)}
          />
        ) : (
          <Pressable style={styles.addBtn} onPress={() => addItem(addLine, 1)}>
            <Text style={styles.addBtnText}>ADD</Text>
          </Pressable>
        )}
      </View>

      {variant.isWeighed && (
        <WeightPickerModal
          visible={pickerOpen}
          onClose={() => setPickerOpen(false)}
          productName={product.name}
          variant={variant}
          initialQty={qty > 0 ? qty : undefined}
          onConfirm={(newQty) => (qty > 0 ? setQty(variant.id, newQty) : addItem(addLine, newQty))}
        />
      )}
    </Pressable>
  );
}

const styles = createStyles(() => ({
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    padding: 8,
    marginRight: 10,
    ...shadow,
  },
  imageWrap: { alignItems: 'center', marginBottom: 4 },
  discountBadge: {
    position: 'absolute',
    top: 0,
    left: 0,
    backgroundColor: colors.accent,
    borderRadius: 4,
    paddingHorizontal: 4,
    paddingVertical: 2,
  },
  discountText: { color: '#fff', fontSize: 9, fontWeight: '700' },
  timeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    alignSelf: 'flex-start',
    backgroundColor: colors.badgeBg,
    borderRadius: 4,
    paddingHorizontal: 5,
    paddingVertical: 1,
    marginBottom: 4,
  },
  timeBadgeText: { fontSize: 9, color: colors.badgeText, fontWeight: '700' },
  name: { fontSize: 13, fontWeight: '600', color: colors.text, minHeight: 34 },
  variantLabel: { fontSize: 11, color: colors.textMuted, marginBottom: 6 },
  bottomRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  price: { fontSize: 14, fontWeight: '700', color: colors.text },
  mrp: { fontSize: 10, color: colors.textMuted, textDecorationLine: 'line-through' },
  addBtn: {
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  addBtnText: { color: '#fff', fontWeight: '700', fontSize: 12 },
  soldOut: { color: colors.textMuted, fontWeight: '700', fontSize: 11 },
  weightBtn: {
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  weightBtnText: { color: '#fff', fontWeight: '700', fontSize: 12 },
}));
