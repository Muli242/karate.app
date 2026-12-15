import { ChangeDetectionStrategy, Component, WritableSignal, inject, signal } from '@angular/core';
import { DojoPlanStoreService } from '../../core/services/dojo-plan-store.service';
import { FibelService } from '../../core/services/fibel.service';
import { KataDataService } from '../../core/services/kata-data.service';
import { PlanStoreService } from '../../core/services/plan-store.service';
import { PreferencesService } from '../../core/services/preferences.service';
import { THEMES, ThemeId, ThemeService } from '../../core/services/theme.service';
import { downloadJson, readTextFile } from '../../core/utils/file.utils';
import { parseMonthPlanImport } from '../../core/utils/month-plan.utils';

type Part = 'dojo' | 'plans' | 'fibel' | 'month' | 'settings';

const PARTS: readonly Part[] = ['dojo', 'plans', 'fibel', 'month', 'settings'];
const LABEL: Record<Part, string> = {
  dojo: 'Trainingspläne',
  plans: 'Formen & Anwendung (Pläne)',
  fibel: 'Eigene Fibel-Kapitel',
  month: 'Kata des Monats (Jahresplan & Historie)',
  settings: 'Einstellungen (Design, Kata-Auswahl)',
};

/** Inhalt der Sicherungsdatei */
interface DataFile {
  app: 'karate-do-trainer';
  type: 'daten';
  version: 1;
  exportedAt: string;
  dojoFolders?: unknown[];
  dojoPlans?: unknown[];
  planFolders?: unknown[];
  plans?: unknown[];
  fibelChapters?: unknown[];
  kataOfMonth?: Record<string, string>;
  settings?: { theme?: string; excludedKatas?: string[] };
}

/**
 * Daten sichern & übertragen – wie im Fitness Trainer: alles, was nicht fest zur App gehört, in einer Datei.
 * Beim Export und beim Import lassen sich einzelne Teile auswählen.
 * Nicht enthalten: Kata-Daten, PDFs, Bilder, Fibel-Grundbestand und mitgelieferte Pläne (gehören zur App) sowie die
 * Bildschirmausrichtung (gilt je Gerät).
 */
@Component({
  selector: 'app-data',
  standalone: true,
  templateUrl: './data.component.html',
  styleUrl: './data.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'route-host' },
})
export class DataComponent {
  private readonly plans = inject(PlanStoreService);
  private readonly dojo = inject(DojoPlanStoreService);
  private readonly fibel = inject(FibelService);
  private readonly prefs = inject(PreferencesService);
  private readonly theme = inject(ThemeService);
  private readonly katas = inject(KataDataService);

  protected readonly parts = PARTS;
  protected readonly label = LABEL;
  protected readonly exp = signal<ReadonlySet<Part>>(new Set(PARTS));
  protected readonly imp = signal<ReadonlySet<Part>>(new Set());
  /** Was die gewählte Datei enthält (Anzahl je Teil) */
  protected readonly found = signal<Partial<Record<Part, string>> | null>(null);
  protected readonly msg = signal<string[]>([]);
  protected readonly err = signal(false);
  private raw: DataFile | null = null;

  constructor() {
    void this.fibel.load();
  }

  protected info(p: Part): string {
    switch (p) {
      case 'dojo': {
        const n = this.dojo.plans().length;
        const f = this.dojo.folders().length;
        return `${n} ${n === 1 ? 'Plan' : 'Pläne'}${f ? `, ${f} Ordner` : ''}`;
      }
      case 'plans': {
        const n = this.plans.plans().length;
        const f = this.plans.folders().length;
        return `${n} ${n === 1 ? 'Plan' : 'Pläne'}${f ? `, ${f} Ordner` : ''}`;
      }
      case 'fibel': {
        const n = this.fibel.customCount();
        return `${n} ${n === 1 ? 'Kapitel' : 'Kapitel'}`;
      }
      case 'month': {
        const n = Object.keys(this.prefs.kataOfMonth()).length;
        return `${n} ${n === 1 ? 'Monat' : 'Monate'}`;
      }
      case 'settings':
        return 'Design, Auswahl des Zufallsgenerators';
    }
  }

  protected toggle(s: WritableSignal<ReadonlySet<Part>>, p: Part): void {
    const n = new Set(s());
    if (n.has(p)) n.delete(p);
    else n.add(p);
    s.set(n);
  }

  protected has(s: WritableSignal<ReadonlySet<Part>>, p: Part): boolean {
    return s().has(p);
  }

