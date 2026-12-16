# Karate App – Analyse und Stand

Stand: 16.12.2026 · Projekt `karate-do-trainer` v3.x (Angular 18, Android-APK + PWA)

## Ausgangslage

Analysiert wurde das Archiv `Karate_Kata_App.7z`: die ursprüngliche **Vanilla-JS-PWA „Kata Trainer“ v1.1.0**
(index.html, script.js, kata.js, style.css, serviceWorker.js, 27 Kata-PDFs).

Funktionen der Altversion: Zufalls-Kata als drehbare Karte (Wischen, Button, Auswahlliste), Rückseite mit Info,
Video- und PDF-Links, Kata des Monats, Filter-Einstellungen, Über-Seite.

## Gefundene Fehler und Schwachstellen → Lösung in v2.0.0

| # | Problem in v1.1.0 | Lösung |
|---|---|---|
| 1 | Drei Datenquellen (`kata.js`, `katas.js`, `katas.json`) mit unterschiedlichen Video-Links; geladen wurde nur `kata.js` | Eine Quelle: `public/data/katas.json` (Inhalte aus `kata.js`) |
| 2 | Tekki Sandan: YouTube-Link stand im PDF-Feld, DKV-Link leer → PDF-Button öffnete ein Video, vorhandenes PDF nie erreichbar | Link ins DKV-Feld, PDF verknüpft |
| 3 | Button „Bunkai“ öffnete das JKA-Kata-Video (falsch beschriftet) | Getrennt: „Video JKA“ und eigenes Feld `urlBunkai` (sonst Bunkai-Suche) |
| 4 | Ersatz-Suche `site:youtube.com/@Kanal` funktioniert in der YouTube-Suche nicht | Suche direkt im Kanal (`/@Kanal/search?query=…`), im Button als „Suche“ markiert |
| 5 | Service Worker „Cache-First für immer“: Updates kamen nie an; `kata.js`, PDFs, Icons fehlten im Cache, dafür ungenutzte `katas.json` | Angular Service Worker mit Versions-Hashes, Update-Hinweis, PDFs werden beim ersten Öffnen offline gespeichert |
| 6 | Google Fonts von Google-Servern: offline keine Schrift, Datenschutz (IP-Übertragung) | Schriften lokal über `@fontsource` (nur benötigte Zeichensätze) |
| 7 | Manifest: Erweiterungs-Feld `manifest_version`, nur ein 640×640-Icon (Textbanner, auf dem Homescreen unlesbar), Screenshot als „wide“ deklariert | Gültiges Manifest, neue Icons 192/512 + maskable + Apple-Touch-Icon aus dem Tiger-Logo, Screenshot „narrow“ |
| 8 | `JSON.parse` ohne Fehlerbehandlung → defekter localStorage legt die App lahm | `StorageService` mit Prüfung und try/catch; App-Daten-Persistenz angefordert |
| 9 | Kata des Monats mit lokalisiertem Text als Schlüssel („Dezember 2026“) | Schlüssel `YYYY-MM`, zusätzlich Verlauf der Vormonate |
| 10 | Einstellungen veränderten den Filter schon beim Anklicken, auch bei „Schließen“ ohne Speichern | Arbeitskopie, Übernahme erst bei „Speichern“; Speichern gesperrt, wenn nichts ausgewählt |
| 11 | Nach Durchlauf aller Katas konnte dieselbe Kata direkt zweimal kommen | Zufalls-Pool vermeidet direkte Wiederholung (mit Tests) |
| 12 | „Zurück zum Trainer“ aus „Kata des Monats“ lud versteckt die Monats-Kata | Eigener Button „Im Trainer üben“; Monats-Kata im Trainer mit Abzeichen |
| 13 | Menüpunkt „App beenden“: `window.close()` funktioniert in Browser/PWA nicht | Entfernt |
| 14 | Zoom gesperrt (`user-scalable=no`), `100vh` auf Handys zu hoch | Zoom erlaubt, `100dvh`, Safe-Area für Notch |
| 15 | Versionsnummer an drei Stellen verschieden (1.0.0 / 1.0.1 / 1.1.0) | Zentral in `version.ts` |
| 16 | Embusen-SVG per `innerHTML`, Links ohne `rel="noopener"` | SVG-Komponente, sichere Links |
| 17 | Wischgeste löste auch bei schrägem Scrollen aus; Karte nicht per Tastatur bedienbar | Nur klar horizontale Gesten; Enter/Leertaste dreht, Pfeiltasten wechseln |
| 18 | Taikyoku-Shodan-PDF doppelt so groß formatiert, 1,36 MB | Auf A4-Höhe skaliert, Graustufen, ~200 KB |
| 19 | Nijushiho-Kanji mit chinesischer Zeichenvariante 步 | Einheitlich 歩 (wie Gojushiho) |
| 20 | README als UTF-16 gespeichert (unlesbar) | Neue README |

