/** Karate-Fibel – Struktur von public/data/fibel.json (erzeugt aus karate_fibel.html) */

export interface FibelEntry {
  id: string;
  /** entry = Begriffskarte, box = Infobox (z. B. Dojo-Kun) */
  kind: 'entry' | 'box';
  /** Farbvariante: ethik, principle, biomechanics, bunkai, raum, fussarbeit bzw. orange, teal */
  variant: string;
  icon?: string;
  title: string;
  subtitle: string;
  kanji: string;
  /** Inhalt als einfaches HTML (p, ul, ol, li, strong, em, br, div) */
  html: string;
  /** Reiner Text für die Suche */
  text: string;
  /** Dateiname in public/img/fibel/ (optional) */
  image?: string;
}

export interface FibelChapter {
  id: string;
  number: number;
  title: string;
  kanji: string;
  entries: FibelEntry[];
  /** true: Kata-Kapitel – Inhalte kommen aus den Kata-Daten der App */
  kata?: boolean;
  /** true: selbst importiertes Kapitel (in der App gespeichert, löschbar) */
  custom?: boolean;
}

/** In der App gespeichertes, importiertes Kapitel – die Nummer wird beim Anzeigen fortlaufend vergeben */
export interface StoredFibelChapter {
  id: string;
  title: string;
  kanji: string;
  entries: FibelEntry[];
  importedAt: string;
}

/** Format der Export-Dateien */
export interface FibelExportFile {
  format: 'karate-fibel-kapitel';
  version: 1;
  exportedAt: string;
  chapters: FibelChapter[];
  /** Nur beim Export des Kata-Kapitels: Fibel-Texte je Kata */
  kata?: Record<string, FibelKataText>;
}

export interface FibelKataText {
  subtitle: string;
  description: string;
}

export interface FibelData {
  title: string;
  kanji: string;
  subtitle: string;
  cover?: string;
  chapters: FibelChapter[];
  /** Fibel-Texte je Kata-ID (Stammdaten wie Kanji, Moves, Dauer kommen aus katas.json) */
  kata: Record<string, FibelKataText>;
}

export interface FibelSearchHit {
  chapterId: string;
  chapterNumber: number;
  entryId: string;
  title: string;
  kanji: string;
  snippet: string;
}

/** Element-ID eines Eintrags auf der Kapitelseite */
export const fibelAnchor = (entryId: string): string => `fibel-${entryId}`;
export const kataEntryId = (kataId: string): string => `kata-${kataId}`;
export const KATA_OVERVIEW_ID = 'kata-uebersicht';

/**
 * Platzhalter-ID für das Kata-Kapitel (für Verweise aus anderen Bereichen, z. B. #/fibel/kata).
 * Wird auf das Kapitel mit "kata": true aufgelöst – unabhängig von dessen Nummer und Position.
 */
export const FIBEL_KATA_CHAPTER = 'kata';
