/* Regressionstest Issue #63: Teil-Füllung einer Woche darf Teams nicht doppelt einteilen.
   Der Solver bekommt bestehende Tage derselben KW als contextKeys und soll das Team,
   das diese Woche schon Dienst hat, nicht erneut einsetzen, solange Alternativen existieren. */
const test = require("node:test");
const assert = require("node:assert/strict");
const solver = require("../js/solver.js");

const mk = (id, team) => ({
  id,
  first: "P" + id,
  last: "",
  cls: "10a",
  stufe: 10,
  available: true,
  springer: false,
  ausb: true,
  team,
  total: 0,
});

test("contextKeys: Team mit Dienst am Montag wird am Donnerstag derselben KW gemieden", () => {
  // Team 1 hat Montag schon Dienst. Team 2 ist am Donnerstag gesperrt.
  // Ohne Wochenkontext MUSS Team 1 doppelt dran (Kontrollfall), mit Kontext darf es das nicht.
  const members = [mk(0, 1), mk(1, 1), mk(2, 2), mk(3, 2)];
  const monday = "2026-11-09";
  const thursday = "2026-11-12";
  const plan = {
    [monday]: {
      team: [0, 1],
      teamId: 1,
      extra: [],
      status: "ok",
      tag: "OK",
      rules: [],
      note: "Mo",
    },
  };
  const blocks = [
    {
      id: 99,
      type: "Verhindert",
      title: "Team 2 verhindert",
      from: thursday,
      to: thursday,
      scope: { kind: "person", value: [2, 3] },
    },
  ];
  const settings = { perShift: 2, fair: true, weekday: true, friMon: true, maxShift: 3 };
  const base = {
    year: 2026,
    month: 10,
    members,
    blocks,
    settings,
    today: new Date(2026, 10, 9),
    from: thursday,
    to: thursday,
  };

  // Kontrollfall: Montag liegt NICHT im Plan (z. B. noch nicht geplant) → keine Wochenkenntnis
  const withoutCtx = solver.solveMonth({ ...base, plan: {}, contextKeys: [] });
  // Mit Wochenkontext: Montag steht bereits im Plan (so wie core.js es übergibt)
  const withCtx = solver.solveMonth({ ...base, plan, contextKeys: [monday] });

  const entryWithout = withoutCtx.plan[thursday];
  const entryWith = withCtx.plan[thursday];
  assert.ok(entryWithout, "Donnerstag muss ohne Kontext belegt sein");
  assert.ok(entryWith, "Donnerstag muss mit Kontext belegt sein");
  // Kern des Fixes: MIT Wochenkontext erkennt der Solver den Doppel-Dienst und markiert ihn
  // als Regelbruch ('week'), statt blind erneut dasselbe Team zu setzen.
  assert.ok(
    !(entryWithout.rules || []).includes("week"),
    `Kontrollfall: ohne Wochenkontext fehlt der Wochenregel-Hinweis, war: ${JSON.stringify(entryWithout.rules)}`,
  );
  assert.ok(
    (entryWith.rules || []).includes("week"),
    `Mit Wochenkontext muss der Doppel-Dienst als 'week' markiert werden, war: ${JSON.stringify(entryWith.rules)}`,
  );
  // Und wenn eine freie Alternative existiert, wird diese genommen statt doppelt zu belegen.
  const altMembers = [...members, mk(4, 3), mk(5, 3)];
  const alt = solver.solveMonth({ ...base, plan, members: altMembers, contextKeys: [monday] });
  const altEntry = alt.plan[thursday];
  assert.ok(altEntry, "Donnerstag muss mit Alternativteam belegt sein");
  assert.ok(
    !(altEntry.rules || []).includes("week"),
    `Bei freiem Alternativteam darf kein Wochenregelbruch nötig sein, war: ${JSON.stringify(altEntry.rules)} / ${JSON.stringify(altEntry.team)}`,
  );
});
