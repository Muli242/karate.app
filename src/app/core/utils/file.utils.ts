import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

/** Datei als UTF-8-Text lesen */
export function readTextFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Die Datei konnte nicht gelesen werden.'));
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.readAsText(file, 'utf-8');
  });
}

/**
 * Objekt als formatierte JSON-Datei bereitstellen:
 * im Browser als Download, in der APK über das Teilen-Menü (Speichern in Dateien/Drive, Senden …).
 */
export async function downloadJson(fileName: string, data: unknown): Promise<void> {
  const text = JSON.stringify(data, null, 2) + '\n';
  if (Capacitor.isNativePlatform()) {
    try {
      const f = await Filesystem.writeFile({ path: fileName, data: text, directory: Directory.Cache, encoding: Encoding.UTF8 });
      await Share.share({ title: fileName, url: f.uri, dialogTitle: 'Export speichern oder senden' });
    } catch (e) {
      // Abbrechen im Teilen-Menü ist kein Fehler
      if (!/cancel/i.test(String(e))) alert('Export fehlgeschlagen: ' + (e as Error).message);
    }
    return;
  }
  const blob = new Blob([text], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Beliebige Textdatei bereitstellen (z. B. HTML): Browser = Download, APK = Teilen-Menü
 * (dort z. B. „In Dateien speichern“, Drive oder direkt mit Chrome öffnen).
 */
export async function downloadText(fileName: string, text: string, mime: string): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    try {
      const f = await Filesystem.writeFile({ path: fileName, data: text, directory: Directory.Cache, encoding: Encoding.UTF8 });
      await Share.share({ title: fileName, url: f.uri, dialogTitle: 'Datei speichern oder senden' });
    } catch (e) {
      if (!/cancel/i.test(String(e))) alert('Export fehlgeschlagen: ' + (e as Error).message);
    }
    return;
  }
  const url = URL.createObjectURL(new Blob([text], { type: `${mime};charset=utf-8` }));
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Für Dateinamen geeignet machen */
export function safeFileName(name: string, fallback = 'trainingsdaten'): string {
  const cleaned = name.trim().replace(/[^\w.-]+/g, '_').replace(/^_+|_+$/g, '');
  return cleaned || fallback;
}
