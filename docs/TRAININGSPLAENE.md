# Trainingspläne (Dojo) – Bedienung und Datenformat

Stand: 15.12.2026 · Menü **Trainingspläne** (`#/trainingsplaene`) · Nachfolger des Trainingsplan-Generators (`SuperGenerator.html`).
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
  fragen nach. Bausteine per Ziehgriff oder Menü ⋮ verschieben, duplizieren, löschen; im Editor einzeln auf-/zuklappbar.
- **Import:** neue Dateien und Dateien des alten Generators. Gibt es den Plan schon, fragt die App vor dem Ersetzen.

## Bausteine

| Typ | Felder | Darstellung |
|---|---|---|
| `section` Abschnitt | Titel, Minuten, Anzeigetext (optional), Inhalt, Level-Blöcke (Titel, Tag, Beschreibung), Anweisungsboxen (Überschrift, Text), Verweise | Karte mit Nummer und Dauer-Abzeichen; Anweisungsbox gelb-orange mit 📣 |
| `infobox` Infobox | Titel, Inhalt, Verweise | getönte Box (z. B. Legende) |
| `highlight` Fokus-Block | Titel, Tag, Inhalt, Verweise | Randlinie links |
| `note` Text / Trenner | Überschrift (leer = nur Linie), Text | Zwischenüberschrift mit Linie |

**Anweisungsbox** (nur Abschnitt, beliebig viele): Ansage an die Gruppe, z. B. Ablauf, Paarbildung, Partnerwechsel.
Überschrift optional (leer = „ANWEISUNG“). Reihenfolge im Abschnitt: Inhalt → Level-Blöcke → Anweisungsboxen → Verweise.

**Textformat** (Inhalt, Level-Beschreibung und Anweisungsbox): `**fett**`, Listen mit `- `, Unterpunkte mit `  - ` (zwei Leerzeichen),
Leerzeile = neuer Absatz. Die Knöpfe „• Liste“ und „↳ Unterpunkt“ setzen das Zeichen immer an den Zeilenanfang.

**Verweise:** Fibel-Kapitel, Kata (öffnet den Kata-Trainer) oder Plan aus „Formen & Anwendung“ – Auswahl aus Listen.

**Nummerierung und Dauer:** Nummern vergibt die App (abschaltbar), die Gesamtdauer ist die Summe der Minuten.

## Datenformat (Version 1)

Schema: `public/data/trainingsplan.schema.json`

```json
{
  "schemaVersion": 1,
  "planId": "montag-kyu-2026-12-14",
  "title": "Montagstraining Kyu-Gruppe",
  "subtitle": "Schwerpunkt Hüfteinsatz",
  "date": "2026-12-14",
  "showTotal": true,
  "numbering": true,
  "blocks": [
    { "id": "sec-aufw", "type": "section", "title": "Aufwärmen", "minutes": 15, "content": "- Laufen\n- Mobilisation\n  - Hüfte\n  - Schultern" },
    { "id": "sec-kum", "type": "section", "title": "Kumite", "minutes": 9, "durationText": "3 × 3 Min.",
      "levels": [
        { "title": "Anfänger", "tag": "9.–7. Kyu", "description": "**Gohon Kumite** Jodan/Chudan" },
        { "title": "Fortgeschrittene", "tag": "ab 6. Kyu", "description": "Kihon Ippon Kumite" }
      ],
      "instructions": [{ "title": "Ablauf", "content": "- nach jeder Runde **Partnerwechsel**" }],
      "links": [{ "kind": "fibel", "ref": "kapitel-10" }, { "kind": "kata", "ref": "heian-shodan" }] },
    { "id": "info-leg", "type": "infobox", "title": "Legende", "content": "**EX** = Exercise-Block" },
    { "id": "hl-1", "type": "highlight", "title": "Fokus des Tages", "tag": "Hüfte", "content": "Hüfte vor Arm" },
    { "id": "note-1", "type": "note", "title": "Abschluss", "content": "Mokuso, Dojo Kun" }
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
