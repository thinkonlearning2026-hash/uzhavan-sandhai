import React from 'react';
import { View, Text, Pressable, FlatList, ActivityIndicator, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, fonts, createStyles, useTheme } from '../constants/theme';
import { useAuth } from '../lib/auth-context';
import { useWishlist } from '../lib/wishlist-context';
import { ProductCard } from '../components/ProductCard';

const SIDE = 12;
const GAP = 10;

export default function WishlistScreen() {
  useTheme();
  const router = useRouter();
  const { user } = useAuth();
  const { items, loading } = useWishlist();
  const { width } = useWindowDimensions();
  const cardWidth = (width - SIDE * 2 - GAP) / 2;

  if (!user) {
    return (
      <View style={styles.empty}>
        <Ionicons name="heart-outline" size={64} color={colors.border} />
        <Text style={styles.emptyTitle}>Log in to see your wishlist</Text>
        <Pressable style={styles.cta} onPress={() => router.push('/login')}>
          <Text style={styles.ctaText}>Login</Text>
        </Pressable>
      </View>
    );
  }

  if (loading) return <ActivityIndicator style={{ marginTop: 60 }} color={colors.primary} />;

  if (items.length === 0) {
    return (
      <View style={styles.empty}>
        <Ionicons name="heart-outline" size={64} color={colors.border} />
        <Text style={styles.emptyTitle}>Nothing saved yet</Text>
        <Text style={styles.emptySub}>Tap the heart on any product to save it here.</Text>
        <Pressable style={styles.cta} onPress={() => router.replace('/(tabs)/categories')}>
          <Text style={styles.ctaText}>Browse the store</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <FlatList
      data={items}
      keyExtractor={(p) => p.id}
      numColumns={2}
      style={{ backgroundColor: colors.bg }}
      contentContainerStyle={{ padding: SIDE, paddingBottom: 100, gap: GAP }}
      columnWrapperStyle={{ gap: GAP }}
      renderItem={({ item }) => <ProductCard product={item} width={cardWidth} style={{ marginRight: 0 }} />}
    />
  );
}

const styles = createStyles(() => ({
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: colors.bg },
  emptyTitle: { fontFamily: fonts.display, fontSize: 18, color: colors.text, marginTop: 14 },
  emptySub: { color: colors.textMuted, marginTop: 4, textAlign: 'center' },
  cta: { marginTop: 20, backgroundColor: colors.primary, borderRadius: 999, paddingHorizontal: 24, paddingVertical: 12 },
  ctaText: { color: '#fff', fontFamily: fonts.bodyBold },
}));
