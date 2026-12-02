# Dokumentation: Aufbau der Trainingsdaten (`trainingsdaten.json`)

Diese Dokumentation beschreibt den Aufbau der JSON-Dateien für die Trainingspläne im **Karate-Do Trainer** (Menü „Trainingspläne“). Das Format ist unverändert zum früheren `TrainingsplanLoader.html` – vorhandene Dateien lassen sich direkt importieren.

---

## 1. Dateien im Überblick

* **Karate-Do Trainer → „Trainingspläne“**: Übersicht, Ansicht (früher `TrainingsplanLoader.html`) und Editor (früher `TrainingsplanEditor.html`) in einer App. Pläne werden in der App gespeichert und sind offline verfügbar.
* **Plan-Dateien** (z. B. `kihon_bunkai_7_9_12.json`): beliebig viele, jede mit eigener `planId`. Import über „📂 Importieren“ oder Drag & Drop, Export über „⬇“.
* **`trainingsdaten.schema.json`**: JSON Schema für Autovervollständigung und Fehlerprüfung in VS Code. Muss im selben Ordner wie die JSON-Datei liegen (exportierte Dateien verweisen per `$schema` darauf).
* **Mitgelieferte Pläne** (optional): JSON-Datei nach `public/data/plans/` legen und in `public/data/plans/index.json` eintragen, z. B. `[{ "file": "kihon_bunkai_7_9_12.json", "title": "Kihon & Bunkai 7 | 9 | 12" }]`. Sie erscheinen dann in der Übersicht unter „Mitgelieferte Pläne“.

---

## 2. Aufbau der JSON-Datei

Jede Trainingsdatei besteht auf oberster Ebene aus drei Pflichtbereichen: `meta`, `goal` und `blocks`. Optional steht davor der Verweis `$schema`.

```json
{
  "$schema": "./trainingsdaten.schema.json",
  "meta": {
    "planId": "kihon-7-9-12",
    "pageTitle": "Kihon • sieben neun zwölf",
    "icon": "🥋",
    "title": "Kihon & Bunkai • 7 | 9 | 12"
  },
  "goal": {
    "heading": "Info: umfassender Kihon-Ablauf",
    "points": [
      "Erster Stichpunkt",
      "Zweiter Stichpunkt"
    ]
  },
  "blocks": [
    {
      "id": "parent-0",
      "title": "Vorbereitung",
      "kanji": "準備",
      "defaultExpanded": true,
      "steps": [
        {
          "id": "p0-s1",
          "number": 1,
          "title": "Gedan-Barai",
          "desc": "aus Yoi/Shizentai vorwärts Zenkutsu-Dachi → Shomen",
          "tag": "✅ Hüfte: Shomen → Hanmi",
          "explanation": {
            "general": "Allgemeine Erklärung der Technik.",
            "tori": "Aktion des Ausführenden (Tori).",
            "uke": "Aktion des Partners (Uke)."
          }
        }
      ]
    }
  ]
}
```

---

## 3. Feldbeschreibung im Detail

Alle Texte sind **reiner Text**. Zeichen wie `<`, `>` und `&` werden normal angezeigt; HTML-Tags in den Texten werden nicht interpretiert.

### Bereich `meta` (Kopfbereich)
| Feld | Typ | Pflicht? | Beschreibung |
| :--- | :--- | :---: | :--- |
| `icon` | Text | Ja | Emoji oder Symbol links im Header (z. B. `"🥋"`). |
| `title` | Text | Ja | Zentrierte Überschrift im Header und Name in der Planübersicht. Lange Titel werden umgebrochen. |
| `pageTitle` | Text | Nein | Titel im Browser-Tab. Wenn weggelassen, wird `title` verwendet. |
| `planId` | Text | Nein | Eindeutige Kennung des Plans (nur Buchstaben, Ziffern, `-`, `_`). Sie identifiziert den Plan in der App (auch in der Adresse, z. B. `#/plaene/kihon-7-9-12`). Ein Import mit gleicher `planId` ersetzt den vorhandenen Plan. Fehlt sie, wird sie aus `title` abgeleitet. **Dringend empfohlen.** |

### Bereich `goal` (Info-Box)
| Feld | Typ | Pflicht? | Beschreibung |
| :--- | :--- | :---: | :--- |
| `heading` | Text | Ja | Überschrift der grünen Info-Box. |
| `points` | Liste (Texte) | Ja | Aufzählungspunkte in der Box. Jeder Eintrag wird automatisch mit einem `•` dargestellt und darf nicht leer sein. |

### Bereich `blocks` (Parent-Cards / Trainingsblöcke)
`blocks` ist eine Liste (`[...]`) aus einem oder mehreren Trainingsblöcken:

| Feld | Typ | Pflicht? | Beschreibung |
| :--- | :--- | :---: | :--- |
| `id` | Text | **Ja** | **Muss innerhalb der Datei einmalig sein** (z. B. `"parent-0"`). Über diese ID merkt sich der Browser, ob die Karte auf- oder zugeklappt ist. |
| `title` | Text | Ja | Name des Blocks (z. B. `"sieben"`). Wird so angezeigt, wie er geschrieben ist. |
| `kanji` | Text | Nein | Kanji neben dem Titel (z. B. `"七"`). Kann weggelassen oder leer (`""`) sein. |
| `defaultExpanded` | `true`/`false` | Nein | Legt fest, ob der Block beim allerersten Laden aufgeklappt ist. |
| `steps` | Liste | Ja | Liste der einzelnen Techniken (Sub-Cards) in diesem Block. |

