import { KataPool } from './kata-pool';

describe('KataPool', () => {
  const ids = ['a', 'b', 'c', 'd', 'e'];

  it('zeigt jede Kata genau einmal pro Durchgang', () => {
    const pool = new KataPool();
    pool.setIds(ids);
    const drawn = ids.map(() => pool.next());
    expect([...drawn].sort()).toEqual([...ids]);
  });

  it('wiederholt beim Neubefüllen nicht direkt die letzte Kata', () => {
    for (let run = 0; run < 200; run++) {
      const pool = new KataPool();
      pool.setIds(ids);
      let last: string | null = null;
      for (let i = 0; i < 25; i++) {
        const next = pool.next();
        expect(next).not.toBe(last);
        last = next;
      }
    }
  });

  it('liefert bei einer einzigen Kata immer diese', () => {
    const pool = new KataPool();
    pool.setIds(['x']);
    expect(pool.next()).toBe('x');
    expect(pool.next()).toBe('x');
  });

  it('liefert null ohne Katas', () => {
    expect(new KataPool().next()).toBeNull();
  });

  it('zählt manuell gewählte Katas als gezeigt', () => {
    const pool = new KataPool(() => 0);
    pool.setIds(['a', 'b']);
    pool.markShown('a');
    expect(pool.next()).toBe('b');
  });

  it('bleibt bei random() = 0.9999 im gültigen Bereich', () => {
    const pool = new KataPool(() => 0.9999999);
    pool.setIds(ids);
    expect(ids).toContain(pool.next() as string);
  });
});
