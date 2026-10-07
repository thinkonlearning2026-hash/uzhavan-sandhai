import React, { useCallback, useState } from 'react';
import { View, Text, FlatList, Pressable, StyleSheet, Alert, ActivityIndicator } from 'react-native';
import { useRouter, useFocusEffect, useLocalSearchParams } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { api } from '../../lib/api';
import { Address } from '../../lib/types';
import { colors, radius, shadow } from '../../constants/theme';
import { useLocationContext } from '../../lib/location-context';

export default function AddressListScreen() {
  const router = useRouter();
  const { pick } = useLocalSearchParams<{ pick?: string }>();
  const { selectAddress, selectedAddress } = useLocationContext();
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    setLoading(true);
    api
      .get<Address[]>('/addresses')
      .then(setAddresses)
      .catch((err) => console.warn(err))
      .finally(() => setLoading(false));
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const remove = (id: string) => {
    Alert.alert('Remove address', 'Are you sure you want to delete this address?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await api.delete(`/addresses/${id}`);
          load();
        },
      },
    ]);
  };

  const choose = async (addr: Address) => {
    await selectAddress(addr);
    if (pick) {
      router.back();
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      {loading ? (
        <ActivityIndicator style={{ marginTop: 40 }} color={colors.primary} />
      ) : (
        <FlatList
          data={addresses}
          keyExtractor={(a) => a.id}
          contentContainerStyle={{ padding: 16 }}
          ListEmptyComponent={
            <Text style={styles.empty}>You haven't saved any addresses yet.</Text>
          }
          renderItem={({ item }) => {
            const active = selectedAddress?.id === item.id;
            return (
              <Pressable
                style={[styles.card, active && styles.cardActive]}
                onPress={() => choose(item)}
              >
                <Ionicons
                  name={item.label?.toLowerCase().includes('work') ? 'business' : 'home'}
                  size={20}
                  color={colors.primary}
                />
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.label}>{item.label || 'Address'}</Text>
                    {item.isDefault && (
                      <View style={styles.defaultBadge}>
                        <Text style={styles.defaultBadgeText}>DEFAULT</Text>
                      </View>
                    )}
                  </View>
                  <Text style={styles.lines} numberOfLines={2}>
                    {[item.line1, item.line2, item.landmark].filter(Boolean).join(', ')}
                  </Text>
                  <Text style={styles.lines}>
                    {item.city} - {item.pincode}
                  </Text>
                </View>
                <Pressable onPress={() => remove(item.id)} hitSlop={8}>
                  <Ionicons name="trash-outline" size={18} color={colors.textMuted} />
                </Pressable>
              </Pressable>
            );
          }}
        />
      )}

      <View style={styles.footer}>
        <Pressable style={styles.addBtn} onPress={() => router.push('/address/new')}>
          <Ionicons name="add" size={18} color="#fff" />
          <Text style={styles.addBtnText}>Add New Address</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: radius.md,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadow,
  },
  cardActive: { borderColor: colors.primary, backgroundColor: colors.primaryLight },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  label: { fontWeight: '700', color: colors.text },
  defaultBadge: { backgroundColor: colors.primaryLight, borderRadius: 4, paddingHorizontal: 6, paddingVertical: 1 },
  defaultBadgeText: { fontSize: 9, fontWeight: '700', color: colors.primaryDark },
  lines: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
  empty: { textAlign: 'center', color: colors.textMuted, marginTop: 40 },
  footer: { padding: 16, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.card },
  addBtn: {
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  addBtnText: { color: '#fff', fontWeight: '700' },
});