### Bereich `steps` (Sub-Cards / Einzelne Techniken)
| Feld | Typ | Pflicht? | Beschreibung |
| :--- | :--- | :---: | :--- |
| `id` | Text | **Ja** | **Muss in der ganzen Datei einmalig sein** (z. B. `"p0-s1"`). Speichert im Browser, ob die Anwendungs-Erklärung geöffnet ist. |
| `number` | Ganzzahl ab 1 | Ja | Zahl im grünen Kreis (ohne Anführungszeichen, z. B. `1`). Dezimalzahlen, 0 und negative Zahlen sind nicht erlaubt. |
| `title` | Text | Ja | Name der Technik (z. B. `"Kizami-Zuki"`). |
| `desc` | Text | Ja | Beschreibung von Stand, Richtung und Bewegungsart. Darf nicht leer sein. |
| `tag` | Text | Nein | Blauer Zusatzhinweis unter der Beschreibung (z. B. zu Hüftarbeit). Kann weggelassen werden. |
| `explanation` | Objekt oder Liste | **Nein** | Optionale, aufklappbare Anwendungs-Box. Entweder ein Objekt oder eine Liste von 1 bis 20 Objekten (siehe unten). Fehlt das Feld, werden weder die Box noch der Button „ℹ️ Anwendung“ angezeigt. Pro Erklärung müssen `general`, `tori` und `uke` gesetzt (nicht leer) sein. |

### Mehrere Erklärungen pro Schritt

`explanation` ist ein einzelnes Objekt **oder** eine Liste mit 1 bis 20 Objekten. Bei einer Liste werden die Erklärungen im Loader mit a), b), c) … nummeriert und gemeinsam über einen Schließen-Button ausgeblendet. Bei nur einer Erklärung entfällt die Nummerierung. Pro Erklärung sind `general`, `tori` und `uke` Pflicht.

```json
"explanation": [
  { "general": "Variante 1 …", "tori": "…", "uke": "…" },
  { "general": "Variante 2 …", "tori": "…", "uke": "…" }
]
```

---

## 4. Schreibweise im Inhalt (Empfehlung)

Damit die Pläne einheitlich bleiben:

* **Pfeile:** immer `→` (nicht `->`).
* **Richtung:** `vorwärts` und `rückwärts` ausschreiben, nicht `vor` / `rück`.
* **Fachbegriffe:** pro Datei eine Schreibweise, z. B. durchgehend `Morote-Teisho-Uchi`.
* **`tag`:** nur setzen, wenn es einen echten Hinweis gibt (z. B. zur Hüfte), sonst weglassen.
* **Tori / Uke** (nur wenn `explanation` genutzt wird): Uke ist der Angreifer, Tori verteidigt. Aufbau pro Erklärung: Angriff von Uke → Abwehr von Tori → Konter.
* **Wiederholungen** (z. B. linke und rechte Seite) im Titel kenntlich machen, damit zwei Schritte nicht gleich aussehen.

---

## 5. Wichtige Regeln beim Bearbeiten

1. **Keine doppelten IDs:** Block-IDs und Schritt-IDs müssen jeweils in der Datei eindeutig sein. Der Editor vergibt beim Hinzufügen und Duplizieren automatisch freie IDs; die App meldet doppelte IDs als Fehler.
2. **Eigene `planId` je Datei:** Zwei Dateien mit gleicher `planId` gelten als derselbe Plan – der zweite Import ersetzt den ersten.
3. **Kein Komma nach dem letzten Element** einer Liste oder eines Objekts (nur relevant beim Bearbeiten von Hand).
4. **Fehler und Hinweise beim Import:**
   * **Rote Box (Fehler):** Die Datei wird nicht übernommen. Die Meldung nennt die Stelle, z. B. `Block 2 („sieben“) → Schritt 3 („Age-Uke“)`. Tipp: Fehlerhafte Dateien lassen sich im Editor über „📂 Öffnen“ laden und dort reparieren.
   * **Gelbe Box (Hinweis):** Der Plan wird trotzdem übernommen. Betrifft unbekannte Felder (z. B. Tippfehler wie `"tagg"`, werden entfernt) und doppelte Schrittnummern in einem Block.
5. **Schema vs. App:** VS Code markiert unbekannte Felder wegen `additionalProperties: false` als Fehler, die App nur als Hinweis.

---

## 6. Bedienung in der App

* **Übersicht** (Menü → Trainingspläne): alle gespeicherten Pläne; je Plan ✏️ Bearbeiten, ⬇ Export, 🗑 Löschen. Darunter Import (Datei wählen oder hierher ziehen, auch mehrere Dateien) und „＋ Neuer Plan“.
* **Ansicht:** Blöcke antippen zum Auf-/Zuklappen (Zustand wird je Plan gemerkt), „Alle ausklappen / einklappen“, „ℹ️ Anwendung“ unter einer Technik zeigt die Erklärungen (a, b, c …) mit gemeinsamem „✖ Schließen“. Drucken gibt alle Blöcke und Erklärungen geöffnet aus. ❓ öffnet Hilfe & Legende.
* **Editor:** Kopf, Info-Box, Blöcke und Schritte bearbeiten, verschieben, duplizieren, löschen; bis zu 20 Erklärungen je Schritt. Fehler werden laufend angezeigt; „💾 Speichern“ und „⬇ JSON“ sind erst ohne Fehler möglich. Der Entwurf wird automatisch gesichert (je Plan) und beim nächsten Öffnen wiederhergestellt; „Verwerfen“ setzt ihn zurück. Schrittnummern werden beim Speichern fortlaufend vergeben.
* **Übernahme aus den alten HTML-Tools:** Läuft die App unter derselben Adresse wie früher der Loader bzw. Editor, werden der dort gespeicherte Plan und der Editor-Entwurf beim ersten Start automatisch übernommen. Sonst einfach die JSON-Dateien importieren.
