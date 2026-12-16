# SaniAlarm v4.11.0 – DB-Integration, Handy-Build, PWA-Update-Fix

## DB-Integration abgeschlossen (#181)

- **Daten & Backup** arbeitet jetzt mit der IndexedDB: Buttons **„In DB konvertieren"** und **„DB prüfen"**, Status-Pill zeigt den aktiven Modus.
- **JSON-Ablösung:** Der JSON-Blob im localStorage wird schrittweise abgelöst, direkte JSON-Bearbeitung wird künftig nicht mehr unterstützt. Die **.saniteam-Exporte bleiben** voll erhalten (Backup/Austausch), alte Dateien werden beim Import automatisch konvertiert.

## Handy-Build (neu)

`node tools/build-mobile.cjs` erzeugt **dist/mobile/** – komplett: css, js, icons, manifest.json, sw.js, VERSION.json, index.html, server.js, START-HIER.bat und DATEN-HIER.txt (für die eigene .saniteam). Ordner aufs Handy kopieren, fertig.

## PWA-Update-Fix (wichtig!)

Der Service-Worker hatte `js/store.js` **nicht im Offline-Cache** und einen statischen Cache-Namen – deshalb meldete Android **„bereits installiert"**, obwohl eine neue Version vorlag. Jetzt: versionierter Cache-Name (`sanialarm-v4.11.0`) + `manifest.json` mit `version`/`id`. **Einmal die App neu installieren**, danach funktionieren Updates normal.

## Ausblick (#186)

Issue angelegt: Android-Benachrichtigungen vor Diensten + App-Shortcuts/Widget.

## Qualität

31 Unit-Tests grün · Browser-QA: DB-Konvertierung, 0 Fehler · Handy-Paket 418 KB
