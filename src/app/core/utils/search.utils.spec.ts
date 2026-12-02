import { matchesAll, normalize, snippet, tokenize } from './search.utils';

describe('search.utils', () => {
  it('normalisiert Makrons, Umlaute-Varianten und Bindestriche', () => {
    expect(normalize('Ōyō Bunkai')).toBe('oyo bunkai');
    expect(normalize('Kiba-Dachi')).toBe('kiba dachi');
    expect(normalize('Fußarbeit')).toBe('fussarbeit');
  });

  it('verlangt alle Suchbegriffe (UND)', () => {
    const hay = normalize('Zenkutsu-Dachi Vorwärtsstellung 60% vorne');
    expect(matchesAll(hay, tokenize('zenkutsu vorne'))).toBeTrue();
    expect(matchesAll(hay, tokenize('zenkutsu kiba'))).toBeFalse();
  });

  it('findet Kanji', () => {
    expect(matchesAll(normalize('Bunkai 分解'), tokenize('分解'))).toBeTrue();
  });

  it('kürzt den Ausschnitt um den Treffer', () => {
    const text = 'a '.repeat(200) + 'Hikite zieht zurück ' + 'b '.repeat(200);
    const s = snippet(text, tokenize('hikite'));
    expect(s.includes('Hikite')).toBeTrue();
    expect(s.length < 220).toBeTrue();
  });
});
