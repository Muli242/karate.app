import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, inject, viewChild } from '@angular/core';
import { BackNavigationService } from '../../../core/native/back-navigation.service';

/** Hilfe & Legende (aus TrainingsplanLoader.html übernommen) */
@Component({
  selector: 'app-plan-help-dialog',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog #dlg class="help" aria-labelledby="plan-help-title" (click)="onBackdrop($event)" (close)="onClose()">
      <div class="inner">
        <h2 id="plan-help-title">Hilfe &amp; Legende</h2>

        <h3>Bedienung</h3>
        <ul>
          <li>Auf einen <strong>Block</strong> (z. B. „sieben“) tippen: ein- oder ausklappen. Der Zustand wird gemerkt.</li>
          <li><strong>ℹ️ Anwendung</strong> unter einer Technik zeigt Erklärung, Tori und Uke. <strong>✖ Schließen</strong> unten rechts blendet sie wieder aus. Mehrere Erklärungen sind mit a), b), c) … nummeriert und werden gemeinsam geschlossen.</li>
          <li>Die Symbole <strong>Pfeile auseinander / zueinander</strong> klappen alle Blöcke auf einmal aus bzw. ein.</li>
          <li><strong>Bearbeiten</strong> (Stift) öffnet den Plan im Editor, <strong>Export</strong> (Pfeil in Ablage) lädt ihn als JSON-Datei herunter.</li>
          <li>Pläne werden in der App gespeichert und funktionieren auch offline. Beim Drucken werden alle Blöcke und Erklärungen geöffnet ausgegeben.</li>
        </ul>

        <h3>Legende der Symbole</h3>
        <dl class="legend">
          <dt><span class="num">1</span></dt><dd>Reihenfolge der Technik im Block.</dd>
          <dt lang="ja">七 九</dt><dd>Kanji neben dem Blocktitel.</dd>
          <dt>▲ / ▼</dt><dd>Block ist offen (▲) oder geschlossen (▼).</dd>
          <dt class="blue">Blauer Text</dt><dd>Hinweis zur Ausführung der Technik.</dd>
          <dt>✅</dt><dd>Merkpunkt, z. B. Hüfte oder Beinstellung.</dd>
          <dt>↺</dt><dd>Drehung: Hüft- oder Körperrotation gehört zur Technik.</dd>
          <dt>ℹ️ / ✖</dt><dd>Anwendung anzeigen / schließen.</dd>
          <dt>→</dt><dd>Abfolge: erst die Stellung oder Technik davor, dann die danach.</dd>
        </dl>

        <h3>Begriffe</h3>
        <dl class="legend">
          <dt>Tori</dt><dd>Ausführender der Technik (verteidigt).</dd>
          <dt>Uke</dt><dd>Partner, der angreift.</dd>
          <dt>Shomen</dt><dd>Hüfte frontal zum Gegner.</dd>
          <dt>Hanmi</dt><dd>Hüfte halb zur Seite gedreht.</dd>
        </dl>

        <form method="dialog" class="actions">
          <button class="btn btn-primary btn-sm">Schließen</button>
        </form>
      </div>
    </dialog>
  `,
  styles: `
    .help {
      width: min(92vw, 560px);
      max-height: 85dvh;
      margin: auto;
      padding: 0;
      overflow: auto;
      border: 1px solid var(--border);
      border-radius: var(--radius-lg);
      background: var(--bg-elevated);
      color: var(--text);
    }
    .help::backdrop { background: rgb(var(--shade) / calc(0.6 * var(--shade-k))); backdrop-filter: blur(4px); }
    .inner { padding: 1.25rem; }
    h2 { margin: 0 0 0.25rem; color: var(--accent-text); font-size: 1.15rem; }
    h3 { margin: 1rem 0 0.4rem; font-size: 0.95rem; }
    ul { margin: 0; padding-left: 1.1rem; color: var(--text-muted); font-size: 0.88rem; }
    li + li { margin-top: 0.3rem; }
    .legend { display: grid; grid-template-columns: auto 1fr; gap: 0.4rem 0.75rem; align-items: center; margin: 0; font-size: 0.88rem; color: var(--text-muted); }
    dt { font-weight: 700; color: var(--text); white-space: nowrap; }
    dd { margin: 0; }
    .blue { color: var(--info); }
    .num { display: inline-flex; align-items: center; justify-content: center; width: 22px; height: 22px; border-radius: 50%; background: var(--accent-strong); color: var(--on-accent); font-size: 0.75rem; }
    .actions { display: flex; justify-content: flex-end; margin-top: 1rem; }
  `,
})
export class PlanHelpDialogComponent {
  private readonly dlg = viewChild.required<ElementRef<HTMLDialogElement>>('dlg');

  private readonly back = inject(BackNavigationService);
  private unregister: (() => void) | null = null;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.unregister?.());
  }

  open(): void {
    this.dlg().nativeElement.showModal();
    // Android-Zurück schließt den Dialog statt die Seite zu verlassen
    this.unregister?.();
    this.unregister = this.back.register(() => {
      const d = this.dlg().nativeElement;
      if (!d.open) return false;
      d.close();
      return true;
    });
  }

  protected onClose(): void {
    this.unregister?.();
    this.unregister = null;
  }

  protected onBackdrop(e: MouseEvent): void {
    if (e.target === e.currentTarget) this.dlg().nativeElement.close();
  }
}
