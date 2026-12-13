import type { CapacitorConfig } from '@capacitor/cli';

// Local-first: the native shell loads ONLY the bundled web assets.
// No server URL is configured, so the app works fully offline and
// documents are parsed/encrypted/stored on-device (WebView IndexedDB).
const config: CapacitorConfig = {
  appId: 'com.saurabhjaju.docintelligence',
  appName: 'Doc Intelligence',
  webDir: 'dist',
  backgroundColor: '#0b0f14',
  android: {
    // No mixed content / cleartext: the app makes no document network calls.
    allowMixedContent: false,
  },
  ios: {
    contentInset: 'always',
    backgroundColor: '#0b0f14',
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 600,
      launchAutoHide: true,
      backgroundColor: '#0b0f14',
      showSpinner: false,
    },
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#0b0f14',
    },
  },
};

export default config;
