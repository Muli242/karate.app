# Karate-Fibel: Kapitel importieren und exportieren

Stand: v2.5.2 · Zu finden in der App unter **Karate-Fibel → Inhaltsverzeichnis** (Schaltflächen unter der Suche)
und auf jeder Kapitelseite (Download-Symbol oben rechts).

## So funktioniert es

| Aktion | Wo | Ergebnis |
|---|---|---|
| **Importieren** | Inhaltsverzeichnis → *Importieren* (auch mehrere Dateien) | Gültige Kapitel werden **hinten angehängt** und fortlaufend nummeriert (derzeit ab 12). Die Kapitelnummer in der Datei wird ignoriert. |
| **Exportieren (Auswahl)** | Inhaltsverzeichnis → *Exportieren* → Kapitel ankreuzen → *Exportieren* | Eine JSON-Datei mit allen gewählten Kapiteln. Die Kapitel **behalten ihre Nummer**. |
| **Einzelnes Kapitel exportieren** | Kapitelseite → Download-Symbol | JSON-Datei mit diesem Kapitel, z. B. `fibel-kapitel-11_kumite-partnerformen.json` |
| **Eigenes Kapitel löschen** | Inhaltsverzeichnis → Papierkorb-Symbol (nur bei Kapiteln mit „eigenes“) | Nachfolgende eigene Kapitel rücken in der Nummerierung auf. |

- Importierte Kapitel werden **in der App auf dem Gerät** gespeichert (wie die Trainingspläne). Auf ein anderes Gerät kommen sie per Export → Import.
- Die mitgelieferten Kapitel (aus `fibel.json`, derzeit 1–11) können exportiert, aber nicht gelöscht werden.
- Das **Kata-Kapitel** wird aus den Kata-Daten der App erzeugt. Es lässt sich exportieren (inkl. der Fibel-Texte je Kata), wird beim Import aber übersprungen.
- Kapitel mit Fehlern werden **nicht halb** übernommen – die rote Meldung nennt die Stelle (z. B. `kumite.json, Kapitel 1 → Eintrag 3`).
- Bereits vergebene Eintrags-IDs werden automatisch angepasst (gelber Hinweis). Die Suche findet neue Einträge sofort.

## Alternative: Kapitel fest in die App aufnehmen

Statt per Import auf jedem Gerät kann ein Kapitel auch direkt in `public/data/fibel.json` (Liste `chapters`) eingefügt
und gepusht werden – dann ist es auf **allen Geräten** automatisch vorhanden, wie die übrigen mitgelieferten Kapitel.

- Das Kapitel-Objekt hat dasselbe Format wie beim Import (siehe unten). Die Reihenfolge in der Liste bestimmt die Reihenfolge in der App;
  das Kata-Kapitel (`"kata": true`) darf an beliebiger Stelle stehen – Verweise darauf (z. B. „📖 In der Fibel“ im Kata-Trainer) finden es automatisch.
- Fehlende Angaben ergänzt die App beim Laden: Kapitel-ID (`kapitel-<nr>`), fortlaufende Nummer, Eintrags-IDs aus
  dem Titel (Sprungmarken), Standardfelder und Suchtext. Vorhandene IDs bleiben unverändert.
- Wer Sprungziele dauerhaft stabil halten will (z. B. bei späteren Titeländerungen), gibt `id` beim Kapitel und bei den Einträgen selbst an.

## Was importiert werden kann

Eine JSON-Datei mit **einem Kapitel**, einer **Liste von Kapiteln**, einer **Export-Datei der App** oder einer kompletten `fibel.json`.

### Einzelnes Kapitel (Minimalbeispiel)

```json
{
  "title": "Kumite – Partnerformen",
  "kanji": "組手",
  "entries": [
    {
      "title": "Gohon-Kumite",
      "subtitle": "Fünfschritt-Partnerübung",
      "kanji": "五本組手",
      "variant": "principle",
      "html": "<div class=\"entry-section-title\">Ablauf</div><p>Uke greift fünfmal mit <strong>Oi-Zuki</strong> an …</p><ul><li>Jodan</li><li>Chudan</li></ul>"
    },
    {
      "kind": "box",
      "variant": "orange",
      "icon": "💡",
      "title": "Merksatz",
      "html": "<p>Distanz vor Technik.</p>"
    }
  ]
}
```

### Mehrere Kapitel

```json
[
  { "title": "Kumite – Partnerformen", "kanji": "組手", "entries": [ … ] },
  { "title": "Kihon – Grundschule", "kanji": "基本", "entries": [ … ] }
]
```

## Felder

### Kapitel

| Feld | Pflicht | Bedeutung |
|---|---|---|
| `title` | ja | Kapiteltitel |
| `kanji` | nein | Kanji rechts neben dem Titel |
| `entries` | nein | Liste der Einträge (leer erlaubt, dann gelber Hinweis) |
| `number`, `id` | nein | Werden beim Import ignoriert (Nummer = fortlaufend, ID aus dem Titel) |

### Eintrag

| Feld | Pflicht | Bedeutung |
|---|---|---|
| `title` | ja | Überschrift der Karte |
| `html` | ja | Inhalt als einfaches HTML (siehe unten) |
| `subtitle` | nein | Untertitel (kursiv) |
| `kanji` | nein | Kanji rechts in der Kopfzeile |
| `kind` | nein | `entry` = Begriffskarte (Standard), `box` = Infobox |
| `variant` | nein | Farbe – Karten: `ethik`, `principle`, `biomechanics`, `bunkai`, `raum`, `fussarbeit`; Infoboxen: `orange`, `teal`; leer = Akzentfarbe des Designs |
| `icon` | nein | Symbol vor dem Titel einer Infobox, z. B. `"📜"` |
| `image` | nein | Dateiname eines Bildes in `public/img/fibel/` (Bilder werden nicht mit importiert) |
| `id` | nein | Sprungziel; fehlt sie, wird sie aus dem Titel gebildet |
| `text` | nein | Suchtext – wird automatisch aus `html` erzeugt |

### Erlaubtes HTML im Feld `html`

`<p>`, `<strong>`, `<em>`, `<br>`, `<ul>`/`<ol>`/`<li>` sowie diese Klassen:

- `<div class="entry-section-title">Abschnitt</div>` – Zwischenüberschrift (Großbuchstaben, Akzentfarbe)
- `<div class="rule-item"><div class="rule-jp">一、 …</div><div class="rule-de">Erstens: …</div></div>` – Regelzeile wie beim Dojo-Kun

Anführungszeichen im HTML müssen in JSON mit `\"` geschrieben werden. Skripte, Inline-Styles und Event-Handler werden beim Anzeigen entfernt.

## Export-Format (zur Information)

```json
{
  "format": "karate-fibel-kapitel",
  "version": 1,
  "exportedAt": "2026-12-04T19:30:00.000Z",
  "chapters": [ { "id": "…", "number": 11, "title": "…", "kanji": "…", "entries": [ … ] } ],
  "kata": { "heian-shodan": { "subtitle": "…", "description": "…" } }
}
```

`kata` ist nur enthalten, wenn das Kata-Kapitel exportiert wurde.
