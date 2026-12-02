/** Grundformen des Embusen (Schrittdiagramm), benannt nach dem japanischen Schriftzeichen. */
export type EmbusenType = 'ichi' | 'tei' | 'ju' | 'ko' | 'tsuchi';

/** Datensatz wie in public/data/katas.json gespeichert. */
export interface KataRecord {
  id: string;
  name: string;
  kanji: string;
  meaning: string;
  durationSec: number;
  movements: number;
  embusen: EmbusenType;
  info: string;
  urlDKV?: string;
  urlJKA?: string;
  urlBunkai?: string;
  pdf?: string;
}

export interface KataLink {
  label: string;
  url: string;
  kind: 'video' | 'pdf';
  /** true, wenn kein direkter Link hinterlegt ist und eine YouTube-Suche geöffnet wird. */
  isSearch: boolean;
}

/** Aufbereitete Kata für die Anzeige. */
export interface Kata extends KataRecord {
  durationLabel: string;
  links: KataLink[];
}

export const EMBUSEN: Record<EmbusenType, { kanji: string; label: string }> = {
  ichi: { kanji: '一', label: 'Ichi (Linie)' },
  tei: { kanji: '丁', label: 'Tei (T-Form)' },
  ju: { kanji: '十', label: 'Jū (Kreuz)' },
  ko: { kanji: '工', label: 'Kō (I-Form)' },
  tsuchi: { kanji: '土', label: 'Tsuchi (Erde)' },
};
