import {
  MAX_EXPLANATIONS,
  PlanBlock,
  PlanExplanation,
  PlanStep,
  PlanValidation,
  TrainingPlan,
} from '../models/training-plan.model';

/*
 * Prüfung von Trainingsplänen – portiert aus TrainingsplanLoader.html.
 * Wird von Import, Ansicht UND Editor gemeinsam genutzt, damit beide immer gleich prüfen.
 */

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => v !== null && typeof v === 'object' && !Array.isArray(v);
const isText = (v: unknown): v is string => typeof v === 'string' && v.trim() !== '';
const PLAN_ID = /^[A-Za-z0-9_-]+$/;

function warnUnknown(obj: Obj, allowed: readonly string[], label: string, warnings: string[]): void {
  for (const key of Object.keys(obj)) {
    if (!allowed.includes(key)) warnings.push(`${label}: Unbekanntes Feld '${key}' wird ignoriert (Tippfehler?).`);
  }
}

/** Fehler verhindern das Laden, Warnungen nicht. */
export function validatePlan(data: unknown): PlanValidation {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!isObj(data)) {
    return { errors: ["Die Datei enthält kein gültiges JSON-Objekt (muss mit '{' beginnen)."], warnings };
  }
  warnUnknown(data, ['$schema', 'meta', 'goal', 'blocks'], 'Oberste Ebene', warnings);

  // 1. meta
  const meta = data['meta'];
  if (!isObj(meta)) {
    errors.push("Der Bereich 'meta' (Kopf) fehlt oder ist ungültig.");
  } else {
    warnUnknown(meta, ['planId', 'pageTitle', 'icon', 'title'], "'meta'", warnings);
    if (!isText(meta['icon'])) errors.push('Kopf: Das Icon fehlt (z. B. "🥋").');
    if (!isText(meta['title'])) errors.push('Kopf: Der Titel fehlt.');
    if (meta['pageTitle'] !== undefined && typeof meta['pageTitle'] !== 'string') {
      errors.push("Kopf: 'pageTitle' muss ein Text sein.");
    }
    const planId = meta['planId'];
    if (planId !== undefined && !(typeof planId === 'string' && PLAN_ID.test(planId))) {
      errors.push("Kopf: 'planId' darf nur Buchstaben, Ziffern, '-' und '_' enthalten.");
    }
  }

  // 2. goal
  const goal = data['goal'];
  if (!isObj(goal)) {
    errors.push("Der Bereich 'goal' (Info-Box) fehlt oder ist ungültig.");
  } else {
    warnUnknown(goal, ['heading', 'points'], "'goal'", warnings);
    if (!isText(goal['heading'])) errors.push('Info-Box: Die Überschrift fehlt.');
    const points = goal['points'];
    if (!Array.isArray(points)) {
      errors.push("Info-Box: 'points' muss eine Liste aus Texten sein.");
    } else {
      points.forEach((p, i) => {
        if (!isText(p)) errors.push(`Info-Box: Stichpunkt ${i + 1} ist leer.`);
      });
    }
  }

  // 3. blocks & steps
  const blocks = data['blocks'];
  if (!Array.isArray(blocks) || blocks.length === 0) {
    errors.push("Der Bereich 'blocks' fehlt oder enthält keine Trainingsblöcke.");
    return { errors, warnings };
  }

  // Block-IDs und Schritt-IDs müssen jeweils in der ganzen Datei eindeutig sein (wie im Loader)
  const seenBlockIds = new Set<string>();
  const seenStepIds = new Set<string>();

  blocks.forEach((block: unknown, bIdx) => {
    const title = isObj(block) && isText(block['title']) ? ` („${block['title']}“)` : '';
    const blockLabel = `Block ${bIdx + 1}${title}`;
    if (!isObj(block)) {
      errors.push(`${blockLabel}: Ungültiger Eintrag.`);
      return;
    }
    warnUnknown(block, ['id', 'title', 'kanji', 'defaultExpanded', 'steps'], blockLabel, warnings);

    const id = block['id'];
    if (!isText(id)) errors.push(`${blockLabel}: Die ID fehlt.`);
    else if (seenBlockIds.has(id)) errors.push(`${blockLabel}: Die ID „${id}“ ist doppelt vergeben.`);
    else seenBlockIds.add(id);

    if (!isText(block['title'])) errors.push(`${blockLabel}: Der Titel fehlt.`);
    if (block['kanji'] !== undefined && typeof block['kanji'] !== 'string') {
      errors.push(`${blockLabel}: 'kanji' muss ein Text sein.`);
    }
    if (block['defaultExpanded'] !== undefined && typeof block['defaultExpanded'] !== 'boolean') {
      errors.push(`${blockLabel}: 'defaultExpanded' muss true oder false sein (ohne Anführungszeichen).`);
    }

    const steps = block['steps'];
    if (!Array.isArray(steps) || steps.length === 0) {
      errors.push(`${blockLabel}: Der Block enthält keine Schritte.`);
      return;
    }

    const seenNumbers = new Set<number>();
    steps.forEach((step: unknown, sIdx) => {
      const sTitle = isObj(step) && isText(step['title']) ? ` („${step['title']}“)` : '';
      const stepLabel = `${blockLabel} → Schritt ${sIdx + 1}${sTitle}`;
      if (!isObj(step)) {
        errors.push(`${stepLabel}: Ungültiger Eintrag.`);
        return;
      }
      warnUnknown(step, ['id', 'number', 'title', 'desc', 'tag', 'explanation'], stepLabel, warnings);

      const sid = step['id'];
      if (!isText(sid)) errors.push(`${stepLabel}: Die ID fehlt.`);
      else if (seenStepIds.has(sid)) errors.push(`${stepLabel}: Die ID „${sid}“ ist doppelt vergeben.`);
      else seenStepIds.add(sid);

      const num = step['number'];
      if (typeof num !== 'number' || !Number.isInteger(num) || num < 1) {
        errors.push(`${stepLabel}: 'number' muss eine ganze Zahl ab 1 sein (ohne Anführungszeichen).`);
      } else if (seenNumbers.has(num)) {
        warnings.push(`${stepLabel}: Die Nummer ${num} kommt in diesem Block mehrfach vor.`);
      } else {
        seenNumbers.add(num);
      }

      if (!isText(step['title'])) errors.push(`${stepLabel}: Der Titel (Technik) fehlt.`);
      if (!isText(step['desc'])) errors.push(`${stepLabel}: Die Ausführung ('desc') fehlt.`);
      if (step['tag'] !== undefined && typeof step['tag'] !== 'string') {
        errors.push(`${stepLabel}: 'tag' muss ein Text sein.`);
      }

      const ex = step['explanation'];
      if (ex !== undefined) {
        const isList = Array.isArray(ex);
        const list: unknown[] = isList ? ex : [ex];
        if (isList && (list.length < 1 || list.length > MAX_EXPLANATIONS)) {
          errors.push(`${stepLabel}: Es sind 1 bis ${MAX_EXPLANATIONS} Erklärungen erlaubt (aktuell ${list.length}).`);
        }
        list.forEach((item, k) => {
          const exLabel = isList && list.length > 1 ? `${stepLabel} → Erklärung ${letter(k)})` : `${stepLabel} → Erklärung`;
          if (!isObj(item)) {
            errors.push(`${exLabel}: muss 'general', 'tori' und 'uke' enthalten.`);
            return;
          }
          warnUnknown(item, ['general', 'tori', 'uke'], exLabel, warnings);
          for (const [field, name] of [
            ['general', 'Erklärung'],
            ['tori', 'Tori'],
            ['uke', 'Uke'],
          ] as const) {
            if (!isText(item[field])) errors.push(`${exLabel}: '${name}' fehlt oder ist leer.`);
          }
        });
      }
    });
  });

  return { errors, warnings };
}

