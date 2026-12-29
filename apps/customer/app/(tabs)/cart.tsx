import { CategoryTabs } from '../../components/CategoryTabs';
import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, Pressable, TextInput } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useCart } from '../../lib/cart-context';
import { useAuth } from '../../lib/auth-context';
import { formatPaise, formatWeighedQty } from '../../lib/format';
import { colors, radius, shadow, createStyles, useTheme } from '../../constants/theme';
import { ImagePlaceholder } from '../../components/ImagePlaceholder';
import { QtyStepper } from '../../components/QtyStepper';
import { FreeDeliveryBanner } from '../../components/FreeDeliveryBanner';
import { WeightPickerModal } from '../../components/WeightPickerModal';
import { BillSummary } from '../../components/BillSummary';
import { useLocationContext } from '../../lib/location-context';
import { useQuote } from '../../lib/use-quote';
import { useCartCoupon } from '../../lib/coupon-context';

export default function CartScreen() {
  useTheme();
  const { lines, subtotal, mrpTotal, setQty, removeItem, itemCount } = useCart();
  const { user } = useAuth();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { couponCode, setCouponCode } = useCartCoupon();
  const [codeDraft, setCodeDraft] = useState(couponCode);
  const { storeId, serviceable, loading: locationLoading } = useLocationContext();
  const { quote, error: quoteError, refresh } = useQuote(storeId, couponCode);
  const unavailable = new Set(quote?.items.filter((i) => !i.available).map((i) => i.variantId));
  // A placed order uses the coupon up, so empty the box along with it.
  useEffect(() => setCodeDraft(couponCode), [couponCode]);
  const draft = codeDraft.trim().toUpperCase();
  const [editingVariantId, setEditingVariantId] = useState<string | null>(null);
  const editingLine = lines.find((l) => l.variantId === editingVariantId) ?? null;

  const savings = mrpTotal - subtotal;

  const goCheckout = () => {
    setCouponCode(draft);
    if (!user) {
      router.push({ pathname: '/login', params: { returnTo: '/checkout' } });
    } else {
      router.push('/checkout');
    }
  };

  if (itemCount === 0) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: insets.top + 12, paddingHorizontal: 12 }}>
        <CategoryTabs />
        <View style={[styles.emptyWrap, { paddingHorizontal: 0 }]}>
        <Ionicons name="cart-outline" size={64} color={colors.border} />
        <Text style={styles.emptyTitle}>Your cart is empty</Text>
        <Text style={styles.emptySub}>Add fresh groceries to get started.</Text>
        <Pressable style={styles.shopBtn} onPress={() => router.push('/(tabs)')}>
          <Text style={styles.shopBtnText}>Start Shopping</Text>
        </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <Text style={styles.headerTitle}>My Cart</Text>
        <Text style={styles.headerCount}>{itemCount} items</Text>
      </View>
      <View style={{ paddingHorizontal: 12, paddingTop: 10 }}>
        <CategoryTabs />
      </View>
      <FlatList
        data={lines}
        keyExtractor={(l) => l.variantId}
        contentContainerStyle={{ padding: 16, paddingBottom: 220 }}
        ListHeaderComponent={
          <>
            <FreeDeliveryBanner subtotal={subtotal} />
            <Text style={styles.sectionTitle}>Added Groceries</Text>
          </>
        }
        renderItem={({ item }) => (
          <View style={styles.lineRow}>
            <ImagePlaceholder seed={item.productId} imageUrl={item.imageUrl} size={56} />
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={styles.lineName} numberOfLines={2}>
                {item.productName}
              </Text>
              <Text style={styles.lineVariant}>
                {item.isWeighed ? formatWeighedQty(item.qty, item.unitQty) : item.variantLabel}
              </Text>
              {unavailable.has(item.variantId) && (
                <Text style={styles.lineProblem}>Not enough stock. Reduce or remove it.</Text>
              )}
              <View style={styles.linePriceRow}>
                <Text style={styles.linePrice}>
                  {item.isWeighed
                    ? formatPaise(item.unitPrice * item.qty)
                    : formatPaise(item.unitPrice)}
                </Text>
                {item.mrp > item.unitPrice && !item.isWeighed && (
                  <Text style={styles.lineMrp}>{formatPaise(item.mrp)}</Text>
                )}
              </View>
            </View>
            {item.isWeighed ? (
              <Pressable
                style={styles.changeBtn}
                onPress={() => setEditingVariantId(item.variantId)}
              >
                <Text style={styles.changeBtnText}>Change</Text>
              </Pressable>
            ) : (
              <QtyStepper
                qty={item.qty}
                onIncrement={() => setQty(item.variantId, item.qty + 1)}
                onDecrement={() => setQty(item.variantId, item.qty - 1)}
              />
            )}
            <Pressable
              style={{ marginLeft: 10 }}
              onPress={() => removeItem(item.variantId)}
              hitSlop={8}
            >
              <Ionicons name="trash-outline" size={18} color={colors.textMuted} />
            </Pressable>
          </View>
        )}
        ListFooterComponent={
          <>
            <View style={styles.couponCard}>
              <Ionicons name="pricetag-outline" size={18} color={colors.primaryText} />
              <TextInput
                style={styles.couponInput}
                placeholder="Have a coupon code?"
                placeholderTextColor={colors.textMuted}
                autoCapitalize="characters"
                value={codeDraft}
                onChangeText={setCodeDraft}
                onSubmitEditing={() => setCouponCode(draft)}
              />
              {draft !== '' && draft === couponCode ? (
                <Pressable onPress={() => setCouponCode('')} hitSlop={8}>
                  <Text style={styles.changeBtnText}>Remove</Text>
                </Pressable>
              ) : (
                <Pressable onPress={() => setCouponCode(draft)} disabled={!draft} hitSlop={8}>
                  <Text style={[styles.changeBtnText, !draft && { opacity: 0.4 }]}>Apply</Text>
                </Pressable>
              )}
            </View>
            {couponCode !== '' && quote && (
              <Text style={[styles.couponNote, quote.couponError ? { color: colors.danger } : null]}>
                {quote.couponError ?? `${couponCode} applied. You save ${formatPaise(quote.discount)}.`}
              </Text>
            )}
            <View style={styles.billCard}>
              <Text style={styles.billTitle}>Bill Details</Text>
              {!locationLoading && !serviceable ? (
                <Text style={styles.billNote}>
                  We don't deliver to the selected address. Choose another one at checkout.
                </Text>
              ) : (
                <BillSummary quote={quote} subtotal={subtotal} error={quoteError} onRetry={refresh} />
              )}
              {savings > 0 && (
                <Text style={styles.billNote}>You save {formatPaise(savings)} on MRP.</Text>
              )}
            </View>
          </>
        }
      />

      <View style={styles.footer}>
        <View>
          <Text style={styles.footerPrice}>{formatPaise(quote?.total ?? subtotal)}</Text>
          <Text style={styles.footerSub}>{quote ? 'Including delivery' : 'Before delivery fee'}</Text>
        </View>
        <Pressable style={styles.checkoutBtn} onPress={goCheckout}>
          <Text style={styles.checkoutBtnText}>Proceed to Checkout</Text>
          <Ionicons name="arrow-forward" size={16} color="#fff" />
        </Pressable>
      </View>

      {editingLine && (
        <WeightPickerModal
          visible
          onClose={() => setEditingVariantId(null)}
          productName={editingLine.productName}
          variant={{ unitQty: editingLine.unitQty, price: editingLine.unitPrice }}
          initialQty={editingLine.qty}
          onConfirm={(newQty) => setQty(editingLine.variantId, newQty)}
        />
      )}
    </View>
  );
}

