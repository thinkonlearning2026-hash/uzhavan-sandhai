import { CategoryTabs } from '../../components/CategoryTabs';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,

  TextInput,
  ActivityIndicator,
  RefreshControl,
  Image,
  Animated,
  NativeSyntheticEvent,
  NativeScrollEvent,
  LayoutChangeEvent,
  useWindowDimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { api } from '../../lib/api';
import { Category, Coupon, HomeTile, Product } from '../../lib/types';
import { formatPaise } from '../../lib/format';
import { colors, radius, fonts, createStyles, useTheme } from '../../constants/theme';
import { ProductCard } from '../../components/ProductCard';
import { PromoTile } from '../../components/PromoTile';
import { CartBar } from '../../components/CartBar';
import { ErrorState } from '../../components/ErrorState';
import { HeroCarousel } from '../../components/HeroCarousel';
import { useLocationContext } from '../../lib/location-context';
import { useAuth } from '../../lib/auth-context';
import { useCart } from '../../lib/cart-context';
import { useWishlist } from '../../lib/wishlist-context';

// Admin-managed promo tiles sit at these slots of the 2-wide Fast selling
// grid (first cell, then the second cell of row 2).
const TILE_SLOTS = [0, 3];
const FAST_SELLING_COUNT = 6;
const PER_SECTION = 4;
const GRID_GAP = 10;
const SIDE = 12;

type Cell = { kind: 'tile'; tile: HomeTile } | { kind: 'product'; product: Product };

function describeOffer(c: Coupon): { title: string; sub: string } {
  const off = c.percentOff
    ? `${c.percentOff}% off${c.maxDiscount ? ` (up to ${formatPaise(c.maxDiscount)})` : ''}`
    : `${formatPaise(c.flatOff ?? 0)} off`;
  return { title: off, sub: c.minOrder > 0 ? `On orders above ${formatPaise(c.minOrder)}` : 'On any order' };
}

// Scroll-direction thresholds for the shrinking header: a small downward
// move hides the brand/location block, a small upward move (or landing
// back near the very top) brings it back. The search bar stays put either
// way, so there's always something to tap into the Shop tab from.
const HIDE_DELTA = 6;
const SHOW_DELTA = -6;
const TOP_SNAP = 24;