Bewusst **nicht** geändert: Anzahl Moves und Dauer der Katas (Daten der App gelten als korrekt).

## Architektur v2.0.0

- Angular 18, Standalone Components, Signals, neue Control-Flow-Syntax, OnPush, lazy geladene Seiten
- Hash-Routing (GitHub Pages ohne 404-Trick): `#/kata`, `#/kata-des-monats`, `#/einstellungen`, `#/ueber`
- Alte Einstellungen (`kata_preferences`, `kata_of_the_month`) werden beim ersten Start übernommen
- GitHub-Actions-Workflow für Pages enthalten

## v2.1.0 – Trainingspläne (TrainingsplanLoader + Editor integriert)

Übernommen aus `TrainingsplanLoader.html`, `TrainingsplanEditor.html`, `trainingsdaten.schema.json` und der
Datenformat-Doku. Menüpunkt **Trainingspläne**, Routen `#/plaene`, `#/plaene/neu`, `#/plaene/<planId>`,
`#/plaene/<planId>/bearbeiten`. Das JSON-Format ist unverändert, vorhandene Dateien lassen sich direkt importieren.

| # | Problem in Loader/Editor | Lösung |
|---|---|---|
| 1 | Schema erlaubte bei `explanation` nur ein Objekt, Loader und Doku auch Listen (1–20) → VS Code meldete gültige Dateien als fehlerhaft | Schema korrigiert (`oneOf` Objekt oder Liste 1–20) |
| 2 | Zwei getrennte Prüfungen mit unterschiedlichen Regeln (Editor: Block- und Schritt-IDs gemeinsam, Loader getrennt) | Eine gemeinsame Prüfung für Import, Ansicht und Editor |
| 3 | Loader konnte nur einen Plan halten | Beliebig viele Pläne mit Übersicht, Import (auch mehrere Dateien), Export, Löschen |
| 4 | Editor → Loader nur über Download und erneutes Laden | „Speichern“ übernimmt den Plan direkt in die App |
| 5 | Editor baute bei jedem Klick die ganze Seite neu auf (Fokus und Scrollposition gingen verloren) | Angular-Komponente mit stabilen internen Kennungen |
| 6 | Datei irgendwo ins Editor-Fenster gezogen → Entwurf ohne Rückfrage ersetzt | Laden nur über „📂 Öffnen“, mit Rückfrage |
| 7 | Nur ein Editor-Entwurf für alles | Entwurf je Plan, wird beim Öffnen wiederhergestellt |
| 8 | Auf-/Zuklapp-Zustand als je ein localStorage-Eintrag pro Karte, wurde nie aufgeräumt | Ein Eintrag je Plan, wird mit dem Plan gelöscht |
| 9 | Automatisches Laden von `trainingsdaten.json` nur über Webserver | Optional mitgelieferte Pläne über `public/data/plans/index.json` |
| 10 | Drucken: nur sichtbarer Ausschnitt in der App-Hülle | Druckansicht über alle Seiten, alles aufgeklappt, ohne Bedienelemente |
| 11 | Eigenes helles Design | An das dunkle App-Design angepasst (Schrittnummern rot, Hinweise blau, Info-Box grün) |

Neue Tests: Plan-Prüfung (9) und Editor-Rundlauf Plan → Editor → Plan (5).

## v2.2.0 – Startseite und Karate-Fibel

- **Startseite** (`#/`): Kacheln Kata-Zufallsgenerator, Trainingspläne, Karate-Fibel; darunter die Kata des Monats.
  Menü: Start, Kata-Trainer, Kata des Monats, Trainingspläne, Karate-Fibel, Einstellungen, Über.
- **Fibel** (`#/fibel`, `#/fibel/<kapitel>?eintrag=<id>`): aus `karate_fibel.html` in `public/data/fibel.json` überführt
  (10 Kapitel, 47 Einträge in Kap. 1–9). Suche über alle Einträge inkl. Kata, Inhaltsverzeichnis mit aufklappbaren
  Einträgen, Sprungleiste je Kapitel, Vor/Zurück, Druckansicht. Wird erst beim Öffnen geladen.
