import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SERVER_ORIGIN } from '../lib/api';
import { HomeTile } from '../lib/types';
import { colors, radius, fonts, createStyles } from '../constants/theme';

// Text on a light tile colour has to be dark or it disappears.
function isLightColor(hex: string): boolean {
  const n = parseInt(hex.slice(1), 16);
  const lum = 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
  return lum > 160;
}

// One admin-managed promo card in the home picks grid.
export function PromoTile({ tile, width }: { tile: HomeTile; width: number }) {
  const router = useRouter();
  const linked = !!tile.linkType && !!tile.linkValue;

  const open = () => {
    if (!tile.linkType || !tile.linkValue) return;
    if (tile.linkType === 'CATEGORY') {
      router.push({ pathname: '/(tabs)/categories', params: { categoryId: tile.linkValue } });
    } else if (tile.linkType === 'PRODUCT') {
      router.push(`/product/${tile.linkValue}`);
    } else {
      router.push({ pathname: '/(tabs)/categories', params: { q: tile.linkValue } });
    }
  };

  const bg = tile.bgColor ?? colors.primary;
  const fg = isLightColor(bg) ? colors.text : '#fff';

  return (
    <Pressable
      onPress={open}
      disabled={!linked}
      style={[styles.tile, { width, backgroundColor: tile.imageUrl ? colors.primaryLight : bg }]}
    >
      {tile.imageUrl ? (
        <Image
          source={{ uri: `${SERVER_ORIGIN}${tile.imageUrl}` }}
          style={StyleSheet.absoluteFill}
          resizeMode="cover"
        />
      ) : (
        <>
          <Text style={[styles.tag, { color: fg }]} numberOfLines={1}>
            {(tile.tag ?? '').toUpperCase()}
          </Text>
          <View>
            <Text style={[styles.title, { color: fg }]} numberOfLines={3}>
              {tile.title}
            </Text>
            {!!tile.subtitle && (
              <Text style={[styles.sub, { color: fg }]} numberOfLines={2}>
                {tile.subtitle}
              </Text>
            )}
            {linked && <Text style={[styles.cta, { color: fg }]}>Shop now</Text>}
          </View>
        </>
      )}
    </Pressable>
  );
}

const styles = createStyles(() => ({
  tile: {
    borderRadius: radius.md,
    padding: 10,
    minHeight: 210,
    justifyContent: 'space-between',
    overflow: 'hidden',
  },
  tag: { fontSize: 10, fontFamily: fonts.bodyBold, letterSpacing: 0.3 },
  title: { fontSize: 20, fontFamily: fonts.bodyBold, lineHeight: 22 },
  sub: { fontSize: 11, opacity: 0.85, marginTop: 2 },
  cta: { fontSize: 11, fontFamily: fonts.bodyBold, textDecorationLine: 'underline', marginTop: 4 },
}));
