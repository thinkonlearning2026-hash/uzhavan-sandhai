import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  Image,
  FlatList,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { api } from '../../lib/api';
import { Category } from '../../lib/types';
import { colors, radius, fonts, shadow } from '../../constants/theme';
import { useLocationContext } from '../../lib/location-context';
import { useAuth } from '../../lib/auth-context';

const CATEGORY_ICONS: Record<string, keyof typeof Ionicons.glyphMap> = {
  vegetables: 'leaf',
  fruits: 'nutrition',
  'leafy-greens': 'flower',
};

// The very first thing a shopper sees: pick an aisle to start browsing.
// Tapping a card (or "Explore full store") hands off to the Shop tab,
// already scoped to that category.
export default function SelectCategoryScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { addressLabel, addressSubLabel } = useLocationContext();
  const { user } = useAuth();
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get<Category[]>('/catalog/categories', false)
      .then(setCategories)
      .finally(() => setLoading(false));
  }, []);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <View style={styles.brandRow}>
          <Image source={require('../../assets/brand/icon.png')} style={styles.brandIcon} />
          <Pressable onPress={() => router.push(user ? '/(tabs)/account' : '/login')}>
            <View style={styles.avatar}>
              <Ionicons name="person" size={16} color={colors.primary} />
            </View>
          </Pressable>
        </View>
        <Pressable
          style={styles.locationRow}
          onPress={() => router.push(user ? '/address/list' : '/login')}
        >
          <Ionicons name="location" size={15} color={colors.primary} />
          <Text style={styles.locationText} numberOfLines={1}>
            {addressLabel}
            {addressSubLabel ? ` — ${addressSubLabel}` : ''}
          </Text>
          <Ionicons name="chevron-down" size={13} color={colors.textMuted} />
        </Pressable>
      </View>

      <Text style={styles.headline}>Select any one to begin</Text>
      <Text style={styles.subcopy}>
        Pick a market aisle below — you can switch anytime once you're inside.
      </Text>

      {loading ? (
        <ActivityIndicator style={{ marginTop: 40 }} color={colors.primary} />
      ) : (
        <FlatList
          data={categories}
          keyExtractor={(c) => c.id}
          numColumns={2}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 16 }}
          columnWrapperStyle={{ justifyContent: 'space-between' }}
          renderItem={({ item }) => {
            const Icon = CATEGORY_ICONS[item.slug] ?? 'pricetag';
            return (
              <Pressable
                style={styles.card}
                onPress={() =>
                  router.push({ pathname: '/(tabs)/categories', params: { categoryId: item.id } })
                }
              >
                <View style={styles.cardPhoto}>
                  <Ionicons name={Icon} size={30} color={colors.primary} />
                </View>
                <View style={styles.cardFooter}>
                  <Text style={styles.cardLabel} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <View style={styles.cardArrow}>
                    <Ionicons name="arrow-forward" size={13} color={colors.leafOnContainer} />
                  </View>
                </View>
              </Pressable>
            );
          }}
          ListFooterComponent={
            <>
              <View style={styles.guarantee}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.guaranteeTitle}>Fresh off the farm, every day</Text>
                  <Text style={styles.guaranteeSub}>
                    Sourced daily from farms around Dindigul.
                  </Text>
                </View>
                <Ionicons name="shield-checkmark" size={26} color={colors.gold} />
              </View>

              <Pressable
                style={styles.exploreBtn}
                onPress={() => router.push('/(tabs)/categories')}
              >
                <Text style={styles.exploreBtnText}>Explore full store</Text>
                <Ionicons name="storefront" size={16} color="#fff" />
              </Pressable>
            </>
          }
        />
      )}
    </View>
  );
}

const CARD_GAP = 12;

const styles = StyleSheet.create({
  header: { paddingHorizontal: 16, paddingBottom: 14 },
  brandRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  brandIcon: { width: 38, height: 38, borderRadius: 10 },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  locationRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12 },
  locationText: { flex: 1, color: colors.text, fontFamily: fonts.bodySemiBold, fontSize: 13 },
  headline: {
    fontFamily: fonts.display,
    fontSize: 24,
    color: colors.text,
    paddingHorizontal: 16,
    marginBottom: 4,
  },
  subcopy: {
    color: colors.textMuted,
    fontSize: 13,
    paddingHorizontal: 16,
    marginBottom: 18,
    maxWidth: 340,
  },
  card: {
    width: '48%',
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: 12,
    marginBottom: CARD_GAP,
    ...shadow,
  },
  cardPhoto: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: radius.md,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  cardFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cardLabel: {
    flex: 1,
    fontFamily: fonts.bodySemiBold,
    fontSize: 13,
    color: colors.text,
  },
  cardArrow: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.leafContainer,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 6,
  },
  guarantee: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.primary,
    borderRadius: radius.lg,
    padding: 16,
    marginTop: 4,
    marginBottom: 20,
  },
  guaranteeTitle: { color: '#fff', fontFamily: fonts.bodySemiBold, fontSize: 14 },
  guaranteeSub: { color: 'rgba(255,255,255,0.7)', fontSize: 12, marginTop: 2 },
  exploreBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.primaryDark,
    borderRadius: radius.pill,
    paddingVertical: 15,
    marginBottom: 20,
  },
  exploreBtnText: { color: '#fff', fontFamily: fonts.bodySemiBold, fontSize: 14 },
});
