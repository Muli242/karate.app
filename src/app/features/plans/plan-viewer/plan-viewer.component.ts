import { ChangeDetectionStrategy, Component, computed, effect, inject, input } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { Capacitor } from '@capacitor/core';
import { RouterLink } from '@angular/router';
import { PlanBlock } from '../../../core/models/training-plan.model';
import { PlanStoreService } from '../../../core/services/plan-store.service';
import { downloadJson, safeFileName } from '../../../core/utils/file.utils';
import { explanationsOf, exportPlan, letter } from '../../../core/utils/plan.utils';
import { IconComponent } from '../../../shared/icon/icon.component';
import { PlanHelpDialogComponent } from '../shared/plan-help-dialog.component';

/** Anzeige eines Trainingsplans – Nachfolger von TrainingsplanLoader.html */
@Component({
  selector: 'app-plan-viewer',
  standalone: true,
  imports: [RouterLink, PlanHelpDialogComponent, IconComponent],
  templateUrl: './plan-viewer.component.html',
  styleUrl: './plan-viewer.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'route-host' },
})
export class PlanViewerComponent {
  /** In der APK gibt es keinen Druckdialog (Android-WebView) – dort wird „Drucken“ ausgeblendet */
  protected readonly native = Capacitor.isNativePlatform();
  protected readonly store = inject(PlanStoreService);
  private readonly title = inject(Title);

  /** Routen-Parameter :key (über withComponentInputBinding) */
  readonly key = input.required<string>();

  protected readonly entry = computed(() => this.store.get(this.key()));
  protected readonly explanationsOf = explanationsOf;
  protected readonly letter = letter;

  constructor() {
    // Browser-Tab-Titel wie im Loader: pageTitle, sonst title
    effect(() => {
      const p = this.entry()?.plan;
      if (p) this.title.setTitle(`${p.meta.pageTitle || p.meta.title} · Karate-Do`);
    });
  }

  protected isOpen(block: PlanBlock): boolean {
    return this.store.isBlockOpen(this.key(), block);
  }

  protected toggleBlock(block: PlanBlock): void {
    this.store.setBlocksOpen(this.key(), [block.id], !this.isOpen(block));
  }

  protected setAll(open: boolean): void {
    const p = this.entry()?.plan;
    if (p) this.store.setBlocksOpen(this.key(), p.blocks.map((b) => b.id), open);
  }

  protected isStepOpen(stepId: string): boolean {
    return this.store.isStepOpen(this.key(), stepId);
  }

  protected setStepOpen(stepId: string, open: boolean, focusTarget?: HTMLElement): void {
    this.store.setStepOpen(this.key(), stepId, open);
    // Fokus nach dem Umschalten auf das jeweils sichtbare Bedienelement setzen (Tastaturbedienung)
    if (focusTarget) setTimeout(() => focusTarget.focus());
  }

  protected export(): void {
    const e = this.entry();
    if (e) void downloadJson(`${safeFileName(e.plan.meta.planId || e.plan.meta.title)}.json`, exportPlan(e.plan));
  }

  protected print(): void {
    window.print();
  }
}
