/**
 * Versionsnummer, wird unter „Über die App“ angezeigt.
 * Beim APK-Build (GitHub Actions, android-apk.yml) überschreibt der Workflow diese Zeilen automatisch:
 * Version 3.<Lauf-Nr.>, Build = Lauf-Nr., Repository = das Repo, in dem gebaut wird. Nicht von Hand hochzählen.
 */
export const APP_VERSION = '3.0';
/** fortlaufende Build-Nummer; Grundlage des Update-Vergleichs (0 = lokaler Build bzw. Web-Version) */
export const APP_BUILD = 0;
/** GitHub-Repository (owner/name), in dem die APK-Releases liegen – wird beim APK-Build gesetzt */
export const APP_REPO = '';
export const APP_NAME = 'Karate-Do Trainer';
