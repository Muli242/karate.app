import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, effect, inject, input } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { DojoBlock, DojoLink } from '../../../core/models/dojo-plan.model';
import { printPage } from '../../../core/native/print';
import { DojoPlanStoreService } from '../../../core/services/dojo-plan-store.service';
import { FibelService } from '../../../core/services/fibel.service';
import { KataDataService } from '../../../core/services/kata-data.service';
import { PlanStoreService } from '../../../core/services/plan-store.service';
import { exportDojoPlan, formatDate, formatMinutes, sectionDuration, sectionNumbers, totalMinutes } from '../../../core/utils/dojo-plan.utils';
import { downloadJson, safeFileName } from '../../../core/utils/file.utils';
import { IconComponent } from '../../../shared/icon/icon.component';
import { RichTextComponent } from '../../../shared/rich-text/rich-text.component';

/** Ansicht eines Trainingsplans (Dojo) – Bausteine Abschnitt, Infobox, Fokus-Block, Text/Trenner */
@Component({
  selector: 'app-dojo-viewer',
  standalone: true,
  imports: [RouterLink, NgTemplateOutlet, IconComponent, RichTextComponent],
  templateUrl: './dojo-viewer.component.html',
  styleUrl: './dojo-viewer.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'route-host' },
})
export class DojoViewerComponent implements OnInit {
  protected readonly store = inject(DojoPlanStoreService);
  private readonly fibel = inject(FibelService);
  private readonly katas = inject(KataDataService);
  private readonly forms = inject(PlanStoreService);

  readonly key = input.required<string>();

  protected readonly entry = computed(() => this.store.get(this.key()));
  protected readonly numbers = computed(() => {
    const e = this.entry();
    return e ? sectionNumbers(e.plan) : {};
  });
  protected readonly total = computed(() => {
    const e = this.entry();
    return e ? totalMinutes(e.plan) : 0;
  });

  protected readonly formatDate = formatDate;
  protected readonly formatMinutes = formatMinutes;
  protected readonly sectionDuration = sectionDuration;

  constructor() {
    const title = inject(Title);
    effect(() => {
      const e = this.entry();
      if (e) title.setTitle(`${e.plan.title} · Trainingspläne`);
    });
  }

  ngOnInit(): void {
    void this.fibel.load();
  }

  /**
   * Druck/PDF: ganzes Blatt (auch der Seitenrand) hell in der Design-Farbe, darauf der Inhalt als weiße Karte.
   * Die @page-Regel gilt für das ganze Dokument – deshalb wird sie nur gesetzt, solange diese Ansicht offen ist,
   * und nicht in den Komponenten-Styles. Der Android-Druckdienst rendert erst nach dem Aufruf, daher kein Entfernen direkt nach print().
   * html.print-dojo (styles.scss) färbt zusätzlich den Seiteninhalt-Hintergrund und schlägt die dunkle Design-Hintergrundfarbe.
   */
  private readonly printFrame = (() => {
    const html = document.documentElement;
    const style = document.createElement('style');
    style.dataset['kdt'] = 'dojo-print';
    style.textContent = '@media print { @page { size: A4; margin: 6mm; background: color-mix(in srgb, var(--accent-strong) 14%, #fff); } }';
    document.head.appendChild(style);
    html.classList.add('print-dojo');
    inject(DestroyRef).onDestroy(() => {
      html.classList.remove('print-dojo');
      style.remove();
    });
  })();

  protected collapsed(b: DojoBlock): boolean {
    return this.store.isCollapsed(this.key(), b.id);
  }

  protected toggle(b: DojoBlock): void {
    this.store.setCollapsed(this.key(), [b.id], !this.collapsed(b));
  }

  protected setAll(collapsed: boolean): void {
    const e = this.entry();
    if (e) this.store.setCollapsed(this.key(), e.plan.blocks.filter((b) => b.type !== 'note').map((b) => b.id), collapsed);
  }

  protected linkLabel(l: DojoLink): string {
    if (l.label) return l.label;
    if (l.kind === 'kata') return this.katas.byId(l.ref)?.name ?? l.ref;
    if (l.kind === 'formen') return this.forms.get(l.ref)?.plan.meta.title ?? l.ref;
    const c = this.fibel.chapter(l.ref);
    return c ? `Fibel ${c.number}: ${c.title}` : 'Karate-Fibel';
  }

  protected linkIcon(l: DojoLink): string {
    return l.kind === 'kata' ? '形' : l.kind === 'formen' ? '分' : '書';
  }

  protected export(): void {
    const e = this.entry();
    if (e) void downloadJson(`${safeFileName(e.plan.planId || e.plan.title, 'trainingsplan')}.json`, exportDojoPlan(e.plan));
  }

  /** Browser: Druckdialog · APK: Android-Druckdienst – „Als PDF speichern“ ergibt das PDF */
  protected print(): void {
    const e = this.entry();
    void printPage(e ? `${e.plan.title}${e.plan.date ? ' ' + e.plan.date : ''}` : 'Trainingsplan');
  }
}
