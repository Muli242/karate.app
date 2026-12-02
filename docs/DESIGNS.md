# Designs im Karate-Do Trainer

Stand: v2.3.0 · Umschalten über **Menü → Design** oder **Einstellungen → Design**. Die Auswahl wird im Browser
gespeichert (`kdt.theme`) und schon vor dem App-Start gesetzt (Skript in `index.html`), damit nichts aufflackert.

| ID | Name | Charakter | Hintergrund | Fläche | Akzent | Text-Akzent / Buttons |
|---|---|---|---|---|---|---|
| `dark` | **Dojo Dunkel** (Standard) | dunkles Schiefergrau, Glas-Flächen, rotes Leuchten | `#0f172a` | `#1e293b` (70 %) | `#ef4444` | `#f87171` / `#dc2626` |
| `training` | **Trainingsplan** | hell, sportlich (nach *Style-Dokumentation Light Green Theme*) | `#f8f9fa` | `#ffffff` | `#16a085` Petrol | `#0e7a65` / `#0e7a65` |
| `blue` | **Hell & Blau** | hell, schlicht, kleine Radien, kein Leuchten | `#f3f6fb` | `#ffffff` | `#3b82f6` | `#1d4ed8` / `#2563eb` |

Alle Text-/Hintergrund-Kombinationen erreichen mindestens **4,5 : 1** (WCAG AA). Deshalb gibt es neben `--accent`
eine dunklere bzw. hellere Variante für Text (`--accent-text`) und für Flächen mit weißer Schrift (`--accent-strong`).

## Regeln für neue Funktionen

1. **Keine festen Farben** in Komponenten – nur Variablen (Ausnahme: Druck-Styles, weißer Hintergrund hinter Scans).
2. Transparente Akzenttöne mit `color-mix`, z. B. `color-mix(in srgb, var(--accent) 10%, transparent)`.
3. Leichte Aufhellung/Abdunklung von Flächen: `color-mix(in srgb, var(--text) 5%, transparent)` – funktioniert in hellen und dunklen Designs.
4. Schatten und Vertiefungen: `rgb(var(--shade) / calc(0.3 * var(--shade-k)))` – in hellen Designs automatisch schwächer.
5. Text auf Akzentflächen: `background: var(--accent-strong); color: var(--on-accent);`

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
3. In `src/index.html` die ID im Start-Skript ergänzen.
