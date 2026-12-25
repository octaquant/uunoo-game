import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.uunoo.cardarena',
  appName: 'UUNOO',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
    cleartext: false,
  },
  android: {
    backgroundColor: '#F8FAFF',
    allowMixedContent: false,
  },
  ios: {
    backgroundColor: '#F8FAFF',
    contentInset: 'always',
  },
};

export default config;
