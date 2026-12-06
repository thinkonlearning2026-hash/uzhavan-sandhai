import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { colors, radius, createStyles } from '../constants/theme';

interface Section {
  heading: string;
  body: string;
}

// Shared layout for the Terms and Privacy Policy screens — both are plain
// scrollable text with the same draft-notice banner at top, so there's no
// real reason to duplicate the wrapper markup between them.
export function LegalDocument({
  updatedLabel,
  sections,
}: {
  updatedLabel: string;
  sections: Section[];
}) {
  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={styles.content}>
      <View style={styles.draftBanner}>
        <Text style={styles.draftText}>
          Draft content — written to cover the usual topics for a grocery delivery app, but has not
          been reviewed by a lawyer. Replace or have this checked before relying on it.
        </Text>
      </View>
      <Text style={styles.updated}>{updatedLabel}</Text>
      {sections.map((s) => (
        <View key={s.heading} style={styles.section}>
          <Text style={styles.heading}>{s.heading}</Text>
          <Text style={styles.body}>{s.body}</Text>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = createStyles(() => ({
  content: { padding: 16, paddingBottom: 40 },
  draftBanner: {
    backgroundColor: '#FEF3C7',
    borderRadius: radius.md,
    padding: 12,
    marginBottom: 12,
  },
  draftText: { fontSize: 12, color: '#92400E', lineHeight: 18 },
  updated: { fontSize: 12, color: colors.textMuted, marginBottom: 16 },
  section: { marginBottom: 18 },
  heading: { fontSize: 15, fontWeight: '700', color: colors.text, marginBottom: 6 },
  body: { fontSize: 13, color: colors.textMuted, lineHeight: 20 },
}));
