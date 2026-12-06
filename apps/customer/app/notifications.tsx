import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, Pressable, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { api } from '../lib/api';
import { Coupon } from '../lib/types';
import { formatPaise } from '../lib/format';
import { colors, fonts, radius, createStyles, useTheme } from '../constants/theme';

// Notifications: messages the store has sent from the admin app's
// Notifications page (to all customers), then the offers live right now.
// Order updates arrive as push and are tracked from the Orders screen.
interface Broadcast {
  id: string;
  title: string;
  body: string;
  sentAt: string | null;
}

function ago(iso: string | null): string {
  if (!iso) return '';
  const mins = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (mins < 60) return `${mins}m ago`;
  if (mins < 1440) return `${Math.round(mins / 60)}h ago`;
  return `${Math.round(mins / 1440)}d ago`;
}
export default function NotificationsScreen() {
  useTheme();
  const router = useRouter();
  const [coupons, setCoupons] = useState<Coupon[] | null>(null);
  const [messages, setMessages] = useState<Broadcast[]>([]);

  useEffect(() => {
    api
      .get<Broadcast[]>('/notifications', false)
      .then(setMessages)
      .catch(() => setMessages([]));
    api
      .get<Coupon[]>('/coupons/active', false)
      .then(setCoupons)
      .catch(() => setCoupons([]));
  }, []);

  if (coupons === null) return <ActivityIndicator style={{ marginTop: 60 }} color={colors.primaryText} />;

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ padding: 16, gap: 10 }}>
      {messages.map((m) => (
        <View key={m.id} style={styles.card}>
          <View style={styles.icon}>
            <Ionicons name="megaphone" size={18} color={colors.leafOnContainer} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>{m.title}</Text>
            <Text style={styles.sub}>{m.body}</Text>
            <Text style={[styles.sub, { fontSize: 11 }]}>{ago(m.sentAt)}</Text>
          </View>
        </View>
      ))}
      {coupons.length === 0 && messages.length === 0 ? (
        <View style={styles.empty}>
          <Ionicons name="notifications-off-outline" size={48} color={colors.border} />
          <Text style={styles.emptyTitle}>You're all caught up</Text>
          <Text style={styles.emptySub}>New offers will show up here.</Text>
        </View>
      ) : (
        coupons.map((c) => {
          const off = c.percentOff
            ? `${c.percentOff}% off${c.maxDiscount ? ` (up to ${formatPaise(c.maxDiscount)})` : ''}`
            : `${formatPaise(c.flatOff ?? 0)} off`;
          return (
            <Pressable key={c.id} style={styles.card} onPress={() => router.push('/(tabs)/cart')}>
              <View style={styles.icon}>
                <Ionicons name="pricetag" size={18} color={colors.leafOnContainer} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.title}>
                  {c.bannerTitle || `${off} — use ${c.code}`}
                </Text>
                <Text style={styles.sub}>
                  {c.bannerSubtitle ||
                    (c.minOrder > 0 ? `On orders above ${formatPaise(c.minOrder)}` : 'On any order')}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </Pressable>
          );
        })
      )}
    </ScrollView>
  );
}

const styles = createStyles(() => ({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
  },
  icon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.leafContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { color: colors.text, fontFamily: fonts.bodyBold, fontSize: 14 },
  sub: { color: colors.textMuted, fontFamily: fonts.body, fontSize: 12, marginTop: 2 },
  empty: { alignItems: 'center', marginTop: 80, gap: 6 },
  emptyTitle: { color: colors.text, fontFamily: fonts.bodyBold, fontSize: 16, marginTop: 8 },
  emptySub: { color: colors.textMuted, fontSize: 13 },
}));
