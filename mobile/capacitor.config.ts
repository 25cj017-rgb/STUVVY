import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'in.stuvvy.app',
  appName: 'Stuvvy',
  webDir: 'www',
  server: {
    url: 'https://stuvvy.in',
    cleartext: false,
    errorPath: 'offline.html',
    allowNavigation: [
      'stuvvy.in',
      'www.stuvvy.in',
      '*.stuvvy.in',
      '*.phonepe.com',
      'mercury-t2.phonepe.com',
      'api.phonepe.com',
    ],
  },
  android: {
    allowMixedContent: false,
    backgroundColor: '#183B2B',
  },
  ios: {
    contentInset: 'automatic',
    backgroundColor: '#183B2B',
    allowsLinkPreview: false,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1400,
      launchAutoHide: true,
      backgroundColor: '#183B2B',
      androidScaleType: 'CENTER_CROP',
      showSpinner: false,
    },
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#183B2B',
    },
  },
};

export default config;
