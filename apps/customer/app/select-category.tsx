import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, ScrollView, Image, ActivityIndicator, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { api, SERVER_ORIGIN } from '../lib/api';
import { Category } from '../lib/types';
import { markWelcomeSeen } from '../lib/session';
import { useLocationContext } from '../lib/location-context';
import { useAuth } from '../lib/auth-context';
import { colors, fonts, radius, createStyles, useTheme } from '../constants/theme';

const CATEGORY_ICONS: Record<string, keyof typeof Ionicons.glyphMap> = {
  vegetables: 'leaf',
  fruits: 'nutrition',
  'leafy-greens': 'flower',
  'dairy-staples': 'basket',
};

const SIDE = 20;
const GAP = 12;

// The first screen on every app launch: pick an aisle to start browsing,
// or jump straight into the full store. No tab bar — it's a landing
// moment, not a tab.
export default function SelectCategoryScreen() {
  useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { user } = useAuth();
  const { addressLabel } = useLocationContext();
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const cardWidth = (width - SIDE * 2 - GAP) / 2;

  useEffect(() => {
    api
      .get<Category[]>('/catalog/categories', false)
      .then(setCategories)
      .catch(() => setCategories([]))
      .finally(() => setLoading(false));
  }, []);

  const enter = (categoryId?: string) => {
    markWelcomeSeen();
    if (categoryId) {
      router.replace({ pathname: '/(tabs)/categories', params: { categoryId } });
    } else {
      router.replace('/(tabs)');
    }
  };

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={{ paddingBottom: 24 }}>
        <View style={[styles.top, { paddingTop: insets.top + 16 }]}>
          <Image source={require('../assets/brand/icon.png')} style={styles.logo} />
          <Pressable
            style={styles.locationPill}
            onPress={() => {
              markWelcomeSeen();
              router.push(user ? '/address/list' : '/login');
            }}
          >
            <Ionicons name="location" size={14} color={colors.primaryText} />
            <Text style={styles.locationText} numberOfLines={1}>
              {addressLabel}
            </Text>
            <Ionicons name="chevron-down" size={13} color={colors.textMuted} />
          </Pressable>
        </View>

        <Text style={styles.title}>Select any one to begin</Text>
        <Text style={styles.sub}>Pick a market aisle below — you can switch anytime once you're inside.</Text>

        {loading ? (
          <ActivityIndicator style={{ marginTop: 40 }} color={colors.primaryText} />
        ) : (
          <View style={styles.grid}>
            {categories.map((c) => (
              <Pressable key={c.id} style={[styles.card, { width: cardWidth }]} onPress={() => enter(c.id)}>
                <View style={[styles.cardImage, { height: cardWidth - 28 }]}>
                  {c.imageUrl ? (
                    <Image
                      source={{ uri: /^https?:\/\//.test(c.imageUrl) ? c.imageUrl : `${SERVER_ORIGIN}${c.imageUrl}` }}
                      style={{ width: '100%', height: '100%' }}
                      resizeMode="cover"
                    />
                  ) : (
                    <Ionicons name={CATEGORY_ICONS[c.slug] ?? 'pricetag'} size={36} color={colors.primaryText} />
                  )}
                </View>
                <View style={styles.cardFoot}>
                  <Text style={styles.cardName} numberOfLines={2}>
                    {c.name}
                  </Text>
                  <View style={styles.arrow}>
                    <Ionicons name="arrow-forward" size={14} color={colors.leafOnContainer} />
                  </View>
                </View>
              </Pressable>
            ))}
          </View>
        )}

        <View style={styles.banner}>
          <View style={{ flex: 1 }}>
            <Text style={styles.bannerTitle}>Fresh off the farm, every day</Text>
            <Text style={styles.bannerSub}>Sourced daily from farms around Dindigul.</Text>
          </View>
          <Ionicons name="shield-checkmark-outline" size={26} color={colors.gold} />
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        <Pressable style={styles.exploreBtn} onPress={() => enter()}>
          <Text style={styles.exploreText}>Explore full store</Text>
          <Ionicons name="storefront-outline" size={16} color="#fff" />
        </Pressable>
      </View>
    </View>
  );
}

const styles = createStyles(() => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: SIDE },
  logo: { width: 40, height: 40, borderRadius: 20 },
  locationPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    maxWidth: '65%',
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  locationText: { flexShrink: 1, color: colors.text, fontFamily: fonts.bodySemiBold, fontSize: 13 },
  title: { fontFamily: fonts.display, fontSize: 26, color: colors.text, paddingHorizontal: SIDE, marginTop: 28 },
  sub: { color: colors.textMuted, fontSize: 14, paddingHorizontal: SIDE, marginTop: 6, marginBottom: 20 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP, paddingHorizontal: SIDE },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardImage: {
    borderRadius: radius.md,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  cardFoot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12, gap: 8 },
  cardName: { flex: 1, color: colors.text, fontFamily: fonts.bodySemiBold, fontSize: 14 },
  arrow: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.leafContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.primaryContainer,
    borderRadius: radius.lg,
    padding: 16,
    marginHorizontal: SIDE,
    marginTop: 24,
  },
  bannerTitle: { color: '#fff', fontFamily: fonts.bodySemiBold, fontSize: 14 },
  bannerSub: { color: 'rgba(255,255,255,0.7)', fontSize: 12, marginTop: 2 },
  footer: { paddingHorizontal: SIDE, paddingTop: 10, backgroundColor: colors.bg },
  exploreBtn: {
    height: 52,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  exploreText: { color: '#fff', fontFamily: fonts.bodyBold, fontSize: 15 },
}));
