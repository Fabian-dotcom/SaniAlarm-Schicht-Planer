## Ziel

Eine echte, fortlaufende Versionsnummer über alle Epochen hinweg (Android-App → Website → Web-App), damit nachvollziehbar ist, was wann entstanden ist und ob ein Datenbestand aktuell ist.

## Umsetzung (erledigt in v4.0.0)

- `VERSION.json` = einzige Quelle der Wahrheit (`version`, `build`, `schemaVersion`, `channel`, `history` mit Epochen 3.x = Android-App, 4.x = Web-App).
- `js/version.js` spiegelt sie (offline nutzbar) und setzt `window.APP_VERSION`.
- `tools/version-check.js` verhindert Auseinanderlaufen der beiden Stellen.
- Jede Export-Datei (`.saniteam`, `.saniplan`, `.sanilog`, `.saniblocks`) trägt jetzt `appVersion` + `schemaVersion`.
- Version wird im Sidebar-Fuß angezeigt (`v4.0.0`).

## Konvention

- MAJOR = Technologie-Epoche, MINOR = Funktionspaket, PATCH = Fehlerbehebung.
- Jeder abgeschlossene Issue-Commit erhöht die Version an **beiden** Stellen und der `build`-Stempel wird aktualisiert.
