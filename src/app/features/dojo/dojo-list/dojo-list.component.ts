import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { StoredDojoPlan } from '../../../core/models/dojo-plan.model';
import { BackNavigationService } from '../../../core/native/back-navigation.service';
import { DojoPlanStoreService } from '../../../core/services/dojo-plan-store.service';
import { Folder } from '../../../core/services/folder-store';
import { exportDojoPlan, formatMinutes, parseDojoPlan, planKeyOfDojo, totalMinutes } from '../../../core/utils/dojo-plan.utils';
import { buildDojoHtml } from '../../../core/utils/dojo-html.utils';
import { downloadJson, downloadText, readTextFile, safeFileName } from '../../../core/utils/file.utils';
import { DragListDirective, DragReorder } from '../../../shared/drag-list/drag-list.directive';
import { KebabComponent, KebabItem, fromKebab } from '../../../shared/kebab/kebab.component';
import { PlanNoticesComponent } from '../../plans/shared/plan-notices.component';

const MONTHS = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
const OPEN_KEY = 'kdt.dojoFoldersOpen';

/** Übersicht „Trainingspläne“ – Ordner, Ziehen, Menü ⋮ und Floating-Menü wie in „Formen & Anwendung“ */
@Component({
  selector: 'app-dojo-list',
  standalone: true,
  imports: [RouterLink, NgTemplateOutlet, PlanNoticesComponent, KebabComponent, DragListDirective],
  templateUrl: './dojo-list.component.html',
  styleUrl: './dojo-list.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'route-host' },
})
export class DojoListComponent {
  private readonly router = inject(Router);
  protected readonly store = inject(DojoPlanStoreService);

  protected readonly errors = signal<string[]>([]);
  protected readonly warnings = signal<string[]>([]);
  protected readonly info = signal<string | null>(null);
  protected readonly fabOpen = signal(false);
  protected readonly moving = signal<StoredDojoPlan | null>(null);
  private readonly openFolders = signal<ReadonlySet<string>>(readOpen());

  protected readonly rootPlans = computed(() => this.store.plans().filter((p) => !this.store.folderOf(p)));
  protected inFolder(id: string): StoredDojoPlan[] {
    return this.store.plans().filter((p) => this.store.folderOf(p) === id);
  }

