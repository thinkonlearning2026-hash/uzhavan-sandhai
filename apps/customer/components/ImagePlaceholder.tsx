import React, { useState } from 'react';
import { View, Image } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, radius, createStyles } from '../constants/theme';

// Renders the product's real photo when it has one, falling back to this
// leafy placeholder both for products with no photo yet and for one whose
// photo URL fails to load (e.g. a flaky connection) — a broken image icon
// would look like an app bug to the customer, this doesn't.
const PALETTE = ['#E3EFE6', '#EFF6D9', '#FBF2DD', '#DCEFE1', '#F0EAD2'];

function hashToIndex(seed: string, mod: number) {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) % 1000003;
  return h % mod;
}

export function ImagePlaceholder({
  seed,
  imageUrl,
  size = 64,
  style,
}: {
  seed: string;
  imageUrl?: string | null;
  size?: number;
  style?: any;
}) {
  const [failed, setFailed] = useState(false);
  const bg = PALETTE[hashToIndex(seed, PALETTE.length)];

  if (imageUrl && !failed) {
    return (
      <Image
        source={{ uri: imageUrl }}
        style={[
          { width: size, height: size, borderRadius: radius.md, backgroundColor: bg },
          style,
        ]}
        resizeMode="cover"
        onError={() => setFailed(true)}
      />
    );
  }

  return (
    <View
      style={[
        styles.wrap,
        { width: size, height: size, backgroundColor: bg, borderRadius: radius.md },
        style,
      ]}
    >
      <Ionicons name="leaf" size={size * 0.42} color={colors.primaryText} />
    </View>
  );
}

const styles = createStyles(() => ({
  wrap: { alignItems: 'center', justifyContent: 'center' },
}));
