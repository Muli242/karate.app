import { buildMonthPlanExport, fillRandom, monthsOfYear, parseMonthPlanImport, prevMonth } from './month-plan.utils';

const KNOWN = [
  { id: 'heian-shodan', name: 'Heian Shodan' },
  { id: 'jion', name: 'Jion' },
  { id: 'empi', name: 'Empi' },
];

describe('month-plan.utils', () => {
  it('Export und Import ergeben wieder denselben Plan', () => {
    const plan = { '2027-01': 'heian-shodan', '2027-02': 'jion' };
    const file = buildMonthPlanExport(plan, (id) => KNOWN.find((k) => k.id === id)?.name);
    expect(file.months.map((m) => m.month)).toEqual(['2027-01', '2027-02']);
    const res = parseMonthPlanImport(JSON.stringify(file), KNOWN);
    expect(res.errors).toEqual([]);
    expect(res.months).toEqual(plan);
  });

  it('akzeptiert einfaches Objekt und Kata-Namen statt IDs', () => {
    const res = parseMonthPlanImport(JSON.stringify({ '2027-03': 'Heian Shodan', '2027-04': 'empi' }), KNOWN);
    expect(res.months).toEqual({ '2027-03': 'heian-shodan', '2027-04': 'empi' });
  });

  it('überspringt unbekannte Kata und ungültige Monate mit Hinweis', () => {
    const res = parseMonthPlanImport(JSON.stringify([{ month: '2027-13', kata: 'jion' }, { month: '2027-05', kata: 'xyz' }, { month: '2027-06', kata: 'jion' }]), KNOWN);
    expect(res.months).toEqual({ '2027-06': 'jion' });
    expect(res.warnings.length).toBe(2);
  });

  it('meldet Fehler bei ungültigem JSON und ohne gültige Einträge', () => {
    expect(parseMonthPlanImport('{', KNOWN).errors.length).toBe(1);
    expect(parseMonthPlanImport('[]', KNOWN).errors.length).toBe(1);
  });

  it('füllt nur leere Monate ab dem Startmonat, ohne direkte Wiederholung', () => {
    const months = monthsOfYear(2027);
    const out = fillRandom({ '2027-01': 'jion', '2027-05': 'empi' }, months, '2027-03', ['jion', 'empi', 'heian-shodan'], () => 0);
    expect(out['2027-01']).toBe('jion');
    expect(out['2027-02']).toBeUndefined();
    expect(out['2027-05']).toBe('empi');
    for (const m of months.slice(2)) expect(out[m]).not.toBe(out[prevMonth(m)]);
  });

  it('prevMonth springt über den Jahreswechsel', () => {
    expect(prevMonth('2027-01')).toBe('2026-12');
    expect(prevMonth('2027-10')).toBe('2027-09');
  });
});
