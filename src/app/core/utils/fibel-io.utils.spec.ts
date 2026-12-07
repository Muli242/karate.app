import { FibelChapter } from '../models/fibel.model';
import { buildFibelExport, exportFileName, htmlToText, normalizeFibelData, parseFibelImport } from './fibel-io.utils';

const ctx = () => ({
  chapterIds: new Set(['kapitel-1', 'kapitel-10']),
  entryIds: new Set(['kiba-dachi', 'kata-uebersicht']),
  now: new Date('2026-12-04T12:00:00Z'),
});

const chapter = {
  id: 'kapitel-3',
  number: 3,
  title: 'Kumite – Partnerformen',
  kanji: '組手',
  entries: [
    { id: 'gohon-kumite', title: 'Gohon-Kumite', html: '<p>Uke greift <strong>fünfmal</strong> an &amp; Tori blockt.</p>' },
    { id: 'kiba-dachi', kind: 'box', title: 'Hinweis', html: '<p>Kiba</p>' },
  ],
};

describe('fibel-io.utils', () => {
  it('htmlToText entfernt Tags und löst Entities auf', () => {
    expect(htmlToText('<p>A &amp; B</p><ul><li>x</li></ul>')).toBe('A & B x');
    expect(htmlToText('&#26085;&#x672C;')).toBe('日本');
  });

  it('importiert ein einzelnes Kapitel und erzeugt Suchtext', () => {
    const r = parseFibelImport(JSON.stringify(chapter), ctx());
    expect(r.errors).toEqual([]);
    expect(r.chapters.length).toBe(1);
    expect(r.chapters[0].entries[0].text).toBe('Uke greift fünfmal an & Tori blockt.');
  });

  it('ignoriert Nummer und ID aus der Datei, vergibt eindeutige IDs', () => {
    const r = parseFibelImport(JSON.stringify(chapter), ctx());
    expect(r.chapters[0].id).toBe('kapitel-kumite-partnerformen');
    // Eintrags-ID „kiba-dachi“ existiert schon → umbenannt, mit Hinweis
    expect(r.chapters[0].entries[1].id).toBe('kapitel-kumite-partnerformen-kiba-dachi');
    expect(r.warnings.some((w) => w.includes('kiba-dachi'))).toBeTrue();
  });

  it('akzeptiert Liste, Export-Datei und fibel.json', () => {
    const second = { ...chapter, title: 'Kihon' };
    expect(parseFibelImport(JSON.stringify([chapter, second]), ctx()).chapters.length).toBe(2);
    const exp = buildFibelExport([{ ...chapter, entries: [] } as unknown as FibelChapter]);
    expect(parseFibelImport(JSON.stringify(exp), ctx()).chapters.length).toBe(1);
    expect(parseFibelImport(JSON.stringify({ title: 'x', chapters: [second] }), ctx()).chapters.length).toBe(1);
  });

  it('gleiche Titel in einer Datei bekommen verschiedene IDs', () => {
    const r = parseFibelImport(JSON.stringify([chapter, chapter]), ctx());
    expect(r.chapters[0].id === r.chapters[1].id).toBeFalse();
    expect(r.chapters[1].entries[0].id === r.chapters[0].entries[0].id).toBeFalse();
  });

  it('überspringt das Kata-Kapitel mit Hinweis', () => {
    const r = parseFibelImport(JSON.stringify({ title: 'Kata', kata: true, entries: [] }), ctx());
    expect(r.chapters.length).toBe(0);
    expect(r.warnings.length).toBe(1);
  });

  it('übernimmt fehlerhafte Kapitel nicht und meldet die Stelle', () => {
    const bad = { title: 'Kaputt', entries: [{ title: 'ohne Inhalt' }] };
    const r = parseFibelImport(JSON.stringify([bad, chapter]), ctx());
    expect(r.chapters.length).toBe(1);
    expect(r.errors[0]).toContain('Eintrag 1');
  });

  it('meldet ungültiges JSON', () => {
    expect(parseFibelImport('{ kaputt', ctx()).errors.length).toBe(1);
  });

  it('Export behält die Kapitelnummer, Dateiname enthält sie', () => {
    const c: FibelChapter = { id: 'kapitel-kumite', number: 11, title: 'Kumite', kanji: '', entries: [], custom: true };
    const exp = buildFibelExport([c]);
    expect(exp.chapters[0].number).toBe(11);
    expect(JSON.stringify(exp)).not.toContain('custom');
    expect(exportFileName([c])).toBe('fibel-kapitel-11_kumite.json');
    expect(exportFileName([c, { ...c, number: 3 }])).toBe('fibel-kapitel-11-3.json');
  });
});

describe('normalizeFibelData', () => {
  const data = {
    title: 'Fibel',
    kanji: '',
    subtitle: '',
    kata: {},
    chapters: [
      { id: 'kapitel-1', number: 1, title: 'Eins', kanji: '', entries: [{ id: 'kiba-dachi', kind: 'entry', title: 'Kiba', html: '<p>a</p>' }] },
      // von Hand eingefügt: ohne Kapitel-ID, ohne Nummer, Einträge ohne ID
      { title: 'Hüfte, Hüfte, Hüfte', kanji: '腰', entries: [
        { kind: 'box', title: 'Teil 1 · Hüfteinsatz', html: '<p>x</p>' },
        { title: 'Teil 2 · Gamaku', html: '<p>Gamaku <strong>Rumpf</strong></p>' },
        { title: 'Kiba-Dachi', html: '<p>doppelt</p>' },
      ] },
    ],
  } as unknown as import('../models/fibel.model').FibelData;

  it('ergänzt Kapitel-ID und fortlaufende Nummer', () => {
    const c = normalizeFibelData(data).chapters[1];
    expect(c.number).toBe(2);
    expect(c.id).toBe('kapitel-2');
  });

  it('vergibt eindeutige Eintrags-IDs (Sprungmarken) und Suchtext', () => {
    const e = normalizeFibelData(data).chapters[1].entries;
    expect(e.map((x) => x.id)).toEqual(['teil-1-hufteinsatz', 'teil-2-gamaku', 'kapitel-2-kiba-dachi']);
    expect(e[1].text).toBe('Gamaku Rumpf');
    expect(e[1].kind).toBe('entry');
  });

  it('lässt vorhandene IDs unverändert und respektiert reservierte IDs', () => {
    const n = normalizeFibelData(data, ['teil-2-gamaku']);
    expect(n.chapters[0].entries[0].id).toBe('kiba-dachi');
    expect(n.chapters[1].entries[1].id).toBe('kapitel-2-teil-2-gamaku');
  });
});