- **Kata-Kapitel aus App-Daten**: Übersichtstabelle und 27 Kata-Einträge nutzen `katas.json` (Reihenfolge, Kanji,
  Bedeutung, Dauer, Moves, Embusen-Grafik, Video-/PDF-Links). Aus der Fibel stammen nur Untertitel und Beschreibung.
  Querverweise: Fibel → „Im Trainer üben“, Trainer-Kartenrückseite → „📖 In der Fibel“.
- **Bilder** optional in `public/img/fibel/` (gleiche Namen wie bisher); fehlende werden ausgeblendet.
- Das Umschalten auf das helle „Trainingsplan-Design“ der Fibel entfällt – die Fibel nutzt das App-Design.

| # | Problem in der Fibel | Lösung |
|---|---|---|
| 1 | Kata-Daten abweichend von der App (Moves bei Bassai Sho, Kanku Sho, Jitte, Jiin, Chinte, Meikyo, Wankan; Kanji bei Taikyoku Shodan 太初→太極, Bassai, Sochin; Dauer „ca. 45s“ u. ä.; Embusen-Grafiken teils falsch) | Kata-Kapitel vollständig aus `katas.json` |
| 2 | Happo-Infografik war per `data-chapter` Kapitel 10 zugeordnet | Kapitel 9 |
| 3 | Shoto Niju Kun Nr. 19: Kanji (線の伸縮、体の軽重) passten nicht zur Lesung „Chikara no …“ | 力の強弱、体の伸縮、技の緩急を忘るな, Übersetzung angepasst |
| 4 | Shoto Niju Kun Nr. 14: Kyo/Jitsu vertauscht („Fülle (Kyo)“) | Leere (Kyo) und Fülle (Jitsu) |
| 5 | Inline-Styles, `onerror`-Handler, eine 114-KB-Datei mit Bildern im Nebenordner | Saubere Daten (JSON), Bilder optional und offline erst bei Bedarf |

**Zu prüfen (App-Daten):** Die Fibel nannte bei einigen Kata andere Moves als die App (u. a. Kanku Sho 47 statt 39,
Wankan 24 statt 16, Bassai Sho 27 statt 28). Übernommen wurden die App-Werte; bei Abweichungen nur `katas.json` ändern.

## v2.3.0 – Umschaltbare Designs

- Drei Designs: **Dojo Dunkel** (Standard), **Trainingsplan** (Light Green nach Style-Dokumentation), **Hell & Blau** (neu, schlicht).
- Auswahl im Menü (kompakt) und in den Einstellungen; gespeichert, vor dem App-Start gesetzt (kein Aufflackern),
  Statusleistenfarbe passt sich an. Details und Regeln: `docs/DESIGNS.md`.
- Alle ~90 festen Farbwerte in Komponenten durch Design-Variablen ersetzt.
- Kontrast geprüft (≥ 4,5 : 1). Dabei im dunklen Design Rot für kleine Schrift leicht aufgehellt (`#f87171`) und
  Buttons leicht abgedunkelt (`#dc2626`) – vorher 3,8–3,9 : 1.
- Einstellungen: Seite scrollt als Ganzes, „Speichern“ bleibt unten sichtbar. Menü scrollt auf kleinen Handys.

## v2.3.1 – Korrekturen

- **Menü verschoben nach Wischen im Kata-Trainer:** Die herausfliegende Karte (translateX 150 %) machte die Seite breiter
  als den Bildschirm; mobile Browser vergrößerten daraufhin den Anzeigebereich und das Menü erschien verschoben bzw.
  abgeschnitten. Behoben mit `overflow-x: clip` im Trainer und im Inhaltsbereich (in Handy-Emulation geprüft: 806 → 412 px).
- **Kartenvorderseite:** Name, Bedeutung und Abzeichen „Kata des Monats“ stehen wieder mittig zwischen Kanji und Kennzahlen.

## v2.4.0 – Wald Dunkel und Icons

- Viertes Design **Wald Dunkel** (`forest`) nach `design/Designs im Karate-Do Trainer.md`; fehlende Werte (Kanji, Status,
  Fibel-Varianten) aus Dojo Dunkel abgeleitet und auf ≥ 4,5 : 1 geprüft. Design-Auswahl im Menü jetzt 2 × 2.
