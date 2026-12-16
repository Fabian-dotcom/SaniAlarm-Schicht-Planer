// tools/db-inspect.cjs – IndexedDB-Inhalt ansehen (#181)
// Browser: Die DB liegt pro Origin. Am einfachsten in den DevTools:
//   Application (Chrome) / Storage (Firefox) > IndexedDB > sanialarm > kv
// Dieses Skript gibt die gleichen Infos für die Konsole/das Terminal:
"use strict";
const { execSync } = require("child_process");

console.log(`
SaniAlarm IndexedDB ansehen (#181)
==================================

1) IM BROWSER (empfohlen):
   - App öffnen → F12 (DevTools)
   - Tab "Application" (Chrome/Edge) bzw. "Storage" (Firefox)
   - Links: IndexedDB → sanialarm → kv
   - Dort liegen die Keys:  members, plan, blocks, settings, sickLeaves,
     timetables, holidays, ... (sensible = verschlüsselt: {"enc":true,"iv":...})
   - Klick auf einen Eintrag zeigt den Wert (verschlüsselt: nur Cipher-Text)

2) PER KONSOLE (in der App, F12 → Console):
   copy(await SaniStore.get('members'))   // kopiert die Personen in die Zwischenablage
   await SaniStore.backend()              // { indexedDB, encrypted, sensitiveKinds }

3) DATEN EXPORTIEREN (als Datei):
   Einstellungen → Daten & Backup → Komplett-Backup (.saniteam)

Hinweis: Die DB ist pro Browser+Origin (Domain) getrennt. Lokal (localhost)
und die GitHub-Seite haben VERSCHIEDENE Datenbanken.
`);
