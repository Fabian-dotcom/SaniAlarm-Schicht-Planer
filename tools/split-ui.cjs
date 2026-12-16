/* Teilt js/ui.js in Screen-Module auf, ohne Verhalten zu aendern.
 * Vorgehen: Abschnitte werden anhand ihrer Kommentar-Banner ausgeschnitten und in
 * js/screens/<name>.js geschrieben; ui.js bleibt die Sammel-Datei und laedt die Module
 * per <script> in unveraenderter Reihenfolge (klassische Skripte, kein ESM -> kein
 * CORS/Datei-Protokoll-Problem, gleicher globaler Scope wie vorher).
 */
const fs = require("fs");
const path = require("path");
const root = path.join(__dirname, "..");
const file = path.join(root, "js", "ui.js");
const lines = fs.readFileSync(file, "utf8").split(/\r?\n/);

const banner = (i) => /^\/\* -{5,} .+ -{5,} \*\/$/.test(lines[i]);

// [Titel-Match, Zielmodul, Beschreibung]
const plan = [
  ["Dashboard", "dashboard"],
  ["Massenbearbeitung", "bulk"],
  ["Tauschen", "bulk"],
  ["Plan generieren", "generate"],
  ["Kartei", "members"],
  ["Mitglieds-Dialog", "members"],
  ["Krankmeldung-Dialog", "members"],
  ["Sperrtag-Dialog", "members"],
  ["Export", "export"],
  ["Einsatz-Log", "log"],
  ["Material-Nachbestellung", "log"],
  ["Statistik", "stats"],
  ["Mitglieder-Profil", "stats"],
  ["Schicht nachtragen", "stats"],
  ["Einstellungen", "settings"],
  ["Globale Delegation", "events"],
  ["Start", "events"],
  ["AG-Tages-Checkliste", "events"],
  ["Notfall-Rangliste", "events"],
  ["Info-Tooltips", "events"],
];

const starts = [];
for (let i = 0; i < lines.length; i++) if (banner(i)) starts.push(i);
const headEnd = starts[0]; // alles vor dem ersten Banner = Kopf (Toast/Modal/Nav)
const sections = starts.map((s, idx) => ({
  start: s,
  end: idx + 1 < starts.length ? starts[idx + 1] : lines.length,
  title: lines[s],
}));

const head = lines.slice(0, headEnd);
const mods = new Map();
const leftovers = [];
for (const sec of sections) {
  const body = lines.slice(sec.start, sec.end);
  const match = plan.find(([t]) => sec.title.includes(t));
  if (!match) {
    leftovers.push(sec);
    continue;
  }
  const name = match[1];
  if (!mods.has(name)) mods.set(name, []);
  mods.get(name).push(...body, "");
}

// Duplikat entfernen: bulkFillDays existiert zweimal. Die VERALTETE (erste) Definition
// wird entfernt; die lebende Vorschau-Version (zweite) bleibt. Erkannt am fehlenden
// bulkContextKeys/previewEntryHtml-Aufruf.
function dedupeBulkFill(src) {
  const marker = "function bulkFillDays(keys, fillOpts = {}) {";
  const liveMarker = "function bulkFillDays(keys) {";
  const dead = src.indexOf(marker);
  if (dead < 0 || src.indexOf(liveMarker) < 0) return { src, removed: false };
  // Ende der toten Funktion: naechste Zeile mit "}" auf Spalte 0 nach dem Start
  let i = src.indexOf("\n", dead);
  let end = -1;
  for (; i < src.length; i++) {
    if (src[i] === "\n" && src[i + 1] === "}") {
      end = i + 2;
      break;
    }
  }
  if (end < 0) return { src, removed: false };
  return {
    src: src.slice(0, dead) + src.slice(end).replace(/^\n+/, ""),
    removed: true,
  };
}

// Kopf bleibt in ui.js (Toast/Modal/Navigation werden von allen Modulen gebraucht)
fs.mkdirSync(path.join(root, "js", "screens"), { recursive: true });
const order = [];
let removedDup = false;
for (const [name, body] of mods) {
  let src = body.join("\n");
  if (name === "bulk") {
    const r = dedupeBulkFill(src);
    src = r.src;
    removedDup = r.removed;
  }
  const header = `/* SaniAlarm – Screen-Modul: ${name}\n * Automatisch aus ui.js ausgelagert; gleicher globaler Scope, Reihenfolge siehe index.html.\n */\n`;
  fs.writeFileSync(
    path.join(root, "js", "screens", `${name}.js`),
    header + src.trimEnd() + "\n",
    "utf8",
  );
  order.push(name);
}
// Nicht zugeordnete Abschnitte bleiben in ui.js
const rest = leftovers
  .map((s) => lines.slice(s.start, s.end).join("\n"))
  .join("\n\n");
const uiOut =
  head.join("\n").trimEnd() +
  "\n\n" +
  "/* ---------- Screen-Module ----------\n * Die Screens wurden nach js/screens/*.js ausgelagert (Issue: ui.js aufteilen).\n * Sie werden in index.html NACH dieser Datei geladen und teilen den globalen Scope.\n */\n" +
  (rest ? "\n" + rest + "\n" : "");
fs.writeFileSync(file, uiOut, "utf8");
console.log("module:", order.join(", "));
console.log("duplicate bulkFillDays removed:", removedDup);
console.log("ui.js lines now:", uiOut.split("\n").length);
console.log(
  "leftover sections in ui.js:",
  leftovers.map((s) => s.title).join(" | ") || "none",
);
