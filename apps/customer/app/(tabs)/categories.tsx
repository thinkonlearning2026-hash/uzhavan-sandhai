import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  useWindowDimensions,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { api } from '../../lib/api';
import { Category, Product } from '../../lib/types';
import { colors, radius } from '../../constants/theme';
import { ProductCard } from '../../components/ProductCard';
import { CartBar } from '../../components/CartBar';
import { useLocationContext } from '../../lib/location-context';

// Matches styles.sidebar.width below — the category rail is a fixed,
// always-visible column (same as every Blinkit/Zepto-style app), not a
// drawer that opens/closes. Product cards need to size themselves around
// it, not assume the full screen width, or the second column runs off the
// edge on narrower phones.
const SIDEBAR_WIDTH = 92;
const GRID_PADDING = 10;
const COLUMN_GAP = 10;

export default function CategoriesScreen() {
  const params = useLocalSearchParams<{ categoryId?: string; q?: string }>();
  const router = useRouter();
  const { storeId } = useLocationContext();
  const { width: screenWidth } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const cardWidth = Math.max(
    130,
    (screenWidth - SIDEBAR_WIDTH - GRID_PADDING * 2 - COLUMN_GAP) / 2,
  );
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(params.categoryId ?? null);
  const [query, setQuery] = useState(params.q ?? '');
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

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

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <Text style={styles.title} allowFontScaling={false} numberOfLines={1}>
          Ulavan Santhai
        </Text>
        <View style={styles.searchBox}>
          <Ionicons name="search" size={18} color={colors.textMuted} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search 5000+ products..."
            placeholderTextColor={colors.textMuted}
            value={query}
            onChangeText={(t) => {
              setQuery(t);
              setSelectedId(null);
            }}
            returnKeyType="search"
          />
          {query.length > 0 && (
            <Pressable onPress={() => setQuery('')}>
              <Ionicons name="close-circle" size={18} color={colors.textMuted} />
            </Pressable>
          )}
        </View>
      </View>

      <View style={{ flex: 1, flexDirection: 'row' }}>
        <View style={styles.sidebar}>
          <FlatList
            data={categories}
            keyExtractor={(c) => c.id}
            renderItem={({ item }) => {
              const active = item.id === selectedId && !query;
              return (
                <Pressable
                  style={[styles.sideItem, active && styles.sideItemActive]}
                  onPress={() => {
                    setQuery('');
                    setSelectedId(item.id);
                  }}
                >
                  <Text style={[styles.sideItemText, active && styles.sideItemTextActive]} numberOfLines={2}>
                    {item.name}
                  </Text>
                </Pressable>
              );
            }}
          />
        </View>

        <View style={{ flex: 1 }}>
          {!query && selectedCategory && (
            <View style={styles.bannerBox}>
              <Text style={styles.bannerBadge}>100% FARM FRESH</Text>
              <Text style={styles.bannerTitle}>{selectedCategory.name}</Text>
              <Text style={styles.bannerSub}>Sourced directly from local farms daily</Text>
            </View>
          )}
          {loading ? (
            <ActivityIndicator style={{ marginTop: 40 }} color={colors.primary} />
          ) : (
            <FlatList
              data={products}
              keyExtractor={(p) => p.id}
              numColumns={2}
              contentContainerStyle={{ padding: 10, paddingBottom: 120 }}
              columnWrapperStyle={{ justifyContent: 'space-between' }}
              ListEmptyComponent={
                <Text style={styles.empty}>No products found{query ? ` for "${query}"` : ''}.</Text>
              }
              renderItem={({ item }) => (
                <View style={{ marginBottom: 12 }}>
                  <ProductCard product={item} width={cardWidth} style={{ marginRight: 0 }} />
                </View>
              )}
            />
          )}
        </View>
      </View>
      <CartBar />
    </View>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 8 },
  title: { fontSize: 20, fontWeight: '800', color: colors.primaryDark, marginBottom: 10 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: radius.pill,
    paddingHorizontal: 14,
    height: 44,
    gap: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  searchInput: { flex: 1, color: colors.text },
  sidebar: {
    width: 92,
    backgroundColor: '#EFEFF8',
  },
  sideItem: {
    paddingVertical: 14,
    paddingHorizontal: 8,
    alignItems: 'center',
  },
  sideItemActive: {
    backgroundColor: colors.bg,
    borderLeftWidth: 3,
    borderLeftColor: colors.primary,
  },
  sideItemText: { fontSize: 11, color: colors.textMuted, textAlign: 'center' },
  sideItemTextActive: { color: colors.primary, fontWeight: '700' },
  bannerBox: {
    margin: 10,
    backgroundColor: colors.primaryDark,
    borderRadius: radius.lg,
    padding: 14,
  },
  bannerBadge: { color: colors.primaryLight, fontSize: 10, fontWeight: '700' },
  bannerTitle: { color: '#fff', fontSize: 18, fontWeight: '800', marginTop: 4 },
  bannerSub: { color: '#D1FAE5', fontSize: 11, marginTop: 2 },
  empty: { textAlign: 'center', marginTop: 40, color: colors.textMuted },
});
