import { DojoBlock, DojoPlan } from '../models/dojo-plan.model';
import { formatDate, formatMinutes, sectionDuration, sectionNumbers, totalMinutes } from './dojo-plan.utils';
import { RichBlock, RichInline, RichItem, parseRichText } from './rich-text.utils';

/** Farben des gewählten Designs – aufgelöste Werte, z. B. '#dc2626' */
export interface DojoHtmlColors {
  /** kräftige Akzentfarbe (gut lesbar auf Weiß) */
  accent: string;
  /** Schrift auf der Akzentfarbe */
  onAccent: string;
  /** Farbe der Anweisungsboxen (optional, Standard Gelb-Orange) */
  warn?: string;
  /** Hinweisfarbe (Infobox) */
  info: string;
}

export interface DojoHtmlOptions {
  colors: DojoHtmlColors;
  /** Klartext je Verweis (z. B. „Fibel 10: Hüfte, Hüfte, Hüfte“) – Links in die App gehen in der Datei nicht */
  linkLabel?: (kind: string, ref: string, label?: string) => string;
  /** Erstellungshinweis in der Fußzeile */
  generatedAt?: Date;
}

const esc = (s: string | undefined | null): string =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** Nur sichere Farbwerte übernehmen (kein Einschleusen von CSS) */
const safeColor = (c: string, fallback: string): string => (/^(#[0-9a-f]{3,8}|rgba?\([\d\s.,%/]+\)|[a-z]+)$/i.test(c.trim()) ? c.trim() : fallback);

function inlines(list: RichInline[]): string {
  return list.map((s) => (s.bold ? `<strong>${esc(s.text)}</strong>` : esc(s.text))).join('');
}

function items(list: RichItem[]): string {
  return `<ul>${list.map((it) => `<li>${inlines(it.inlines)}${it.children.length ? items(it.children) : ''}</li>`).join('')}</ul>`;
}

/** Textformat (**fett**, Listen, Unterpunkte) als HTML – alles maskiert */
export function richHtml(src: string | undefined): string {
  return parseRichText(src)
    .map((b: RichBlock) => (b.kind === 'p' ? `<p>${inlines(b.inlines)}</p>` : items(b.items)))
    .join('');
}

/**
 * Eigenständige HTML-Datei eines Trainingsplans (Entscheidung 15.12.2026, ergänzt den PDF-Weg).
 * Eine Datei, keine externen Abhängigkeiten, Farben des gewählten Designs eingebettet;
 * am Bildschirm als Karte auf getöntem Grund, beim Drucken A4 mit schmalem getöntem Rand.
 */
export function buildDojoHtml(plan: DojoPlan, opts: DojoHtmlOptions): string {
  const c = {
    accent: safeColor(opts.colors.accent, '#dc2626'),
    onAccent: safeColor(opts.colors.onAccent, '#ffffff'),
    info: safeColor(opts.colors.info, '#0284c7'),
    warn: safeColor(opts.colors.warn ?? '#e0a100', '#e0a100'),
  };
  const nums = sectionNumbers(plan);
  const total = totalMinutes(plan);
  const label = opts.linkLabel ?? ((kind: string, ref: string, l?: string) => l || ref);

  const links = (b: DojoBlock) =>
    b.links?.length
      ? `<p class="refs">Siehe: ${b.links.map((l) => `<span>${esc(label(l.kind, l.ref, l.label))}</span>`).join(' · ')}</p>`
      : '';

  const block = (b: DojoBlock): string => {
    switch (b.type) {
      case 'section': {
        const dur = sectionDuration(b);
        const levels = (b.levels ?? [])
          .map(
            (l) =>
              `<div class="level"><div class="level-head"><span class="level-title">${esc(l.title)}</span>${
                l.tag ? `<span class="tag">${esc(l.tag)}</span>` : ''
              }</div>${richHtml(l.description)}</div>`,
          )
          .join('');
        const instr = (b.instructions ?? [])
          .map((x) => `<div class="instr"><div class="instr-head">📣 ${esc(x.title || 'Anweisung')}</div>${richHtml(x.content)}</div>`)
          .join('');
        return `<section class="sec"><div class="sec-head">${nums[b.id] ? `<span class="num">${nums[b.id]}</span>` : ''}<h2>${esc(
          b.title,
        )}</h2>${dur ? `<span class="dur">${esc(dur)}</span>` : ''}</div><div class="body">${richHtml(b.content)}${levels}${instr}${links(b)}</div></section>`;
      }
      case 'infobox':
        return `<aside class="infobox"><h3>ℹ ${esc(b.title)}</h3>${richHtml(b.content)}${links(b)}</aside>`;
      case 'highlight':
        return `<aside class="highlight"><div class="hl-head"><h3>${esc(b.title)}</h3>${b.tag ? `<span class="tag">${esc(b.tag)}</span>` : ''}</div>${richHtml(
          b.content,
        )}${links(b)}</aside>`;
      case 'note':
        return `<div class="note">${b.title ? `<h3>${esc(b.title)}</h3>` : '<hr>'}${richHtml(b.content)}</div>`;
    }
  };

  const facts = [
    plan.date ? `<span>📅 ${esc(formatDate(plan.date))}</span>` : '',
    plan.showTotal && total ? `<span class="total">⏱ Gesamt ${esc(formatMinutes(total))}</span>` : '',
  ].join('');
  const when = opts.generatedAt ?? new Date();
  const stamp = `${String(when.getDate()).padStart(2, '0')}.${String(when.getMonth() + 1).padStart(2, '0')}.${when.getFullYear()}`;

  return `<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(plan.title)}${plan.date ? ' · ' + esc(formatDate(plan.date)) : ''}</title>
<style>
:root{--a:${c.accent};--on:${c.onAccent};--info:${c.info};--text:#1f2328;--muted:#57606a;
--line:color-mix(in srgb,var(--a) 30%,#fff);
--info-d:color-mix(in srgb,var(--info) 55%,#000);--warn:${c.warn};--warn-d:color-mix(in srgb,var(--warn) 55%,#000)}
*{box-sizing:border-box}
html{background:#fff;-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{margin:0;padding:16px;font:16px/1.55 system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif;color:var(--text)}
.sheet{max-width:820px;margin:0 auto;padding:12px 10px 10px;background:#fff}
header{margin-bottom:16px;padding:14px 18px;border:1px solid var(--line);border-left:6px solid var(--a);border-radius:12px;
background:color-mix(in srgb,var(--a) 8%,#fff)}
header h1{margin:0;color:var(--a);font-size:1.6rem;line-height:1.25}
.subtitle{margin:4px 0 0;color:var(--muted)}
.facts{display:flex;flex-wrap:wrap;gap:4px 18px;margin:8px 0 0;font-size:.95rem}
.facts .total{color:var(--a);font-weight:700}
.sec,.infobox,.highlight{margin-bottom:12px;border:1px solid var(--line);border-radius:12px;background:#fff;break-inside:avoid}
.sec-head{display:flex;align-items:center;gap:10px;padding:10px 14px;border-bottom:1px solid color-mix(in srgb,var(--a) 22%,#fff);
border-radius:12px 12px 0 0;background:color-mix(in srgb,var(--a) 10%,#fff)}
.sec-head h2{flex:1;margin:0;font-size:1.1rem}
.num{display:grid;place-items:center;flex:none;width:30px;height:30px;border-radius:50%;background:var(--a);color:var(--on);font-weight:700;font-size:.95rem}
.dur{flex:none;padding:2px 10px;border-radius:999px;background:color-mix(in srgb,var(--a) 14%,#fff);color:var(--a);font-size:.8rem;font-weight:700;white-space:nowrap}
.body{padding:10px 16px 12px}
.level{margin-top:10px;padding:8px 12px;border:1px solid color-mix(in srgb,var(--a) 25%,#fff);border-radius:8px;
background:color-mix(in srgb,var(--a) 5%,#fff);break-inside:avoid}
.instr{margin-top:10px;padding:8px 12px;border:1px solid color-mix(in srgb,var(--warn-d) 35%,#fff);border-left:5px solid var(--warn);
border-radius:8px;background:color-mix(in srgb,var(--warn) 10%,#fff);break-inside:avoid}
.instr-head{margin-bottom:2px;color:var(--warn-d);font-size:.85rem;font-weight:700;letter-spacing:.3px;text-transform:uppercase}
.level-head,.hl-head{display:flex;align-items:center;gap:8px;margin-bottom:2px}
.level-title{flex:1;font-weight:700}
.tag{flex:none;padding:1px 9px;border:1px solid color-mix(in srgb,var(--a) 55%,#fff);border-radius:999px;color:var(--a);font-size:.75rem;font-weight:600}
.infobox{padding:10px 16px;border-color:color-mix(in srgb,var(--info-d) 40%,#fff);background:color-mix(in srgb,var(--info-d) 8%,#fff)}
.infobox h3{margin:0 0 4px;color:var(--info-d);font-size:1rem}
.highlight{padding:10px 16px;border-left:6px solid var(--a);background:color-mix(in srgb,var(--a) 6%,#fff)}
.highlight h3{flex:1;margin:0;font-size:1rem}
.note{margin:18px 0 12px}
.note h3{display:flex;align-items:center;gap:10px;margin:0 0 6px;color:var(--a);font-size:.95rem;letter-spacing:.5px;text-transform:uppercase}
.note h3::after{content:"";flex:1;border-top:1px solid color-mix(in srgb,var(--a) 40%,#fff)}
.note hr{border:0;border-top:1px solid color-mix(in srgb,var(--a) 40%,#fff)}
p{margin:0 0 6px}p:last-child{margin-bottom:0}
ul{margin:0 0 6px;padding-left:1.3em}ul ul{margin:2px 0}
li{margin:2px 0}li::marker{color:var(--a)}
.refs{margin-top:8px;color:var(--muted);font-size:.85rem}
footer{margin-top:16px;color:var(--muted);font-size:.75rem;text-align:right}
@media (max-width:560px){body{padding:8px}.sheet{padding:4px 2px}header h1{font-size:1.35rem}}
@page{size:A4;margin:10mm}
@media print{
 body{padding:0}
 .sheet{max-width:none;margin:0;padding:0}
}
</style>
</head>
<body>
<main class="sheet">
<header><h1>${esc(plan.title)}</h1>${plan.subtitle ? `<p class="subtitle">${esc(plan.subtitle)}</p>` : ''}${facts ? `<p class="facts">${facts}</p>` : ''}</header>
${plan.blocks.map(block).join('\n')}
<footer>Karate-Do Trainer · erstellt am ${stamp}</footer>
</main>
</body>
</html>
`;
}
