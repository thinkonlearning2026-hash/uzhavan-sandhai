import { useSyncExternalStore } from 'react';
import { Appearance, StyleSheet } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const light = {
  primary: '#003617',
  primaryDark: '#001F0D',
  primaryLight: '#E3EFE6',
  primaryContainer: '#1B4D2B',
  // Green used as TEXT/ICON colour (prices, links, active tabs). Split from
  // `primary` because in dark mode a button background and a text colour
  // on a dark surface need different greens.
  primaryText: '#003617',
  // Text/icons sitting on a primaryLight chip or tinted background.
  onPrimaryLight: '#001F0D',
  leaf: '#3B6A02',
  leafContainer: '#B8F07F',
  leafOnContainer: '#3F6E08',
  accent: '#725C1C',
  accentLight: '#FBF2DD',
  gold: '#C4A861',
  bg: '#F8FAF4',
  card: '#FFFFFF',
  text: '#191C19',
  textMuted: '#5B6B5E',
  border: '#E9E8DC',
  danger: '#DC2626',
  success: '#3B6A02',
  badgeBg: '#FBF2DD',
  badgeText: '#725C1C',
  // Floating dock
  dock: '#2D322D',
  dockText: '#EEF2EB',
  dockActive: '#8AD89C',
};

const dark: typeof light = {
  primary: '#2E7D4F',
  primaryDark: '#1B6B3A',
  primaryLight: '#1F3A28',
  primaryContainer: '#143D22',
  primaryText: '#8AD89C',
  onPrimaryLight: '#9AE9AB',
  leaf: '#8BC34A',
  leafContainer: '#2C4A1C',
  leafOnContainer: '#B8F07F',
  accent: '#8A6F1F',
  accentLight: '#3A3120',
  gold: '#C4A861',
  bg: '#101410',
  card: '#1C211C',
  text: '#E6EAE3',
  textMuted: '#A6B1A4',
  border: '#313631',
  danger: '#FF8A80',
  success: '#8BC34A',
  badgeBg: '#3A3120',
  badgeText: '#E8C877',
  dock: '#2D322D',
  dockText: '#EEF2EB',
  dockActive: '#8AD89C',
};

export type ThemeMode = 'light' | 'dark' | 'system';

// `colors` is one shared object that's updated IN PLACE when the theme
// changes, so every `colors.x` read picks up the current palette.
export const colors: typeof light = { ...light };

const STORAGE_KEY = 'ui_theme_mode';
let mode: ThemeMode = 'system';
let version = 0;
const listeners = new Set<() => void>();

function resolved(): 'light' | 'dark' {
  if (mode === 'system') return Appearance.getColorScheme() === 'dark' ? 'dark' : 'light';
  return mode;
}

function apply(notify: boolean) {
  Object.assign(colors, resolved() === 'dark' ? dark : light);
  version += 1;
  if (notify) listeners.forEach((l) => l());
}

apply(false);

Appearance.addChangeListener(() => {
  if (mode === 'system') apply(true);
});

// Called once at startup, before the first screen renders, so a dark-mode
// user never sees a light flash.
export async function loadThemeMode() {
  try {
    const stored = await AsyncStorage.getItem(STORAGE_KEY);
    if (stored === 'light' || stored === 'dark' || stored === 'system') {
      mode = stored;
      apply(false);
    }
  } catch {
    // storage unavailable — stay on the system default
  }
}

export function setThemeMode(next: ThemeMode) {
  mode = next;
  AsyncStorage.setItem(STORAGE_KEY, next).catch(() => {});
  apply(true);
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

// Call at the top of any screen/layout that draws with `colors` or
// `createStyles`, so it re-renders when the theme flips. Children of that
// screen re-render with it.
export function useTheme() {
  useSyncExternalStore(subscribe, () => version);
  return { mode, isDark: resolved() === 'dark', setThemeMode };
}

// Drop-in for StyleSheet.create that re-evaluates when the theme changes:
// pass a function returning the styles instead of the styles themselves.
export function createStyles<T extends StyleSheet.NamedStyles<T> | StyleSheet.NamedStyles<any>>(
  factory: () => T | StyleSheet.NamedStyles<T>,
): T {
  let cached: T | null = null;
  let cachedVersion = -1;
  return new Proxy({} as T, {
    get(_target, key) {
      if (cachedVersion !== version) {
        cached = StyleSheet.create(factory()) as T;
        cachedVersion = version;
      }
      return (cached as any)[key];
    },
  });
}

export const fonts = {
  display: 'Alatsi_400Regular',
  body: 'InstrumentSans_400Regular',
  bodyMedium: 'InstrumentSans_500Medium',
  bodySemiBold: 'InstrumentSans_600SemiBold',
  bodyBold: 'InstrumentSans_700Bold',
};

export const radius = {
  sm: 8,
  md: 12,
  lg: 18,
  xl: 24,
  pill: 999,
};

export const shadow = {
  shadowColor: '#000',
  shadowOffset: { width: 0, height: 2 },
  shadowOpacity: 0.06,
  shadowRadius: 8,
  elevation: 2,
};

export const spacing = (n: number) => n * 4;
