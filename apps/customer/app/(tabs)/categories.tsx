import { CategoryTabs } from '../../components/CategoryTabs';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,

  FlatList,
  ActivityIndicator,
  Image,
  Animated,
  NativeScrollEvent,
  NativeSyntheticEvent,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { api, SERVER_ORIGIN } from '../../lib/api';
import { Category, Product } from '../../lib/types';
import { colors, radius, fonts, createStyles, useTheme } from '../../constants/theme';
import { ProductCard } from '../../components/ProductCard';
import { CartBar } from '../../components/CartBar';
import { HeroCarousel } from '../../components/HeroCarousel';
import { useLocationContext } from '../../lib/location-context';
import { useCart } from '../../lib/cart-context';

const CATEGORY_ICONS: Record<string, keyof typeof Ionicons.glyphMap> = {
  vegetables: 'leaf',
  fruits: 'nutrition',
  'leafy-greens': 'flower',
};

type Filter = 'all' | 'offers';

export default function CategoriesScreen() {
  useTheme();
  const params = useLocalSearchParams<{ categoryId?: string; q?: string }>();
  const router = useRouter();
  const { storeId } = useLocationContext();
  const { itemCount } = useCart();
  const insets = useSafeAreaInsets();
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(params.categoryId ?? null);
  const [query, setQuery] = useState(params.q ?? '');
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<Filter>('all');

  // The category tabs fold away while scrolling down and return on scroll-up.
  const [tabsHeight, setTabsHeight] = useState<number | null>(null);
  const collapseAnim = useRef(new Animated.Value(0)).current;
  const collapsed = useRef(false);
  const lastY = useRef(0);
  const setCollapsed = (c: boolean) => {
    if (collapsed.current === c) return;
    collapsed.current = c;
    Animated.timing(collapseAnim, { toValue: c ? 1 : 0, duration: 220, useNativeDriver: false }).start();
  };
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const y = e.nativeEvent.contentOffset.y;
    const d = y - lastY.current;
    if (y <= 24 || d < -6) setCollapsed(false);
    else if (d > 6) setCollapsed(true);
    lastY.current = y;
  };

  useEffect(() => {
    api.get<Category[]>('/catalog/categories', false).then((cats) => {
      setCategories(cats);
      if (!selectedId && !params.q && cats.length) setSelectedId(cats[0].id);
    });
  }, []);

  useEffect(() => {
    if (params.categoryId) setSelectedId(params.categoryId);
    if (params.q !== undefined) setQuery(params.q);
  }, [params.categoryId, params.q]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (query) qs.set('q', query);
      else if (selectedId) qs.set('categoryId', selectedId);
      if (storeId) qs.set('storeId', storeId);
      const res = await api.get<Product[]>(`/catalog/products?${qs.toString()}`, false);
      setProducts(res);
    } catch (err) {
      console.warn(err);
    } finally {
      setLoading(false);
    }
  }, [selectedId, query, storeId]);

  useEffect(() => {
    load();
  }, [load]);

  const selectedCategory = categories.find((c) => c.id === selectedId);
  const visible =
    filter === 'all' ? products : products.filter((p) => p.variants.some((v) => v.mrp > v.price));

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      {/* Folder-style category tabs, in their own deep-green band */}
      <View style={[styles.tabsBand, { paddingTop: insets.top + 10 }]}>
        <Animated.View
          style={{
            overflow: 'hidden',
            opacity: collapseAnim.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
            height:
              tabsHeight == null
                ? undefined
                : collapseAnim.interpolate({ inputRange: [0, 1], outputRange: [tabsHeight, 0] }),
          }}
        >
          <View onLayout={(e) => setTabsHeight(e.nativeEvent.layout.height)}>
        <CategoryTabs
          activeId={query ? null : selectedId}
          onSelect={(id) => {
            setQuery('');
            setSelectedId(id);
            setFilter('all');
          }}
        />
          </View>
        </Animated.View>
      </View>

      <View style={styles.searchRow}>
        <View style={styles.searchBox}>
          <TextInput
            style={styles.searchInput}
            placeholder={`Search for ${selectedCategory?.name ?? 'groceries'}...`}
            placeholderTextColor={colors.textMuted}
            value={query}
            onChangeText={(t) => {
              setQuery(t);
              setSelectedId(null);
            }}
            returnKeyType="search"
          />
          <Ionicons name="search" size={18} color={colors.textMuted} />
        </View>
        <Pressable style={styles.iconBtn} onPress={() => router.push('/(tabs)/cart')}>
          <Ionicons name="bag-outline" size={18} color={colors.text} />
          {itemCount > 0 && (
            <View style={styles.iconBadge}>
              <Text style={styles.iconBadgeText}>{itemCount}</Text>
            </View>
          )}
        </Pressable>
      </View>

      {loading ? (
        <ActivityIndicator style={{ marginTop: 40 }} color={colors.primaryText} />
      ) : (
        <FlatList
          onScroll={onScroll}
          scrollEventThrottle={16}
          data={visible}
          keyExtractor={(p) => p.id}
          numColumns={2}
          contentContainerStyle={{ padding: 10, paddingBottom: 120 }}
          columnWrapperStyle={{ justifyContent: 'space-between' }}
          ListHeaderComponent={
            <>
              {!query && <HeroCarousel />}
              {!query && selectedCategory && (
                <View style={styles.spotlight}>
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text style={styles.spotlightBadge}>Today's harvest</Text>
                    <Text style={styles.spotlightTitle}>{selectedCategory.name}</Text>
                    <Text style={styles.spotlightSub}>Sourced fresh from farms around Dindigul.</Text>
                  </View>
                  <View style={styles.spotlightImg}>
                    {selectedCategory.imageUrl ? (
                      <Image
                        source={{ uri: `${SERVER_ORIGIN}${selectedCategory.imageUrl}` }}
                        style={{ width: '100%', height: '100%', borderRadius: radius.md }}
                      />
                    ) : (
                      <Ionicons
                        name={CATEGORY_ICONS[selectedCategory.slug] ?? 'pricetag'}
                        size={28}
                        color={colors.primaryText}
                      />
                    )}
                  </View>
                </View>
              )}
              {!query && (
                <View style={styles.chipsRow}>
                  <Pressable
                    style={[styles.chip, filter === 'all' && styles.chipActive]}
                    onPress={() => setFilter('all')}
                  >
                    <Text style={[styles.chipText, filter === 'all' && styles.chipTextActive]}>
                      All picks
                    </Text>
                  </Pressable>
                  <Pressable
                    style={[styles.chip, filter === 'offers' && styles.chipActive]}
                    onPress={() => setFilter('offers')}
                  >
                    <Ionicons
                      name="pricetag-outline"
                      size={11}
                      color={filter === 'offers' ? '#fff' : colors.textMuted}
                    />
                    <Text style={[styles.chipText, filter === 'offers' && styles.chipTextActive]}>
                      On offer
                    </Text>
                  </Pressable>
                </View>
              )}
              <View style={styles.sectionHeadRow}>
                <Text style={styles.sectionHead}>
                  {query ? `Results for "${query}"` : 'Popular in this aisle'}
                </Text>
                {!query && (
                  <Pressable style={styles.allCatsLink} onPress={() => router.push('/')}>
                    <Text style={styles.allCatsText}>All Categories</Text>
                    <Ionicons name="grid-outline" size={14} color={colors.primaryText} />
                  </Pressable>
                )}
              </View>
            </>
          }
          ListEmptyComponent={
            <Text style={styles.empty}>
              {query
                ? `No products found for "${query}".`
                : filter === 'offers'
                  ? 'No offers in this aisle right now.'
                  : 'Nothing here yet.'}
            </Text>
          }
          renderItem={({ item }) => (
            <View style={{ marginBottom: 12, width: '48%' }}>
              <ProductCard product={item} width={170} style={{ marginRight: 0, width: '100%' }} />
            </View>
          )}
        />
      )}
      <CartBar />
    </View>
  );
}