export default function HomeScreen() {
  useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { storeId, addressLabel, addressSubLabel, selectedAddress, serviceable, loading: locationLoading } =
    useLocationContext();
  const { user } = useAuth();
  const { itemCount } = useCart();
  const { items: wishItems } = useWishlist();
  const { width: screenWidth } = useWindowDimensions();
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [fastSelling, setFastSelling] = useState<Product[]>([]);
  const [tiles, setTiles] = useState<HomeTile[]>([]);
  const [coupon, setCoupon] = useState<Coupon | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [loadError, setLoadError] = useState(false);
  const tileWidth = (screenWidth - SIDE * 2 - GRID_GAP) / 2;

  const [collapsibleHeight, setCollapsibleHeight] = useState<number | null>(null);
  const collapseAnim = useRef(new Animated.Value(0)).current;
  const isCollapsed = useRef(false);
  const lastScrollY = useRef(0);

  const setCollapsed = (collapsed: boolean) => {
    if (isCollapsed.current === collapsed) return;
    isCollapsed.current = collapsed;
    Animated.timing(collapseAnim, {
      toValue: collapsed ? 1 : 0,
      duration: 220,
      useNativeDriver: false,
    }).start();
  };

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const y = e.nativeEvent.contentOffset.y;
    const delta = y - lastScrollY.current;
    if (y <= TOP_SNAP) {
      setCollapsed(false);
    } else if (delta > HIDE_DELTA) {
      setCollapsed(true);
    } else if (delta < SHOW_DELTA) {
      setCollapsed(false);
    }
    lastScrollY.current = y;
  };

  const onCollapsibleLayout = (e: LayoutChangeEvent) => {
    setCollapsibleHeight(e.nativeEvent.layout.height); // re-measure: category tabs load after first paint
  };

  const load = useCallback(async () => {
    setLoadError(false);
    try {
      const storeQ = storeId ? `storeId=${storeId}` : '';
      const [cats, prods, fast, tls, coupons] = await Promise.all([
        api.get<Category[]>('/catalog/categories', false),
        api.get<Product[]>(`/catalog/products${storeQ ? `?${storeQ}` : ''}`, false),
        api
          .get<Product[]>(`/catalog/fast-selling?limit=${FAST_SELLING_COUNT}${storeQ ? `&${storeQ}` : ''}`, false)
          .catch(() => []),
        api.get<HomeTile[]>(`/banners/active?placement=TILE${storeQ ? `&${storeQ}` : ''}`, false).catch(() => []),
        api.get<Coupon[]>('/coupons/active', false).catch(() => []),
      ]);
      setCategories(cats);
      setProducts(prods);
      setFastSelling(fast);
      setTiles(tls);
      setCoupon(coupons[0] ?? null);
    } catch (err) {
      // Logged for developers only — never shown verbatim to the
      // customer. The screen itself renders a friendly retry state below.
      console.warn('Failed to load home data', err);
      setLoadError(true);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [storeId]);

  useEffect(() => {
    load();
  }, [load]);

  const onRefresh = () => {
    setRefreshing(true);
    load();
  };

  // Products and promo tiles woven into one grid: tiles at fixed slots,
  // products everywhere else.
  const cells = useMemo(() => {
    const items = fastSelling.filter((p) => p.variants.length > 0);
    const out: Cell[] = [];
    let ti = 0;
    let pi = 0;
    while (pi < items.length || ti < tiles.length) {
      if (ti < tiles.length && TILE_SLOTS.includes(out.length)) {
        out.push({ kind: 'tile', tile: tiles[ti++] });
      } else if (pi < items.length) {
        out.push({ kind: 'product', product: items[pi++] });
      } else {
        out.push({ kind: 'tile', tile: tiles[ti++] });
      }
    }
    return out;
  }, [fastSelling, tiles]);

  // One shelf per aisle (Dairy, Daily use, …), first few products each.
  const byCategory = useMemo(() => {
    const map = new Map<string, Product[]>();
    for (const p of products) {
      if (p.variants.length === 0) continue;
      const list = map.get(p.categoryId) ?? [];
      list.push(p);
      map.set(p.categoryId, list);
    }
    return map;
  }, [products]);

  const offer = coupon ? describeOffer(coupon) : null;

  const submitSearch = () => {
    router.push({ pathname: '/(tabs)/categories', params: { q: search } });
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <Animated.View
          style={{
            overflow: 'hidden',
            opacity: collapseAnim.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
            height:
              collapsibleHeight == null
                ? undefined
                : collapseAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [collapsibleHeight, 0],
                  }),
          }}
        >
          <View onLayout={onCollapsibleLayout}>
            <View style={styles.brandRow}>
              <View style={styles.brandLeft}>
                <Image source={require('../../assets/brand/icon.png')} style={styles.brandIcon} />
                <Text style={styles.brand} allowFontScaling={false} numberOfLines={1}>
                  Ulavan Santhai
                </Text>
              </View>
              <View style={styles.brandRight}>
                <Pressable onPress={() => router.push('/notifications')} hitSlop={10} accessibilityLabel="Notifications">
                  <Ionicons name="notifications-outline" size={22} color={colors.text} />
                </Pressable>
                <Pressable onPress={() => router.push(user ? '/(tabs)/account' : '/login')}>
                  <View style={styles.avatar}>
                    <Ionicons name="person" size={16} color={colors.primaryText} />
                  </View>
                </Pressable>
              </View>
            </View>

            <Pressable
              style={styles.locationRow}
              onPress={() => router.push(user ? '/address/list' : '/login')}
            >
              <Ionicons name="location" size={16} color={colors.primaryText} />
              <Text style={styles.locationText} numberOfLines={1}>
                {addressLabel}
                {addressSubLabel ? ` — ${addressSubLabel}` : ''}
              </Text>
              <Ionicons name="chevron-down" size={14} color={colors.textMuted} />
            </Pressable>

            <View style={{ marginTop: 10 }}>
              <CategoryTabs />
            </View>
          </View>
        </Animated.View>

        <View style={styles.searchRow}>
          <View style={styles.searchBox}>
            <TextInput
              style={styles.searchInput}
              placeholder='Search "coriander", "milk"...'
              placeholderTextColor={colors.textMuted}
              value={search}
              onChangeText={setSearch}
              onSubmitEditing={submitSearch}
              returnKeyType="search"
            />
            <Ionicons name="search" size={18} color={colors.textMuted} />
          </View>
          <Pressable onPress={() => router.push(user ? '/wishlist' : '/login')}>
            <View style={styles.roundBtn}>
              <Ionicons name="heart-outline" size={19} color={colors.text} />
              {wishItems.length > 0 && (
                <View style={styles.cartBadge}>
                  <Text style={styles.cartBadgeText}>{wishItems.length}</Text>
                </View>
              )}
            </View>
          </Pressable>
          <Pressable onPress={() => router.push('/(tabs)/cart')}>
            <View style={styles.roundBtn}>
              <Ionicons name="bag-outline" size={19} color={colors.text} />
              {itemCount > 0 && (
                <View style={styles.cartBadge}>
                  <Text style={styles.cartBadgeText}>{itemCount}</Text>
                </View>
              )}
            </View>
          </Pressable>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={{ paddingBottom: 120 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        onScroll={onScroll}
        scrollEventThrottle={16}
      >
        {selectedAddress && !serviceable && !locationLoading && (
          <Pressable style={styles.areaNotice} onPress={() => router.push('/address/list')}>
            <Text style={styles.areaNoticeText}>
              We don't deliver to this address yet. Tap to choose another one.
            </Text>
          </Pressable>
        )}
        <HeroCarousel />

        {offer && coupon && (
          <Pressable style={styles.offerStrip} onPress={() => router.push('/(tabs)/cart')}>
            <View style={styles.offerLeft}>
              <View style={styles.offerCode}>
                <Text style={styles.offerCodeText}>{coupon.code}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.offerTitle} numberOfLines={1}>
                  {offer.title}
                </Text>
                <Text style={styles.offerSub} numberOfLines={1}>
                  {offer.sub}
                </Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={20} color={colors.primaryText} />
          </Pressable>
        )}

        {loading ? (
          <ActivityIndicator style={{ marginTop: 40 }} color={colors.primaryText} />
        ) : loadError && products.length === 0 ? (
          <ErrorState
            message="Couldn't load the store. Check your connection and try again."
            onRetry={load}
          />
        ) : (
          <>
            {cells.length > 0 && (
              <>
                <View style={styles.sectionHeaderRow}>
                  <Text style={styles.sectionHeader}>Fast selling</Text>
                </View>
                <View style={styles.grid}>
                  {cells.map((c) =>
                    c.kind === 'tile' ? (
                      <PromoTile key={c.tile.id} tile={c.tile} width={tileWidth} />
                    ) : (
                      <ProductCard
                        key={c.product.id}
                        product={c.product}
                        width={tileWidth}
                        style={{ marginRight: 0 }}
                      />
                    ),
                  )}
                </View>
              </>
            )}

            {categories.map((c) => {
              const items = byCategory.get(c.id) ?? [];
              if (items.length === 0) return null;
              return (
                <View key={c.id}>
                  <View style={styles.sectionHeaderRow}>
                    <Text style={styles.sectionHeader}>{c.name}</Text>
                    <Pressable
                      onPress={() =>
                        router.push({ pathname: '/(tabs)/categories', params: { categoryId: c.id } })
                      }
                    >
                      <Text style={styles.viewAll}>View all {items.length}</Text>
                    </Pressable>
                  </View>
                  <View style={styles.grid}>
                    {items.slice(0, PER_SECTION).map((p) => (
                      <ProductCard key={p.id} product={p} width={tileWidth} style={{ marginRight: 0 }} />
                    ))}
                  </View>
                </View>
              );
            })}
          </>
        )}
      </ScrollView>
      <CartBar />
    </View>
  );
}

