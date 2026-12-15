# Karate-Do Trainer als Android-APK

Stand: v3.0 · Gleicher Aufbau wie im *Fitness Trainer* und in der *Raumklima-App*: dieselbe Angular-App, verpackt in eine
Capacitor-Hülle. Die Web-Version (GitHub Pages) gibt es weiterhin; sie wird nur noch von Hand veröffentlicht.

## Was ist in der APK anders?

| Thema | PWA (Browser) | APK |
|---|---|---|
| Zurück-Taste/-Geste | Browser-Zurück | schließt Bildbetrachter, Dialoge und Menüs, sonst eine Ebene höher; auf der Startseite in den Hintergrund |
| Ausrichtung | nur in der installierten PWA | Einstellungen → Ausrichtung: automatisch, Hochformat oder Querformat fest |
| Zoom | Pinch-Zoom | Pinch-Zoom wie im Browser (Zwei-Finger-Geste, keine +/- Knöpfe); auf der Kata-Karte bricht ein zweiter Finger das Wischen ab |
| Status- und Navigationsleiste | Farbe über `theme-color` | in der Farbe des gewählten Designs, Symbole hell bzw. dunkel passend (Plugin „ThemeBars“) |
| Updates | Service Worker, Hinweis „Neue Version verfügbar“ | App sucht beim Start in den GitHub-Releases, Hinweis mit **Herunterladen**; zusätzlich *Über die App → Nach Updates suchen* |
| Versionsnummer | `3.0` (Web) | zählt automatisch hoch: `3.<Lauf-Nummer>` |
| Export (Pläne, Fibel-Kapitel) | Download | Teilen-Menü: in „Dateien“/Drive speichern oder senden |
| Ablauf-PDFs | im Browser | öffnen in der PDF-App des Handys (notfalls über „Öffnen mit …“) |
| Videos und andere Links | neuer Tab | YouTube-App bzw. Browser des Handys |
| Drucken / PDF (Formen & Anwendung, Trainingspläne) | Druckdialog des Browsers | Android-Druckdienst (Plugin „WebPrint“) – als Drucker „Als PDF speichern“ wählen |
| Offline | nach dem ersten Laden | sofort – alles ist in der APK enthalten (außer Videos) |
| Gespeicherte Daten | im Browser | eigener Speicher der APK (siehe „Umzug“) |

## 1. Neue Dateien ins Repository

Mit v3.0 kommen hinzu bzw. ändern sich:

- `capacitor.config.ts` – App-ID `de.muli242.karatedotrainer`, Name „Karate-Do“
- `scripts/prepare-android.py` – passt das Android-Projekt an (Zoom, Leistenfarbe, Version, Signatur, Startbild, Tiger-Icon)
- `scripts/debug.keystore` – feste Signatur, damit jede neue APK über die alte installiert werden kann
- `.github/workflows/android-apk.yml` – baut die APK und legt sie als Release ab
- `.github/workflows/deploy.yml` – nutzt jetzt `npm install` statt `npm ci` (die alte `package-lock.json` passt nicht zu den neuen Paketen)
- `package.json` – Capacitor-Pakete

Alles pushen (Ordner `.github` und `scripts` mit hochladen). Der Ordner `android/` wird **nicht** eingecheckt –
er entsteht bei jedem Build neu.

Tipp: Nach dem nächsten lokalen `npm install` die neue `package-lock.json` mit committen.

## 2. APK bauen

Die APK wird **automatisch bei jedem Push auf `main`** gebaut (Änderungen nur an `docs/` oder `.md`-Dateien ausgenommen;
mehrere Pushes kurz hintereinander → nur der letzte wird gebaut). Von Hand: Reiter **Actions** → links
**Android APK bauen** → **Run workflow**.

Der Lauf dauert einige Minuten. Danach liegt unter **Releases** (rechte Spalte der Startseite des Repositorys) die Datei
**`karate-do-trainer.apk`** – zusätzlich als Artefakt am Lauf.

Die Web-Version auf GitHub Pages wird seitdem nur noch von Hand veröffentlicht: **Actions → Deploy to GitHub Pages → Run workflow**.

## 3. Auf dem Handy installieren

1. Auf dem Handy die Release-Seite öffnen und `karate-do-trainer.apk` herunterladen.
2. Die Datei antippen. Beim ersten Mal fragt Android, ob Chrome bzw. „Eigene Dateien“ Apps installieren darf → erlauben.
3. Installieren. Die App heißt „Karate-Do“ und hat das Tiger-Icon.

## 4. Umzug der Daten aus der PWA

Die APK hat einen eigenen Speicher und sieht die Daten der Browser-App nicht.

- **Einfachster Weg (ab dem Menüpunkt „Daten“):** in der PWA *Menü → Daten → Exportieren* (alle Teile angehakt),
  in der APK *Menü → Daten → Datei wählen → Importieren*. Damit kommen Pläne samt Ordnern, eigene Fibel-Kapitel,
  der Jahresplan „Kata des Monats“ und die Einstellungen in einem Schritt mit.
- Einzeln geht es weiterhin über die jeweilige Seite (Plan exportieren, Fibel-Kapitel exportieren, Jahresplan exportieren).
- Die Bildschirmausrichtung gilt je Gerät und wird in der APK unter *Einstellungen* gesetzt.

Danach kann die PWA vom Startbildschirm entfernt werden.

## 5. Updates

Neue Version = Änderungen pushen – die APK wird automatisch gebaut. Jeder Push ergibt damit eine neue Version und
einen Update-Hinweis auf dem Handy. Die Versionsnummer zählt
von selbst hoch (`3.<Lauf-Nummer>`) – `src/app/core/version.ts` nicht von Hand ändern.

Die installierte App meldet sich beim nächsten Start mit „Neue Version … verfügbar“ → **Herunterladen** → geladene APK
antippen → **Aktualisieren**. Die Daten bleiben erhalten. Mit ✕ wird der Hinweis für diese Version ausgeblendet.

Die Update-Suche fragt die GitHub-Releases ohne Anmeldung ab – das funktioniert, solange das Repository öffentlich ist.

## Lokal bauen (optional, mit Android Studio)

```bash
npm install
npm run build
npx cap add android
python scripts/prepare-android.py
npx cap sync android
```

Dann den Ordner `android/` in Android Studio öffnen oder `cd android && gradlew assembleDebug`.
Anpassungen am Android-Projekt gehören in `scripts/prepare-android.py`, nicht in `android/`.

## Häufige Fehler

| Verhalten | Ursache und Lösung |
|---|---|
| „App nicht installiert“ beim Update | Die alte APK wurde mit einer anderen Signatur gebaut (z. B. lokal ohne `scripts/debug.keystore`). Einmal deinstallieren (vorher Daten exportieren), dann neu installieren |
| Kein Update-Hinweis | Lokaler Build (Build 0) oder Repository privat; *Über die App → Nach Updates suchen* zeigt den Grund |
| PDF öffnet nicht | Keine PDF-App installiert – z. B. Google Drive oder Adobe Acrobat installieren |
| Release-Schritt schlägt fehl | *Settings → Actions → General → Workflow permissions* auf **Read and write permissions** stellen |
