/**
 * Trainingsplan für das Training im Dojo (Abschnitt „Trainingspläne“, Nachfolger von SuperGenerator.html).
 * Nicht zu verwechseln mit den Kihon-/Bunkai-Plänen in „Formen & Anwendung“ (training-plan.model.ts).
 * Format: siehe docs/TRAININGSPLAENE.md und public/data/trainingsplan.schema.json.
 *
 * Version 2: Jeder Baustein hat Tags und eine frei sortierbare Liste von Elementen (Text, Level-Block,
 * Anweisung, Tabelle, Verweise). Elemente lassen sich innerhalb eines Bausteins und zwischen Bausteinen verschieben.
 * Dateien der Version 1 und des alten Generators werden beim Laden umgewandelt.
 */
export interface DojoPlan {
  schemaVersion: 2;
  /** eindeutige Kennung, auch Teil der Adresse */
  planId: string;
  title: string;
  subtitle?: string;
  /** Trainingstag JJJJ-MM-TT (optional) */
  date?: string;
  /** Gesamtdauer (Summe der Abschnitts-Minuten) anzeigen */
  showTotal: boolean;
  /** Abschnitte automatisch nummerieren (1., 2., …) */
  numbering: boolean;
  blocks: DojoBlock[];
}

export type DojoBlockType = 'section' | 'infobox' | 'highlight' | 'note';

/** Verweis auf andere Bereiche der App */
export interface DojoLink {
  kind: 'fibel' | 'kata' | 'formen';
  /** Kapitel-ID (Fibel), Kata-ID oder Plan-Schlüssel (Formen & Anwendung) */
  ref: string;
  label?: string;
}

// ---------- Elemente innerhalb eines Bausteins ----------

export type DojoItemKind = 'text' | 'level' | 'instruction' | 'table' | 'links';

interface ItemBase {
  /** stabile Kennung (Sortieren, Verschieben) */
  id: string;
}

/** Freitext (Textformat: **fett**, Listen, Unterpunkte) */
export interface DojoTextItem extends ItemBase {
  kind: 'text';
  text: string;
}

/** Level-Block, z. B. „Anfänger“ / „Fortgeschrittene“ */
export interface DojoLevelItem extends ItemBase {
  kind: 'level';
  title: string;
  tag?: string;
  text: string;
}

/** Anweisung – Ansage an die Gruppe; Symbol frei wählbar (leer = keins) */
export interface DojoInstructionItem extends ItemBase {
  kind: 'instruction';
  title?: string;
  icon?: string;
  text: string;
}

/** Tabelle mit 3 Spalten; Zellen erlauben **fett** */
export interface DojoTableItem extends ItemBase {
  kind: 'table';
  /** Kopfzeile (3 Zellen), optional */
  head?: string[];
  rows: string[][];
}

/** Verweise auf Fibel, Kata, Formen & Anwendung */
export interface DojoLinksItem extends ItemBase {
  kind: 'links';
  links: DojoLink[];
}

export type DojoItem = DojoTextItem | DojoLevelItem | DojoInstructionItem | DojoTableItem | DojoLinksItem;

export const TABLE_COLS = 3;

// ---------- Bausteine ----------

interface BlockBase {
  id: string;
  title: string;
  /** frei vergebene Tags, z. B. „Kihon“, „Partner“, „ab 6. Kyu“ */
  tags?: string[];
  items: DojoItem[];
}

export interface DojoSection extends BlockBase {
  type: 'section';
  /** Dauer in Minuten – Grundlage der Gesamtdauer */
  minutes?: number;
  /** optionaler Anzeigetext statt „15 Min.“, z. B. „3 × 3 Min.“ */
  durationText?: string;
}

export interface DojoInfobox extends BlockBase {
  type: 'infobox';
}

export interface DojoHighlight extends BlockBase {
  type: 'highlight';
}

export interface DojoNote extends BlockBase {
  type: 'note';
}

export type DojoBlock = DojoSection | DojoInfobox | DojoHighlight | DojoNote;

/** Gespeicherter Plan in der App */
export interface StoredDojoPlan {
  key: string;
  plan: DojoPlan;
  updatedAt: string;
  /** Ordner (nur in der App, nicht Teil der Plan-Datei) */
  folderId?: string;
}

export const DOJO_BLOCK_LABEL: Record<DojoBlockType, string> = {
  section: 'Abschnitt',
  infobox: 'Infobox',
  highlight: 'Fokus-Block',
  note: 'Text / Trenner',
};

export const DOJO_BLOCK_ICON: Record<DojoBlockType, string> = {
  section: '▦',
  infobox: 'ℹ',
  highlight: '★',
  note: '¶',
};

export const DOJO_ITEM_LABEL: Record<DojoItemKind, string> = {
  text: 'Text',
  level: 'Level-Block',
  instruction: 'Anweisung',
  table: 'Tabelle',
  links: 'Verweise',
};

export const DOJO_ITEM_ICON: Record<DojoItemKind, string> = {
  text: '¶',
  level: '◧',
  instruction: '!',
  table: '▤',
  links: '↗',
};