- Neue Icon-Komponente (`shared/icon`, Linien-Icons in Textfarbe statt Emojis).
- Trainingsplan-Ansicht: „Alle ausklappen/einklappen“ als reine Icons (Pfeile auseinander/zueinander), Download-Icon
  (Pfeil in Ablage) auch in Übersicht und Editor; Bearbeiten/Drucken/Hilfe ebenfalls als Linien-Icons.
  v2.4.1: alle Schaltflächen der Leiste nur noch als Icons (Name als Tooltip und für Screenreader).

## v2.5.0 – Fibel: Kapitel importieren und exportieren

- **Import** (Inhaltsverzeichnis, auch mehrere Dateien): einzelnes Kapitel, Liste, Export-Datei oder komplette `fibel.json`.
  Neue Kapitel werden immer hinten angehängt und weiternummeriert – die Nummer in der Datei wird ignoriert.
  Gespeichert in der App (`kdt.fibelChapters`), Kennzeichnung „eigenes“, löschbar (Nummern rücken nach).
- **Export**: Auswahlmodus im Inhaltsverzeichnis oder Download-Symbol auf der Kapitelseite; Kapitel behalten ihre Nummer.
  Kata-Kapitel exportierbar (mit Fibel-Texten), wird beim Import übersprungen.
- Prüfung mit Fundstelle; fehlerhafte Kapitel werden nicht halb übernommen; doppelte Eintrags-IDs werden angepasst.
- **Suchtext** wird automatisch aus dem HTML erzeugt, wenn `text` fehlt (auch für den Grundbestand).
- Neue Icons: Hochladen, Papierkorb. Neue Tests: 9 (Import/Export). Format-Doku: `docs/FIBEL_IMPORT_EXPORT.md`.

## v2.5.1 – Sprungmarken in direkt eingefügten Kapiteln

- Kapitel 11 „Hüfte, Hüfte, Hüfte“ wurde direkt in `fibel.json` eingefügt – ohne Eintrags-IDs. Beim Import werden IDs
  vergeben, beim Laden von `fibel.json` bisher nicht → alle Sprungmarken zeigten auf dasselbe Ziel („undefined“).
- Behoben: `normalizeFibelData` vervollständigt `fibel.json` beim Laden (Kapitel-ID/-Nummer, eindeutige Eintrags-IDs
  aus dem Titel, Standardfelder, Suchtext); vorhandene IDs bleiben, Kata-Sprungziele sind reserviert. 3 neue Tests.

## v2.5.2 – Fibel-Reihenfolge und Trainingsplan-Ansicht

- `fibel.json` vom Nutzer übernommen: Kapitel 10 „Hüfte, Hüfte, Hüfte“, Kata-Kapitel jetzt Kapitel 11 (`kapitel-11`).
- Verweise auf das Kata-Kapitel (Kata-Trainer → „📖 In der Fibel“) nutzen jetzt `#/fibel/kata` und finden das Kapitel mit
  `"kata": true` unabhängig von Nummer und Position (vorher fest `kapitel-10`).
- Trainingsplan-Ansicht: Button „Anwendung“ steht immer unten rechts in der Technik-Karte.

## v2.5.3 – Technik-Karten in der Trainingsplan-Ansicht

- Nummer und Name stehen als Kopfzeile auf einer Linie (vertikal mittig ausgerichtet), auch bei zweizeiligen Namen.
- Beschreibung, Hinweis (blau), „Anwendung“ und Erklärungen laufen darunter linksbündig über die volle Kartenbreite – mehr Platz auf dem Handy.

## v3.0 – Android-APK (Capacitor) wie im Fitness Trainer

Umbau nach dem Vorbild des Fitness Trainers (Repo `Muli242/fitness.trainer`): dieselbe App zusätzlich als APK.
Anleitung: `docs/ANDROID_APK.md`.

- **Build und Deployment:** `capacitor.config.ts` (App-ID `de.muli242.karatedotrainer`), Workflow `android-apk.yml`
  (APK als Release `v3.<Lauf-Nr.>`), `scripts/prepare-android.py` erzeugt die Android-Anpassungen bei jedem Build,
  feste Debug-Signatur `scripts/debug.keystore`. `deploy.yml` (Pages) nutzt jetzt `npm install` statt `npm ci`.
