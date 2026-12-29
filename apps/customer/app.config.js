// Converted from app.json to a dynamic config so the Android Google Maps
// key (needed for the live rider-tracking map) can be read from .env
// instead of being hardcoded into a file that gets committed. Expo loads
// .env automatically before this file runs.
const fs = require('fs');
const path = require('path');

// Downloaded from the Firebase console, for login codes and notifications.
// Without it the app still builds, but Firebase login can't be used.
const firebaseFile = './google-services.json';
const hasFirebase = fs.existsSync(path.join(__dirname, firebaseFile));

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
      ...(hasFirebase ? ['@react-native-firebase/app', '@react-native-firebase/auth'] : []),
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
      ...(hasFirebase && { googleServicesFile: firebaseFile }),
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
      // The Android map crashes the app without a key, so the order screen
      // checks this and shows distance and time only when there isn't one.
      hasMapsKey: !!process.env.GOOGLE_MAPS_API_KEY,
      eas: {
        projectId: '93f16d07-a022-4f33-b35e-4bb4a4bf29b4',
      },
    },
  },
};
