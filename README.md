# Karate-Do Trainer

Shotokan-Kata-Trainer als Android-App (APK, Capacitor) und Web-App (PWA) – Angular 18, Standalone Components, Signals.
Hervorgegangen aus der „Karate Kata App“ (Vanilla-JS, v1.1.0).

## Funktionen

- **Startseite** mit Kacheln für Kata-Zufallsgenerator, Formen & Anwendung und Karate-Fibel sowie der Kata des Monats.

- **Kata-Trainer**: Zufällige Kata (jede kommt einmal dran, bevor sich eine wiederholt), Auswahl per Liste,
  Wischen links/rechts, Pfeiltasten. Karte antippen → Rückseite mit Beschreibung, Videos (DKV, JKA), Bunkai, Ablauf-PDF.
- **Kata des Monats**: pro Monat eine Kata festlegen, Verlauf der Vormonate, „Im Trainer üben“, Abzeichen im Trainer.
- **Trainingspläne** (Dojo): komplette Trainingspläne mit Abschnitten, Level-Blöcken, Infobox, Fokus-Block und Trennern,
  Ordnern, Entwürfen, Import (auch alter Trainingsplan-Generator), JSON-Export und PDF – siehe `docs/TRAININGSPLAENE.md`.
- **Formen & Anwendung** (Kihon & Bunkai, bis v3.0 „Trainingspläne“): Übersicht mit Ordnern und Floating-Menü, Import/Export als JSON, Ansicht mit aufklappbaren
  Blöcken und Anwendungs-Erklärungen (Tori/Uke, a/b/c), Hilfe & Legende, Druckansicht, Editor mit Live-Prüfung und
  automatischem Entwurf. Nachfolger von `TrainingsplanLoader.html` und `TrainingsplanEditor.html`,
  Datenformat unverändert – siehe `docs/trainingsplan/`.
- **Karate-Fibel**: Nachschlagewerk (10 Kapitel) mit Volltextsuche (auch Kanji, ohne Makrons), Inhaltsverzeichnis,
  Sprungmarken und Druckansicht. Das Kata-Kapitel nutzt die Kata-Daten der App (Kanji, Dauer, Moves, Embusen, Videos,
  PDF, „Im Trainer üben“); im Trainer führt „📖 In der Fibel“ zum passenden Eintrag. Bilder optional in `public/img/fibel/`.
  Kapitel lassen sich als JSON importieren (werden angehängt und weiternummeriert) und einzeln oder als Auswahl
  exportieren – siehe `docs/FIBEL_IMPORT_EXPORT.md`.
- **Designs**: Dojo Dunkel, Wald Dunkel, Trainingsplan (Light Green) und Hell & Blau – umschaltbar im Menü und in den Einstellungen
  (siehe `docs/DESIGNS.md`).
- **Einstellungen**: Design, Katas für den Zufallsgenerator auswählen (Übernahme erst mit „Speichern“).
- **Offline-fähig**: Angular Service Worker; Daten, Icons und Schriften werden vorab geladen, PDFs beim ersten Öffnen.
- **Update-Hinweis**, sobald eine neue Version bereitsteht.

## Entwicklung

```bash
npm install
npm start          # http://localhost:4200  (im WLAN: http://<PC-IP>:4200)
npm test           # Unit-Tests (Karma/Jasmine)
npm run build      # Produktions-Build nach dist/karate-do-trainer/browser
```

Der Service Worker ist nur im Produktions-Build aktiv. Zum Testen der Offline-Funktion lokal:
`npm run build && npx http-server dist/karate-do-trainer/browser -p 8080`.

## Android-APK (Capacitor)

Dieselbe App läuft als APK (wie Fitness Trainer und Raumklima-App): Pinch-Zoom, Status-/Navigationsleiste in
Design-Farbe, Update-Suche über GitHub-Releases, Export über das Teilen-Menü, PDFs in der PDF-App des Handys.

