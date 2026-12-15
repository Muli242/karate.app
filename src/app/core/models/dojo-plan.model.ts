/**
 * Trainingsplan für das Training im Dojo (Abschnitt „Trainingspläne“, Nachfolger von SuperGenerator.html).
 * Nicht zu verwechseln mit den Kihon-/Bunkai-Plänen in „Formen & Anwendung“ (training-plan.model.ts).
 * Format: siehe docs/TRAININGSPLAENE.md und public/data/trainingsplan.schema.json.
 */
export interface DojoPlan {
  schemaVersion: 1;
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

/** Level-Block innerhalb eines Abschnitts, z. B. „Anfänger“ / „Fortgeschrittene“ */
export interface DojoLevel {
  title: string;
  description: string;
  tag?: string;
}

/** Anweisungsbox innerhalb eines Abschnitts – Ansage an die Gruppe bzw. Aufgabe, z. B. „Partnerwechsel nach jeder Runde“ */
export interface DojoInstruction {
  /** Überschrift der Box; leer = „Anweisung“ */
  title?: string;
  content: string;
}

interface BlockBase {
  id: string;
  title: string;
  content?: string;
  links?: DojoLink[];
}

export interface DojoSection extends BlockBase {
  type: 'section';
  /** Dauer in Minuten – Grundlage der Gesamtdauer */
  minutes?: number;
  /** optionaler Anzeigetext statt „15 Min.“, z. B. „3 × 3 Min.“ */
  durationText?: string;
  levels?: DojoLevel[];
  instructions?: DojoInstruction[];
}

export interface DojoInfobox extends BlockBase {
  type: 'infobox';
}

export interface DojoHighlight extends BlockBase {
  type: 'highlight';
  tag?: string;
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
