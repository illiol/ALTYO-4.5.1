import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.altyo.outdoor',
  appName: 'ALTYO',
  webDir: 'dist',
  backgroundColor: '#020617',
  server: {
    androidScheme: 'https'
  }
};

export default config;