- **Auf GitHub:** Actions → „Android APK bauen“ → Run workflow. Die APK liegt danach unter *Releases*
  (`karate-do-trainer.apk`). Version zählt automatisch hoch: `3.<Lauf-Nummer>`.
- **Lokal:** `npm install`, `npm run build`, `npx cap add android`, `python scripts/prepare-android.py`, `npx cap sync android`.
- `android/` wird bei jedem Build neu erzeugt (nicht eingecheckt). Anpassungen gehören in `scripts/prepare-android.py`.

Ausführlich: `docs/ANDROID_APK.md`.

## Veröffentlichung (GitHub Pages)

1. Neues Repository anlegen und das Projekt pushen (Branch `main`).
2. Im Repository unter *Settings → Pages → Build and deployment* als Quelle **GitHub Actions** wählen
   (sonst schlägt der Schritt `configure-pages` mit „Not Found“ fehl).
3. Der Workflow `.github/workflows/deploy.yml` baut bei jedem Push und setzt `base-href` automatisch auf den Repository-Namen.

Routing läuft über Hash-URLs (`/#/kata`), deshalb sind auf GitHub Pages keine 404-Umleitungen nötig.

## Projektstruktur

```
public/
  data/katas.json        Einzige Datenquelle aller Katas
  data/fibel.json        Inhalte der Karate-Fibel (Kapitel 1–9 + Fibel-Texte je Kata)
  img/fibel/             Bilder der Fibel (optional, siehe LIESMICH.md)
  data/plans/            Mitgelieferte Trainingspläne (index.json) + JSON-Schema
  pdf/                   Ablauf-PDFs (Pflüger)
  icons/, img/           App-Icons, Logo, Screenshot
  manifest.webmanifest
src/app/
  core/
    models/              Kata-Modell, Embusen-Formen
    services/            Daten laden, Einstellungen (localStorage), Trainer-Zustand, Updates
    utils/               Zufalls-Pool, Formatierung, Monats-Schlüssel (+ Tests)
    native/              APK: Statusleiste, Update-Suche, Links/PDFs öffnen
    version.ts           Versionsnummer (beim APK-Build automatisch gesetzt)
  shared/embusen-icon/   Embusen als SVG-Komponente
  features/              trainer, month, settings, about, plans (lazy geladen)
    plans/plan-list      Übersicht, Import/Export
    plans/plan-viewer    Ansicht (ehem. TrainingsplanLoader.html)
    plans/plan-editor    Editor (ehem. TrainingsplanEditor.html)
    fibel/               Inhaltsverzeichnis mit Suche, Kapitelseiten
    home/                Startseite
docs/                    Analyse, Trainingsplan-Doku und -Schema
tools/fibel_convert.py   Einmalige Umwandlung karate_fibel.html → fibel.json (Inhalte jetzt direkt in fibel.json pflegen)
```

## Kata-Datenformat (`public/data/katas.json`)

| Feld | Pflicht | Bedeutung |
|---|---|---|
| `id` | ja | eindeutig, kleingeschrieben mit Bindestrich (`heian-shodan`) |
| `name`, `kanji`, `meaning`, `info` | ja | Anzeige |
| `durationSec` | ja | Dauer in Sekunden (Anzeige `25 s` bzw. `1:30 min`) |
| `movements` | ja | Anzahl Bewegungen |
| `embusen` | ja | `ichi`, `tei`, `ju`, `ko` oder `tsuchi` |
| `urlDKV`, `urlJKA`, `urlBunkai` | nein | Video-Links; fehlt einer, wird eine passende YouTube-Suche geöffnet |
| `pdf` | nein | Pfad zum PDF, Standard `pdf/<Name_mit_Unterstrichen>.pdf` |

## Version

Die Versionsnummer steht in `src/app/core/version.ts`. Beim APK-Build setzt der Workflow sie automatisch auf
`3.<Lauf-Nummer>` (dazu Build-Nummer und Repository für die Update-Suche) – nicht von Hand hochzählen.
