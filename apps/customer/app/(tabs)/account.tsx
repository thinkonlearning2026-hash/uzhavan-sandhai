import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  ScrollView,
  Linking,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../lib/auth-context';
import { useLocationContext } from '../../lib/location-context';
import { ApiError } from '../../lib/api';
import { colors, fonts, radius, shadow, createStyles, useTheme, ThemeMode } from '../../constants/theme';
import { confirmAction } from '../../lib/confirm';

export default function AccountScreen() {
  useTheme();
  const { user, logout, updateMe, deleteAccount } = useAuth();
  const router = useRouter();
  const { storePhone } = useLocationContext();
  const insets = useSafeAreaInsets();
  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [deleteError, setDeleteError] = useState('');

  if (!user) {
    return (
      <View style={styles.emptyWrap}>
        <Ionicons name="person-circle-outline" size={72} color={colors.border} />
        <Text style={styles.emptyTitle}>Login to manage your account</Text>
        <Pressable style={styles.loginBtn} onPress={() => router.push('/login')}>
          <Text style={styles.loginBtnText}>Login</Text>
        </Pressable>
      </View>
    );
  }

  const save = async () => {
    setError('');
    setSaving(true);
    try {
      await updateMe({ name: name.trim() || undefined, email: email.trim() || undefined });
      setEditing(false);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save profile.');
    } finally {
      setSaving(false);
    }
  };

  const startEditing = () => {
    setName(user.name ?? '');
    setEmail(user.email ?? '');
    setError('');
    setEditing(true);
  };

  const confirmDelete = () => {
    confirmAction(
      'Delete account',
      'This removes your name, phone number, saved addresses and wishlist. It cannot be undone.',
      'Delete',
      async () => {
        setDeleteError('');
        try {
          await deleteAccount();
        } catch (err) {
          setDeleteError(err instanceof ApiError ? err.message : 'Could not delete your account.');
        }
      },
    );
  };

  const confirmLogout = () => {
    confirmAction('Log out', 'Are you sure you want to log out?', 'Log out', logout);
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ paddingBottom: 120 }}
    >
      <View style={[styles.header, { paddingTop: insets.top + 20 }]}>
        <View style={styles.avatar}>
          <Ionicons name="person" size={30} color={colors.primaryText} />
        </View>
        <View style={{ marginLeft: 14 }}>
          <Text style={styles.name}>{user.name || 'Ulavan Santhai Customer'}</Text>
          <Text style={styles.phone}>+91 {user.phone}</Text>
        </View>
      </View>

      <View style={styles.card}>
        <View style={styles.cardHeaderRow}>
          <Text style={styles.cardTitle}>Profile</Text>
          {!editing && (
            <Pressable onPress={startEditing}>
              <Text style={styles.editLink}>Edit</Text>
            </Pressable>
          )}
        </View>
        {editing ? (
          <>
            <Text style={styles.fieldLabel}>Name</Text>
            <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="Your name" placeholderTextColor={colors.textMuted} />
            <Text style={styles.fieldLabel}>Email</Text>
            <TextInput
              style={styles.input}
              value={email}
              onChangeText={setEmail}
              placeholder="you@example.com"
              placeholderTextColor={colors.textMuted}
              autoCapitalize="none"
              keyboardType="email-address"
            />
            {!!error && <Text style={styles.error}>{error}</Text>}
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
              <Pressable style={styles.saveBtn} onPress={save} disabled={saving}>
                {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveBtnText}>Save</Text>}
              </Pressable>
              <Pressable style={styles.cancelBtn} onPress={() => setEditing(false)}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </Pressable>
            </View>
          </>
        ) : (
          <>
            <Row label="Name" value={user.name || 'Not set'} />
            <Row label="Email" value={user.email || 'Not set'} />
          </>
        )}
      </View>

      <Pressable style={styles.menuRow} onPress={() => router.push('/wishlist')}>
        <Ionicons name="heart-outline" size={20} color={colors.text} />
        <Text style={styles.menuLabel}>My Wishlist</Text>
        <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
      </Pressable>
      <AppearanceRow />
      <Pressable style={styles.menuRow} onPress={() => router.push('/address/list')}>
        <Ionicons name="location-outline" size={20} color={colors.text} />
        <Text style={styles.menuLabel}>Saved Addresses</Text>
        <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
      </Pressable>
      <Pressable style={styles.menuRow} onPress={() => router.push('/(tabs)/orders')}>
        <Ionicons name="receipt-outline" size={20} color={colors.text} />
        <Text style={styles.menuLabel}>Order History</Text>
        <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
      </Pressable>
      <Pressable style={styles.menuRow} onPress={() => router.push('/legal/terms')}>
        <Ionicons name="document-text-outline" size={20} color={colors.text} />
        <Text style={styles.menuLabel}>Terms & Conditions</Text>
        <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
      </Pressable>
      <Pressable style={styles.menuRow} onPress={() => router.push('/legal/privacy')}>
        <Ionicons name="shield-checkmark-outline" size={20} color={colors.text} />
        <Text style={styles.menuLabel}>Privacy Policy</Text>
        <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
      </Pressable>

      {storePhone && (
        <Pressable style={styles.menuRow} onPress={() => Linking.openURL(`tel:${storePhone}`)}>
          <Ionicons name="call-outline" size={20} color={colors.text} />
          <Text style={styles.menuLabel}>Call the shop ({storePhone})</Text>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </Pressable>
      )}

      <Pressable style={styles.logoutRow} onPress={confirmLogout}>
        <Ionicons name="log-out-outline" size={20} color={colors.danger} />
        <Text style={styles.logoutLabel}>Log Out</Text>
      </Pressable>
      {user.role === 'CUSTOMER' && (
        <Pressable style={styles.deleteRow} onPress={confirmDelete}>
          <Text style={styles.deleteLabel}>Delete my account</Text>
        </Pressable>
      )}
      {!!deleteError && <Text style={[styles.error, { textAlign: 'center' }]}>{deleteError}</Text>}
    </ScrollView>
  );
}

