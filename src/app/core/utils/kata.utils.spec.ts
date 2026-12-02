import { KataRecord } from '../models/kata.model';
import { formatDuration, isKataRecord, slugify, toKata } from './kata.utils';
import { monthKey, monthLabel } from './month.utils';

describe('kata.utils', () => {
  const rec: KataRecord = {
    id: 'heian-shodan',
    name: 'Heian Shodan',
    kanji: '平安初段',
    meaning: 'Friedvoller Geist, Stufe 1',
    durationSec: 25,
    movements: 21,
    embusen: 'ko',
    info: 'Test',
    urlDKV: 'https://www.youtube.com/watch?v=fMJmGAxlIi0',
  };

  it('slugify', () => {
    expect(slugify('Heian Shodan')).toBe('heian-shodan');
    expect(slugify('Gojushiho Dai')).toBe('gojushiho-dai');
  });

  it('formatDuration', () => {
    expect(formatDuration(25)).toBe('25 s');
    expect(formatDuration(90)).toBe('1:30 min');
    expect(formatDuration(0)).toBe('–');
  });

  it('baut Links mit Fallback-Suche', () => {
    const k = toKata(rec);
    expect(k.links.length).toBe(4);
    expect(k.links[0].isSearch).toBeFalse();
    expect(k.links[1].url).toContain('@japankarateassociation2049/search?query=Heian%20Shodan');
    expect(k.links[3].url).toBe('pdf/Heian_Shodan.pdf');
  });

  it('erkennt ungültige Datensätze', () => {
    expect(isKataRecord(rec)).toBeTrue();
    expect(isKataRecord({ ...rec, embusen: 'xyz' })).toBeFalse();
    expect(isKataRecord(null)).toBeFalse();
  });

  it('monthKey / monthLabel', () => {
    expect(monthKey(new Date(2026, 11, 2))).toBe('2026-12');
    expect(monthLabel('2026-12')).toBe('Dezember 2026');
  });
});
