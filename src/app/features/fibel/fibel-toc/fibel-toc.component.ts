import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FibelChapter, KATA_OVERVIEW_ID, kataEntryId } from '../../../core/models/fibel.model';
import { FibelService } from '../../../core/services/fibel.service';
import { KataDataService } from '../../../core/services/kata-data.service';
import { readTextFile } from '../../../core/utils/file.utils';
import { IconComponent } from '../../../shared/icon/icon.component';
import { PlanNoticesComponent } from '../../plans/shared/plan-notices.component';
import { ImageViewerService } from '../../../shared/image-viewer/image-viewer.service';

/** Karate-Fibel: Deckblatt, Suche und Inhaltsverzeichnis */
@Component({
  selector: 'app-fibel-toc',
  standalone: true,
  imports: [RouterLink, IconComponent, PlanNoticesComponent],
  templateUrl: './fibel-toc.component.html',
  styleUrl: './fibel-toc.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'route-host' },
})
export class FibelTocComponent implements OnInit {
  protected readonly fibel = inject(FibelService);
  protected readonly katas = inject(KataDataService);

  protected readonly query = this.fibel.query;
  protected readonly expanded = signal<ReadonlySet<string>>(new Set());
  protected readonly coverFailed = signal(false);
  protected readonly viewer = inject(ImageViewerService);

  protected readonly hits = computed(() => (this.query().trim().length >= 2 ? this.fibel.search(this.query()) : []));
  protected readonly searching = computed(() => this.query().trim().length >= 2);

  // Import / Export
  protected readonly selecting = signal(false);
  protected readonly selected = signal<ReadonlySet<string>>(new Set());
  protected readonly errors = signal<string[]>([]);
  protected readonly warnings = signal<string[]>([]);
  protected readonly info = signal<string | null>(null);

  protected readonly KATA_OVERVIEW_ID = KATA_OVERVIEW_ID;
  protected readonly kataEntryId = kataEntryId;

  ngOnInit(): void {
    void this.fibel.load();
  }

  protected onQuery(e: Event): void {
    this.query.set((e.target as HTMLInputElement).value);
  }

  protected clear(input: HTMLInputElement): void {
    this.query.set('');
    input.value = '';
    input.focus();
  }

  protected toggle(chapterId: string): void {
    const next = new Set(this.expanded());
    if (next.has(chapterId)) next.delete(chapterId);
    else next.add(chapterId);
    this.expanded.set(next);
  }

  protected reload(): void {
    void this.fibel.load();
  }

  // ---------- Import ----------

  protected async onImport(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);
    input.value = '';
    if (!files.length) return;
    const errors: string[] = [];
    const warnings: string[] = [];
    const added: string[] = [];
    for (const file of files) {
      try {
        const r = this.fibel.importText(await readTextFile(file), file.name);
        errors.push(...r.errors);
        warnings.push(...r.warnings);
        added.push(...r.added.map((a) => `${a.number}. ${a.title}`));
      } catch (e) {
        errors.push(`${file.name}: ${(e as Error).message}`);
      }
    }
    this.notify(errors, warnings, added.length ? `Angehängt: ${added.join(' · ')}` : null);
  }

  // ---------- Export ----------

  protected startExport(): void {
    this.selecting.set(true);
    this.selected.set(new Set());
    this.notify([], [], null);
  }

  protected cancelExport(): void {
    this.selecting.set(false);
  }

  protected toggleSelect(id: string): void {
    const next = new Set(this.selected());
    if (next.has(id)) next.delete(id);
    else next.add(id);
    this.selected.set(next);
  }

  protected selectAll(): void {
    const all = this.fibel.chapters().map((c) => c.id);
    this.selected.set(this.selected().size === all.length ? new Set() : new Set(all));
  }

  protected doExport(): void {
    const ids = this.selected();
    if (!ids.size) return;
    this.fibel.download(ids);
    this.selecting.set(false);
    this.notify([], [], `${ids.size} ${ids.size === 1 ? 'Kapitel' : 'Kapitel'} exportiert.`);
  }

  // ---------- Löschen ----------

  protected remove(c: FibelChapter): void {
    if (!confirm(`Eigenes Kapitel ${c.number} „${c.title}“ löschen?\n\nNachfolgende eigene Kapitel rücken nach. Tipp: vorher exportieren.`)) return;
    this.fibel.removeChapter(c.id);
    this.notify([], [], `Kapitel „${c.title}“ wurde gelöscht.`);
  }

  private notify(errors: string[], warnings: string[], info: string | null): void {
    this.errors.set(errors);
    this.warnings.set(warnings);
    this.info.set(info);
  }
}
