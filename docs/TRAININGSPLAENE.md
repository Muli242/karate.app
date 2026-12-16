# Trainingspläne (Dojo) – Bedienung und Datenformat

Stand: 16.12.2026 · Menü **Trainingspläne** (`#/trainingsplaene`) · Nachfolger des Trainingsplan-Generators (`SuperGenerator.html`).
Hintergrund und Entscheidungen: *claude/Analyse Trainingsplan-Generator.md*.

## Bedienung

- **Übersicht:** Ordner (eine Ebene), Ziehgriff ⠿ zum Sortieren, Menü ⋮ je Plan (Bearbeiten, Duplizieren, Exportieren,
  In Ordner verschieben, Nach oben/unten, Löschen). Floating-Menü (+): Neuer Trainingsplan, Importieren, Neuer Ordner,
  Nach Datum sortieren. Das Datum steht als Kalenderblatt vorn; der nächste anstehende Plan ist hervorgehoben und
  erscheint auf der Startseite („nächstes Training“).
- **Ansicht:** Kopf mit Titel, Untertitel, Datum und Gesamtdauer. Bausteine auf-/zuklappbar (Zustand je Plan, nicht in
  der Datei). Leiste: alle auf, alle zu, Bearbeiten, Export (JSON), **HTML-Seite**, **Drucken / als PDF speichern**.
- **HTML-Export** (Leiste oder Menü ⋮ in der Übersicht): eine einzelne HTML-Datei ohne weitere Abhängigkeiten, in den
  Farben des gewählten Designs. In der APK über das Teilen-Menü (in Dateien/Drive speichern, senden oder mit Chrome
  öffnen). Die Seite passt sich dem Handy an; im Browser gedruckt ergibt sie ein schlichtes weißes A4-PDF
  (10 mm Rand, kein äußerer Rahmen). Verweise erscheinen als Klartext („Siehe: …“), weil Links in die App außerhalb der App nicht gehen.
- **PDF:** Im Browser über den Druckdialog. In der APK öffnet sich der Android-Druckdienst – dort als Drucker
  **„Als PDF speichern“** wählen. Gedruckt wird immer alles aufgeklappt, in den Farben des gewählten Designs: weißes A4-Blatt
  mit 10 mm Rand, ohne äußeren Rahmen oder getönten Hintergrund; Schrift fürs Papier etwas größer;
  Akzentfarbe für Titel, Nummern, Dauer, Tags, Randlinien und Aufzählungszeichen, getönte Kopfzeilen.
- **Editor:** getrennt von der Ansicht (keine Live-Vorschau). Jede Änderung wird sofort als Entwurf gesichert; beim
  nächsten Öffnen wird ein nicht gespeicherter Entwurf angeboten (Wiederherstellen / Verwerfen). Löschen und Abbrechen
  fragen nach. Bausteine per Ziehgriff ⠿ oder Menü ⋮ verschieben, duplizieren, löschen, „Neuer Abschnitt darunter“;
  im Editor einzeln auf-/zuklappbar.
- **Elemente frei anordnen:** Jeder Baustein enthält eine Liste von Elementen – Text, Level-Block, Anweisung, Tabelle,
  Verweise – in beliebiger Reihenfolge und Anzahl (Knöpfe „＋ …“ unter dem Baustein). Verschieben:
  - am Griff ⠿ ziehen – innerhalb des Bausteins **und in andere (aufgeklappte) Bausteine**;
  - Menü ⋮ des Elements: Nach oben/unten (am Rand weiter in den vorigen bzw. nächsten Baustein), **Verschieben nach …**
    (Auswahl des Ziel-Bausteins, auch eingeklappte), Duplizieren, Löschen (leere Elemente ohne Rückfrage).
- **Tags** an jedem Baustein: eintippen und Enter (oder Komma), mehrere mit Komma; mit ‹ › umsortieren, ✕ entfernt.
  In der Ansicht unter dem Titel.
- **Import:** neue Dateien und Dateien des alten Generators. Gibt es den Plan schon, fragt die App vor dem Ersetzen.

## Bausteine

| Typ | Kopf | Darstellung |
|---|---|---|
| `section` Abschnitt | Titel, Minuten, Anzeigetext (optional), Tags | Karte mit Nummer und Dauer-Abzeichen |
| `infobox` Infobox | Titel, Tags | getönte Box (z. B. Legende) |
| `highlight` Fokus-Block | Titel, Tags | Randlinie links |
| `note` Text / Trenner | Überschrift (leer = nur Linie), Tags | Zwischenüberschrift mit Linie |

Alle Bausteine haben dieselben **Elemente** (`items`), frei sortierbar und zwischen Bausteinen verschiebbar:

