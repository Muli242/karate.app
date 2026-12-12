import type { CapacitorConfig } from '@capacitor/cli';

/**
 * Capacitor-Hülle (Android-APK) um die Angular-App – gleicher Aufbau wie im Fitness Trainer.
 * Der Ordner android/ wird bei jedem Build neu erzeugt (siehe scripts/prepare-android.py).
 */
const config: CapacitorConfig = {
  appId: 'de.muli242.karatedotrainer',
  appName: 'Karate-Do',
  webDir: 'dist/karate-do-trainer/browser',
  backgroundColor: '#0f172a',
  server: { androidScheme: 'https' },
};

export default config;