const styles = createStyles(() => ({
  tabsBand: { backgroundColor: colors.bg, paddingHorizontal: 12, paddingBottom: 8 },
  tabsRow: { flexDirection: 'row', gap: 4, alignItems: 'flex-end' },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 14,
    borderTopLeftRadius: radius.md,
    borderTopRightRadius: radius.md,
  },
  tabActive: { backgroundColor: colors.bg, paddingVertical: 12 },
  tabInactive: { backgroundColor: colors.primary, paddingVertical: 10 },
  tabText: { fontFamily: fonts.bodySemiBold, fontSize: 12 },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: colors.bg,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    height: 42,
  },
  searchInput: { flex: 1, color: colors.text, fontSize: 13 },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: colors.primary,
    borderRadius: 8,
    minWidth: 16,
    height: 16,
    paddingHorizontal: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBadgeText: { color: '#fff', fontSize: 9, fontFamily: fonts.bodyBold },
  spotlight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: 14,
    marginBottom: 12,
  },
  spotlightBadge: {
    alignSelf: 'flex-start',
    backgroundColor: colors.leafContainer,
    color: colors.leafOnContainer,
    fontSize: 10,
    fontFamily: fonts.bodyBold,
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  spotlightTitle: { fontFamily: fonts.display, fontSize: 18, color: colors.text },
  spotlightSub: { fontSize: 11, color: colors.textMuted },
  spotlightImg: {
    width: 72,
    height: 72,
    borderRadius: radius.md,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  chipsRow: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 11, fontFamily: fonts.bodyBold, color: colors.textMuted },
  chipTextActive: { color: '#fff' },
  sectionHeadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  sectionHead: { fontFamily: fonts.display, fontSize: 16, color: colors.text },
  allCatsLink: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  allCatsText: { fontSize: 12, fontFamily: fonts.bodyBold, color: colors.primaryText },
  empty: { textAlign: 'center', marginTop: 40, color: colors.textMuted },
}));