const styles = createStyles(() => ({
  header: { paddingHorizontal: 16, paddingTop: 12, flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  headerTitle: { fontSize: 20, fontWeight: '800', color: colors.text },
  headerCount: { color: colors.textMuted, fontSize: 12 },
  sectionTitle: { fontWeight: '700', color: colors.text, marginBottom: 10, fontSize: 14 },
  lineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: radius.md,
    padding: 10,
    marginBottom: 10,
    ...shadow,
  },
  lineName: { fontWeight: '600', color: colors.text, fontSize: 13 },
  lineVariant: { color: colors.textMuted, fontSize: 11, marginTop: 2 },
  linePriceRow: { flexDirection: 'row', gap: 6, marginTop: 4, alignItems: 'center' },
  linePrice: { fontWeight: '700', color: colors.text, fontSize: 13 },
  lineMrp: { color: colors.textMuted, fontSize: 11, textDecorationLine: 'line-through' },
  changeBtn: {
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  changeBtnText: { color: colors.primaryText, fontWeight: '700', fontSize: 12 },
  couponCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    height: 48,
    gap: 8,
    marginTop: 6,
    borderWidth: 1,
    borderColor: colors.border,
    borderStyle: 'dashed',
  },
  couponInput: { flex: 1, color: colors.text },
  couponNote: { color: colors.primaryText, fontSize: 12, marginTop: 8, marginLeft: 4 },
  lineProblem: { color: colors.danger, fontSize: 11, marginTop: 2 },
  billCard: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    padding: 14,
    marginTop: 14,
    ...shadow,
  },
  billTitle: { fontWeight: '700', color: colors.text, marginBottom: 8 },
  billNote: { color: colors.textMuted, fontSize: 11, marginTop: 4 },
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
  footerPrice: { fontSize: 18, fontWeight: '800', color: colors.text },
  footerSub: { fontSize: 10, color: colors.textMuted },
  checkoutBtn: {
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    paddingHorizontal: 18,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  checkoutBtnText: { color: '#fff', fontWeight: '700' },
  emptyWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg, padding: 24 },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: colors.text, marginTop: 14 },
  emptySub: { color: colors.textMuted, marginTop: 4 },
  shopBtn: { marginTop: 20, backgroundColor: colors.primary, borderRadius: radius.pill, paddingHorizontal: 24, paddingVertical: 12 },
  shopBtnText: { color: '#fff', fontWeight: '700' },
}));
