const fs = require('fs');
const path = require('path');

// Downloaded from the Firebase console, for login codes and notifications.
// Without it the app still builds, but Firebase login can't be used.
const firebaseFile = './google-services.json';
const hasFirebase = fs.existsSync(path.join(__dirname, firebaseFile));

// Everything else is in app.json.
module.exports = ({ config }) =>
  hasFirebase
    ? {
        ...config,
        android: { ...config.android, googleServicesFile: firebaseFile },
        plugins: [...config.plugins, '@react-native-firebase/app', '@react-native-firebase/auth'],
      }
    : config;
