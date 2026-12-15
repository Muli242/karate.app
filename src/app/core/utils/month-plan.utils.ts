import { slugify } from './kata.utils';

/** Jahresplan „Kata des Monats“: Monat (JJJJ-MM) → Kata-ID */
export type MonthPlan = Readonly<Record<string, string>>;

export interface MonthPlanFile {
  app: 'karate-do-trainer';
  type: 'kata-des-monats';
  version: 1;
  exportedAt: string;
  /** Monat → Kata-ID; zur Lesbarkeit zusätzlich der Name */
  months: { month: string; kata: string; name?: string }[];
}

export interface MonthPlanImport {
  months: Record<string, string>;
  errors: string[];
  warnings: string[];
}

const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

export function isMonthKey(v: unknown): v is string {
  return typeof v === 'string' && MONTH_RE.test(v);
}

/** Export-Datei bauen (Monate aufsteigend sortiert) */
export function buildMonthPlanExport(plan: MonthPlan, nameOf: (id: string) => string | undefined, now = new Date()): MonthPlanFile {
  return {
    app: 'karate-do-trainer',
    type: 'kata-des-monats',
    version: 1,
    exportedAt: now.toISOString(),
    months: Object.keys(plan)
      .filter(isMonthKey)
      .sort()
      .map((month) => ({ month, kata: plan[month], name: nameOf(plan[month]) })),
  };
}

/**
 * Import prüfen. Akzeptiert die Export-Datei, eine Liste `[{ month, kata }]` oder ein Objekt `{ "2027-01": "jion" }`.
 * Statt der ID darf auch der Kata-Name stehen („Heian Shodan“). Unbekannte Kata und ungültige Monate werden übersprungen.
 */
export function parseMonthPlanImport(text: string, known: readonly { id: string; name: string }[]): MonthPlanImport {
  const errors: string[] = [];
  const warnings: string[] = [];
  const months: Record<string, string> = {};
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { months, errors: ['Die Datei ist kein gültiges JSON.'], warnings };
  }

  let pairs: [unknown, unknown][] = [];
  if (raw && typeof raw === 'object' && !Array.isArray(raw) && Array.isArray((raw as { months?: unknown }).months)) {
    raw = (raw as { months: unknown[] }).months;
  }
  if (Array.isArray(raw)) {
    pairs = raw.map((e) => (e && typeof e === 'object' ? [(e as { month?: unknown }).month, (e as { kata?: unknown }).kata] : [undefined, undefined]));
  } else if (raw && typeof raw === 'object') {
    pairs = Object.entries(raw as Record<string, unknown>);
  } else {
    return { months, errors: ['Unbekanntes Format – erwartet wird eine Export-Datei „Kata des Monats“.'], warnings };
  }

  const byId = new Map(known.map((k) => [k.id, k.id]));
  const bySlug = new Map(known.map((k) => [slugify(k.name), k.id]));
  let badMonth = 0;
  for (const [m, k] of pairs) {
    if (!isMonthKey(m)) {
      badMonth++;
      continue;
    }
    const v = typeof k === 'string' ? k.trim() : '';
    const id = byId.get(v) ?? bySlug.get(slugify(v));
    if (!id) {
      warnings.push(`${m}: Kata „${v || '?'}“ ist unbekannt – übersprungen.`);
      continue;
    }
    months[m] = id;
  }
  if (badMonth) warnings.push(`${badMonth} Einträge ohne gültigen Monat (Format JJJJ-MM) übersprungen.`);
  if (!Object.keys(months).length && !errors.length) errors.push('Keine gültigen Einträge gefunden.');
  return { months, errors, warnings };
}

/** Monatsschlüssel eines Jahres: 2027 → ["2027-01", …, "2027-12"] */
export function monthsOfYear(year: number): string[] {
  return Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}`);
}

/**
 * Leere Monate ab `from` (einschließlich) zufällig füllen. Bevorzugt Kata, die im Plan noch nicht vorkommen,
 * und vermeidet dieselbe Kata in zwei aufeinanderfolgenden Monaten.
 */
export function fillRandom(plan: MonthPlan, months: readonly string[], from: string, pool: readonly string[], rnd = Math.random): Record<string, string> {
  const next: Record<string, string> = { ...plan };
  if (!pool.length) return next;
  for (const m of months) {
    if (m < from || next[m]) continue;
    const used = new Set(Object.values(next));
    const prev = next[prevMonth(m)];
    let choices = pool.filter((id) => !used.has(id) && id !== prev);
    if (!choices.length) choices = pool.filter((id) => id !== prev);
    if (!choices.length) choices = [...pool];
    next[m] = choices[Math.floor(rnd() * choices.length)];
  }
  return next;
}

export function prevMonth(key: string): string {
  const [y, m] = key.split('-').map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`;
}
