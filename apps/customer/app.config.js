// Converted from app.json to a dynamic config so the Android Google Maps
// key (needed for the live rider-tracking map) can be read from .env
// instead of being hardcoded into a file that gets committed. Expo loads
// .env automatically before this file runs.
module.exports = {
  expo: {
    name: 'Ulavan Santhai',
    slug: 'ulavan-santhai-customer',
    version: '1.0.0',
    orientation: 'portrait',
    icon: './assets/icon.png',
    scheme: 'ulavansanthai',
    userInterfaceStyle: 'automatic',
    newArchEnabled: true,
    plugins: [
      'expo-router',
      [
        'expo-location',
        {
          locationWhenInUsePermission:
            'Ulavan Santhai uses your location to find your delivery address faster.',
        },
      ],
    ],
    ios: {
      supportsTablet: true,
      bundleIdentifier: 'com.ulavansanthai.customer',
    },
    android: {
      package: 'com.ulavansanthai.customer',
      adaptiveIcon: {
        backgroundColor: '#E6F4FE',
        foregroundImage: './assets/android-icon-foreground.png',
        backgroundImage: './assets/android-icon-background.png',
        monochromeImage: './assets/android-icon-monochrome.png',
      },
      predictiveBackGestureEnabled: false,
      config: {
        googleMaps: {
          apiKey: process.env.GOOGLE_MAPS_API_KEY,
        },
      },
    },
    web: {
      favicon: './assets/favicon.png',
      bundler: 'metro',
    },
    owner: 'thinkons-team',
    extra: {
      eas: {
        projectId: '93f16d07-a022-4f33-b35e-4bb4a4bf29b4',
      },
    },
  },
};
