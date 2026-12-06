import React, { useEffect } from 'react';
import { Text, TextInput } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useFonts, Alatsi_400Regular } from '@expo-google-fonts/alatsi';
import {
  InstrumentSans_400Regular,
  InstrumentSans_500Medium,
  InstrumentSans_600SemiBold,
  InstrumentSans_700Bold,
} from '@expo-google-fonts/instrument-sans';
import { AuthProvider } from '../lib/auth-context';
import { CartProvider } from '../lib/cart-context';
import { CouponProvider } from '../lib/coupon-context';
import { LocationProvider } from '../lib/location-context';
import { WishlistProvider } from '../lib/wishlist-context';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { PromoBanner } from '../components/PromoBanner';
import { colors, fonts, useTheme, loadThemeMode } from '../constants/theme';

// Applies the body font to every Text/TextInput by default, so the rest of
// the app gets the new typeface without touching every screen's styles.
// Headings opt into the Alatsi display font explicitly (fonts.display).
let defaultFontApplied = false;
function applyDefaultFont() {
  if (defaultFontApplied) return;
  defaultFontApplied = true;
  const TextAny = Text as any;
  const TextInputAny = TextInput as any;
  TextAny.defaultProps = TextAny.defaultProps ?? {};
  TextAny.defaultProps.style = [{ fontFamily: fonts.body }, TextAny.defaultProps.style];
  TextInputAny.defaultProps = TextInputAny.defaultProps ?? {};
  TextInputAny.defaultProps.style = [{ fontFamily: fonts.body }, TextInputAny.defaultProps.style];
}

export default function RootLayout() {
  const { isDark } = useTheme();
  const [themeReady, setThemeReady] = React.useState(false);
  useEffect(() => {
    loadThemeMode().finally(() => setThemeReady(true));
  }, []);
  const [fontsLoaded] = useFonts({
    Alatsi_400Regular,
    InstrumentSans_400Regular,
    InstrumentSans_500Medium,
    InstrumentSans_600SemiBold,
    InstrumentSans_700Bold,
  });

  useEffect(() => {
    if (fontsLoaded) applyDefaultFont();
  }, [fontsLoaded]);

  if (!fontsLoaded || !themeReady) return null;

  return (
    <ErrorBoundary>
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <AuthProvider>
          <LocationProvider>
            <CartProvider>
              <WishlistProvider>
              <CouponProvider>
                <StatusBar style={isDark ? 'light' : 'dark'} />
                <Stack
                  screenOptions={{
                    headerStyle: { backgroundColor: colors.bg },
                    headerShadowVisible: false,
                    headerTitleStyle: { color: colors.text, fontWeight: '700' },
                    contentStyle: { backgroundColor: colors.bg },
                  }}
                >
                  <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
                  <Stack.Screen
                    name="login"
                    options={{ headerShown: false, presentation: 'modal' }}
                  />
                  <Stack.Screen name="product/[slug]" options={{ title: '' }} />
                  <Stack.Screen name="select-category" options={{ headerShown: false, animation: 'fade' }} />
                  <Stack.Screen name="notifications" options={{ title: 'Notifications' }} />
                  <Stack.Screen name="wishlist" options={{ title: 'Wishlist' }} />
                  <Stack.Screen name="checkout" options={{ title: 'Checkout' }} />
                  <Stack.Screen name="order/[id]" options={{ headerShown: false }} />
                  <Stack.Screen name="order-success" options={{ headerShown: false }} />
                  <Stack.Screen name="address/new" options={{ title: 'Add Address' }} />
                  <Stack.Screen name="address/list" options={{ title: 'Your Addresses' }} />
                  <Stack.Screen name="legal/terms" options={{ title: 'Terms & Conditions' }} />
                  <Stack.Screen name="legal/privacy" options={{ title: 'Privacy Policy' }} />
                </Stack>
                <PromoBanner />
              </CouponProvider>
              </WishlistProvider>
            </CartProvider>
          </LocationProvider>
        </AuthProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
    </ErrorBoundary>
  );
}
