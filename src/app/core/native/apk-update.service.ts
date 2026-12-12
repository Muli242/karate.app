import { Injectable, computed, signal } from '@angular/core';
import { AppLauncher } from '@capacitor/app-launcher';
import { Capacitor } from '@capacitor/core';
import { APP_BUILD, APP_REPO } from '../version';

export interface ApkUpdateInfo {
  version: string;
  build: number;
  url: string;
}

const SKIP_KEY = 'kdt.updateSkip';

/**
 * Sucht in den GitHub-Releases nach einer neueren APK (nur in der APK; Tags heißen v3.<Build>).
 * Gleiches Verfahren wie im Fitness Trainer.
 */
@Injectable({ providedIn: 'root' })
export class ApkUpdateService {
  readonly native = Capacitor.isNativePlatform();
  readonly available = signal<ApkUpdateInfo | null>(null);
  readonly status = signal('');
  readonly checking = signal(false);
  private readonly skipped = signal(Number(this.readSkip()) || 0);

  /** Hinweisleiste: nur für Builds, die nicht mit „Später“ weggeklickt wurden */
  readonly banner = computed(() => {
    const u = this.available();
    return u && u.build > this.skipped() ? u : null;
  });

  constructor() {
    if (this.native) void this.check(false);
  }

  async check(manual: boolean): Promise<void> {
    if (!this.native) {
      this.status.set('Die Update-Suche gibt es nur in der APK.');
      return;
    }
    if (!APP_REPO) {
      if (manual) this.status.set('Lokaler Build – keine Update-Suche.');
      return;
    }
    this.checking.set(true);
    if (manual) this.status.set('Suche …');
    try {
      const r = await fetch(`https://api.github.com/repos/${APP_REPO}/releases/latest`, {
        headers: { Accept: 'application/vnd.github+json' },
      });
      if (!r.ok) throw new Error(String(r.status));
      const rel = await r.json();
      const m = /^v?(\d+)\.(\d+)$/.exec(String(rel.tag_name ?? ''));
      const apk = (rel.assets ?? []).find((a: { name?: string }) => /\.apk$/i.test(a?.name ?? ''));
      if (!m || !apk) throw new Error('kein APK-Release');
      const build = Number(m[2]);
      if (build > APP_BUILD) {
        this.available.set({ version: `${m[1]}.${m[2]}`, build, url: apk.browser_download_url });
        if (manual) {
          this.status.set(`Neue Version ${m[1]}.${m[2]} verfügbar.`);
          this.skipped.set(0);
        }
      } else {
        this.available.set(null);
        if (manual) this.status.set('Du hast die neueste Version.');
      }
    } catch {
      if (manual) this.status.set('Suche fehlgeschlagen (keine Verbindung?).');
    } finally {
      this.checking.set(false);
    }
  }

  /** Download im Browser starten; installiert wird danach per Tipp auf die geladene APK */
  async download(): Promise<void> {
    const u = this.available();
    if (!u) return;
    try {
      await AppLauncher.openUrl({ url: u.url });
    } catch {
      window.open(u.url, '_blank');
    }
  }

  /** „Später“: Hinweis für diese Version ausblenden (bei der nächsten Version erscheint er wieder) */
  later(): void {
    const u = this.available();
    if (!u) return;
    this.skipped.set(u.build);
    try {
      localStorage.setItem(SKIP_KEY, String(u.build));
    } catch {
      /* ignorieren */
    }
  }

  private readSkip(): string | null {
    try {
      return localStorage.getItem(SKIP_KEY);
    } catch {
      return null;
    }
  }
}
