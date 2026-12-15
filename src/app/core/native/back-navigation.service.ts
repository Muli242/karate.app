import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';

/** Ein geöffnetes Overlay (Bildbetrachter, Dialog, Menü …): gibt true zurück, wenn es sich geschlossen hat */
export type BackCloser = () => boolean;

/**
 * Android-Zurück-Taste bzw. -Geste in der APK:
 *  1. zuerst das zuletzt geöffnete Overlay schließen (Bildbetrachter, Dialog, Floating-Menü, Hauptmenü),
 *  2. sonst eine Ebene höher navigieren (Kapitel → Inhaltsverzeichnis, Plan → Liste, Unterseite → Start),
 *  3. auf der Startseite die App in den Hintergrund legen (nicht beenden).
 * Im Browser bleibt die Zurück-Taste des Browsers unverändert.
 */
@Injectable({ providedIn: 'root' })
export class BackNavigationService {
  private readonly router = inject(Router);
  private readonly closers: BackCloser[] = [];

  /** Overlay anmelden; die zurückgegebene Funktion meldet es wieder ab */
  register(closer: BackCloser): () => void {
    this.closers.push(closer);
    return () => {
      const i = this.closers.lastIndexOf(closer);
      if (i >= 0) this.closers.splice(i, 1);
    };
  }

  init(): void {
    if (!Capacitor.isNativePlatform()) return;
    void App.addListener('backButton', () => this.back());
  }

  back(): void {
    for (let i = this.closers.length - 1; i >= 0; i--) {
      if (this.closers[i]()) return;
    }
    const parent = parentUrl(this.router.url);
    if (parent === null) void App.minimizeApp();
    else void this.router.navigateByUrl(parent);
  }
}

/** Nächsthöhere Ebene einer App-Adresse; null = Startseite (oberste Ebene) */
export function parentUrl(url: string): string | null {
  const path = url.split(/[?#]/)[0].replace(/\/+$/, '') || '/';
  if (path === '/') return null;
  const parts = path.split('/').filter(Boolean);
  switch (parts[0]) {
    case 'fibel':
      return parts.length > 1 ? '/fibel' : '/';
    case 'formen':
    case 'trainingsplaene':
      if (parts.length === 3) return `/${parts[0]}/${parts[1]}`; // Bearbeiten → Ansicht
      return parts.length === 2 ? `/${parts[0]}` : '/';
    case 'einstellungen':
      return parts.length > 1 ? '/einstellungen' : '/';
    default:
      return '/';
  }
}
