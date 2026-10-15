import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { useAuth } from '../context/AuthContext';
import { ApiError } from '../api/client';
import { colors, spacing, typography } from '../theme/theme';

export default function ProfileScreen() {
  const { user, updateProfile, logout } = useAuth();
  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const handleSave = async () => {
    setError(null);
    setSaved(false);
    setSaving(true);
    try {
      await updateProfile({ name: name || undefined, email: email || undefined });
      setSaved(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save profile');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{(user?.name || user?.phone || '?')[0].toUpperCase()}</Text>
        </View>
        <Text style={typography.h2}>{user?.name || 'Rider'}</Text>
        <Text style={styles.phone}>+91 {user?.phone}</Text>
      </View>

      <Card style={styles.section}>
        <Text style={typography.h3}>Edit profile</Text>
        <Text style={styles.label}>Name</Text>
        <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="Your name" />
        <Text style={styles.label}>Email</Text>
        <TextInput
          style={styles.input}
          value={email}
          onChangeText={setEmail}
          placeholder="you@example.com"
          keyboardType="email-address"
          autoCapitalize="none"
        />
        {error && <Text style={styles.error}>{error}</Text>}
        {saved && <Text style={styles.saved}>Saved!</Text>}
        <Button title="Save changes" onPress={handleSave} loading={saving} />
      </Card>

      <Button title="Log out" variant="outline" onPress={logout} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xl },
  header: { alignItems: 'center', gap: 4, marginBottom: spacing.sm },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  avatarText: { color: colors.white, fontSize: 28, fontWeight: '800' },
  phone: { ...typography.small },
  section: { gap: 4 },
  label: { ...typography.small, marginTop: spacing.sm },
  input: {
    backgroundColor: colors.bg,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    fontSize: 16,
    marginTop: 4,
  },
  error: { color: colors.danger, fontWeight: '600', marginTop: spacing.sm },
  saved: { color: colors.primaryDark, fontWeight: '600', marginTop: spacing.sm },
});
