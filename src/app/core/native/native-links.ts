import { AppLauncher } from '@capacitor/app-launcher';
import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { FileOpener } from '@capacitor-community/file-opener';
import { Share } from '@capacitor/share';

/**
 * Links in der APK richtig öffnen (im Browser bleibt alles wie bisher):
 * - externe Adressen (YouTube, DKV …) → passende App bzw. Browser des Handys
 * - mitgelieferte PDFs (pdf/…) → PDF-Anzeige des Handys (die WebView kann keine PDFs darstellen)
 */
export function installNativeLinkHandler(): void {
  if (!Capacitor.isNativePlatform()) return;
  // Capture-Phase: greift vor stopPropagation() in den Komponenten
  document.addEventListener('click', onClick, true);
}

function onClick(e: MouseEvent): void {
  if (e.defaultPrevented || e.button !== 0) return;
  const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
  if (!a) return;
  let url: URL;
  try {
    url = new URL(a.href, location.href);
  } catch {
    return;
  }
  if (url.origin === location.origin) {
    if (/\.pdf$/i.test(url.pathname)) {
      e.preventDefault();
      void openPdf(url.href, decodeURIComponent(url.pathname.split('/').pop() || 'kata.pdf'));
    }
    return; // App-interne Links (Router) unverändert
  }
  if (/^(https?|mailto|tel):$/.test(url.protocol)) {
    e.preventDefault();
    AppLauncher.openUrl({ url: url.href }).catch(() => window.open(url.href, '_blank'));
  }
}

/** PDF aus der App in den Cache schreiben und mit der PDF-App des Handys öffnen; notfalls über das Teilen-Menü */
async function openPdf(href: string, fileName: string): Promise<void> {
  let uri = '';
  try {
    const res = await fetch(href);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await blobToBase64(await res.blob());
    uri = (await Filesystem.writeFile({ path: fileName, data, directory: Directory.Cache })).uri;
    await FileOpener.open({ filePath: uri, contentType: 'application/pdf', openWithDefault: true });
  } catch (err) {
    if (!uri) {
      alert('Das PDF konnte nicht geladen werden.');
      return;
    }
    try {
      await Share.share({ title: fileName, url: uri, dialogTitle: 'PDF öffnen mit …' });
    } catch (e2) {
      if (!/cancel/i.test(String(e2))) alert('Keine App zum Anzeigen von PDFs gefunden.\n' + String(err));
    }
  }
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onerror = () => reject(r.error);
    r.onload = () => resolve(String(r.result).split(',')[1] ?? '');
    r.readAsDataURL(blob);
  });
}
