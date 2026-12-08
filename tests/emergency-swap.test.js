/* Issue #68: Notfall-Wechsellogik (core.swapIntoShift) */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

// core.js ist ein Browser-Skript; wir laden die reinen Funktionen in einen Sandbox-Kontext.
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
    localStorage: {
      getItem: () => null,
      setItem: () => {},
      removeItem: () => {},
    },
    SaniSolver: require("../js/solver.js"),
  };
  ctx.self = ctx;
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  // Nur den Logik-Teil ausfuehren: Konstanten + State + Helfer bis vor den UI-nahen Teil.
  const cut = src.indexOf("/* ---------- Export-Text ---------- */");
  vm.runInContext(
    src.slice(0, cut) +
      `
    ;globalThis.__api = { swapIntoShift, personOutOn, absentMembersIn, getPlan: () => plan, setState: (p, mm, sl) => { plan = p; members = mm; reindex(); sickLeaves = sl || []; } };
  `,
    ctx,
  );
  ctx.__api.setState(planData, members, opts.sickLeaves);
  // Arrays/Objekte aus dem vm-Kontext haben fremde Prototypen â†’ vor Vergleich normalisieren.
  const norm = v => v == null ? v : JSON.parse(JSON.stringify(v));
  return {
    swapIntoShift: (day, id) => norm(ctx.__api.swapIntoShift(day, id)),
    personOutOn: (id, d) => ctx.__api.personOutOn(id, d),
    absentMembersIn: (entry, d) => norm(ctx.__api.absentMembersIn(entry, d)),
    // Plan aus dem vm-Kontext normalisiert zurueckgeben (fremde Prototypen sonst)
    getPlan: () => norm(ctx.__api.getPlan())
  };
}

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
    ausb: true,
    available: true,
    springer: false,
    team: null,
    total: 0,
  },
  {
    id: 2,
    first: "Clara",
    last: "C",
    cls: "9a",
    ausb: true,
    available: false,
    springer: false,
    team: null,
    total: 0,
  },
  {
    id: 3,
    first: "Dora",
    last: "D",
    cls: "9b",
    ausb: true,
    available: true,
    springer: true,
    team: null,
    total: 0,
  },
];
const DAY = "2026-12-08";
const entry = () => ({
  team: [0, 1],
  extra: [],
  status: "ok",
  tag: "OK",
  rules: [],
  note: "Test",
});

test("#68: Ersatz ist selbst abwesend â†’ Eintrag bleibt unveraendert", () => {
  const plan = { [DAY]: entry() };
  const api = makeCtx(plan, MEMBERS);
  const res = api.swapIntoShift(DAY, 2); // Clara ist available=false
  assert.equal(res.ok, false);
  assert.match(res.reason, /abwesend|krank/i);
  // Kern des Fixes: keine Mutation vor der Pruefung
  assert.deepEqual(
    plan[DAY].team,
    [0, 1],
    "Team darf nicht veraendert worden sein",
  );
  assert.equal(
    plan[DAY].tag,
    "OK",
    "Tag darf nicht auf SPR gesetzt worden sein",
  );
  assert.equal(plan[DAY].mark, undefined, "Tag darf nicht fixiert worden sein");
});

test("#68: Ersatz ist schon im Team â†’ Fehler, keine Dopplung", () => {
  const plan = { [DAY]: entry() };
  const api = makeCtx(plan, MEMBERS);
  const res = api.swapIntoShift(DAY, 1);
  assert.equal(res.ok, false);
  assert.match(res.reason, /bereits im Team/i);
  assert.deepEqual(api.getPlan()[DAY].team, [0, 1]);
});

test("#68: kranke Person im Team wird als Ausfall erkannt und ersetzt", () => {
  const plan = { [DAY]: entry() };
  // Ben (1) ist heute krank gemeldet
  const api = makeCtx(plan, MEMBERS, {
    sickLeaves: [{ id: 1, from: DAY, to: DAY, note: "" }],
  });
  assert.deepEqual(
    api.absentMembersIn(plan[DAY], new Date(2026, 11, 8)),
    [1],
    "Krankmeldung muss als Ausfall gelten",
  );
  const res = api.swapIntoShift(DAY, 3);
  assert.equal(res.ok, true);
  assert.deepEqual(res.replaced, [1], "Die kranke Person muss ersetzt werden");
  assert.deepEqual(api.getPlan()[DAY].team, [0, 3], "Team muss positionstreu ersetzt sein");
  assert.ok(plan[DAY].extra.includes(3));
  assert.equal(plan[DAY].tag, "SPR");
  assert.equal(plan[DAY].mark, true);
});

test("#68: Wechsel ohne Ausfall ergaenzt die Person", () => {
  const plan = { [DAY]: entry() };
  const api = makeCtx(plan, MEMBERS);
  const res = api.swapIntoShift(DAY, 3);
  assert.equal(res.ok, true);
  assert.deepEqual(res.replaced, []);
  assert.deepEqual(api.getPlan()[DAY].team, [0, 1, 3]);
});

