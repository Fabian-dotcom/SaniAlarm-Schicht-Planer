#!/usr/bin/env node
/* Build: Release-Assets fuer SaniAlarm.
 *
 * 1) dist/SaniAlarm-<version>.html  – Einzeldatei (offline per file://)
 * 2) dist/SaniAlarm-<version>-projekt.zip – KOMPLETTER Projektordner
 *
 * Warum das ZIP? Auf manchen Android-Browsern (z. B. Nothing Phone) laesst sich
 * eine einzelne HTML-Datei aus GitHub kaum herunterladen/speichern. Der ganze
 * Projektordner als ZIP laesst sich herunterladen, entpacken und lokal hosten –
 * so wie der Nutzer es vorher gemacht hat (server.js oder beliebiger Static-Host).
 *
 * Aufruf: node tools/build-release.cjs
 */
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");

const root = path.resolve(__dirname, "..");
const distDir = path.join(root, "dist");
const version = JSON.parse(fs.readFileSync(path.join(root, "VERSION.json"), "utf8")).version;

if (!fs.existsSync(distDir)) fs.mkdirSync(distDir);

/* ---------- 1) Single-File-Build ---------- */
execSync(`node "${path.join(__dirname, "build-standalone.cjs")}"`, { stdio: "inherit" });

/* ---------- 2) Projektordner-ZIP ---------- */
// Kopiert alle wichtigen Projektdateien in ein temporaeres Verzeichnis und zippt es.
const stageName = `SaniAlarm-${version}`;
const stageDir = path.join(distDir, `_stage-${stageName}`);
const zipFile = path.join(distDir, `${stageName}-projekt.zip`);

// Was gehostet werden MUSS, damit die App laeuft (plus README/server.js als Anleitung):
const include = [
  "index.html",
  "manifest.json",
  "sw.js",
  "server.js",
  "README.md",
  "VERSION.json",
  "css/app.css",
  "icons/icon-144.png",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "beitritt-website",
  "js/version.js",
  "js/undo.js",
  "js/solver.js",
  "js/metrics.js",
  "js/core.js",
  "js/ui.js",
  "js/screens/dashboard.js",
  "js/screens/bulk.js",
  "js/screens/generate.js",
  "js/screens/members.js",
  "js/screens/export.js",
  "js/screens/log.js",
  "js/screens/events.js",
  "js/screens/stats.js",
  "js/screens/settings.js",
];

// Kurzanleitung ins Paket legen
const installAnleitung = `# SaniAlarm ${version} – Installation auf dem Handy

## Variante A: Projektordner hosten (empfohlen, so wie bisher)
1. ZIP herunterladen und entpacken (z. B. mit der Dateien-App oder auf dem PC).
2. Den Ordner lokal hosten – eine der Moeglichkeiten:
   - Mit Node.js:  \`node server.js\`  (laeuft auf http://127.0.0.1:3456)
   - Ein beliebiges Static-Hosting (Netlify Drop, GitHub Pages, ...):
     einfach \`index.html\` + \`js/\` + \`css/\` + \`icons/\` + \`manifest.json\` + \`sw.js\` hochladen.
3. Im Handy-Browser die URL oeffnen -> im Browser-Menue "App installieren"
   bzw. "Zum Startbildschirm hinzufuegen" waehlen. Fertig - die App laeuft
   dann offline als Web-App.

## Variante B: Einzeldatei
\`SaniAlarm-${version}.html\` herunterladen und direkt im Browser oeffnen
(kein Hosting noetig, aber kein Service-Worker/kein Install-Prompt).

Daten liegen lokal im Browser (localStorage). Backup ueber
Einstellungen -> "Komplett-Backup exportieren".
`;
fs.writeFileSync(path.join(root, "INSTALL-HANDY.md"), installAnleitung);

try {
  fs.rmSync(stageDir, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 });
} catch (e) {
  console.log(`!  Cleanup fehlgeschlagen (OneDrive-Lock?) – läuft trotzdem weiter: ${e.code}`);
}
fs.mkdirSync(stageDir, { recursive: true });
for (const rel of [...include, "INSTALL-HANDY.md"]) {
  const src = path.join(root, rel);
  if (!fs.existsSync(src)) { console.log(`!! fehlt, wird uebersprungen: ${rel}`); continue; }
  const dest = path.join(stageDir, stageName, rel);
  if (fs.statSync(src).isDirectory()) {
    // Ordner rekursiv kopieren (z. B. beitritt-website)
    fs.mkdirSync(dest, { recursive: true });
    fs.cpSync(src, dest, { recursive: true });
  } else {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(src, dest);
  }
}

// PowerShell Compress-Archive (Windows) – kein externes Zip-Tool noetig
if (fs.existsSync(zipFile)) fs.unlinkSync(zipFile);
execSync(
  `powershell -NoProfile -Command "Compress-Archive -Path '${stageDir}\\*' -DestinationPath '${zipFile}' -Force"`,
  { stdio: "inherit" }
);
try {
  fs.rmSync(stageDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
} catch (e) {
  // OneDrive blockiert manchmal den sofortigen Zugriff – Cleanup beim naechsten Lauf
  console.log(`!  Temporaerer Stage-Ordner konnte nicht geloescht werden: ${stageDir}`);
}
const kb = Math.round(fs.statSync(zipFile).size / 1024);
console.log(`OK  dist/${stageName}-projekt.zip (${kb} KB) – kompletter Projektordner zum Hosten`);
