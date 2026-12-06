import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  StyleSheet,
  TextInput,
  ActivityIndicator,
  RefreshControl,
  Image,
  Animated,
  NativeSyntheticEvent,
  NativeScrollEvent,
  LayoutChangeEvent,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { api } from '../../lib/api';
import { Category, Product } from '../../lib/types';
import { colors, radius, fonts, shadow } from '../../constants/theme';
import { ProductCard } from '../../components/ProductCard';
import { CartBar } from '../../components/CartBar';
import { ErrorState } from '../../components/ErrorState';
import { HeroCarousel } from '../../components/HeroCarousel';
import { useLocationContext } from '../../lib/location-context';
import { useAuth } from '../../lib/auth-context';

const CATEGORY_ICONS: Record<string, keyof typeof Ionicons.glyphMap> = {
  vegetables: 'leaf',
  fruits: 'nutrition',
  'leafy-greens': 'flower',
};

// Scroll-direction thresholds for the shrinking header: a small downward
// move hides the brand/location block, a small upward move (or landing
// back near the very top) brings it back. The search bar stays put either
// way, so there's always something to tap into the Shop tab from.
const HIDE_DELTA = 6;
const SHOW_DELTA = -6;
const TOP_SNAP = 24;

export default function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { storeId, addressLabel, addressSubLabel } = useLocationContext();
  const { user } = useAuth();
  const [categories, setCategories] = useState<Category[]>([]);
  const [byCategory, setByCategory] = useState<Record<string, Product[]>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [loadError, setLoadError] = useState(false);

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
    if (collapsibleHeight == null) setCollapsibleHeight(e.nativeEvent.layout.height);
  };

  const load = useCallback(async () => {
    setLoadError(false);
    try {
      const cats = await api.get<Category[]>('/catalog/categories', false);
      setCategories(cats);
      const results = await Promise.all(
        cats.map((c) =>
          api.get<Product[]>(
            `/catalog/products?categoryId=${c.id}${storeId ? `&storeId=${storeId}` : ''}`,
            false,
          ),
        ),
      );
      const map: Record<string, Product[]> = {};
      cats.forEach((c, i) => (map[c.id] = results[i]));
      setByCategory(map);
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
                <View style={styles.minsBadge}>
                  <Ionicons name="flash" size={10} color={colors.badgeText} />
                  <Text style={styles.minsBadgeText}>10 MINS</Text>
                </View>
              </View>
              <View style={styles.brandRight}>
                <Ionicons name="notifications-outline" size={22} color={colors.text} />
                <Pressable onPress={() => router.push(user ? '/(tabs)/account' : '/login')}>
                  <View style={styles.avatar}>
                    <Ionicons name="person" size={16} color={colors.primary} />
                  </View>
                </Pressable>
              </View>
            </View>

            <Pressable
              style={styles.locationRow}
              onPress={() => router.push(user ? '/address/list' : '/login')}
            >
              <Ionicons name="location" size={16} color={colors.primary} />
              <Text style={styles.locationText} numberOfLines={1}>
                {addressLabel}
                {addressSubLabel ? ` — ${addressSubLabel}` : ''}
              </Text>
              <Ionicons name="chevron-down" size={14} color={colors.textMuted} />
            </Pressable>
          </View>
        </Animated.View>

        <Pressable style={styles.searchBox} onPress={() => router.push('/(tabs)/categories')}>
          <Ionicons name="search" size={18} color={colors.textMuted} />
          <TextInput
            style={styles.searchInput}
            placeholder='Search "coriander", "fresh milk", "atta"..'
            placeholderTextColor={colors.textMuted}
            value={search}
            onChangeText={setSearch}
            onSubmitEditing={submitSearch}
            returnKeyType="search"
          />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={{ paddingBottom: 120 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        onScroll={onScroll}
        scrollEventThrottle={16}
      >
        <HeroCarousel />

        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionHeader}>Explore Categories</Text>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ paddingLeft: 16 }}>
          {categories.map((c) => (
            <Pressable
              key={c.id}
              style={styles.categoryItem}
              onPress={() => router.push({ pathname: '/(tabs)/categories', params: { categoryId: c.id } })}
            >
              <View style={styles.categoryCircle}>
                <Ionicons
                  name={CATEGORY_ICONS[c.slug] ?? 'pricetag'}
                  size={26}
                  color={colors.primary}
                />
              </View>
              <Text style={styles.categoryLabel} numberOfLines={1}>
                {c.name}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        {loading ? (
          <ActivityIndicator style={{ marginTop: 40 }} color={colors.primary} />
        ) : loadError && categories.length === 0 ? (
          <ErrorState
            message="Couldn't load the store. Check your connection and try again."
            onRetry={load}
          />
        ) : (
          categories.map((c) => {
            const products = byCategory[c.id] ?? [];
            if (products.length === 0) return null;
            return (
              <View key={c.id} style={{ marginTop: 20 }}>
                <View style={styles.sectionHeaderRow}>
                  <Text style={styles.sectionHeader}>{c.name}</Text>
                  <Pressable
                    onPress={() =>
                      router.push({ pathname: '/(tabs)/categories', params: { categoryId: c.id } })
                    }
                  >
                    <Text style={styles.viewAll}>View All</Text>
                  </Pressable>
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ paddingLeft: 16 }}>
                  {products.map((p) => (
                    <ProductCard key={p.id} product={p} />
                  ))}
                </ScrollView>
              </View>
            );
          })
        )}
      </ScrollView>
      <CartBar />
    </View>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: 16, paddingBottom: 8, backgroundColor: colors.bg },
  brandRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  brandLeft: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  brandIcon: { width: 24, height: 24, borderRadius: 6 },
  brand: { fontFamily: fonts.bodyBold, fontSize: 18, color: colors.primaryDark },
  minsBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: colors.badgeBg,
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginLeft: 4,
  },
  minsBadgeText: { fontSize: 10, fontFamily: fonts.bodyBold, color: colors.badgeText },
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
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: radius.pill,
    paddingHorizontal: 14,
    height: 44,
    marginTop: 12,
    gap: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  searchInput: { flex: 1, color: colors.text },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginTop: 18,
    marginBottom: 10,
  },
  sectionHeader: { fontFamily: fonts.display, fontSize: 16, color: colors.text },
  viewAll: { color: colors.primary, fontFamily: fonts.bodyBold, fontSize: 12 },
  categoryItem: { alignItems: 'center', marginRight: 18, width: 68 },
  categoryCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
    ...shadow,
  },
  categoryLabel: { fontSize: 11, fontFamily: fonts.bodyMedium, color: colors.text, textAlign: 'center' },
});
