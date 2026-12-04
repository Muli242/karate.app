# Designs im Karate-Do Trainer

Stand: v2.4.0 · Umschalten über **Menü → Design** oder **Einstellungen → Design**. Die Auswahl wird im Browser
gespeichert (`kdt.theme`) und schon vor dem App-Start gesetzt (Skript in `index.html`), damit nichts aufflackert.

| ID | Name | Charakter | Hintergrund | Fläche | Akzent | Text-Akzent / Buttons |
|---|---|---|---|---|---|---|
| `dark` | **Dojo Dunkel** (Standard) | dunkles Schiefergrau, Glas-Flächen, rotes Leuchten | `#0f172a` | `#1e293b` (70 %) | `#ef4444` | `#f87171` / `#dc2626` |
| `forest` | **Wald Dunkel** | dunkles Grün, Glas-Flächen, grünes Leuchten | `#0b1a14` | `#14291f` (70 %) | `#4ade80` | `#4ade80` / `#15803d` |
| `training` | **Trainingsplan** | hell, sportlich (nach *Style-Dokumentation Light Green Theme*) | `#f8f9fa` | `#ffffff` | `#16a085` Petrol | `#0e7a65` / `#0e7a65` |
| `blue` | **Hell & Blau** | hell, schlicht, kleine Radien, kein Leuchten | `#f3f6fb` | `#ffffff` | `#3b82f6` | `#1d4ed8` / `#2563eb` |

Alle Text-/Hintergrund-Kombinationen erreichen mindestens **4,5 : 1** (WCAG AA). Deshalb gibt es neben `--accent`
eine dunklere bzw. hellere Variante für Text (`--accent-text`) und für Flächen mit weißer Schrift (`--accent-strong`).

## Wald Dunkel (`forest`)

Viertes Design, entstanden im *Fitness Trainer* (dort: Settings → Design, ID `forest`). Zweites dunkles Design neben Dojo Dunkel,
gleicher Aufbau (Schiefer-Verlauf, Glas-Flächen), aber grüner Akzent statt rotem.

| Variable | Wert | Hinweis |
|---|---|---|
| `--bg` | `#0b1a14` | Seitenhintergrund, auch Statusleiste (`theme-color`) |
| `--bg-gradient` | `radial-gradient(circle at 50% 0%, #14291f 0%, #0b1a14 100%)` | wie Dojo Dunkel, nur grün |
| `--bg-elevated` | `#14291f` | Dialoge, Leisten |
| `--surface` | `rgba(20, 41, 31, .7)` | Karten und Panels (Glas) |
| `--border` | `rgba(255, 255, 255, .1)` | Linien und Rahmen |
| `--text` / `--text-strong` | `#ecfdf5` | Fließtext und Überschriften |
| `--text-muted` | `#a3c2b2` | Nebentext |
| `--accent` | `#4ade80` | Rahmen, Deko, Akzent als Text (`--accent-text` gleich) |
| `--accent-strong` | `#15803d` | Flächen mit Schrift, z. B. Buttons |
| `--on-accent` | `#ffffff` | Schrift auf `--accent-strong` |
| `--accent-glow` | `rgba(74, 222, 128, .35)` | Leuchten |
| `--shade` / `--shade-k` | wie Dojo Dunkel | Schatten und Vertiefungen |
| `--danger-text` | `#fca5a5` | Fehlertext, wie Dojo Dunkel |

Kontraste (berechnet, WCAG): Text auf Hintergrund 17,0 : 1 · Text auf Fläche 14,6 : 1 · Nebentext auf Hintergrund 9,3 : 1 ·
Nebentext auf Fläche 8,0 : 1 · Akzent-Text auf Hintergrund 10,3 : 1 · Akzent-Text auf Fläche 8,8 : 1 · Weiß auf `--accent-strong` 5,0 : 1.

**Ergänzte Werte im Karate-Do Trainer** (aus Dojo Dunkel abgeleitet, Kontrast gegen Hintergrund `#0b1a14` / Fläche `#14291f`):