  constructor() {
    const unregister = inject(BackNavigationService).register(() => {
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

  protected day(iso: string): string {
    return iso.slice(8, 10);
  }

  protected mon(iso: string): string {
    return `${MONTHS[Number(iso.slice(5, 7)) - 1] ?? ''} ${iso.slice(2, 4)}`;
  }

  protected meta(p: StoredDojoPlan): string {
    const sections = p.plan.blocks.filter((b) => b.type === 'section').length;
    const min = totalMinutes(p.plan);
    return [`${sections} ${sections === 1 ? 'Abschnitt' : 'Abschnitte'}`, min ? formatMinutes(min) : '', p.key === this.store.next()?.key ? 'nächstes Training' : '']
      .filter(Boolean)
      .join(' · ');
  }

  /** HTML-Export auch direkt aus der Liste (Verweise als Klartext-Kennung, Farben des gewählten Designs) */
  protected exportHtml(p: StoredDojoPlan): void {
    const css = getComputedStyle(document.documentElement);
    const v = (name: string, fb: string) => css.getPropertyValue(name).trim() || fb;
    const html = buildDojoHtml(p.plan, {
      colors: { accent: v('--accent-strong', '#dc2626'), onAccent: v('--on-accent', '#ffffff'), info: v('--info', '#0284c7'), warn: v('--warn', '#e0a100') },
    });
    void downloadText(`${safeFileName(p.plan.title, 'trainingsplan')}${p.plan.date ? '-' + p.plan.date : ''}.html`, html, 'text/html');
  }

  // ---------- Import ----------

  protected onFileInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    void this.importFiles(Array.from(input.files ?? [])).finally(() => (input.value = ''));
  }

  private async importFiles(files: File[]): Promise<void> {
    const errors: string[] = [];
    const warnings: string[] = [];
    const done: string[] = [];
    let last: string | null = null;
    for (const f of files) {
      const prefix = files.length > 1 ? `${f.name}: ` : '';
      try {
        const text = await readTextFile(f);
        const key = this.peekKey(text);
        if (key && this.store.get(key) && !confirm(`„${this.store.get(key)!.plan.title}“ ist schon vorhanden. Durch die Datei ersetzen?`)) continue;
        const r = this.store.importText(text);
        errors.push(...r.errors.map((e) => prefix + e));
        warnings.push(...r.warnings.map((w) => prefix + w));
        if (r.key) {
          last = r.key;
          done.push(`„${this.store.get(r.key)?.plan.title}“${r.replaced ? ' (ersetzt)' : ''}`);
        }
      } catch (e) {
        errors.push(prefix + (e as Error).message);
      }
    }
    this.errors.set(errors);
    this.warnings.set(warnings);
    this.info.set(done.length ? `Importiert: ${done.join(', ')}` : null);
    if (files.length === 1 && last && !errors.length && !warnings.length) void this.router.navigate(['/trainingsplaene', last]);
  }

  /** Schlüssel eines Plans in der Datei – für die Rückfrage vor dem Überschreiben */
  private peekKey(text: string): string | null {
    const plan = parseDojoPlan(text).plan;
    return plan ? planKeyOfDojo(plan) : null;
  }

  protected sortByDate(): void {
    if (confirm('Pläne nach Datum sortieren (ohne Datum ans Ende)? Die bisherige Reihenfolge geht dabei verloren.')) this.store.sortByDate();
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

  protected moveTo(p: StoredDojoPlan, folderId?: string): void {
    this.store.setFolder(p.key, folderId);
    this.moving.set(null);
    if (folderId && !this.isOpen(folderId)) this.toggle(folderId);
  }

  protected moveToNew(p: StoredDojoPlan): void {
    const id = this.newFolder();
    if (id) this.moveTo(p, id);
  }

  // ---------- Pläne ----------

  protected onPlans(folderId: string, r: DragReorder): void {
    const list = folderId ? this.inFolder(folderId) : this.rootPlans();
    if (list[r.from] && list[r.to]) this.store.moveTo(list[r.from].key, list[r.to].key);
  }

  protected planMenu(p: StoredDojoPlan): KebabItem[] {
    const sibs = this.store.plans().filter((x) => this.store.folderOf(x) === this.store.folderOf(p));
    const i = sibs.findIndex((x) => x.key === p.key);
    const items: KebabItem[] = [
      { label: 'Bearbeiten', run: () => void this.router.navigate(['/trainingsplaene', p.key, 'bearbeiten']) },
      {
        label: 'Duplizieren',
        run: () => {
          const k = this.store.duplicate(p.key);
          if (k) void this.router.navigate(['/trainingsplaene', k, 'bearbeiten']);
        },
      },
      { label: 'Als HTML-Seite exportieren', run: () => this.exportHtml(p) },
      { label: 'Exportieren (JSON)', run: () => void downloadJson(`${safeFileName(p.plan.planId || p.plan.title, 'trainingsplan')}.json`, exportDojoPlan(p.plan)) },
      { label: 'In Ordner verschieben …', run: () => this.moving.set(p) },
    ];
    if (i > 0) items.push({ label: 'Nach oben', run: () => this.store.moveTo(p.key, sibs[i - 1].key) });
    if (i < sibs.length - 1) items.push({ label: 'Nach unten', run: () => this.store.moveTo(p.key, sibs[i + 1].key) });
    items.push({
      label: 'Löschen',
      danger: true,
      run: () => {
        if (confirm(`Trainingsplan „${p.plan.title}“ löschen?\n\nTipp: Vorher exportieren, falls du ihn noch brauchst.`)) {
          this.store.remove(p.key);
          this.info.set(`„${p.plan.title}“ wurde gelöscht.`);
        }
      },
    });
    return items;
  }
}

function readOpen(): ReadonlySet<string> {
  try {
    const v = JSON.parse(localStorage.getItem(OPEN_KEY) ?? '[]');
    return new Set(Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []);
  } catch {
    return new Set();
  }
}