export interface ParsedPlan extends PlanValidation {
  plan: TrainingPlan | null;
}

/** JSON-Text (BOM wird entfernt) parsen, prüfen und auf bekannte Felder reduzieren. */
export function parsePlan(text: string): ParsedPlan {
  let data: unknown;
  try {
    data = JSON.parse(String(text).replace(/^﻿/, ''));
  } catch (e) {
    return {
      plan: null,
      errors: [
        `Syntaxfehler im JSON-Format: ${(e as Error).message}`,
        'Tipp: Prüfe auf fehlende oder überflüssige Kommas am Ende einer Liste und auf falsche Anführungszeichen.',
      ],
      warnings: [],
    };
  }
  const result = validatePlan(data);
  return { ...result, plan: result.errors.length ? null : cleanPlan(data as TrainingPlan) };
}

/** Entfernt unbekannte Felder (werden laut Doku ignoriert) und optionale Leerwerte. */
export function cleanPlan(p: TrainingPlan): TrainingPlan {
  const meta: TrainingPlan['meta'] = { icon: p.meta.icon, title: p.meta.title };
  if (p.meta.planId) meta.planId = p.meta.planId;
  if (p.meta.pageTitle) meta.pageTitle = p.meta.pageTitle;
  return {
    meta,
    goal: { heading: p.goal.heading, points: [...p.goal.points] },
    blocks: p.blocks.map((b): PlanBlock => {
      const block: PlanBlock = { id: b.id, title: b.title, steps: [] };
      if (b.kanji) block.kanji = b.kanji;
      if (b.defaultExpanded !== undefined) block.defaultExpanded = b.defaultExpanded;
      block.steps = b.steps.map((s): PlanStep => {
        const step: PlanStep = { id: s.id, number: s.number, title: s.title, desc: s.desc };
        if (s.tag) step.tag = s.tag;
        const ex = explanationsOf(s).map(({ general, tori, uke }) => ({ general, tori, uke }));
        if (ex.length) step.explanation = ex.length === 1 ? ex[0] : ex;
        return step;
      });
      return block;
    }),
  };
}

/** Erklärung(en) eines Schritts immer als Liste */
export function explanationsOf(step: PlanStep): PlanExplanation[] {
  const ex = step.explanation;
  if (ex === undefined) return [];
  return Array.isArray(ex) ? ex : [ex];
}

/** a, b, c … */
export function letter(index: number): string {
  return String.fromCharCode(97 + index);
}

export function hashString(str: string): string {
  let h = 5381;
  for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

/** Schlüssel eines Plans: planId, sonst aus dem Titel abgeleitet (wie im Loader). */
export function planKeyOf(plan: TrainingPlan): string {
  return plan.meta.planId || `h${hashString(plan.meta.title)}`;
}

export function countSteps(plan: TrainingPlan): number {
  return plan.blocks.reduce((sum, b) => sum + b.steps.length, 0);
}

/** Plan für den Export: mit $schema-Verweis, damit VS Code die Datei prüfen kann. */
export function exportPlan(plan: TrainingPlan): TrainingPlan {
  return { $schema: './trainingsdaten.schema.json', ...cleanPlan(plan) };
}
