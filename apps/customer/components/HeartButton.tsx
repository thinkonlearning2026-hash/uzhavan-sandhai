import React from 'react';
import { Pressable, StyleProp, ViewStyle } from 'react-native';
import { useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Product } from '../lib/types';
import { useAuth } from '../lib/auth-context';
import { useWishlist } from '../lib/wishlist-context';
import { colors } from '../constants/theme';

// Heart toggle for a product. Guests are sent to log in first.
export function HeartButton({
  product,
  size = 18,
  style,
}: {
  product: Product;
  size?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const router = useRouter();
  const { user } = useAuth();
  const { has, toggle } = useWishlist();
  const active = has(product.id);

  const onPress = () => {
    if (!user) {
      router.push('/login');
      return;
    }
    toggle(product);
  };

  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={active ? 'Remove from wishlist' : 'Add to wishlist'}
      style={[
        {
          width: size + 14,
          height: size + 14,
          borderRadius: (size + 14) / 2,
          backgroundColor: colors.card,
          opacity: 0.95,
          alignItems: 'center',
          justifyContent: 'center',
        },
        style,
      ]}
    >
      <Ionicons
        name={active ? 'heart' : 'heart-outline'}
        size={size}
        color={active ? '#E53935' : colors.textMuted}
      />
    </Pressable>
  );
}
