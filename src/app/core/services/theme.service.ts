import { Injectable, inject, signal } from '@angular/core';
import { applySystemBars } from '../native/system-bars';
import { StorageService } from './storage.service';

export type ThemeId = 'dark' | 'forest' | 'training' | 'blue';

export interface ThemeOption {
  id: ThemeId;
  label: string;
  description: string;
  /** Vorschaufarben: Hintergrund, Fläche, Akzent */
  swatch: readonly [string, string, string];
  /** Farbe der Browser-/Statusleiste */
  themeColor: string;
}

export const THEMES: readonly ThemeOption[] = [
  {
    id: 'dark',
    label: 'Dojo Dunkel',
    description: 'Dunkles Schiefergrau mit rotem Akzent',
    swatch: ['#0f172a', '#1e293b', '#ef4444'],
    themeColor: '#0f172a',
  },
  {
    id: 'forest',
    label: 'Wald Dunkel',
    description: 'Dunkles Grün mit grünem Akzent',
    swatch: ['#0b1a14', '#14291f', '#4ade80'],
    themeColor: '#0b1a14',
  },
  {
    id: 'training',
    label: 'Trainingsplan',
    description: 'Hell, sportlich – Petrol und Schiefergrau',
    swatch: ['#f8f9fa', '#ffffff', '#16a085'],
    themeColor: '#f8f9fa',
  },
  {
    id: 'blue',
    label: 'Hell & Blau',
    description: 'Hell und schlicht in Blautönen',
    swatch: ['#f3f6fb', '#ffffff', '#2563eb'],
    themeColor: '#e9f0fb',
  },
];

/** Muss mit dem Start-Skript in index.html übereinstimmen */
export const THEME_KEY = 'kdt.theme';

const isThemeId = (v: unknown): v is ThemeId => THEMES.some((t) => t.id === v);

/** Verwaltet das Design der App (gespeichert im Browser, gesetzt als data-theme am <html>-Element) */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly storage = inject(StorageService);

  readonly themes = THEMES;
  readonly current = signal<ThemeId>(this.storage.read(THEME_KEY, isThemeId) ?? 'dark');

  constructor() {
    this.apply(this.current());
  }

  set(id: ThemeId): void {
    this.current.set(id);
    this.storage.write(THEME_KEY, id);
    this.apply(id);
  }

  private apply(id: ThemeId): void {
    const theme = THEMES.find((t) => t.id === id) ?? THEMES[0];
    document.documentElement.dataset['theme'] = theme.id;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme.themeColor);
    const dark = theme.id === 'dark' || theme.id === 'forest';
    document.querySelector('meta[name="color-scheme"]')?.setAttribute('content', dark ? 'dark' : 'light');
    document.documentElement.style.background = theme.swatch[0];
    // APK: Status- und Navigationsleiste in App-Farbe, Symbole hell bzw. dunkel passend zum Design
    applySystemBars(theme.themeColor, !dark);
  }
}
