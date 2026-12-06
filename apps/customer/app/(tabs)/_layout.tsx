import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { Redirect, Tabs } from 'expo-router';
import { hasSeenWelcome } from '../../lib/session';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, useTheme } from '../../constants/theme';
import { useCart } from '../../lib/cart-context';
import { formatPaise } from '../../lib/format';

type TabBarProps = Parameters<NonNullable<React.ComponentProps<typeof Tabs>['tabBar']>>[0];

// Floating dark "dock": the tab pill, plus a separate green cart button
// beside it showing the running total. It's kept in normal layout flow
// (padding, not position: absolute) so screens and the CartBar above it
// never have to know the dock's height.
// Only these routes get a dock button (orders is hidden, cart has its own).
const DOCK_TABS = ['index', 'categories', 'account'];

function Dock({ state, descriptors, navigation }: TabBarProps) {
  useTheme();
  const insets = useSafeAreaInsets();
  const { itemCount, subtotal } = useCart();
  const cartRoute = state.routes.find((r) => r.name === 'cart');
  const cartFocused = state.routes[state.index]?.name === 'cart';

  const press = (route: (typeof state.routes)[number], focused: boolean) => {
    const e = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
    if (!focused && !e.defaultPrevented) navigation.navigate(route.name, route.params);
  };

  const shadowStyle = {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.28,
    shadowRadius: 12,
    elevation: 10,
  } as const;

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingHorizontal: 12,
        paddingTop: 6,
        paddingBottom: Math.max(insets.bottom, 8),
        backgroundColor: colors.bg,
      }}
    >
      <View
        style={[
          {
            flex: 1,
            flexDirection: 'row',
            justifyContent: 'space-around',
            alignItems: 'center',
            backgroundColor: colors.dock,
            borderRadius: 999,
            height: 60,
          },
          shadowStyle,
        ]}
      >
        {state.routes.map((route, i) => {
          const { options } = descriptors[route.key];
          // Hidden tabs (href: null) and the cart, which has its own button.
          if (!DOCK_TABS.includes(route.name)) return null;
          const focused = state.index === i;
          const color = focused ? colors.dockActive : 'rgba(238,242,235,0.7)';
          return (
            <Pressable
              key={route.key}
              onPress={() => press(route, focused)}
              style={{ alignItems: 'center', gap: 2, paddingHorizontal: 12 }}
            >
              {options.tabBarIcon?.({ focused, color, size: 22 })}
              <Text style={{ color, fontSize: 10, fontWeight: '600' }}>{options.title}</Text>
            </Pressable>
          );
        })}
      </View>
      {cartRoute && (
        <Pressable
          onPress={() => press(cartRoute, cartFocused)}
          style={[
            {
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              backgroundColor: cartFocused ? colors.primaryContainer : colors.primary,
              borderRadius: 999,
              height: 60,
              paddingHorizontal: 18,
            },
            shadowStyle,
          ]}
        >
          <Ionicons name="bag" size={20} color="#fff" />
          <Text style={{ color: '#fff', fontWeight: '700', fontSize: 14 }}>
            {itemCount > 0 ? formatPaise(subtotal) : 'Cart'}
          </Text>
        </Pressable>
      )}
    </View>
  );
}

export default function TabsLayout() {
  useTheme();
  // First thing on every app launch: the "pick a category" opening screen.
  if (!hasSeenWelcome()) return <Redirect href="/select-category" />;
  // The Dock above pads itself by the device's bottom safe-area inset, so
  // it clears the home indicator / gesture bar on every device.
  return (
    <Tabs tabBar={(props) => <Dock {...props} />} screenOptions={{ headerShown: false }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons name={focused ? 'home' : 'home-outline'} color={color} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="categories"
        options={{
          title: 'Shop',
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons name={focused ? 'grid' : 'grid-outline'} color={color} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="orders"
        options={{
          // Not a bottom-tab destination any more — reached from Account's
          // "Order History" row instead, since this tab bar only had 5 slots
          // and Orders was the least-used one day-to-day. href: null keeps
          // the route (and router.push('/(tabs)/orders')) working without
          // showing a tab button for it.
          href: null,
        }}
      />
      <Tabs.Screen
        name="cart"
        options={{
          title: 'Cart',
        }}
      />
      <Tabs.Screen
        name="account"
        options={{
          title: 'Account',
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons
              name={focused ? 'person' : 'person-outline'}
              color={color}
              size={size}
            />
          ),
        }}
      />
    </Tabs>
  );
}
