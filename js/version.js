/* SaniAlarm â€“ zentrale Versionsinformation.
 * Eine einzige Quelle der Wahrheit: VERSION.json. Hier gespiegelt, damit die App
 * offline und ohne Fetch funktioniert. Bei jeder Versionserhoehung BEIDE Stellen
 * aendern (VERSION.json + APP_VERSION unten) â€“ tools/version-check.js prueft das.
 *
 * Versionsschema (SemVer, lang formatiert):
 *   MAJOR.MINOR.PATCH  â†’  4.0.0
 *   MAJOR = Technologie-Epoche (3 = Android-App, 4 = Web-App)
 *   MINOR = Funktionspaket (Feature-Issue abgeschlossen)
 *   PATCH = Fehlerbehebung / kleine Anpassung
 * Zusaetzlich: build (Datum), schemaVersion (Datenformat), channel (Branch/Deploy).
 */
(function (root) {
  "use strict";
  const APP_VERSION = {
    app: "SaniAlarm",
    version: "4.11.0",
    build: "2026.12.16",
    schemaVersion: 2,
    channel: "desktop-webapp",
    epoch: "web-app",
    ogVersion: "3.0.0",
  };
  APP_VERSION.full = `${APP_VERSION.version}+${APP_VERSION.build}`;
  APP_VERSION.label = `SaniAlarm ${APP_VERSION.version} (${APP_VERSION.build})`;
  if (typeof module === "object" && module.exports)
    module.exports = APP_VERSION;
  else root.APP_VERSION = APP_VERSION;
})(typeof self !== "undefined" ? self : this);