- **Versionsnummer** zählt automatisch: Workflow setzt `APP_VERSION`, `APP_BUILD` und `APP_REPO` in `version.ts`.
- **Update-Suche** (`core/native/apk-update.service.ts`): beim Start und unter „Über die App“, Hinweisleiste mit
  Herunterladen/Später. In der APK ist der Service Worker aus.
- **Zoom:** Pinch-Zoom in der WebView (MainActivity), Kata-Karte `touch-action: pan-y pinch-zoom`, zweiter Finger
  bricht das Wischen ab.
- **Statusleiste:** Plugin „ThemeBars“ färbt Status- und Navigationsleiste je Design, Symbole hell/dunkel passend;
  Start-Skript setzt Hintergrund und Leistenfarbe sofort (kein weißes Aufblitzen).
- **Export** (Pläne, Fibel-Kapitel) über das Teilen-Menü; **PDFs** öffnen in der PDF-App des Handys
  (`@capacitor-community/file-opener`), externe Links in YouTube-App/Browser; **Drucken** in der APK ausgeblendet.

## v3.x (15.12.2026) – Bildbetrachter, Zurück-Taste, Formen & Anwendung, Jahresplan

- **Bilder:** alle 31 Fibel-Bilder vorhanden, Verweise in `fibel.json` und Kata-Kapitel geprüft. Neuer **Bildbetrachter**:
  Bild antippen → Vollbild, Zwei-Finger-Zoom, Verschieben, Doppeltipp (1× ↔ 2,5×), Mausrad am PC; schließen mit ✕,
  Tipp neben das Bild, Esc oder Android-Zurück. Gilt für alle Fibel-Bilder und das Deckblatt.
- **Sprungmarken Kata-Trainer → Fibel:** Ursache war das Nachladen der (jetzt vollständigen) Bilder oberhalb des Ziels –
  der Inhalt rutschte nach dem Sprung nach unten. Jetzt: sofortiger Sprung, danach bis zu 3 s Nachjustieren bei jeder
  Höhenänderung (abbrechbar durch eigenes Scrollen); erneuter Sprung zum selben Eintrag funktioniert ebenfalls.
- **Android-Zurück** (`core/native/back-navigation.service.ts`, `@capacitor/app`): schließt zuerst Bildbetrachter, Dialoge,
  Floating-Menü bzw. Hauptmenü, sonst eine Ebene höher (Fibel-Kapitel → Inhaltsverzeichnis, Plan bearbeiten → Plan →
  Liste, Jahresplan → Einstellungen, sonst → Start). Auf der Startseite wird die App in den Hintergrund gelegt, nicht beendet.
- **„Trainingspläne“ heißt jetzt „Formen & Anwendung“** (Menü, Startseite, Titel; Adresse `#/formen`, alte `#/plaene`-Links
  leiten weiter). Ein neuer Abschnitt „Trainingspläne“ folgt im nächsten Update.
- **Ordner wie im Fitness Trainer:** eine Ordnerebene, auf-/zuklappbar, per Ziehgriff ⠿ sortierbar, Menü ⋮ (Umbenennen,
  Löschen – Pläne bleiben erhalten). Pläne: Menü ⋮ mit Bearbeiten, Exportieren, In Ordner verschieben, Nach oben/unten,
  Löschen; Reihenfolge per Ziehen (vorher alphabetisch – einmalig übernommen). Speicher: `kdt.planFolders`,
  `kdt.planFoldersOpen`, Ordner je Plan in `folderId` (nicht Teil der exportierten Plan-Datei).
- **Floating-Menü (+)** in der Liste: Neuer Plan, Importieren, Neuer Ordner, Hilfe & Legende. Die bisherigen Schaltflächen
  und das Ablagefeld für Dateien entfallen.
- **Kata des Monats:** Planung nur noch unter *Einstellungen → Kata des Monats* (`#/einstellungen/kata-des-monats`):
  Jahresansicht mit Jahreswechsel, jeder Monat editierbar (auch im Voraus und rückwirkend), „Freie Monate zufällig füllen“
  (ab aktuellem Monat, Kata-Auswahl des Zufallsgenerators, möglichst ohne Wiederholung), Historie, Export/Import als JSON
  (`kata-des-monats.json`, Import ergänzt/überschreibt Monate, akzeptiert auch Kata-Namen). Die Seite *Kata des Monats*
  zeigt nur noch an (plus Vorschau auf den nächsten Monat). 6 neue Tests.
