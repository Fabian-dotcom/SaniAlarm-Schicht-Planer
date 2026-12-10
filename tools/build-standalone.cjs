#!/usr/bin/env node
/**
 * Build: EINE Datei für Handy-Download.
 *
 * Bündelt die komplette Web-App (HTML + CSS + alle JS-Dateien) zu einer
 * einzigen, offline lauffähigen Datei `dist/SaniAlarm.html`. Darin nutzt die
 * App localStorage (statt dem server-gebundenen geteilten Speicher) und
 * registriert keinen Service Worker (funktioniert per file:// direkt).
 *
 * Aufruf:  node tools/build-standalone.cjs
 */
const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");
const distDir = path.join(root, "dist");
const pkgVersion = JSON.parse(
  fs.readFileSync(path.join(root, "VERSION.json"), "utf8"),
);

function read(p) {
  return fs.readFileSync(path.join(root, p), "utf8");
}

const html = read("index.html");

// --- CSS inline -----------------------------------------------------------
let out = html.replace(
  /<link rel="stylesheet" href="css\/app\.css">/,
  () => `<style>\n${read("css/app.css")}\n</style>`,
);

// --- externe CDN-Skripte als Hinweis belassen (App degradiert sauber) --------

// --- Service-Worker-Registrierung entfernen ---------------------------------
out = out.replace(
  /<script>\s*if \('serviceWorker' in navigator\)[\s\S]*?<\/script>/,
  "",
);

// --- alle lokalen <script src="js/..."> inline ersetzen ---------------------
out = out.replace(/<script src="(js\/[^"]+)"><\/script>/g, (m, rel) => {
  const code = read(rel);
  return `<script>\n/* ===== ${rel} ===== */\n${code}\n</script>`;
});

if (/<script src="js\//.test(out)) {
  throw new Error("Nicht alle JS-Dateien wurden inline eingebettet.");
}

// --- Standalone-Bootstrap: Force-LocalStorage + kein 404-Manifest ------------
const bootstrap = `
<script>
/* ===== Standalone-Bootstrap (dist-Build) =====
   Die Einzeldatei laeuft ohne Server (file:// oder WebView).
   - Kein geteilter Speicher -> localStorage.
   - Manifest-Link entfernen (kein 404 bei file://).
   - Ungespeicherte Version nur zur Anzeige, version.js bleibt massgeblich. */
(function () {
  try {
    window.SANI_STANDALONE = true;
    document.documentElement.classList.add('standalone');
    var m = document.querySelector('link[rel="manifest"]');
    if (m) m.parentNode.removeChild(m);
    if (!document.head.dataset.standaloneTitle) {
      document.head.dataset.standaloneTitle = '1';
      document.title = 'SaniAlarm – Schichtplaner (MVP ' + '${pkgVersion.version}' + ')';
    }
    } catch (e) { /* ignore */ }
})();
</script>
`;

out = out.replace("</head>", bootstrap + "</head>");

// --- Schreiben -------------------------------------------------------------
if (!fs.existsSync(distDir)) fs.mkdirSync(distDir);

const fileName = `SaniAlarm-MVP-${pkgVersion.version}.html`;
fs.writeFileSync(path.join(distDir, fileName), out, "utf8");
fs.writeFileSync(path.join(distDir, "SaniAlarm.html"), out, "utf8");

const kb = Math.round(Buffer.byteLength(out) / 1024);
console.log(`OK  dist/${fileName}  (${kb} KB, Version ${pkgVersion.version})`);
console.log(
  `OK  dist/SaniAlarm.html  (gleicher Inhalt, fester Name fuer Releases)`,
);
