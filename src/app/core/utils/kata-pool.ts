/**
 * Zufallsauswahl "ohne Zurücklegen": Jede aktive Kata kommt einmal dran, bevor sich eine wiederholt.
 * Beim Neubefüllen wird die zuletzt gezeigte Kata nicht direkt erneut gezogen.
 */
export class KataPool {
  private ids: string[] = [];
  private remaining: string[] = [];
  private last: string | null = null;

  constructor(private readonly random: () => number = Math.random) {}

  setIds(ids: readonly string[]): void {
    this.ids = [...ids];
    this.remaining = [...ids];
  }

  /** Manuell gewählte Kata zählt als gezeigt. */
  markShown(id: string): void {
    this.remaining = this.remaining.filter((x) => x !== id);
    this.last = id;
  }

  next(): string | null {
    if (this.ids.length === 0) return null;
    if (this.remaining.length === 0) this.remaining = [...this.ids];
    const candidates =
      this.remaining.length > 1 && this.last !== null
        ? this.remaining.filter((x) => x !== this.last)
        : this.remaining;
    const pick = candidates[Math.min(candidates.length - 1, Math.floor(this.random() * candidates.length))];
    this.markShown(pick);
    return pick;
  }

  get remainingCount(): number {
    return this.remaining.length;
  }
}
