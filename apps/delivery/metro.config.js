const { getDefaultConfig } = require('expo/metro-config');

// The root package.json pins React 18 for the whole repo, which Admin, Web
// and POS need. Expo SDK 57 needs React 19 and crashes on opening with 18, so
// this app installs its own copy under another name, and every import of
// React from any package in the app is sent there.
const OWN_COPY = { react: 'react19', 'react-dom': 'react-dom19' };

const config = getDefaultConfig(__dirname);
const resolveNext = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  const [name, ...rest] = moduleName.split('/');
  const own = OWN_COPY[name];
  const request = own ? [own, ...rest].join('/') : moduleName;
  return (resolveNext ?? context.resolveRequest)(context, request, platform);
};

module.exports = config;
