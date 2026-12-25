import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.driedmyrtle.okto',
  appName: "Okto's Champions",
  webDir: 'dist',
  backgroundColor: '#0d0a1c',
  plugins: {
    // Uygulama hep koyu: saat ve pil simgeleri açık renk olsun
    SystemBars: { style: 'DARK' },
    // Yapay zeka isteklerini telefonun kendi bağlantısıyla yapar (tarayıcı kısıtlarına takılmaz)
    CapacitorHttp: { enabled: true },
  },
};

export default config;