| Variable | Wert | Kontrast Hintergrund / Fläche |
|---|---|---|
| `--kanji-accent` | `#e6d98a` (warmes Gold) | 12,5 / 10,7 |
| `--kanji-shadow` | `0 4px 20px rgb(0 0 0 / .8), 0 0 40px rgb(74 222 128 / .2)` | – |
| `--success` / `--success-bg` | `#86efac` / `rgb(134 239 172 / .1)` | 12,8 / 10,9 |
| `--info` | `#7dd3fc` | 10,7 / 9,2 |
| `--danger` / `--danger-bg` | `#f87171` / `#3a1d1d` (Fehlertext darauf 8,1) | 6,5 / 5,6 |
| `--warn` / `--warn-bg` / `--warn-text` | `#e0b33a` / `#33290d` / `#f0d98a` (Warntext darauf 10,2) | 9,1 / 7,8 |
| `--v-ethik`, `--v-principle`, `--v-biomechanics` | `#fb923c`, `#c4b5fd`, `#4ade80` | ≥ 6,8 |
| `--v-bunkai`, `--v-raum`, `--v-fussarbeit` | `#22d3ee`, `#2dd4bf`, `#bcaaa4` | ≥ 6,9 |
| `--box-bg` | `rgb(16 36 28 / .85)` | Infoboxen der Fibel |
| `--logo-filter`, `--select-arrow` | wie Dojo Dunkel (Logo invertiert), Pfeil in `#ecfdf5` | – |

**Stand:** Umgesetzt im *Fitness Trainer* (dort mit eigenen Variablennamen, `--accent-fill` entspricht `--accent-strong`)
und seit v2.4.0 auch im *Karate-Do Trainer*.

## Regeln für neue Funktionen

1. **Keine festen Farben** in Komponenten – nur Variablen (Ausnahme: Druck-Styles, weißer Hintergrund hinter Scans).
2. Transparente Akzenttöne mit `color-mix`, z. B. `color-mix(in srgb, var(--accent) 10%, transparent)`.
3. Leichte Aufhellung/Abdunklung von Flächen: `color-mix(in srgb, var(--text) 5%, transparent)` – funktioniert in hellen und dunklen Designs.
4. Schatten und Vertiefungen: `rgb(var(--shade) / calc(0.3 * var(--shade-k)))` – in hellen Designs automatisch schwächer.
5. Text auf Akzentflächen: `background: var(--accent-strong); color: var(--on-accent);`
6. **Icons:** `<app-icon name="…" />` (Linien-Icons in Textfarbe, `src/app/shared/icon`) statt Emojis in Schaltflächen.
   Reine Icon-Schaltflächen brauchen `title` und `aria-label`.

## Variablen

| Variable | Zweck |
|---|---|
| `--bg`, `--bg-elevated`, `--bg-gradient` | Seitenhintergrund, erhöhte Flächen (Dialoge, Leisten), Verlauf |
| `--surface`, `--border`, `--box-bg` | Karten/Panels, Linien, Infoboxen der Fibel |
| `--text`, `--text-strong`, `--text-muted` | Fließtext, Überschriften, Nebentext |
| `--accent`, `--accent-strong`, `--accent-text`, `--on-accent`, `--accent-glow` | Akzent (Rahmen, Deko), Flächen mit Schrift, Akzent als Text, Schrift auf Akzent, Leuchten |
| `--kanji-accent`, `--kanji-shadow` | Kanji in der Fibel, Schatten der großen Kanji im Trainer |
| `--success(-bg)`, `--info`, `--danger(-bg/-text)`, `--warn(-bg/-text)` | Statusfarben (Prüfungen, Hinweise) |
| `--v-default`, `--v-ethik`, `--v-principle`, `--v-biomechanics`, `--v-bunkai`, `--v-raum`, `--v-fussarbeit` | Farbvarianten der Fibel-Karten |
| `--shade`, `--shade-k` | Schattenfarbe (RGB) und -stärke |
| `--logo-filter`, `--select-arrow` | Tiger-Logo (dunkel: invertiert), Pfeil der Auswahlfelder |
| `--font-main`, `--font-kanji`, `--radius-lg/md/sm` | Schriften und Rundungen |

## Neues Design hinzufügen

1. In `src/styles.scss` einen Block `[data-theme='<id>'] { … }` mit allen Variablen aus dem Abschnitt „Dojo Dunkel“ anlegen.
2. In `src/app/core/services/theme.service.ts` einen Eintrag in `THEMES` ergänzen (Name, Beschreibung, Vorschaufarben, Statusleistenfarbe).
   Bei dunklen Designs die ID auch in der `color-scheme`-Abfrage in `apply()` ergänzen.
3. In `src/index.html` die ID im Start-Skript ergänzen.
