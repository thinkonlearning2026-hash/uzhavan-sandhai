import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import HomeScreen from '../screens/HomeScreen';
import DeliveryDetailScreen from '../screens/DeliveryDetailScreen';
import type { HomeStackParamList } from '../types/navigation';
import { colors } from '../theme/theme';

const Stack = createNativeStackNavigator<HomeStackParamList>();

export default function HomeStackNavigator() {
  return (
    <Stack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: colors.primary },
        headerTintColor: colors.white,
        headerTitleStyle: { fontWeight: '700' },
      }}
    >
      <Stack.Screen name="HomeList" component={HomeScreen} options={{ title: 'Ulavan Santhai Rider' }} />
      <Stack.Screen
        name="DeliveryDetail"
        component={DeliveryDetailScreen}
        options={{ title: 'Delivery' }}
      />
    </Stack.Navigator>
  );
}
