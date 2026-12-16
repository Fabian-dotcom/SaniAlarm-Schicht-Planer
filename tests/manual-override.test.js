/* Issue #178: Manueller Nachtrag uebersteuert persoenliche Tagessperre.
 * evaluate() darf eine händisch eingetragene Person nicht mehr als Konflikt
 * ("durchgestrichen") werten – nur noch warnen. Automatische Einträge bleiben Konflikt. */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const src = fs.readFileSync(
  path.join(__dirname, "..", "js", "core.js"),
  "utf8",
);

function makeCtx(planData, members, opts = {}) {
  const ctx = {
    console,
    Date,
    Math,
    JSON,
    Map,
    Set,
    Array,
    Object,
    String,
    Number,
    Boolean,
    RegExp,
    Error,
    URLSearchParams,
    document: { querySelector: () => null, querySelectorAll: () => [] },
    window: {},
    location: { search: "" },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    SaniSolver: require("../js/solver.js"),
  };
  ctx.self = ctx;
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  const cut = src.indexOf("/* ---------- Export-Text ---------- */");
  vm.runInContext(
    src.slice(0, cut) +
      `
    ;globalThis.__api = { evaluate, creditShiftExists: typeof creditShift,
      setState: (p, mm, bl) => { plan = p; members = mm; reindex(); blocks = bl || []; } };
  `,
    ctx,
  );
  ctx.__api.setState(planData, members, opts.blocks);
  const norm = (v) => (v == null ? v : JSON.parse(JSON.stringify(v)));
  return {
    evaluate: (d) => norm(ctx.__api.evaluate(d)),
  };
}

const TODAY_Y = 2026,
  TODAY_M = 11,
  TODAY_D = 8; // 2026-12-08 (Dienstag, Schultag)
const DAY = "2026-12-08";
const MEMBERS = [
  {
    id: 0,
    first: "Anna",
    last: "A",
    cls: "10a",
    ausb: true,
    available: true,
    springer: false,
    team: null,
    total: 0,
  },
  {
    id: 1,
    first: "Ben",
    last: "B",
    cls: "10b",
    ausb: false,
    available: true,
    springer: false,
    team: null,
    total: 0,
  },
];
const entry = (over = {}) => ({
  team: [0],
  extra: [],
  status: "ok",
  tag: "OK",
  rules: [],
  note: "Test",
  ...over,
});

test("#178: manueller Nachtrag an gesperrter Person -> Warnung, kein Durchstreich", () => {
  const plan = { [DAY]: entry({ manualOverride: true }) };
  // Anna (0) hat an dem Tag eine persönliche Sperre
  const api = makeCtx(plan, MEMBERS, {
    blocks: [
      {
        id: 1,
        type: "Krank",
        title: "QA-Sperre",
        from: DAY,
        to: DAY,
        scope: { kind: "person", value: [0] },
      },
    ],
  });
  const info = api.evaluate(new Date(TODAY_Y, TODAY_M, TODAY_D));
  assert.equal(
    info.manualOverride,
    true,
    "manualOverride muss durchgereicht werden",
  );
  assert.deepEqual(
    info.overrideIds,
    [0],
    "gesperrte Person muss als Oversteuert erkannt werden",
  );
  assert.deepEqual(info.hit || [], [], "keine Durchstreich-Markierung (hit leer)");
  assert.equal(info.status, "warn", "Status ist Warnung, nicht Konflikt");
  assert.match(info.note, /Warnung/, "Warnhinweis bleibt sichtbar");
});

test("#178: manueller Nachtrag OHNE AUSB vor Ort -> Warnung mit AUSB-Hinweis", () => {
  const plan = { [DAY]: entry({ team: [1], manualOverride: true }) };
  const api = makeCtx(plan, MEMBERS, {
    blocks: [
      {
        id: 1,
        type: "Krank",
        title: "QA-Sperre",
        from: DAY,
        to: DAY,
        scope: { kind: "person", value: [1] },
      },
    ],
  });
  const info = api.evaluate(new Date(TODAY_Y, TODAY_M, TODAY_D));
  assert.equal(info.status, "warn");
  assert.match(info.note, /AUSB/);
});

test("#178: automatisch generierter Eintrag an gesperrter Person bleibt Konflikt", () => {
  const plan = { [DAY]: entry() }; // kein manualOverride
  const api = makeCtx(plan, MEMBERS, {
    blocks: [
      {
        id: 1,
        type: "Krank",
        title: "QA-Sperre",
        from: DAY,
        to: DAY,
        scope: { kind: "person", value: [0] },
      },
    ],
  });
  const info = api.evaluate(new Date(TODAY_Y, TODAY_M, TODAY_D));
  assert.deepEqual(info.hit, [0], "Auto-Konflikt bleibt Durchstreich");
  assert.equal(info.status, "bad");
});