function AppearanceRow() {
  const { mode, setThemeMode } = useTheme();
  const options: { value: ThemeMode; label: string }[] = [
    { value: 'light', label: 'Light' },
    { value: 'dark', label: 'Dark' },
    { value: 'system', label: 'System' },
  ];
  return (
    <View style={styles.appearance}>
      <View style={styles.appearanceHead}>
        <Ionicons name="contrast-outline" size={20} color={colors.text} />
        <Text style={styles.menuLabel}>Appearance</Text>
      </View>
      <View style={styles.segment}>
        {options.map((o) => (
          <Pressable
            key={o.value}
            style={[styles.segmentBtn, mode === o.value && styles.segmentBtnActive]}
            onPress={() => setThemeMode(o.value)}
          >
            <Text style={[styles.segmentText, mode === o.value && styles.segmentTextActive]}>{o.label}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

const styles = createStyles(() => ({
  appearance: {
    backgroundColor: colors.card,
    marginHorizontal: 16,
    marginTop: 10,
    borderRadius: radius.md,
    padding: 14,
  },
  appearanceHead: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 10 },
  segment: { flexDirection: 'row', backgroundColor: colors.bg, borderRadius: radius.pill, padding: 3 },
  segmentBtn: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: radius.pill },
  segmentBtnActive: { backgroundColor: colors.primary },
  segmentText: { fontFamily: fonts.bodySemiBold, fontSize: 13, color: colors.textMuted },
  segmentTextActive: { color: '#fff' },
  header: { flexDirection: 'row', alignItems: 'center', padding: 20, paddingTop: 30 },
  avatar: { width: 60, height: 60, borderRadius: 30, backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center' },
  name: { fontSize: 18, fontWeight: '800', color: colors.text },
  phone: { color: colors.textMuted, marginTop: 2 },
  card: { backgroundColor: colors.card, borderRadius: radius.md, padding: 16, marginHorizontal: 16, ...shadow },
  cardHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
  cardTitle: { fontWeight: '700', color: colors.text },
  editLink: { color: colors.primaryText, fontWeight: '600' },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 },
  rowLabel: { color: colors.textMuted },
  rowValue: { color: colors.text, fontWeight: '600' },
  fieldLabel: { fontSize: 12, color: colors.textMuted, marginTop: 8, marginBottom: 4 },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, paddingHorizontal: 12, height: 42, color: colors.text },
  error: { color: colors.danger, fontSize: 12, marginTop: 8 },
  saveBtn: { flex: 1, backgroundColor: colors.primary, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', height: 42 },
  saveBtnText: { color: '#fff', fontWeight: '700' },
  cancelBtn: { flex: 1, borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', height: 42 },
  cancelBtnText: { color: colors.text, fontWeight: '600' },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.card,
    marginHorizontal: 16,
    marginTop: 12,
    padding: 16,
    borderRadius: radius.md,
    ...shadow,
  },
  menuLabel: { flex: 1, color: colors.text, fontWeight: '600' },
  logoutRow: { flexDirection: 'row', alignItems: 'center', gap: 10, justifyContent: 'center', marginTop: 24, padding: 14 },
  logoutLabel: { color: colors.danger, fontWeight: '700' },
  deleteRow: { alignItems: 'center', padding: 10 },
  deleteLabel: { color: colors.textMuted, fontSize: 13, textDecorationLine: 'underline' },
  emptyWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg, padding: 24 },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: colors.text, marginTop: 14, marginBottom: 20 },
  loginBtn: { backgroundColor: colors.primary, borderRadius: radius.pill, paddingHorizontal: 32, paddingVertical: 12 },
  loginBtnText: { color: '#fff', fontWeight: '700' },
}));
