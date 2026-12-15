import { HttpClient } from '@angular/common/http';
import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, effect, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { StoredPlan } from '../../../core/models/training-plan.model';
import { BackNavigationService } from '../../../core/native/back-navigation.service';
import { Folder } from '../../../core/services/folder-store';
import { PlanStoreService } from '../../../core/services/plan-store.service';
import { downloadJson, readTextFile, safeFileName } from '../../../core/utils/file.utils';
import { countSteps, exportPlan } from '../../../core/utils/plan.utils';
import { DragListDirective, DragReorder } from '../../../shared/drag-list/drag-list.directive';
import { KebabComponent, KebabItem, fromKebab } from '../../../shared/kebab/kebab.component';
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
  imports: [RouterLink, NgTemplateOutlet, PlanNoticesComponent, PlanHelpDialogComponent, KebabComponent, DragListDirective],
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
  protected readonly bundled = signal<BundledPlan[]>([]);

  protected readonly countSteps = countSteps;

  /** Floating-Menü offen? */
  protected readonly fabOpen = signal(false);
  /** Plan, für den gerade „In Ordner verschieben“ gewählt wurde */
  protected readonly moving = signal<StoredPlan | null>(null);
  private readonly openFolders = signal<ReadonlySet<string>>(readOpen());

  protected readonly rootPlans = computed(() => this.store.plans().filter((p) => !this.store.folderOf(p)));
  protected inFolder(id: string): StoredPlan[] {
    return this.store.plans().filter((p) => this.store.folderOf(p) === id);
  }

  constructor() {
    // Android-Zurück schließt zuerst Floating-Menü bzw. Verschieben-Dialog
    const back = inject(BackNavigationService);
    const unregister = back.register(() => {
      if (this.moving()) return this.moving.set(null), true;
      if (this.fabOpen()) return this.fabOpen.set(false), true;
      return false;
    });
    inject(DestroyRef).onDestroy(unregister);
    effect(() => {
      try {
        localStorage.setItem(OPEN_KEY, JSON.stringify([...this.openFolders()]));
      } catch {
        /* ignorieren */
      }
    });
  }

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
      void this.router.navigate(['/formen', lastKey]);
    }
  }

  protected onFileInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    void this.onFiles(input.files).finally(() => (input.value = ''));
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

  // ---------- Ordner ----------

  protected isOpen(id: string): boolean {
    return this.openFolders().has(id);
  }

  protected toggle(id: string): void {
    const n = new Set(this.openFolders());
    if (n.has(id)) n.delete(id);
    else n.add(id);
    this.openFolders.set(n);
  }

  protected headClick(id: string, e: Event): void {
    if (!fromKebab(e) && !(e.target as HTMLElement).closest('.drag-handle')) this.toggle(id);
  }

  protected newFolder(): string | undefined {
    const name = prompt('Name des neuen Ordners:')?.trim();
    if (!name) return undefined;
    const f = this.store.addFolder(name);
    if (!this.isOpen(f.id)) this.toggle(f.id);
    return f.id;
  }

  protected folderMenu(f: Folder): KebabItem[] {
    return [
      { label: this.isOpen(f.id) ? 'Zuklappen' : 'Aufklappen', run: () => this.toggle(f.id) },
      {
        label: 'Umbenennen',
        run: () => {
          const n = prompt('Neuer Name des Ordners:', f.name)?.trim();
          if (n) this.store.renameFolder(f.id, n);
        },
      },
      {
        label: 'Löschen',
        danger: true,
        run: () => {
          const n = this.inFolder(f.id).length;
          if (confirm(`Ordner „${f.name}“ löschen?${n ? ` Die ${n} Pläne darin bleiben erhalten und landen auf oberster Ebene.` : ''}`)) {
            this.store.removeFolder(f.id);
          }
        },
      },
    ];
  }

  protected moveTo(p: StoredPlan, folderId?: string): void {
    this.store.setFolder(p.key, folderId);
    this.moving.set(null);
    if (folderId && !this.isOpen(folderId)) this.toggle(folderId);
  }

  protected moveToNew(p: StoredPlan): void {
    const id = this.newFolder();
    if (id) this.moveTo(p, id);
  }

  // ---------- Pläne ----------

  /** Ziehen innerhalb einer Liste (Ordner bzw. oberste Ebene) */
  protected onPlans(folderId: string, r: DragReorder): void {
    const list = folderId ? this.inFolder(folderId) : this.rootPlans();
    if (list[r.from] && list[r.to]) this.store.moveTo(list[r.from].key, list[r.to].key);
  }

  protected planMenu(p: StoredPlan): KebabItem[] {
    const sibs = this.store.plans().filter((x) => this.store.folderOf(x) === this.store.folderOf(p));
    const i = sibs.findIndex((x) => x.key === p.key);
    const items: KebabItem[] = [
      { label: 'Bearbeiten', run: () => void this.router.navigate(['/formen', p.key, 'bearbeiten']) },
      { label: 'Exportieren', run: () => this.export(p) },
      { label: 'In Ordner verschieben …', run: () => this.moving.set(p) },
    ];
    if (i > 0) items.push({ label: 'Nach oben', run: () => this.store.moveTo(p.key, sibs[i - 1].key) });
    if (i < sibs.length - 1) items.push({ label: 'Nach unten', run: () => this.store.moveTo(p.key, sibs[i + 1].key) });
    items.push({ label: 'Löschen', danger: true, run: () => this.remove(p) });
    return items;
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

const OPEN_KEY = 'kdt.planFoldersOpen';

function readOpen(): ReadonlySet<string> {
  try {
    const v = JSON.parse(localStorage.getItem(OPEN_KEY) ?? '[]');
    return new Set(Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []);
  } catch {
    return new Set();
  }
}
