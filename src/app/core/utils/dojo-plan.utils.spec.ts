import { cleanDojoPlan, formatMinutes, minutesFromText, parseDojoPlan, sectionNumbers, totalMinutes } from './dojo-plan.utils';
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
    expect(s2.type === 'section' && s2.levels?.[0].description).toBe('Gohon Kumite');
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
      { id: 'a', type: 'section' as const, title: 'A' },
      { id: 'n', type: 'note' as const, title: '' },
      { id: 'b', type: 'section' as const, title: 'B' },
    ];
    expect(sectionNumbers({ blocks, numbering: true })).toEqual({ a: 1, b: 2 });
    expect(sectionNumbers({ blocks, numbering: false })).toEqual({});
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

  it('übernimmt Anweisungsboxen in Abschnitten und entfernt leere', () => {
    const r = parseDojoPlan(JSON.stringify({
      schemaVersion: 1, planId: 'a', title: 'T', showTotal: true, numbering: true,
      blocks: [{ id: 's', type: 'section', title: 'Kumite', instructions: [{ content: '- Partnerwechsel' }, { title: 'Ablauf', content: 'Zählen' }, { title: '', content: '  ' }] }],
    }));
    const s = r.plan!.blocks[0];
    expect(s.type === 'section' && s.instructions?.length).toBe(2);
    const clean = cleanDojoPlan(r.plan!).blocks[0] as unknown as Record<string, unknown>;
    expect(JSON.stringify(clean['instructions'])).toBe('[{"content":"- Partnerwechsel"},{"title":"Ablauf","content":"Zählen"}]');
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
        schemaVersion: 1, planId: 'x', title: 'Training <b>', date: '2026-12-13', showTotal: true, numbering: true,
        blocks: [{ id: 's', type: 'section', title: 'Warm Up', minutes: 10, content: '- a\n  - b\n- c', instructions: [{ content: 'Paare <bilden>' }] }],
      },
      { colors: { accent: '#15803d', onAccent: '#fff', info: 'red;}body{display:none' } },
    );
    expect(html.includes('Training &lt;b&gt;')).toBeTrue();
    expect(html.includes('--a:#15803d')).toBeTrue();
    expect(html.includes('display:none')).toBeFalse();
    expect(html.includes('<ul><li>a<ul><li>b</li></ul></li><li>c</li></ul>')).toBeTrue();
    expect(html.includes('13.12.2026')).toBeTrue();
    expect(html.includes('<div class="instr"><div class="instr-head">📣 Anweisung</div><p>Paare &lt;bilden&gt;</p></div>')).toBeTrue();
  });
});
