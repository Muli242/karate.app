/**
 * Trainingsplan (Kihon & Bunkai) – Struktur gemäß trainingsdaten.schema.json.
 * Alle Texte sind reiner Text (kein HTML).
 */
export interface PlanExplanation {
  general: string;
  tori: string;
  uke: string;
}

export interface PlanStep {
  id: string;
  number: number;
  title: string;
  desc: string;
  tag?: string;
  /** Ein Objekt oder eine Liste mit 1–20 Erklärungen */
  explanation?: PlanExplanation | PlanExplanation[];
}

export interface PlanBlock {
  id: string;
  title: string;
  kanji?: string;
  defaultExpanded?: boolean;
  steps: PlanStep[];
}

export interface TrainingPlan {
  $schema?: string;
  meta: {
    planId?: string;
    pageTitle?: string;
    icon: string;
    title: string;
  };
  goal: {
    heading: string;
    points: string[];
  };
  blocks: PlanBlock[];
}

/** In der App gespeicherter Plan */
export interface StoredPlan {
  /** planId oder aus dem Titel abgeleitet; dient auch als URL-Teil */
  key: string;
  plan: TrainingPlan;
  updatedAt: string;
  /** Dateiname beim Import, falls vorhanden */
  source?: string;
  /** Ordner in „Formen & Anwendung“ (nur in der App, nicht Teil der Plan-Datei) */
  folderId?: string;
}

export interface PlanValidation {
  errors: string[];
  warnings: string[];
}

export const MAX_EXPLANATIONS = 20;
