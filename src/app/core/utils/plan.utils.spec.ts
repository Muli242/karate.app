import { TrainingPlan } from '../models/training-plan.model';
import { cleanPlan, explanationsOf, parsePlan, planKeyOf, validatePlan } from './plan.utils';

const valid = (): TrainingPlan => ({
  meta: { planId: 'kihon-7-9-12', icon: '🥋', title: 'Kihon & Bunkai • 7 | 9 | 12' },
  goal: { heading: 'Info', points: ['Erster Punkt'] },
  blocks: [
    {
      id: 'parent-0',
      title: 'Vorbereitung',
      kanji: '準備',
      defaultExpanded: true,
      steps: [
        {
          id: 'p0-s1',
          number: 1,
          title: 'Gedan-Barai',
          desc: 'aus Yoi vorwärts Zenkutsu-Dachi → Shomen',
          tag: '✅ Hüfte: Shomen → Hanmi',
          explanation: { general: 'A', tori: 'B', uke: 'C' },
        },
      ],
    },
  ],
});

describe('plan.utils', () => {
  it('akzeptiert einen gültigen Plan', () => {
    expect(validatePlan(valid()).errors).toEqual([]);
  });

  it('meldet Syntaxfehler', () => {
    const r = parsePlan('{ "meta": ');
    expect(r.plan).toBeNull();
    expect(r.errors[0].startsWith('Syntaxfehler')).toBeTrue();
  });

  it('entfernt das BOM', () => {
    expect(parsePlan('﻿' + JSON.stringify(valid())).plan !== null).toBeTrue();
  });

  it('meldet doppelte Schritt-IDs als Fehler und doppelte Nummern als Hinweis', () => {
    const p = valid();
    p.blocks[0].steps.push({ ...p.blocks[0].steps[0] });
    const r = validatePlan(p);
    expect(r.errors.some((e) => e.includes('doppelt'))).toBeTrue();
    expect(r.warnings.some((w) => w.includes('mehrfach'))).toBeTrue();
  });

  it('erlaubt gleiche ID bei Block und Schritt (wie der Loader)', () => {
    const p = valid();
    p.blocks[0].steps[0].id = 'parent-0';
    expect(validatePlan(p).errors).toEqual([]);
  });

  it('prüft Erklärungslisten (1–20, Pflichtfelder)', () => {
    const p = valid();
    p.blocks[0].steps[0].explanation = [];
    expect(validatePlan(p).errors.length).toBe(1);
    p.blocks[0].steps[0].explanation = [{ general: 'x', tori: '', uke: 'y' }];
    expect(validatePlan(p).errors[0]).toContain("'Tori'");
  });

  it('warnt bei unbekannten Feldern und entfernt sie beim Bereinigen', () => {
    const p = { ...valid(), extra: 1 } as unknown as TrainingPlan;
    (p.blocks[0].steps[0] as unknown as Record<string, unknown>)['tagg'] = 'x';
    const r = parsePlan(JSON.stringify(p));
    expect(r.warnings.length).toBe(2);
    expect(JSON.stringify(r.plan)).not.toContain('tagg');
  });

  it('planKeyOf nutzt planId, sonst einen Hash des Titels', () => {
    expect(planKeyOf(valid())).toBe('kihon-7-9-12');
    const p = valid();
    delete p.meta.planId;
    expect(planKeyOf(p).startsWith('h')).toBeTrue();
  });

  it('explanationsOf liefert immer eine Liste; cleanPlan schreibt eine einzelne als Objekt', () => {
    const p = valid();
    p.blocks[0].steps[0].explanation = [{ general: 'a', tori: 'b', uke: 'c' }];
    expect(explanationsOf(p.blocks[0].steps[0]).length).toBe(1);
    expect(Array.isArray(cleanPlan(p).blocks[0].steps[0].explanation)).toBeFalse();
  });
});
