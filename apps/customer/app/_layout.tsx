import React from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { AuthProvider } from '../lib/auth-context';
import { CartProvider } from '../lib/cart-context';
import { CouponProvider } from '../lib/coupon-context';
import { LocationProvider } from '../lib/location-context';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { PromoBanner } from '../components/PromoBanner';
import { colors } from '../constants/theme';

export default function RootLayout() {
  return (
    <ErrorBoundary>
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <AuthProvider>
          <LocationProvider>
            <CartProvider>
              <CouponProvider>
                <StatusBar style="dark" />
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
            </CartProvider>
          </LocationProvider>
        </AuthProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
    </ErrorBoundary>
  );
}