- **Build:** APK bei jedem Push auf `main`, GitHub Pages nur von Hand (seit v3.0).

## v3.x (15.12.2026, 2) – Ausrichtung, Daten, Trainingspläne (vorbereitet), neue Startseite

- **Einstellungen → Ausrichtung** wie im Fitness Trainer: Automatisch / Hochformat fest / Querformat fest
  (`core/native/orientation.service.ts`, `@capacitor/screen-orientation`); gilt je Gerät, wird nicht exportiert.
- **Neuer Menüpunkt „Daten“** (`#/daten`): eine Sicherungsdatei `karate-do-daten-<Datum>.json` mit wählbaren Teilen –
  Formen & Anwendung (Pläne inkl. Ordner und Reihenfolge), eigene Fibel-Kapitel, Kata des Monats (Jahresplan & Historie),
  Einstellungen (Design, Kata-Auswahl des Zufallsgenerators). Beim Import zeigt die App, was in der Datei steckt, und
  übernimmt die gewählten Teile (gleiche Pläne/Kapitel/Monate ersetzt, neue ergänzt). Nicht enthalten: alles, was fest
  zur App gehört (Kata-Daten, PDFs, Bilder, Fibel-Grundbestand, mitgelieferte Pläne) und die Bildschirmausrichtung.
- **Neuer Menüpunkt „Trainingspläne“** (`#/trainingsplaene`): vorerst Platzhalter „in Vorbereitung“, Kachel auf der Startseite.
- **Startseite:** vier Kacheln mit Titel, betonter Zeile, Beschreibung und Kennzahl – Kata Trainer, Formen & Anwendung,
  Trainingspläne, Karate-Fibel. „Kata des Monats noch nicht festgelegt“ führt direkt zum Jahresplan.

## v3.x (15.12.2026, 3) – Trainingsplan-Generator, neue Kopfzeile

- **Kopfzeile:** mittig „Karate Trainer“, darunter „KARATE-DO 空手道“, ohne Tiger. **Startseite:** Tiger links in der
  bisherigen Kopfzeilen-Größe, daneben 空手道, darunter die Begrüßung.
- **Trainingspläne** (`#/trainingsplaene`, Nachfolger von `SuperGenerator.html`, Umsetzung nach
  *Analyse Trainingsplan-Generator*): Übersicht mit Ordnern, Ziehen, Menü ⋮, Floating-Menü (Neu, Import, Ordner, nach
  Datum sortieren), Kalenderblatt und „nächstes Training“ (auch auf der Startseite). Ansicht getrennt vom Editor,
  Bausteine Abschnitt / Infobox / Fokus-Block / Text-Trenner, Level-Blöcke, Verweise auf Fibel, Kata und Formen &
  Anwendung, auf-/zuklappbar. Editor mit Entwurf je Plan, Rückfragen, Ziehgriff, Format-Knöpfen (immer am Zeilenanfang).
  Textformat per Strukturbaum und Template (kein innerHTML). Minuten als Zahl, Gesamtdauer berechnet, Nummern automatisch.
  Import auch alter Generator-Dateien (Minuten aus Dauer-Text, theme/collapsed verworfen, feste Nummern entfernt).
  Neues Format `schemaVersion: 1` mit Schema `public/data/trainingsplan.schema.json`, Doku `docs/TRAININGSPLAENE.md`.
  In „Daten“ als Teil „Trainingspläne“. 7 neue Tests.
- **PDF in der APK:** neues Plugin „WebPrint“ (Android-Druckdienst, „Als PDF speichern“) – gilt für Trainingspläne und
  jetzt auch wieder für „Formen & Anwendung“.
- **Zurück-Taste:** Trainingsplan bearbeiten → Ansicht → Übersicht → Start.
- **Korrektur (15.12.2026, 4):** In Listen mit Unterpunkten brach die Textdarstellung nach dem ersten Punkt ab (Vorlage und
  Variable hießen gleich) – betraf Ansicht und PDF. PDF jetzt in den Farben des gewählten Designs statt schwarz-weiß
  (helles Papier, `--accent-strong` für Titel, Nummern, Dauer, Tags, Linien; Hintergründe werden mitgedruckt).
