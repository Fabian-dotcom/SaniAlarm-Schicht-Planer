// tools/build-mobile.cjs – Baut das Handy-Paket (#User-Anforderung 2026-12-16).
// Ausgabe: dist/mobile/ mit ALLEM, was die PWA auf dem Handy braucht:
//   css/, js/, icons/, manifest.json, sw.js, VERSION.json, index.html,
//   server.js (optionale Datei-Server-Start) + Platzhalter für die .saniteam
// Aufruf: node tools/build-mobile.cjs
"use strict";
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const OUT = path.join(ROOT, "dist", "mobile");
const version = require("../VERSION.json").version;

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

// 1. Ganze Ordner kopieren
const dirs = ["css", "js", "icons"];
for (const d of dirs) {
  fs.cpSync(path.join(ROOT, d), path.join(OUT, d), { recursive: true });
}

// 2. Einzel-Dateien
const files = ["manifest.json", "sw.js", "VERSION.json", "index.html"];
for (const f of files) {
  if (fs.existsSync(path.join(ROOT, f)))
    fs.copyFileSync(path.join(ROOT, f), path.join(OUT, f));
}

// 3. Optional: server.js (falls vorhanden) + Start-Skript
if (fs.existsSync(path.join(ROOT, "server.js"))) {
  fs.copyFileSync(path.join(ROOT, "server.js"), path.join(OUT, "server.js"));
}
fs.writeFileSync(
  path.join(OUT, "START-HIER.bat"),
  "@echo off\r\necho SaniAlarm " +
    version +
    " - lokaler Server\r\necho Oeffne http://localhost:8080 im Browser\r\n" +
    (fs.existsSync(path.join(ROOT, "server.js"))
      ? "node server.js\r\n"
      : "npx --yes serve -l 8080 .\r\n"),
);

// 4. .saniteam-Platzhalter mit Hinweis (eigene Daten via Export in der App)
if (!fs.existsSync(path.join(OUT, "eigene-daten.saniteam"))) {
  fs.writeFileSync(
    path.join(OUT, "DATEN-HIER.txt"),
    "SaniAlarm " +
      version +
      " – Handy-Paket\r\n\r\n" +
      "Deine eigenen Daten (Teams, Plan, Sperrtage ...) exportierst du in der App:\r\n" +
      "Einstellungen > Daten & Backup > Komplett-Backup (.saniteam).\r\n\r\n" +
      "Die .saniteam-Datei hier ablegen – beim ersten Start der App auf dem\r\n" +
      "neuen Geraet ueber 'Importieren' laden. Danach speichert die App direkt\r\n" +
      "im Geraet (IndexedDB, optional verschluesselt) – die Datei ist dann nur\r\n" +
      "noch Backup.\r\n",
  );
}

// 5. Manifest-Version synchron halten
const mfPath = path.join(OUT, "manifest.json");
const mf = JSON.parse(fs.readFileSync(mfPath, "utf8"));
mf.version = version;
fs.writeFileSync(mfPath, JSON.stringify(mf, null, 2));

// 6. Service-Worker-Cache-Name auf die Version buegeln (Cache-Busting!)
const swPath = path.join(OUT, "sw.js");
let sw = fs.readFileSync(swPath, "utf8");
sw = sw.replace(
  /sanialarm-v[\w.\-]+/,
  `sanialarm-v${version.replace(/\./g, "-")}`,
);
fs.writeFileSync(swPath, sw);

const size = (function dirSize(p) {
  let n = 0;
  for (const f of fs.readdirSync(p, { withFileTypes: true })) {
    const fp = path.join(p, f.name);
    n += f.isDirectory() ? dirSize(fp) : fs.statSync(fp).size;
  }
  return n;
})(OUT);

console.log(
  `OK  dist/mobile/  (${Math.round(size / 1024)} KB, SaniAlarm ${version})`,
);
console.log(
  "    Ordner komplett aufs Handy kopieren (z. B. via USB oder Termux) und",
);
console.log(
  "    index.html im Browser oeffnen oder START-HIER.bat am PC ausfuehren.",
);