  protected export(): void {
    const sel = this.exp();
    const out: DataFile = { app: 'karate-do-trainer', type: 'daten', version: 1, exportedAt: new Date().toISOString() };
    if (sel.has('dojo')) Object.assign(out, this.dojo.exportData());
    if (sel.has('plans')) Object.assign(out, this.plans.exportData());
    if (sel.has('fibel')) out.fibelChapters = this.fibel.exportCustom();
    if (sel.has('month')) out.kataOfMonth = { ...this.prefs.kataOfMonth() };
    if (sel.has('settings')) out.settings = { theme: this.theme.current(), excludedKatas: [...this.prefs.excluded()] };
    void downloadJson(`karate-do-daten-${new Date().toISOString().slice(0, 10)}.json`, out);
  }

  protected async pick(ev: Event): Promise<void> {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    this.msg.set([]);
    this.found.set(null);
    this.imp.set(new Set());
    try {
      let raw: unknown;
      try {
        raw = JSON.parse(await readTextFile(file));
      } catch {
        throw new Error('Die Datei ist kein gültiges JSON.');
      }
      const d = (raw && typeof raw === 'object' ? raw : {}) as DataFile;
      const n = (a: unknown) => (Array.isArray(a) ? a.length : 0);
      const found: Partial<Record<Part, string>> = {};
      if (n(d.dojoPlans)) found.dojo = `${n(d.dojoPlans)} Pläne${n(d.dojoFolders) ? `, ${n(d.dojoFolders)} Ordner` : ''}`;
      if (n(d.plans)) found.plans = `${n(d.plans)} Pläne${n(d.planFolders) ? `, ${n(d.planFolders)} Ordner` : ''}`;
      if (n(d.fibelChapters)) found.fibel = `${n(d.fibelChapters)} Kapitel`;
      if (d.kataOfMonth && typeof d.kataOfMonth === 'object') found.month = `${Object.keys(d.kataOfMonth).length} Monate`;
      if (d.settings && typeof d.settings === 'object') found.settings = 'Design, Kata-Auswahl';
      if (!Object.keys(found).length) {
        throw new Error(
          'Keine Sicherung des Karate-Do Trainers gefunden. Einzelne Pläne, Fibel-Kapitel oder Jahrespläne bitte auf der jeweiligen Seite importieren.',
        );
      }
      this.raw = d;
      this.found.set(found);
      this.imp.set(new Set(PARTS.filter((p) => found[p])));
    } catch (e) {
      this.msg.set([(e as Error).message]);
      this.err.set(true);
    }
  }

  protected run(): void {
    const d = this.raw;
    if (!d) return;
    const out: string[] = [];
    let error = false;
    const sel = this.imp();
    try {
      if (sel.has('dojo') && d.dojoPlans) {
        const r = this.dojo.importData({ dojoFolders: d.dojoFolders, dojoPlans: d.dojoPlans });
        out.push(`Trainingspläne: ${r.added} neu, ${r.replaced} ersetzt${r.skipped ? `, ${r.skipped} ungültig übersprungen` : ''}.`);
        if (r.skipped) error = true;
      }
      if (sel.has('plans') && d.plans) {
        const r = this.plans.importData({ planFolders: d.planFolders, plans: d.plans });
        out.push(`Pläne: ${r.added} neu, ${r.replaced} ersetzt${r.skipped ? `, ${r.skipped} ungültig übersprungen` : ''}.`);
        if (r.skipped) error = true;
      }
      if (sel.has('fibel') && d.fibelChapters) {
        const r = this.fibel.restoreCustom(d.fibelChapters);
        out.push(`Fibel: ${r.added.length} Kapitel übernommen.`, ...r.errors, ...r.warnings);
        if (r.errors.length) error = true;
      }
      if (sel.has('month') && d.kataOfMonth) {
        const r = parseMonthPlanImport(JSON.stringify(d.kataOfMonth), this.katas.katas());
        this.prefs.mergeKataOfMonth(r.months);
        out.push(`Kata des Monats: ${Object.keys(r.months).length} Monate übernommen.`, ...r.warnings);
      }
      if (sel.has('settings') && d.settings) {
        const s = d.settings;
        if (THEMES.some((t) => t.id === s.theme)) this.theme.set(s.theme as ThemeId);
        if (Array.isArray(s.excludedKatas)) {
          const known = new Set(this.katas.katas().map((k) => k.id));
          this.prefs.setExcluded(s.excludedKatas.filter((id) => typeof id === 'string' && known.has(id)));
        }
        out.push('Einstellungen übernommen.');
      }
    } catch (e) {
      out.push((e as Error).message);
      error = true;
    }
    this.msg.set(out);
    this.err.set(error);
    this.found.set(null);
    this.raw = null;
  }
}