- **PDF-Rahmen (15.12.2026, 5):** Der Seitenrand wurde in der APK mit dem dunklen Design-Hintergrund gedruckt (schwarzer
  Rahmen). Jetzt: ganzes Blatt per `@page` hell in der Design-Farbe (14 % `--accent-strong`), Inhalt als weiße Karte mit
  runden Ecken, `box-decoration-break: clone` für jede Seite. Die `@page`-Regel setzt die Plan-Ansicht nur, solange sie offen ist.
- **PDF-Aufteilung (15.12.2026, 6):** Rand 6 mm statt 10 mm, Karte füllt die ganze A4-Seite (min. 283 mm), Abstände der
  App-Hülle im Druck entfernt, Schrift 17 px statt 16 px. Graue Streifen oben/unten im Samsung-PDF-Reader sind dessen
  Hintergrund (Tablet höher als A4), nicht Teil des PDFs.
- **HTML-Export (15.12.2026, 7):** Entscheidung geändert – zusätzlich eigenständige HTML-Datei je Trainingsplan
  (`core/utils/dojo-html.utils.ts`, eine Datei, Design-Farben eingebettet, alles maskiert, für Handy und A4-Druck).
  Export über Leiste der Ansicht und Menü ⋮ der Übersicht, in der APK über das Teilen-Menü. 1 neuer Test.
- **Weißes Blatt (15.12.2026, 8):** Getönter Seitenrand und Rahmen der Inhaltskarte entfernt – Druck/PDF aus der App und HTML-Export sind jetzt weiß mit 10 mm Rand.
- **Anweisungsbox (15.12.2026, 9):** Abschnitte haben neben Level-Blöcken und Verweisen jetzt beliebig viele
  Anweisungsboxen (`instructions: [{ title?, content }]`, Textformat wie Inhalt; leere Überschrift = „Anweisung“).
  Darstellung in Warnfarbe (`--warn`) mit 📣, in Ansicht, Druck/PDF und HTML-Export; Schema ergänzt. 1 neuer Test.

## v3.x (16.12.2026) – Trainingsplan-Editor flexibel (Datenformat Version 2)

- **Elemente statt fester Felder:** Jeder Baustein (Abschnitt, Infobox, Fokus-Block, Text/Trenner) hat eine frei
  sortierbare Liste `items` mit Text, Level-Block, Anweisung, Tabelle und Verweisen – beliebig viele, beliebige Reihenfolge.
- **Verschieben:** Elemente am Griff ⠿ ziehen, auch in andere aufgeklappte Bausteine (neue Direktive
  `shared/drag-list/drag-group.directive.ts`, Einfüge-Linie zeigt das Ziel); Menü ⋮: Nach oben/unten (am Rand in den
  Nachbar-Baustein), „Verschieben nach …“ (jeder Baustein), Duplizieren, Löschen. Bausteine zusätzlich „Neuer Abschnitt darunter“.
- **Tags** an jedem Baustein (Enter/Komma, umsortierbar), in der Ansicht unter dem Titel. Der einzelne Tag des
  Fokus-Blocks geht darin auf.
- **Anweisung:** kein festes Symbol mehr (📣 entfällt); Überschrift und Symbol optional, Text mit Listen.
- **Tabelle:** 3 Spalten, Kopfzeile abschaltbar, Zeilen nach Bedarf (einfügen darüber/darunter, verschieben, löschen),
  Zellen mit Textformat; in Ansicht, Druck/PDF und HTML-Export.
- **Format Version 2** (`schemaVersion: 2`, Schema neu). Version 1 und alte Generator-Dateien werden beim Import, gespeicherte
  Pläne und Entwürfe beim Start umgewandelt. Export immer Version 2. Neue Tests: Umwandlung, Tabellen/Tags, Verschieben (3).

## Offene Punkte / nächste Schritte

1. **Trainingspläne im Training testen**; Import einer echten Datei des alten Generators prüfen (Feldnamen wurden aus der Analyse abgeleitet, `SuperGenerator.html` lag nicht vor). Hintergrund: `claude/Analyse Trainingsplan-Generator.md`
2. Neue `package-lock.json` nach dem nächsten lokalen `npm install` committen
3. Moves-Abweichungen (siehe v2.2.0) einmal gegenprüfen
4. Bilder für künftige eigene Fibel-Kapitel im Bildverzeichnis (Abschnitt 5) eintragen
5. Optional: Mitgelieferte Pläne (`public/data/plans/`) um `kihon_bunkai_7_9_12.json` ergänzen
6. Optional: Ordner auch in der Fibel
