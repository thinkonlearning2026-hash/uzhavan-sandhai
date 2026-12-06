import React, { useEffect, useRef, useState } from 'react';
import { Image, NativeScrollEvent, NativeSyntheticEvent, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { api, SERVER_ORIGIN } from '../lib/api';
import { useLocationContext } from '../lib/location-context';
import { colors, radius, createStyles } from '../constants/theme';

interface Banner {
  id: string;
  imageUrl: string | null;
  title: string | null;
  subtitle: string | null;
  bgColor: string | null;
}

const AUTO_ADVANCE_MS = 4000;

// The admin-managed hero slides at the top of the home screen — each
// one is either an uploaded photo, or a text-only design (title +
// subtitle on a solid color, for when there's no photo ready yet).
// Supports any number of slides (swipeable, auto-advancing, with dot
// indicators). Renders nothing until the admin adds at least one
// slide, rather than showing a placeholder.
export function HeroCarousel() {
  const { storeId } = useLocationContext();
  const { width: screenWidth } = useWindowDimensions();
  const slideWidth = screenWidth - 24; // matches the 16px side margins used elsewhere
  const [banners, setBanners] = useState<Banner[]>([]);
  const [index, setIndex] = useState(0);
  const scrollRef = useRef<ScrollView>(null);

  useEffect(() => {
    // storeId is optional on the API: with none, it returns the global slides,
    // so the hero shows even before a delivery address is chosen.
    api
      .get<Banner[]>(`/banners/active${storeId ? `?storeId=${storeId}` : ''}`, false)
      .then(setBanners)
      .catch(() => setBanners([]));
  }, [storeId]);

  useEffect(() => {
    if (banners.length < 2) return;
    const timer = setInterval(() => {
      setIndex((prev) => {
        const next = (prev + 1) % banners.length;
        scrollRef.current?.scrollTo({ x: next * slideWidth, animated: true });
        return next;
      });
    }, AUTO_ADVANCE_MS);
    return () => clearInterval(timer);
  }, [banners.length, slideWidth]);

  if (banners.length === 0) return null;

  function onScrollEnd(e: NativeSyntheticEvent<NativeScrollEvent>) {
    const newIndex = Math.round(e.nativeEvent.contentOffset.x / slideWidth);
    setIndex(newIndex);
  }

  return (
    <View style={styles.wrap}>
      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={onScrollEnd}
        style={{ width: slideWidth }}
      >
        {banners.map((b) =>
          b.imageUrl ? (
            <Image
              key={b.id}
              source={{ uri: `${SERVER_ORIGIN}${b.imageUrl}` }}
              style={[styles.slide, { width: slideWidth }]}
              resizeMode="cover"
            />
          ) : (
            <View
              key={b.id}
              style={[styles.slide, styles.textSlide, { width: slideWidth, backgroundColor: b.bgColor ?? colors.primary }]}
            >
              <Text style={styles.textTitle} numberOfLines={3}>{b.title}</Text>
              {b.subtitle && (
                <Text style={styles.textSubtitle} numberOfLines={2}>{b.subtitle}</Text>
              )}
            </View>
          ),
        )}
      </ScrollView>
      {banners.length > 1 && (
        <View style={styles.dotsRow}>
          {banners.map((b, i) => (
            <View key={b.id} style={[styles.dot, i === index && styles.dotActive]} />
          ))}
        </View>
      )}
    </View>
  );
}

const styles = createStyles(() => ({
  wrap: { marginHorizontal: 12, marginTop: 12, alignItems: 'center' },
  slide: { aspectRatio: 4 / 3, borderRadius: radius.lg, backgroundColor: colors.primaryLight },
  textSlide: { justifyContent: 'center', paddingHorizontal: 20 },
  textTitle: { color: '#fff', fontSize: 28, lineHeight: 33, fontWeight: '800' },
  textSubtitle: { color: 'rgba(255,255,255,0.85)', fontSize: 15, marginTop: 8 },
  dotsRow: { flexDirection: 'row', gap: 5, marginTop: 8 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.border },
  dotActive: { backgroundColor: colors.primary, width: 16 },
}));
