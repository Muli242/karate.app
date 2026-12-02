import { PlanBlock, PlanStep, TrainingPlan } from '../../../core/models/training-plan.model';

/*
 * Arbeitskopie des Editors (portiert aus TrainingsplanEditor.html).
 * `uid` ist eine interne, unveränderliche Kennung für die Darstellung – die fachliche `id`
 * kann der Nutzer frei ändern, ohne dass Eingabefelder neu aufgebaut werden.
 */

export interface EdExplanation {
  general: string;
  tori: string;
  uke: string;
}

export interface EdStep {
  uid: string;
  id: string;
  title: string;
  desc: string;
  tag: string;
  ex: EdExplanation[];
}

export interface EdBlock {
  uid: string;
  id: string;
  title: string;
  kanji: string;
  defaultExpanded: boolean;
  steps: EdStep[];
}

export interface EdState {
  meta: { planId: string; pageTitle: string; icon: string; title: string };
  goal: { heading: string; points: string };
  blocks: EdBlock[];
}

let uidCounter = 0;
export const newUid = (): string => `u${Date.now().toString(36)}${(uidCounter++).toString(36)}`;

const t = (x: unknown): string => (x == null ? '' : String(x));
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

/** Nächste freie ID mit Präfix (über alle Blöcke und Schritte) */
export function nextId(s: EdState, prefix: string, start: number): string {
  const used = new Set(s.blocks.flatMap((b) => [b.id, ...b.steps.map((st) => st.id)]));
  let i = start;
  while (used.has(prefix + i)) i++;
  return prefix + i;
}

export function newStep(s: EdState, blockIndex: number): EdStep {
  return { uid: newUid(), id: nextId(s, `p${blockIndex}-s`, 1), title: '', desc: '', tag: '', ex: [] };
}

export function newBlock(s: EdState): EdBlock {
  const blockIndex = s.blocks.length;
  const block: EdBlock = { uid: newUid(), id: nextId(s, 'parent-', 0), title: '', kanji: '', defaultExpanded: false, steps: [] };
  block.steps.push(newStep(s, blockIndex));
  return block;
}

export function blankState(): EdState {
  const s: EdState = {
    meta: { planId: '', pageTitle: '', icon: '🥋', title: '' },
    goal: { heading: '', points: '' },
    blocks: [],
  };
  const b = newBlock(s);
  b.title = 'Vorbereitung';
  s.blocks.push(b);
  return s;
}

/** Tolerantes Einlesen – auch unvollständige oder fehlerhafte Pläne lassen sich so im Editor reparieren. */
export function stateFromPlan(d: unknown): EdState {
  const root = isObj(d) ? d : {};
  const m = isObj(root['meta']) ? root['meta'] : {};
  const g = isObj(root['goal']) ? root['goal'] : {};
  return {
    meta: { planId: t(m['planId']), pageTitle: t(m['pageTitle']), icon: t(m['icon']), title: t(m['title']) },
    goal: { heading: t(g['heading']), points: arr(g['points']).map(t).join('\n') },
    blocks: arr(root['blocks']).filter(isObj).map((b) => ({
      uid: newUid(),
      id: t(b['id']),
      title: t(b['title']),
      kanji: t(b['kanji']),
      defaultExpanded: b['defaultExpanded'] === true,
      steps: arr(b['steps']).filter(isObj).map((st) => {
        const ex = st['explanation'];
        const list = Array.isArray(ex) ? ex : isObj(ex) ? [ex] : [];
        return {
          uid: newUid(),
          id: t(st['id']),
          title: t(st['title']),
          desc: t(st['desc']),
          tag: t(st['tag']),
          ex: list.filter(isObj).map((e) => ({ general: t(e['general']), tori: t(e['tori']), uke: t(e['uke']) })),
        };
      }),
    })),
  };
}

/** Arbeitskopie → Plan. Schrittnummern werden fortlaufend vergeben, Texte getrimmt, leere Optionalfelder weggelassen. */
export function stateToPlan(s: EdState): TrainingPlan {
  const meta: TrainingPlan['meta'] = { icon: s.meta.icon.trim(), title: s.meta.title.trim() };
  if (s.meta.planId.trim()) meta.planId = s.meta.planId.trim();
  if (s.meta.pageTitle.trim()) meta.pageTitle = s.meta.pageTitle.trim();
  return {
    meta,
    goal: {
      heading: s.goal.heading.trim(),
      points: s.goal.points.split('\n').map((x) => x.trim()).filter(Boolean),
    },
    blocks: s.blocks.map((b): PlanBlock => {
      const block: PlanBlock = { id: b.id.trim(), title: b.title.trim(), steps: [] };
      if (b.kanji.trim()) block.kanji = b.kanji.trim();
      block.defaultExpanded = b.defaultExpanded;
      block.steps = b.steps.map((st, i): PlanStep => {
        const step: PlanStep = { id: st.id.trim(), number: i + 1, title: st.title.trim(), desc: st.desc.trim() };
        if (st.tag.trim()) step.tag = st.tag.trim();
        if (st.ex.length) {
          const list = st.ex.map((e) => ({ general: e.general.trim(), tori: e.tori.trim(), uke: e.uke.trim() }));
          step.explanation = list.length === 1 ? list[0] : list;
        }
        return step;
      });
      return block;
    }),
  };
}

/** true, wenn der Entwurf noch dem leeren Ausgangszustand entspricht */
export function isPristine(s: EdState): boolean {
  return (
    !s.meta.title.trim() &&
    !s.goal.heading.trim() &&
    s.blocks.every((b) => b.steps.every((st) => !st.title.trim() && !st.desc.trim()))
  );
}
