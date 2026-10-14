// Ulavan Santhai Rider — shared design tokens.
// Brand: green primary, orange accent, big bold text/buttons (riders glance
// at this screen while moving/outdoors), high contrast, light mode only.

export const colors = {
  primary: '#16A34A', // green
  primaryDark: '#15803D',
  primaryLight: '#DCFCE7',
  accent: '#F97316', // orange
  accentLight: '#FFEDD5',
  danger: '#DC2626',
  dangerLight: '#FEE2E2',
  bg: '#F3F4F6',
  card: '#FFFFFF',
  text: '#111827',
  textMuted: '#6B7280',
  border: '#E5E7EB',
  white: '#FFFFFF',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
};

export const radius = {
  sm: 8,
  md: 14,
  lg: 20,
  pill: 999,
};

export const typography = {
  h1: { fontSize: 28, fontWeight: '800' as const, color: colors.text },
  h2: { fontSize: 22, fontWeight: '700' as const, color: colors.text },
  h3: { fontSize: 18, fontWeight: '700' as const, color: colors.text },
  body: { fontSize: 16, fontWeight: '400' as const, color: colors.text },
  bodyBold: { fontSize: 16, fontWeight: '700' as const, color: colors.text },
  small: { fontSize: 13, fontWeight: '400' as const, color: colors.textMuted },
  button: { fontSize: 18, fontWeight: '800' as const, color: colors.white },
};
