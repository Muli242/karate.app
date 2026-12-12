# Karate-Do Trainer auf GitHub Pages veröffentlichen

Der Veröffentlichungs-Ablauf ist im Projekt bereits enthalten (`.github/workflows/deploy.yml`).
Er baut die Web-Version (PWA) und stellt sie auf GitHub Pages bereit – seit v3.0 nur noch von Hand gestartet,
denn ein Push auf `main` baut automatisch die Android-APK.

---

## 1. Prüfen, ob alles im Repository ist

Diese beiden Dateien müssen mit hochgeladen sein:

- **`.github/workflows/deploy.yml`** – der Ordner `.github` beginnt mit einem Punkt und ist im Windows-Explorer oft unsichtbar.
- **`package-lock.json`** – entsteht beim lokalen `npm install`. Seit v3.0 installiert der Ablauf mit `npm install`, die Datei ist also nicht mehr zwingend; mit committen schadet nicht:

  ```bash
  npm install
  git add package-lock.json
  git commit -m "package-lock hinzugefügt"
  git push
  ```

## 2. Repository auf „Public“ stellen

Mit einem kostenlosen GitHub-Konto funktioniert GitHub Pages nur für **öffentliche** Repositories
(private Repositories erst ab GitHub Pro/Team).

1. Repository auf github.com öffnen → Reiter **Settings**.
2. Links **General** ist bereits ausgewählt → ganz nach unten zum roten Bereich **Danger Zone** scrollen.
3. Bei **Change repository visibility** auf **Change visibility** klicken → **Change to public** wählen.
4. Die Hinweise bestätigen (**I want to make this repository public**, dann **I have read and understand these effects**)
   und zum Schluss den Repository-Namen zur Bestätigung eintippen bzw. per Passwort/2FA bestätigen.

**Gut zu wissen:** Öffentlich heißt, dass jeder den Quellcode und die mitgelieferten Daten (Kata-Daten, PDFs,
Fibel-Texte, Bilder) sehen kann. Deine in der App angelegten Trainingspläne, Einstellungen und die Kata des Monats
bleiben dagegen nur im Browser deines Geräts und landen nicht im Repository. Keine Passwörter oder privaten Daten
ins Repository legen.

## 3. GitHub Pages einschalten

Im Repository **Settings → Pages → Build and deployment → Source** auf **GitHub Actions** stellen.

> Ohne diese Einstellung schlägt der Schritt `configure-pages` mit „Not Found“ fehl.

## 4. Veröffentlichung starten

- Seit v3.0 (APK) **nur noch von Hand:** Reiter **Actions** → links **Deploy to GitHub Pages** → **Run workflow**.
  Ein Push baut automatisch die APK (siehe *Android-APK bauen und installieren*).
- Soll Pages wieder bei jedem Push laufen: in `.github/workflows/deploy.yml` unter `on:` die Zeilen `push:` und `branches: [main]` ergänzen.

Heißt der Branch `master` statt `main`, in `.github/workflows/android-apk.yml` die Zeile `branches: [main]` anpassen.

## 5. Ergebnis prüfen

Im Reiter **Actions** müssen beide Schritte (*build* und *deploy*) grün sein. Die App ist dann erreichbar unter:

```
https://<github-name>.github.io/<repository-name>/
```

Die genaue Adresse steht auch unter **Settings → Pages**. Den passenden Pfad (`base-href`) setzt der Ablauf automatisch.

## 6. Auf dem Handy installieren

Adresse in Chrome öffnen → Menü **⋮** → **App installieren** bzw. **Zum Startbildschirm hinzufügen**.
Die App erscheint als „Karate-Do“ mit dem Tiger-Icon und funktioniert danach auch offline.

## 7. Updates

Änderungen pushen und den Ablauf von Hand starten (Schritt 4). Nach dem grünen Durchlauf zeigt die installierte PWA
„Neue Version verfügbar“ – mit **Aktualisieren** wird sie übernommen.

## Häufige Fehler

| Meldung / Verhalten | Ursache und Lösung |
|---|---|
| `configure-pages`: „Not Found“ | Pages-Quelle nicht auf **GitHub Actions** gestellt (Schritt 3) oder Repository privat (Schritt 2) |
| `npm ci` schlägt fehl | alter Ablauf – seit v3.0 steht in `deploy.yml` `npm install` (neue Datei pushen) |
| Workflow startet nicht | `.github` nicht hochgeladen oder Branch heißt nicht `main` |
| Seite lädt, aber leer/404 bei Dateien | Seite über die richtige Adresse mit `/<repository-name>/` am Ende öffnen |
| Handy zeigt alte Version | App einmal schließen und neu öffnen, dann „Aktualisieren“ antippen |
