// Used by app.config.js of both apps, on top of app.json. A phone app built without EXPO_PUBLIC_API_URL
// is a test app: it asks for the server address, and may use plain http to reach a computer on the same Wi-Fi.
const { withAndroidManifest } = require('expo/config-plugins');

module.exports = ({ config }) => (process.env.EXPO_PUBLIC_API_URL ? config : withAndroidManifest(config, (c) => {
  c.modResults.manifest.application[0].$['android:usesCleartextTraffic'] = 'true';
  return c;
}));