const styles = createStyles(() => ({
  areaNotice: { backgroundColor: colors.badgeBg, borderRadius: radius.md, margin: SIDE, marginBottom: 0, padding: 12 },
  areaNoticeText: { color: colors.badgeText, fontSize: 13, fontWeight: '600' },
  header: {
    paddingHorizontal: SIDE,
    paddingBottom: 12,
    backgroundColor: colors.primaryLight,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  brandRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  brandLeft: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  brandIcon: { width: 24, height: 24, borderRadius: 6 },
  brand: { fontFamily: fonts.bodyBold, fontSize: 18, color: colors.onPrimaryLight },
  brandRight: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  locationRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10, paddingBottom: 2 },
  locationText: { flex: 1, color: colors.text, fontFamily: fonts.bodySemiBold, fontSize: 13 },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 },
  roundBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cartBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    paddingHorizontal: 3,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cartBadgeText: { color: '#fff', fontSize: 10, fontFamily: fonts.bodyBold },
  offerStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginHorizontal: SIDE,
    marginTop: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  offerLeft: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
  offerCode: { backgroundColor: colors.leafContainer, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4 },
  offerCodeText: { color: colors.leafOnContainer, fontFamily: fonts.bodyBold, fontSize: 12, letterSpacing: 0.3 },
  offerTitle: { fontSize: 12, fontFamily: fonts.bodyBold, color: colors.text },
  offerSub: { fontSize: 12, fontFamily: fonts.body, color: colors.textMuted },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GRID_GAP, paddingHorizontal: SIDE },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: radius.pill,
    paddingHorizontal: 14,
    height: 42,
    gap: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  searchInput: { flex: 1, color: colors.text },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: SIDE,
    marginTop: 16,
    marginBottom: 8,
  },
  sectionHeader: { fontFamily: fonts.display, fontSize: 16, color: colors.text },
  viewAll: { color: colors.primaryText, fontFamily: fonts.bodyBold, fontSize: 12 },
}));
