# SaniAlarm 4.5.0 – Installation auf dem Handy

## Variante A: Projektordner hosten (empfohlen, so wie bisher)
1. ZIP herunterladen und entpacken (z. B. mit der Dateien-App oder auf dem PC).
2. Den Ordner lokal hosten – eine der Moeglichkeiten:
   - Mit Node.js:  `node server.js`  (laeuft auf http://127.0.0.1:3456)
   - Ein beliebiges Static-Hosting (Netlify Drop, GitHub Pages, ...):
     einfach `index.html` + `js/` + `css/` + `icons/` + `manifest.json` + `sw.js` hochladen.
3. Im Handy-Browser die URL oeffnen -> im Browser-Menue "App installieren"
   bzw. "Zum Startbildschirm hinzufuegen" waehlen. Fertig - die App laeuft
   dann offline als Web-App.

## Variante B: Einzeldatei
`SaniAlarm-4.5.0.html` herunterladen und direkt im Browser oeffnen
(kein Hosting noetig, aber kein Service-Worker/kein Install-Prompt).

Daten liegen lokal im Browser (localStorage). Backup ueber
Einstellungen -> "Komplett-Backup exportieren".
