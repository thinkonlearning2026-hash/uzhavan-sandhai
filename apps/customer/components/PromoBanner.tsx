import React, { useEffect, useState } from 'react';
import { Image, Modal, Pressable, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { api, SERVER_ORIGIN } from '../lib/api';
import { formatPaise } from '../lib/format';
import { Coupon } from '../lib/types';
import { colors, radius, shadow, createStyles } from '../constants/theme';

function describeOffer(coupon: Coupon): string {
  const off = coupon.percentOff
    ? `${coupon.percentOff}% OFF${coupon.maxDiscount ? ` (up to ${formatPaise(coupon.maxDiscount)})` : ''}`
    : `${formatPaise(coupon.flatOff ?? 0)} OFF`;
  return coupon.minOrder > 0 ? `${off} on orders above ${formatPaise(coupon.minOrder)}` : off;
}

// Shown once per app launch, on top of everything else, until the
// customer dismisses it — same as the splash offer banner on Blinkit/
// Zepto. Fetches whatever coupon is actually live right now rather than
// a hardcoded one, so it never advertises an offer that's expired or
// been turned off in the admin.
export function PromoBanner() {
  const [coupon, setCoupon] = useState<Coupon | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    api
      .get<Coupon[]>('/coupons/active', false)
      .then((coupons) => setCoupon(coupons[0] ?? null))
      .catch(() => setCoupon(null));
  }, []);

  if (!coupon || dismissed) return null;

  const hasImage = !!coupon.bannerImageUrl;

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={() => setDismissed(true)}
    >
      <View style={styles.overlay}>
        <View style={[styles.card, hasImage && styles.cardWithImage]}>
          <Pressable
            style={[styles.closeBtn, hasImage && styles.closeBtnOnImage]}
            onPress={() => setDismissed(true)}
            hitSlop={10}
            accessibilityLabel="Close offer"
          >
            <Ionicons name="close" size={22} color={hasImage ? '#fff' : colors.text} />
          </Pressable>

          {hasImage && (
            <Image
              source={{ uri: `${SERVER_ORIGIN}${coupon.bannerImageUrl}` }}
              style={styles.bannerImage}
              resizeMode="cover"
            />
          )}

          <View style={hasImage ? styles.cardBody : styles.cardBodyPlain}>
            {!hasImage && (
              <View style={styles.badge}>
                <Ionicons name="pricetag" size={14} color={colors.badgeText} />
                <Text style={styles.badgeText}>SPECIAL OFFER</Text>
              </View>
            )}

            <Text style={styles.offer}>{coupon.bannerTitle || describeOffer(coupon)}</Text>
            {coupon.bannerSubtitle && <Text style={styles.subtitle}>{coupon.bannerSubtitle}</Text>}

            <View style={styles.codeBox}>
              <Text style={styles.codeText}>{coupon.code}</Text>
            </View>

            <Text style={styles.footnote}>Enter this code in your cart to get the discount.</Text>

            <Pressable style={styles.continueBtn} onPress={() => setDismissed(true)}>
              <Text style={styles.continueText}>Continue Shopping</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = createStyles(() => ({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: 24,
    alignItems: 'center',
    ...shadow,
  },
  cardWithImage: { padding: 0, overflow: 'hidden' },
  cardBody: { width: '100%', padding: 24, alignItems: 'center' },
  cardBodyPlain: { width: '100%', alignItems: 'center' },
  bannerImage: { width: '100%', aspectRatio: 16 / 9, backgroundColor: colors.primaryLight },
  closeBtn: { position: 'absolute', top: 12, right: 12, zIndex: 1 },
  closeBtnOnImage: {
    backgroundColor: 'rgba(0,0,0,0.4)',
    borderRadius: 14,
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.badgeBg,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginTop: 8,
  },
  badgeText: { fontSize: 11, fontWeight: '700', color: colors.badgeText },
  offer: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.onPrimaryLight,
    textAlign: 'center',
    marginTop: 14,
  },
  subtitle: {
    fontSize: 13,
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: 6,
  },
  codeBox: {
    marginTop: 18,
    borderWidth: 2,
    borderColor: colors.primary,
    borderStyle: 'dashed',
    borderRadius: radius.md,
    paddingVertical: 12,
    paddingHorizontal: 24,
    alignItems: 'center',
  },
  codeText: { fontSize: 22, fontWeight: '800', letterSpacing: 2, color: colors.text },
  footnote: { fontSize: 12, color: colors.textMuted, textAlign: 'center', marginTop: 14 },
  continueBtn: {
    marginTop: 20,
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    paddingHorizontal: 28,
    paddingVertical: 12,
    width: '100%',
    alignItems: 'center',
  },
  continueText: { color: '#fff', fontWeight: '700' },
}));
