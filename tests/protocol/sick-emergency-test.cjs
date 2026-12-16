/**
 * QA: Issue #60 (Morgen-Notfall-Tausch-Logik) + Issue #61 (Krankmeldung, Ersatz-Suche)
 */
const fail = (m) => {
  console.error("FAIL:", m);
  process.exit(1);
};
let pw;
try {
  pw = require("playwright-core");
} catch {
  pw = require("playwright");
}

(async () => {
  let browser;
  try {
    browser = await pw.chromium.launch({ headless: true });
  } catch {
    browser = await pw.chromium.launch({
      headless: true,
      executablePath:
        "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    });
  }
  const page = await browser.newPage();
  page.on("pageerror", (e) => {
    console.error("[pageerror]", e.message);
    process.exitCode = 1;
  });

  await page.goto("http://127.0.0.1:3456", { waitUntil: "domcontentloaded" });
  await page.evaluate(() => {
    localStorage.clear();
    upsertMember({
      first: "Anna",
      last: "Ausb",
      cls: "10-1",
      ausb: true,
      quali: "ausb",
      springer: false,
      available: true,
    });
    upsertMember({
      first: "Bert",
      last: "B",
      cls: "10-1",
      ausb: false,
      quali: "helfer",
      springer: false,
      available: true,
    });
    upsertMember({
      first: "Cedi",
      last: "C",
      cls: "10-2",
      ausb: true,
      quali: "ausb",
      springer: true,
      available: true,
    });
    upsertMember({
      first: "Dana",
      last: "D",
      cls: "10-2",
      ausb: false,
      quali: "helfer",
      springer: true,
      available: true,
    });
    linkPartner(m(0), m(1));
    save();
  });
  await page.goto("http://127.0.0.1:3456", { waitUntil: "domcontentloaded" });
  await page.evaluate(() => {
    solve(TODAY.getFullYear(), TODAY.getMonth(), {});
    save();
  });

  // --- Issue #61: Krankmeldung führt zu Konflikt-Erkennung + Ersatz-Suche ---
  const sickFlow = await page.evaluate(() => {
    const k = iso(TODAY);
    // Dienst von heute bestimmen: eine Person krank melden
    const entry = plan[k];
    if (!entry || !entry.team.length) return { err: "kein Dienst heute" };
    const victim = entry.team[0];
    addSickLeave(victim, k, k, "Test-Krankmeldung");
    const ev = evaluate(TODAY);
    const em = morningEmergencyCheck(TODAY);
    return {
      victim: m(victim).first,
      detected: ev.hit.includes(victim),
      tag: ev.tag,
      status: ev.status,
      sickNote: /Krank|krank/.test(ev.note),
      absentInEmergency: em.absentOrSick.includes(victim),
      sickLeavesPersisted: sickLeaves.length === 1,
      persistRoundTrip: (() => {
        const s = snapshot("all");
        return s.sickLeaves?.length === 1;
      })(),
    };
  });
  console.log("Krank-Flow:", JSON.stringify(sickFlow));
  if (sickFlow.err) fail(sickFlow.err);
  if (!sickFlow.detected) fail("Krankheit wurde nicht als Konflikt erkannt");
  if (!sickFlow.absentInEmergency)
    fail("Kranke Person nicht im Notfall-Check erkannt");
  if (!sickFlow.sickLeavesPersisted || !sickFlow.persistRoundTrip)
    fail("Krankmeldung nicht persistiert");

  // --- Ersatz-Rangliste mit kranker Person als verboten ---
  const rank = await page.evaluate(() => {
    const k = iso(TODAY);
    const victim = plan[k].team[0];
    const ranked = replacementRanking([victim], TODAY);
    return {
      count: ranked.length,
      hasVictim: ranked.some((r) => r.x.id === victim),
    };
  });
  console.log("Ersatz-Rangliste:", JSON.stringify(rank));
  if (!rank.count) fail("keine Ersatz-Kandidaten");
  if (rank.hasVictim) fail("kranke Person in der Ersatz-Rangliste!");

  // --- openSubstituteModal: Tausch wendet Eintrag korrekt an (Issue #60-Logik) ---
  const swap = await page.evaluate(() => {
    const k = iso(TODAY);
    const victim = plan[k].team[0];
    openSubstituteModal([victim], TODAY);
    const btn = document.querySelector("#rankList [data-subin]");
    if (!btn) return { err: "kein Kandidaten-Button" };
    btn.click();
    const e = plan[k];
    const emNow = morningEmergencyCheck(TODAY);
    return {
      newTeam: e.team.slice(),
      victimGone: !e.team.includes(victim),
      marked: e.mark === true,
      tag: e.tag,
      note: e.note || "",
      resolved: emNow ? emNow.absentOrSick.length === 0 : true,
    };
  });
  console.log("Tausch-Ergebnis:", JSON.stringify(swap));
  if (swap.err) fail(swap.err);
  if (!swap.victimGone) fail("kranke Person noch im Team");
  if (!swap.marked) fail("Eintrag nicht markiert (mark)");
  if (!swap.resolved) fail("Notfall nach Tausch nicht gelöst");

  // --- openPanicModal: Button-Wechsel (Issue #60: echtes Ersetzen statt nur Hinzufügen) ---
  const panic = await page.evaluate(() => {
    const k = iso(TODAY);
    // Zweiten Ausfall simulieren: Bert abwesend setzen
    const em = morningEmergencyCheck(TODAY);
    if (!em) return { err: "kein Notfall-Kontext" };
    const member2 = plan[k].team.find((id) => m(id) && m(id).available);
    if (member2 == null) return { err: "kein zweites Mitglied" };
    m(member2).available = false;
    save();
    openPanicModal(); // sollte Substitute-Modal öffnen (absent > 0)
    const btn = document.querySelector("#rankList [data-subin]");
    if (!btn) return { err: "kein Kandidat im Substitute-Modal" };
    const subId = +btn.dataset.subin;
    btn.click();
    const e = plan[k];
    return {
      subName: m(subId).first,
      replaced: !e.team.includes(member2),
      subIn: e.team.includes(subId),
      tag: e.tag,
    };
  });
  console.log("Panic-Wechsel:", JSON.stringify(panic));
  if (panic.err) fail(panic.err);
  if (!panic.replaced) fail("abwesende Person nicht ersetzt");
  if (!panic.subIn) fail("Ersatz nicht im Team");

  // --- Issue #61: kein Ersatz verfügbar → Modal zeigt Warnung + Markieren-Button ---
  const noSub = await page.evaluate(() => {
    const k = iso(TODAY);
    members.forEach((x) => {
      if (x.id !== 0) {
        x.available = false;
      }
    });
    m(0).available = true;
    save();
    const e = plan[k];
    e.team = [1];
    openSubstituteModal([1], TODAY);
    return {
      warn:
        !!document.querySelector("#rankList") &&
        /Kein Ersatz verfügbar/.test(
          document.querySelector("#mTitle")?.closest(".modal, [id]")
            ?.parentElement?.textContent || "",
        ),
      markBtn: !!document.querySelector("#markNoSubBtn"),
    };
  });
  console.log("Kein-Ersatz-Fall:", JSON.stringify(noSub));
  if (!noSub.markBtn) fail("Kein-Ersatz-Warnung/Markieren fehlt");

  await browser.close();
  console.log("\nALLE CHECKS OK");
})().catch((e) => {
  console.error("ERROR:", e.message);
  process.exit(1);
});
