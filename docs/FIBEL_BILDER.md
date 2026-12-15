# Bildverzeichnis der Karate-Fibel

Stand: 15.12.2026 (v3.0, APK) · **alle 31 Bilder vorhanden** ✅ · Ordner im Projekt: **`public/img/fibel/`**

## Wo die Bilder liegen müssen

Die Bilder gehören **nur ins Projekt** in den Ordner `public/img/fibel/` – **nicht** von Hand auf Handy oder Tablet.

1. Bild mit dem exakten Dateinamen aus der Tabelle unten in `public/img/fibel/` legen.
2. Committen und pushen – GitHub Actions baut automatisch eine neue APK, die Bilder sind darin enthalten.
3. Auf dem Handy erscheint „Neue Version … verfügbar“ → **Herunterladen** → APK antippen → **Aktualisieren**.
4. In der APK sind alle Bilder sofort offline da – kein Durchblättern nötig.
   (Web-Version: nur nach Start von *Deploy to GitHub Pages* von Hand; dort wird ein Bild beim ersten Ansehen geladen.)

**Dieses Verzeichnis aktualisieren:** Häkchen in den Tabellen setzen (☐ → ☑), Bild aus der Liste „Noch fehlend“
streichen und die Zahl in der Stand-Zeile anpassen. Oder Claude die neuen Dateinamen bzw. den Repository-Namen nennen –
Claude gleicht den Ordner `public/img/fibel/` ab und aktualisiert Tabellen und Liste.

Fehlt ein Bild, wird es in der App einfach ausgeblendet – es gibt keine Fehlermeldung und keinen leeren Rahmen.
Ein vorhandenes Bild austauschen: Datei mit **gleichem Namen** ersetzen und pushen.

## Regeln für Dateinamen und Format

- **Dateinamen exakt wie in der Tabelle:** Kleinbuchstaben, Bindestriche, keine Umlaute oder Leerzeichen
  (APK und GitHub Pages unterscheiden Groß-/Kleinschreibung: `Heian-Shodan.png` wird nicht gefunden,
  auch wenn es unter Windows funktioniert).
- **Format:** Die Kata-Bilder und `happo.png` müssen **PNG** sein (Endung `.png` ist fest vorgegeben).
  Für eigene Kapitel ist der Dateiname frei (Feld `image`), dort geht auch `.jpg` oder `.webp`.
- **Größe:** maximal ca. **1200 px Breite**, möglichst **unter 300 KB** je Bild (wird auf dem Handy ohnehin schmaler angezeigt).
- **Hintergrund:** Bilder werden auf weißem Grund mit dünnem Rahmen angezeigt – helle Scans/Grafiken passen in allen Designs.

## 1. Deckblatt

| Datei | Wo in der App | Hinweis | Vorhanden |
|---|---|---|---|
| `deckblatt.png` | Fibel → Inhaltsverzeichnis, ganz oben | volle Breite, Querformat oder Hochformat; ohne Bild erscheint stattdessen „空手道 Karate-Fibel“ | ☑ |

## 2. Kapitel 9 – Happo

| Datei | Wo in der App | Hinweis | Vorhanden |
|---|---|---|---|
| `happo.png` | Kapitel 9, Infobox „Infografik: Das Modell der 8 Richtungen (Happo)“ | Kompass-Grafik der 8 Richtungen | ☑ |

## 3. Kapitel 10 – Hüfte, Hüfte, Hüfte

| Datei | Wo in der App | Hinweis | Vorhanden |
|---|---|---|---|
| `huefte-shuto-embusen.png` | Kapitel 10, „Laufweg in der Heian Shodan“ | Draufsicht der Bewegungen 18–21 mit Blickrichtungen | ☑ |
| `huefte-shuto-hueftwinkel.png` | Kapitel 10, „Schritt oder Drehung – zwei Aufgaben“ | Hüftwinkel bei 45°, 135° und 270° | ☑ |

## 4. Kapitel 11 – Kata-Abläufe

Je Kata ein Bild, angezeigt im Kata-Eintrag unter Beschreibung und „Im Training“.
Der Dateiname ist die Kata-ID aus `public/data/katas.json` plus `.png`. Reihenfolge wie in der App.

| Nr. | Kata | Kanji | Datei | Vorhanden |
|---|---|---|---|---|
| 1 | Taikyoku Shodan | 太極初段 | `taikyoku-shodan.png` | ☑ |
| 2 | Heian Shodan | 平安初段 | `heian-shodan.png` | ☑ |
| 3 | Heian Nidan | 平安二段 | `heian-nidan.png` | ☑ |
| 4 | Heian Sandan | 平安三段 | `heian-sandan.png` | ☑ |
| 5 | Heian Yondan | 平安四段 | `heian-yondan.png` | ☑ |
| 6 | Heian Godan | 平安五段 | `heian-godan.png` | ☑ |
| 7 | Tekki Shodan | 鉄騎初段 | `tekki-shodan.png` | ☑ |
| 8 | Tekki Nidan | 鉄騎二段 | `tekki-nidan.png` | ☑ |
| 9 | Tekki Sandan | 鉄騎三段 | `tekki-sandan.png` | ☑ |
| 10 | Bassai Dai | 披塞大 | `bassai-dai.png` | ☑ |
| 11 | Bassai Sho | 披塞小 | `bassai-sho.png` | ☑ |
| 12 | Kanku Dai | 観空大 | `kanku-dai.png` | ☑ |
| 13 | Kanku Sho | 観空小 | `kanku-sho.png` | ☑ |
| 14 | Empi | 燕飛 | `empi.png` | ☑ |
| 15 | Jion | 慈恩 | `jion.png` | ☑ |
| 16 | Hangetsu | 半月 | `hangetsu.png` | ☑ |
| 17 | Jitte | 十手 | `jitte.png` | ☑ |
| 18 | Gankaku | 岩鶴 | `gankaku.png` | ☑ |
| 19 | Nijushiho | 二十四歩 | `nijushiho.png` | ☑ |
| 20 | Chinte | 珍手 | `chinte.png` | ☑ |
| 21 | Sochin | 壯鎭 | `sochin.png` | ☑ |
| 22 | Meikyo | 明鏡 | `meikyo.png` | ☑ |
| 23 | Unsu | 雲手 | `unsu.png` | ☑ |
| 24 | Wankan | 王冠 | `wankan.png` | ☑ |
| 25 | Jiin | 慈陰 | `jiin.png` | ☑ |
| 26 | Gojushiho Dai | 五十四歩大 | `gojushiho-dai.png` | ☑ |
| 27 | Gojushiho Sho | 五十四歩小 | `gojushiho-sho.png` | ☑ |

## 5. Bilder in eigenen (importierten) Kapiteln

Ein Eintrag kann über das Feld `"image": "dateiname.png"` ein Bild bekommen (siehe *Fibel-Kapitel importieren und exportieren*).
Das Bild selbst wird **nicht** mit importiert – es muss ebenfalls in `public/img/fibel/` liegen und gepusht werden.
Empfehlung für eindeutige Namen: `<kapitel>-<eintrag>.png`, z. B. `kumite-gohon-kumite.png`.

| Kapitel | Eintrag | Datei | Vorhanden |
|---|---|---|---|
| | | | ☐ |

## Noch fehlend

Keine – alle 31 Bilder sind vorhanden (Stand 15.12.2026). Neue Bilder für eigene Kapitel in Abschnitt 5 eintragen.