| Element | Felder | Darstellung |
|---|---|---|
| `text` Text | Text | Absätze und Listen |
| `level` Level-Block | Titel, Tag, Beschreibung | Kasten mit Titel und Tag (z. B. „Anfänger · 9.–7. Kyu“) |
| `instruction` Anweisung | Überschrift (optional), Symbol (optional, z. B. 🔔), Text – auch als Liste | gelb-orange Box; ohne Überschrift steht das Symbol links neben dem Text, ohne Symbol gibt es keins |
| `table` Tabelle | Kopfzeile (abschaltbar), Zeilen mit je 3 Zellen | Tabelle; Zeilen über ⋮ einfügen (darüber/darunter), verschieben, löschen |
| `links` Verweise | Fibel-Kapitel, Kata, Plan aus „Formen & Anwendung“ | Chips (in der App antippbar), im HTML-Export „Siehe: …“ |

**Textformat** (Text, Beschreibung, Anweisung, Tabellenzellen): `**fett**`, Listen mit `- `, Unterpunkte mit `  - `
(zwei Leerzeichen), Leerzeile = neuer Absatz. Die Knöpfe „• Liste“ und „↳ Unterpunkt“ setzen das Zeichen immer an den Zeilenanfang.

**Nummerierung und Dauer:** Nummern vergibt die App (abschaltbar), die Gesamtdauer ist die Summe der Minuten.

## Datenformat (Version 2)

Schema: `public/data/trainingsplan.schema.json`. Dateien der Version 1 (Felder `content`, `levels`, `instructions`,
`links`, `tag`) werden beim Import und beim Start der App automatisch umgewandelt: Text → Level-Blöcke → Anweisungen →
Verweise, `tag` → `tags`.

```json
{
  "schemaVersion": 2,
  "planId": "montag-kyu-2026-12-14",
  "title": "Montagstraining Kyu-Gruppe",
  "subtitle": "Schwerpunkt Hüfteinsatz",
  "date": "2026-12-14",
  "showTotal": true,
  "numbering": true,
  "blocks": [
    { "id": "sec-aufw", "type": "section", "title": "Aufwärmen", "minutes": 15,
      "items": [{ "id": "i1", "kind": "text", "text": "- Laufen\n- Mobilisation\n  - Hüfte\n  - Schultern" }] },
    { "id": "sec-kihon", "type": "section", "title": "Kihon", "minutes": 20, "tags": ["Kihon", "alle Gürtel"],
      "items": [
        { "id": "i2", "kind": "table", "head": ["Technik", "Stand", "Wdh."],
          "rows": [["**Oi-zuki**", "Zenkutsu-dachi", "10×"], ["Mae-geri", "Kokutsu-dachi", "5× je Seite"]] },
        { "id": "i3", "kind": "instruction", "title": "Ablauf", "text": "- auf Zählung\n- zurück in Kamae" }
      ] },
    { "id": "sec-kum", "type": "section", "title": "Kumite", "minutes": 9, "durationText": "3 × 3 Min.", "tags": ["Partner"],
      "items": [
        { "id": "i4", "kind": "level", "title": "Anfänger", "tag": "9.–7. Kyu", "text": "**Gohon Kumite** Jodan/Chudan" },
        { "id": "i5", "kind": "instruction", "icon": "🔔", "text": "Nach jeder Runde **Partnerwechsel**" },
        { "id": "i6", "kind": "links", "links": [{ "kind": "fibel", "ref": "kapitel-10" }, { "kind": "kata", "ref": "heian-shodan" }] }
      ] },
    { "id": "info-leg", "type": "infobox", "title": "Legende", "items": [{ "id": "i7", "kind": "text", "text": "**EX** = Exercise-Block" }] },
    { "id": "note-1", "type": "note", "title": "Abschluss", "items": [{ "id": "i8", "kind": "text", "text": "Mokuso, Dojo Kun" }] }
  ]
}
```

Nicht in der Datei: Ordner, Reihenfolge in der Übersicht, Auf-/Zuklapp-Zustand, Farbschema.

## Alte Generator-Dateien

Werden beim Import umgewandelt: Minuten aus dem Dauer-Text („15 Min.“ → 15, „3x3 Min.“ → 9, „1 Std.“ → 60,
„10–15 Min.“ → 15); ist der Text mehr als „N Min.“, bleibt er als Anzeigetext erhalten. `theme` und `collapsed` werden
verworfen, fehlende IDs ergänzt, doppelte umbenannt. Stehen feste Nummern in allen Abschnittstiteln („3. Hauptteil“),
werden sie entfernt und die automatische Nummerierung eingeschaltet. Unbekannte Bausteintypen werden mit Fundstelle
gemeldet; der Plan wird dann nicht übernommen.

## Speicher (localStorage)

`kdt.dojoPlans` (Pläne mit Ordner), `kdt.dojoFolders`, `kdt.dojoFoldersOpen`, `kdt.dojoPlanUi` (eingeklappte Bausteine),
`kdt.dojoDraft:<Kennung>` bzw. `kdt.dojoDraft:neu` (Entwürfe). In der Sicherungsdatei unter *Daten* als Teil
„Trainingspläne“ (`dojoFolders`, `dojoPlans`).
