/* Prueft, dass VERSION.json und js/version.js uebereinstimmen (eine Quelle, zwei Spiegel). */
const fs = require("fs");
const path = require("path");
const root = path.join(__dirname, "..");
const json = JSON.parse(
  fs.readFileSync(path.join(root, "VERSION.json"), "utf8").replace(/^\uFEFF/, ""),
);
const js = require(path.join(root, "js", "version.js"));
const fields = ["app", "version", "build", "schemaVersion", "channel"];
const bad = fields.filter((f) => String(json[f]) !== String(js[f]));
if (bad.length) {
  console.error(
    "VERSIONS-MISMATCH:",
    bad.map((f) => `${f}: json=${json[f]} js=${js[f]}`).join(", "),
  );
  process.exit(1);
}
console.log(
  `OK ${json.app} ${json.version} (${json.build}) · schema ${json.schemaVersion} · ${json.channel}`,
);
