import { cleanDojoPlan, formatMinutes, minutesFromText, parseDojoPlan, sectionNumbers, totalMinutes, transferItem } from './dojo-plan.utils';
import { DojoBlock } from '../models/dojo-plan.model';
import { parseRichText, prefixLine } from './rich-text.utils';

describe('dojo-plan.utils', () => {
  it('liest Minuten aus Dauer-Texten des alten Generators', () => {
    expect(minutesFromText('15 Min.')).toBe(15);
    expect(minutesFromText('3x3 Min.')).toBe(9);
    expect(minutesFromText('3 × 3 Min')).toBe(9);
    expect(minutesFromText('1 Std.')).toBe(60);
    expect(minutesFromText('1,5 h')).toBe(90);
    expect(minutesFromText('90 Sek.')).toBe(1.5);
    expect(minutesFromText('10–15 Min.')).toBe(15);
    expect(minutesFromText('20')).toBe(20);
    expect(minutesFromText('offen')).toBeUndefined();
  });

  it('wandelt eine Datei des alten Generators um', () => {
    const old = {
      title: 'Montagstraining',
      subtitle: 'Kyu-Gruppe',
      theme: 'dark',
      blocks: [
        { id: 's1', type: 'section', title: '1. Aufwärmen', duration: '15 Min.', content: '- Laufen', collapsed: true },
        { type: 'section', title: 'Kumite', duration: '3x3 Min.', levels: [{ title: 'Anfänger', desc: 'Gohon Kumite', tag: 'Kyu' }] },
        { id: 'i1', type: 'infobox', title: 'Legende', content: 'x' },
      ],
    };
    const r = parseDojoPlan(JSON.stringify(old));
    expect(r.errors).toEqual([]);
    expect(r.legacy).toBeTrue();
    const p = r.plan!;
    expect(p.planId).toBe('montagstraining');
    expect(p.blocks.length).toBe(3);
    expect(totalMinutes(p)).toBe(24);
    const s2 = p.blocks[1];
    expect(s2.type === 'section' && s2.durationText).toBe('3x3 Min.');
    expect(s2.items[0].kind === 'level' && s2.items[0].text).toBe('Gohon Kumite');
    expect(p.blocks[0].items[0].kind === 'text' && p.blocks[0].items[0].text).toBe('- Laufen');
    expect(cleanDojoPlan(p).schemaVersion).toBe(2);
    expect(JSON.stringify(cleanDojoPlan(p)).includes('collapsed')).toBeFalse();
    expect(JSON.stringify(cleanDojoPlan(p)).includes('theme')).toBeFalse();
  });

  it('meldet unbekannte Typen mit Fundstelle und benennt doppelte IDs um', () => {
    const r = parseDojoPlan(JSON.stringify({ schemaVersion: 1, title: 'X', blocks: [{ id: 'a', type: 'note' }, { id: 'a', type: 'note' }, { type: 'video' }] }));
    expect(r.plan).toBeNull();
    expect(r.errors[0].startsWith('Block 3')).toBeTrue();
    const ok = parseDojoPlan(JSON.stringify({ schemaVersion: 1, title: 'X', blocks: [{ id: 'a', type: 'note' }, { id: 'a', type: 'note' }] }));
    expect(ok.plan!.blocks[1].id === 'a').toBeFalse();
    expect(ok.warnings.length).toBe(1);
  });

  it('nummeriert nur Abschnitte und nur wenn eingeschaltet', () => {
    const blocks = [
      { id: 'a', type: 'section' as const, title: 'A', items: [] },
      { id: 'n', type: 'note' as const, title: '', items: [] },
      { id: 'b', type: 'section' as const, title: 'B', items: [] },
    ];
    expect(sectionNumbers({ blocks, numbering: true })).toEqual({ a: 1, b: 2 });
    expect(sectionNumbers({ blocks, numbering: false })).toEqual({});
  });

  it('wandelt Version 1 in Elemente um (Reihenfolge: Text, Level, Anweisung, Verweise; tag → tags)', () => {
    const r = parseDojoPlan(JSON.stringify({
      schemaVersion: 1, planId: 'a', title: 'T', showTotal: true, numbering: true,
      blocks: [
        { id: 's', type: 'section', title: 'Kumite', content: 'Intro', levels: [{ title: 'Anf.', description: 'x' }],
          instructions: [{ content: '- Partnerwechsel' }, { title: '', content: '  ' }], links: [{ kind: 'fibel', ref: 'kapitel-10' }] },
        { id: 'h', type: 'highlight', title: 'Fokus', tag: 'Hüfte', content: 'y' },
      ],
    }));
    expect(r.errors).toEqual([]);
    expect(r.plan!.blocks[0].items.map((x) => x.kind)).toEqual(['text', 'level', 'instruction', 'links']);
    expect(r.plan!.blocks[1].tags).toEqual(['Hüfte']);
  });

  it('liest und bereinigt Tabellen (3 Spalten) und Tags', () => {
    const r = parseDojoPlan(JSON.stringify({
      schemaVersion: 2, planId: 'a', title: 'T', showTotal: true, numbering: true,
      blocks: [{ id: 's', type: 'section', title: 'S', tags: ['Kihon', 'Kihon', ' Partner '],
        items: [
          { id: 't', kind: 'table', head: ['A', 'B'], rows: [['1', '2', '3', '4'], ['', '', ''], ['x']] },
          { id: 'i', kind: 'instruction', text: '- eins\n- zwei' },
          { id: 'e', kind: 'text', text: '   ' },
        ] }],
    }));
    const b = r.plan!.blocks[0];
    expect(b.tags).toEqual(['Kihon', 'Partner']);
    const t = b.items[0];
    expect(t.kind === 'table' && t.head).toEqual(['A', 'B', '']);
    expect(r.warnings.some((w) => w.includes('mehr als 3 Spalten'))).toBeTrue();
    const clean = cleanDojoPlan(r.plan!).blocks[0];
    expect(JSON.stringify(clean.items)).toBe(
      '[{"id":"t","kind":"table","head":["A","B",""],"rows":[["1","2","3"],["x","",""]]},{"id":"i","kind":"instruction","text":"- eins\\n- zwei"}]',
    );
  });

  it('verschiebt Elemente innerhalb eines Bausteins und zwischen Bausteinen', () => {
    const it = (id: string) => ({ id, kind: 'text' as const, text: id });
    const blocks: DojoBlock[] = [
      { id: 'A', type: 'section', title: 'A', items: [it('a1'), it('a2'), it('a3')] },
      { id: 'B', type: 'infobox', title: 'B', items: [it('b1')] },
    ];
    const ids = (bs: DojoBlock[]) => bs.map((b) => b.items.map((x) => x.id).join(','));
    expect(ids(transferItem(blocks, 'A', 0, 'A', 3))).toEqual(['a2,a3,a1', 'b1']);
    expect(ids(transferItem(blocks, 'A', 2, 'A', 0))).toEqual(['a3,a1,a2', 'b1']);
    expect(ids(transferItem(blocks, 'A', 1, 'B', 0))).toEqual(['a1,a3', 'a2,b1']);
    expect(ids(transferItem(blocks, 'B', 0, 'A', 1))).toEqual(['a1,b1,a2,a3', '']);
    expect(ids(transferItem(blocks, 'A', 1, 'A', 2))).toEqual(['a1,a2,a3', 'b1']);
  });

  it('formatiert Minuten', () => {
    expect(formatMinutes(45)).toBe('45 Min.');
    expect(formatMinutes(95)).toBe('1 Std. 35 Min.');
    expect(formatMinutes(120)).toBe('2 Std.');
  });
});

