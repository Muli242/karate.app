import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { StoredPlan } from '../../../core/models/training-plan.model';
import { PlanStoreService } from '../../../core/services/plan-store.service';
import { downloadJson, readTextFile, safeFileName } from '../../../core/utils/file.utils';
import { countSteps, exportPlan } from '../../../core/utils/plan.utils';
import { IconComponent } from '../../../shared/icon/icon.component';
import { PlanHelpDialogComponent } from '../shared/plan-help-dialog.component';
import { PlanNoticesComponent } from '../shared/plan-notices.component';

/** Eintrag in public/data/plans/index.json (mit der App ausgelieferte Pläne) */
interface BundledPlan {
  file: string;
  title: string;
  description?: string;
}

const isBundledList = (v: unknown): v is BundledPlan[] =>
  Array.isArray(v) && v.every((x) => !!x && typeof x.file === 'string' && typeof x.title === 'string');

@Component({
  selector: 'app-plan-list',
  standalone: true,
  imports: [RouterLink, PlanNoticesComponent, PlanHelpDialogComponent, IconComponent],
  templateUrl: './plan-list.component.html',
  styleUrl: './plan-list.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'route-host' },
})
export class PlanListComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  protected readonly store = inject(PlanStoreService);

  protected readonly errors = signal<string[]>([]);
  protected readonly warnings = signal<string[]>([]);
  protected readonly info = signal<string | null>(null);
  protected readonly dragOver = signal(false);
  protected readonly bundled = signal<BundledPlan[]>([]);

  protected readonly countSteps = countSteps;

  async ngOnInit(): Promise<void> {
    try {
      const list = await firstValueFrom(this.http.get<unknown>('data/plans/index.json'));
      if (isBundledList(list)) this.bundled.set(list);
    } catch {
      /* keine mitgelieferten Pläne */
    }
  }

  protected async onFiles(files: FileList | null | undefined): Promise<void> {
    const list = Array.from(files ?? []).filter((f) => /\.json$/i.test(f.name) || f.type === 'application/json');
    if (!list.length) {
      this.showResult([files?.length ? 'Bitte eine .json-Datei wählen.' : 'Keine Datei ausgewählt.'], [], null);
      return;
    }
    const errors: string[] = [];
    const warnings: string[] = [];
    const imported: string[] = [];
    let lastKey: string | null = null;
    for (const file of list) {
      try {
        const res = this.store.importText(await readTextFile(file), file.name);
        const prefix = list.length > 1 ? `${file.name}: ` : '';
        errors.push(...res.errors.map((e) => prefix + e));
        warnings.push(...res.warnings.map((w) => prefix + w));
        if (res.key) {
          lastKey = res.key;
          imported.push(`„${this.store.get(res.key)?.plan.meta.title}“${res.replaced ? ' (ersetzt)' : ''}`);
        }
      } catch (e) {
        errors.push(`${file.name}: ${(e as Error).message}`);
      }
    }
    this.showResult(errors, warnings, imported.length ? `Importiert: ${imported.join(', ')}` : null);
    // Einzelne fehlerfreie Datei ohne Hinweise direkt öffnen
    if (list.length === 1 && lastKey && !errors.length && !warnings.length) {
      void this.router.navigate(['/plaene', lastKey]);
    }
  }

  protected onFileInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    void this.onFiles(input.files).finally(() => (input.value = ''));
  }

  protected onDrop(event: DragEvent): void {
    event.preventDefault();
    this.dragOver.set(false);
    void this.onFiles(event.dataTransfer?.files);
  }

  protected onDragOver(event: DragEvent): void {
    event.preventDefault();
    this.dragOver.set(true);
  }

  protected async addBundled(b: BundledPlan): Promise<void> {
    try {
      const text = await firstValueFrom<string>(this.http.get(`data/plans/${b.file}`, { responseType: 'text' }));
      const res = this.store.importText(text, b.file);
      this.showResult(res.errors, res.warnings, res.key ? `„${b.title}“ wurde hinzugefügt.` : null);
    } catch {
      this.showResult([`„${b.file}“ konnte nicht geladen werden.`], [], null);
    }
  }

  protected export(p: StoredPlan): void {
    void downloadJson(`${safeFileName(p.plan.meta.planId || p.plan.meta.title)}.json`, exportPlan(p.plan));
  }

  protected remove(p: StoredPlan): void {
    if (confirm(`Plan „${p.plan.meta.title}“ aus der App löschen?\n\nTipp: Vorher exportieren, falls du ihn noch brauchst.`)) {
      this.store.remove(p.key);
      this.showResult([], [], `„${p.plan.meta.title}“ wurde gelöscht.`);
    }
  }

  private showResult(errors: string[], warnings: string[], info: string | null): void {
    this.errors.set(errors);
    this.warnings.set(warnings);
    this.info.set(info);
  }
}
