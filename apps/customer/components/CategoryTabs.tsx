import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { useRouter } from 'expo-router';
import { useCategories } from '../lib/categories-store';
import { colors, fonts, radius, createStyles, useTheme } from '../constants/theme';

// The category tabs shown across the app. They share the row equally so they
// fit any device width (no sideways scrolling); long names wrap to two lines.
export function CategoryTabs({
  activeId,
  onSelect,
}: {
  activeId?: string | null;
  onSelect?: (id: string) => void;
}) {
  useTheme();
  const router = useRouter();
  const categories = useCategories();
  if (categories.length === 0) return null;
  return (
    <View style={styles.row}>
      {categories.map((c) => {
        const active = c.id === activeId;
        return (
          <Pressable
            key={c.id}
            style={[styles.tab, active && styles.tabActive]}
            onPress={() =>
              onSelect
                ? onSelect(c.id)
                : router.push({ pathname: '/(tabs)/categories', params: { categoryId: c.id } })
            }
          >
            <Text style={[styles.text, active && styles.textActive]} numberOfLines={2}>
              {c.name.toUpperCase()}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = createStyles(() => ({
  row: { flexDirection: 'row', gap: 4 },
  tab: {
    flex: 1,
    minHeight: 40,
    justifyContent: 'center',
    paddingVertical: 6,
    paddingHorizontal: 4,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  tabActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  text: {
    fontSize: 10,
    lineHeight: 12,
    textAlign: 'center',
    fontFamily: fonts.bodyBold,
    color: colors.textMuted,
    letterSpacing: 0.2,
  },
  textActive: { color: '#fff' },
}));
