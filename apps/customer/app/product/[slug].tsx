import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, Pressable, ActivityIndicator } from 'react-native';
import { useLocalSearchParams, Stack } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { api } from '../../lib/api';
import { Product, ProductVariant } from '../../lib/types';
import { formatPaise, discountPercent, formatWeighedQty } from '../../lib/format';
import { colors, radius, shadow, createStyles, useTheme } from '../../constants/theme';
import { ImagePlaceholder } from '../../components/ImagePlaceholder';
import { HeartButton } from '../../components/HeartButton';
import { QtyStepper } from '../../components/QtyStepper';
import { WeightPickerModal } from '../../components/WeightPickerModal';
import { useCart } from '../../lib/cart-context';
import { useLocationContext } from '../../lib/location-context';
import { isOutOfStock } from '../../lib/stock';

export default function ProductDetailScreen() {
  useTheme();
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const insets = useSafeAreaInsets();
  const { addItem, setQty, getQty } = useCart();
  const { storeId } = useLocationContext();
  const [product, setProduct] = useState<Product | null>(null);
  const [selected, setSelected] = useState<ProductVariant | null>(null);
  const [loading, setLoading] = useState(true);
  const [pickerOpen, setPickerOpen] = useState(false);

  useEffect(() => {
    let active = true;
    api
      .get<Product>(`/catalog/products/${slug}${storeId ? `?storeId=${storeId}` : ''}`, false)
      .then((p) => {
        if (!active) return;
        setProduct(p);
        setSelected((cur) => p.variants.find((v) => v.id === cur?.id) ?? p.variants[0] ?? null);
      })
      .catch((err) => console.warn(err))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [slug, storeId]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.primaryText} />
      </View>
    );
  }

  if (!product || !selected) {
    return (
      <View style={styles.center}>
        <Text style={{ color: colors.textMuted }}>Product not found.</Text>
      </View>
    );
  }

  const pct = discountPercent(selected.mrp, selected.price);
  const qty = getQty(selected.id);
  const soldOut = qty === 0 && isOutOfStock(product, selected.unitQty, selected.isWeighed);

  const addLine = {
    variantId: selected.id,
    productId: product.id,
    productName: product.name,
    variantLabel: selected.label,
    unitPrice: selected.price,
    mrp: selected.mrp,
    imageUrl: product.imageUrl,
    isWeighed: selected.isWeighed,
    unitQty: selected.unitQty,
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Stack.Screen options={{ title: product.name }} />
      <ScrollView contentContainerStyle={{ paddingBottom: 110 }}>
        <View style={styles.imageWrap}>
          <ImagePlaceholder seed={product.slug} imageUrl={product.imageUrl} size={220} />
          <HeartButton product={product} size={22} style={{ position: 'absolute', top: 12, right: 12 }} />
          <View style={styles.organicBadge}>
            <Ionicons name="leaf" size={12} color={colors.primaryText} />
            <Text style={styles.organicText}> Farm Fresh</Text>
          </View>
        </View>

        <View style={styles.body}>
          <Text style={styles.name}>{product.name}</Text>
          {product.description ? (
            <Text style={styles.description}>{product.description}</Text>
          ) : (
            <Text style={styles.description}>Fresh, hand-picked and quality checked.</Text>
          )}

          <View style={styles.priceRow}>
            <Text style={styles.price}>{formatPaise(selected.price)}</Text>
            {pct > 0 && (
              <>
                <Text style={styles.mrp}>{formatPaise(selected.mrp)}</Text>
                <View style={styles.pctBadge}>
                  <Text style={styles.pctBadgeText}>{pct}% OFF</Text>
                </View>
              </>
            )}
            <Text style={styles.inclTax}>(Incl. all taxes)</Text>
          </View>

          {product.variants.length > 1 && (
            <>
              <Text style={styles.sectionLabel}>SELECT QUANTITY</Text>
              <View style={styles.variantRow}>
                {product.variants.map((v) => {
                  const active = v.id === selected.id;
                  return (
                    <Pressable
                      key={v.id}
                      style={[styles.variantChip, active && styles.variantChipActive]}
                      onPress={() => setSelected(v)}
                    >
                      <Text style={[styles.variantChipLabel, active && styles.variantChipLabelActive]}>
                        {v.label}
                      </Text>
                      <Text style={[styles.variantChipPrice, active && styles.variantChipLabelActive]}>
                        {formatPaise(v.price)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </>
          )}

          <View style={styles.infoCard}>
            <Ionicons name="information-circle-outline" size={18} color={colors.text} />
            <Text style={styles.infoTitle}> Product Details</Text>
            <Text style={styles.infoBody}>
              Unit: {selected.unitQty} {selected.unit.toLowerCase()} · HSN: {product.hsnCode ?? 'N/A'} ·
              GST: {selected.gstPercent}%
            </Text>
          </View>

        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: 14 + insets.bottom }]}>
        <View>
          <Text style={styles.footerLabel}>TOTAL PRICE</Text>
          <Text style={styles.footerPrice}>
            {selected.isWeighed && qty > 0
              ? `${formatPaise(selected.price * qty)} (${formatWeighedQty(qty, selected.unitQty)})`
              : `${formatPaise(selected.price * Math.max(qty, 1))} (${selected.label})`}
          </Text>
        </View>
        {soldOut ? (
          <Text style={{ color: colors.textMuted, fontWeight: '700' }}>Sold out</Text>
        ) : selected.isWeighed ? (
          <Pressable style={styles.basketBtn} onPress={() => setPickerOpen(true)}>
            <Ionicons name="bag-add-outline" size={16} color="#fff" />
            <Text style={styles.basketBtnText}>
              {' '}
              {qty > 0 ? 'Change Quantity' : 'Add to Basket'}
            </Text>
          </Pressable>
        ) : qty > 0 ? (
          <QtyStepper
            qty={qty}
            onIncrement={() => setQty(selected.id, qty + 1)}
            onDecrement={() => setQty(selected.id, qty - 1)}
          />
        ) : (
          <Pressable
            style={styles.basketBtn}
            onPress={() => {
              addItem(addLine, 1);
            }}
          >
            <Ionicons name="bag-add-outline" size={16} color="#fff" />
            <Text style={styles.basketBtnText}> Add to Basket</Text>
          </Pressable>
        )}
      </View>

      {selected.isWeighed && (
        <WeightPickerModal
          visible={pickerOpen}
          onClose={() => setPickerOpen(false)}
          productName={product.name}
          variant={selected}
          initialQty={qty > 0 ? qty : undefined}
          onConfirm={(newQty) => (qty > 0 ? setQty(selected.id, newQty) : addItem(addLine, newQty))}
        />
      )}
    </View>
  );
}

const styles = createStyles(() => ({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg },
  imageWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 24,
    backgroundColor: colors.card,
  },
  organicBadge: {
    position: 'absolute',
    top: 16,
    left: 16,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primaryLight,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  organicText: { color: colors.onPrimaryLight, fontWeight: '700', fontSize: 11 },
  body: { padding: 16 },
  name: { fontSize: 20, fontWeight: '800', color: colors.text },
  description: { color: colors.textMuted, marginTop: 4, fontSize: 13 },
  priceRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 14, flexWrap: 'wrap' },
  price: { fontSize: 22, fontWeight: '800', color: colors.text },
  mrp: { fontSize: 14, color: colors.textMuted, textDecorationLine: 'line-through' },
  pctBadge: { backgroundColor: colors.primaryLight, borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2 },
  pctBadgeText: { color: colors.onPrimaryLight, fontSize: 11, fontWeight: '700' },
  inclTax: { color: colors.textMuted, fontSize: 11, marginLeft: 'auto' },
  sectionLabel: { marginTop: 20, fontSize: 11, color: colors.textMuted, fontWeight: '700', letterSpacing: 0.5 },
  variantRow: { flexDirection: 'row', gap: 10, marginTop: 10, flexWrap: 'wrap' },
  variantChip: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingVertical: 8,
    paddingHorizontal: 14,
    backgroundColor: colors.card,
  },
  variantChipActive: { borderColor: colors.primary, backgroundColor: colors.primaryLight },
  variantChipLabel: { fontWeight: '700', color: colors.text, fontSize: 13 },
  variantChipLabelActive: { color: colors.onPrimaryLight },
  variantChipPrice: { color: colors.textMuted, fontSize: 11, marginTop: 2 },
  infoCard: {
    marginTop: 20,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    padding: 14,
    ...shadow,
  },
  infoTitle: { fontWeight: '700', color: colors.text, marginTop: 4 },
  infoBody: { color: colors.textMuted, fontSize: 12, marginTop: 6, lineHeight: 18 },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.card,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  footerLabel: { fontSize: 10, color: colors.textMuted, fontWeight: '700' },
  footerPrice: { fontSize: 16, fontWeight: '800', color: colors.text },
  basketBtn: {
    backgroundColor: colors.accent,
    borderRadius: radius.pill,
    paddingHorizontal: 20,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },
  basketBtnText: { color: '#fff', fontWeight: '700' },
}));
