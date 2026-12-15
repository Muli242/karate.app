import { Injectable, signal } from '@angular/core';
import { ScreenOrientation } from '@capacitor/screen-orientation';

export type OrientationMode = 'auto' | 'portrait' | 'landscape';

export const ORIENTATIONS: readonly { id: OrientationMode; name: string }[] = [
  { id: 'auto', name: 'Automatisch (dem Gerät folgen)' },
  { id: 'portrait', name: 'Hochformat (vertikal) fest' },
  { id: 'landscape', name: 'Querformat (horizontal) fest' },
];

const KEY = 'kdt.orientation';

/**
 * Feste Bildschirmausrichtung – wie im Fitness Trainer.
 * Gilt je Gerät (wird bewusst nicht mit exportiert). In der APK über das Capacitor-Plugin,
 * im Browser über die Screen-Orientation-API (dort meist nur in der installierten App erlaubt).
 */
@Injectable({ providedIn: 'root' })
export class OrientationService {
  readonly mode = signal<OrientationMode>(read());
  /** 'blocked': im normalen Browser-Tab nicht erlaubt */
  readonly status = signal<'ok' | 'blocked'>('ok');

  constructor() {
    void this.apply();
    // Manche Geräte geben die Sperre im Hintergrund frei – bei Rückkehr erneut setzen
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) void this.apply();
    });
  }

  set(m: OrientationMode): void {
    this.mode.set(m);
    try {
      localStorage.setItem(KEY, m);
    } catch {
      /* ignorieren */
    }
    void this.apply();
  }

  private async apply(): Promise<void> {
    const m = this.mode();
    try {
      if (m === 'auto') await ScreenOrientation.unlock();
      else await ScreenOrientation.lock({ orientation: m });
      this.status.set('ok');
    } catch {
      this.status.set(m === 'auto' ? 'ok' : 'blocked');
    }
  }
}

function read(): OrientationMode {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'portrait' || v === 'landscape' ? v : 'auto';
  } catch {
    return 'auto';
  }
}
