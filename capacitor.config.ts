import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.azatechnologies.aza',
  appName: 'Aza',
  webDir: 'public',
  server: {
    // a-za.vercel.app (the shared *.vercel.app zone) has been unreachable
    // on some networks; azatechnologie.site is our own domain and has been
    // confirmed working on the same connections. Using it here as a
    // stopgap until the root cause is found.
    url: 'https://www.azatechnologie.site',
    cleartext: false
  }
};

export default config;
