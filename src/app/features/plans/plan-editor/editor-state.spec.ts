import { TrainingPlan } from '../../../core/models/training-plan.model';
import { cleanPlan, validatePlan } from '../../../core/utils/plan.utils';
import { blankState, isPristine, newBlock, stateFromPlan, stateToPlan } from './editor-state';

const plan: TrainingPlan = {
  meta: { planId: 'kihon-7-9-12', icon: '🥋', title: 'Kihon & Bunkai • 7 | 9 | 12', pageTitle: 'Kihon' },
  goal: { heading: 'Info', points: ['Punkt 1', 'Punkt 2'] },
  blocks: [
    {
      id: 'parent-0',
      title: 'sieben',
      kanji: '七',
      defaultExpanded: true,
      steps: [
        { id: 'p0-s1', number: 1, title: 'Kizami-Zuki', desc: 'Zenkutsu-Dachi → vorwärts', tag: '✅ Hüfte' },
        {
          id: 'p0-s2',
          number: 2,
          title: 'Gyaku-Zuki',
          desc: 'vorwärts',
          explanation: [
            { general: 'a', tori: 'b', uke: 'c' },
            { general: 'd', tori: 'e', uke: 'f' },
          ],
        },
      ],
    },
  ],
};

describe('editor-state', () => {
  it('Plan → Editor → Plan bleibt unverändert', () => {
    expect(stateToPlan(stateFromPlan(plan))).toEqual(cleanPlan(plan));
  });

  it('vergibt Schrittnummern beim Export fortlaufend', () => {
    const s = stateFromPlan(plan);
    s.blocks[0].steps.reverse();
    expect(stateToPlan(s).blocks[0].steps.map((x) => x.number)).toEqual([1, 2]);
  });

  it('neuer Block bekommt freie IDs', () => {
    const s = stateFromPlan(plan);
    const b = newBlock(s);
    expect(b.id).toBe('parent-1');
    expect(b.steps[0].id).toBe('p1-s1');
  });

  it('leerer Entwurf ist unverändert und noch ungültig', () => {
    const s = blankState();
    expect(isPristine(s)).toBeTrue();
    expect(validatePlan(stateToPlan(s)).errors.length > 0).toBeTrue();
  });

  it('liest auch fehlerhafte Dateien tolerant ein', () => {
    const s = stateFromPlan({ meta: { title: 5 }, blocks: [{ steps: [{ explanation: { general: 'x' } }] }, 'kaputt'] });
    expect(s.meta.title).toBe('5');
    expect(s.blocks.length).toBe(1);
    expect(s.blocks[0].steps[0].ex[0].tori).toBe('');
  });
});