describe('rich-text.utils', () => {
  it('baut verschachtelte Listen korrekt, auch wenn ein Unterpunkt am Anfang steht', () => {
    const b = parseRichText('  - verwaist\n- Punkt\n  - Unterpunkt\n\nText **fett**');
    expect(b.length).toBe(2);
    expect(b[0].kind).toBe('ul');
    if (b[0].kind === 'ul') {
      expect(b[0].items.length).toBe(2);
      expect(b[0].items[1].children.length).toBe(1);
    }
    expect(b[1].kind === 'p' && b[1].inlines[1].bold).toBeTrue();
  });

  it('setzt Listen-Präfixe immer an den Zeilenanfang', () => {
    expect(prefixLine('abc\ndef', 5, '- ').text).toBe('abc\n- def');
    expect(prefixLine('- abc', 3, '  - ').text).toBe('  - abc');
  });
});

describe('dojo-html.utils', () => {
  it('baut eine eigenständige, maskierte HTML-Datei mit Design-Farben', async () => {
    const { buildDojoHtml } = await import('./dojo-html.utils');
    const html = buildDojoHtml(
      {
        schemaVersion: 2, planId: 'x', title: 'Training <b>', date: '2026-12-13', showTotal: true, numbering: true,
        blocks: [{ id: 's', type: 'section', title: 'Warm Up', minutes: 10, tags: ['Kihon'], items: [
          { id: 'i1', kind: 'text', text: '- a\n  - b\n- c' },
          { id: 'i2', kind: 'instruction', text: 'Paare <bilden>' },
          { id: 'i3', kind: 'table', head: ['Technik', 'Stand', ''], rows: [['**Oi-zuki**', 'Zenkutsu', '']] },
        ] }],
      },
      { colors: { accent: '#15803d', onAccent: '#fff', info: 'red;}body{display:none' } },
    );
    expect(html.includes('Training &lt;b&gt;')).toBeTrue();
    expect(html.includes('--a:#15803d')).toBeTrue();
    expect(html.includes('display:none')).toBeFalse();
    expect(html.includes('<ul><li>a<ul><li>b</li></ul></li><li>c</li></ul>')).toBeTrue();
    expect(html.includes('13.12.2026')).toBeTrue();
    expect(html.includes('<div class="it instr"><p>Paare &lt;bilden&gt;</p></div>')).toBeTrue();
    expect(html.includes('<span class="tag">Kihon</span>')).toBeTrue();
    expect(html.includes('<th><p>Technik</p></th>')).toBeTrue();
    expect(html.includes('<td><p><strong>Oi-zuki</strong></p></td>')).toBeTrue();
  });
});
