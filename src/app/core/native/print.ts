import { Capacitor, registerPlugin } from '@capacitor/core';

/** Eigenes Mini-Plugin (Java aus scripts/prepare-android.py): Android-Druckdienst für die WebView */
interface WebPrintPlugin {
  print(o: { name: string }): Promise<void>;
}
const WebPrint = registerPlugin<WebPrintPlugin>('WebPrint');

/**
 * Seite drucken bzw. als PDF speichern.
 * Browser: normaler Druckdialog. APK: Android-Druckdienst – dort „Als PDF speichern“ wählen.
 * In beiden Fällen gelten die @media-print-Styles der Seite.
 */
export async function printPage(name: string): Promise<void> {
  if (!Capacitor.isNativePlatform()) {
    window.print();
    return;
  }
  try {
    await WebPrint.print({ name: name.replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'Karate-Do' });
  } catch (e) {
    alert('Drucken ist auf diesem Gerät nicht möglich: ' + (e as Error).message);
  }
}
