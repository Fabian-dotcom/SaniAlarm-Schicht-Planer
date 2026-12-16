// qa/dist-check.mjs — Standalone-Build (dist/SaniAlarm.html) per file:// prüfen.
// Aufruf: node <browser-automation>/browser.mjs "file:///.../dist/SaniAlarm.html" --script qa/dist-check.mjs
export default async function run(page) {
  const errs = [];
  page.on("pageerror", (e) =>
    errs.push(String((e && e.message ? e.message : e) || e)),
  );
  page.on("console", (m) => {
    if (m.type() === "error") errs.push("console: " + m.text());
  });

  await page.waitForFunction(
    () =>
      document.querySelector("#hello") && document.querySelector(".nav button"),
    { timeout: 15000 },
  );
  await page.waitForTimeout(500);

  const state = await page.evaluate(() => ({
    title: document.title,
    standalone: !!window.SANI_STANDALONE,
    manifestLink: !!document.querySelector('link[rel="manifest"]'),
    dbPill: (document.querySelector("#dbState") || {}).textContent,
    ver: (document.querySelector("#verPill") || {}).textContent,
    hello: (document.querySelector("#hello") || {}).textContent,
    tabs: [...document.querySelectorAll(".nav button")].map((b) =>
      b.textContent.trim(),
    ),
    checked: typeof window.checked,
    solverPlan: typeof window.SolverPlan,
    solver: typeof window.Solver,
    metrics: typeof window.metrics,
    bodyScrollW: document.body.scrollWidth,
    winW: window.innerWidth,
  }));

  // Jeden Tab einmal öffnen und wieder zurück.
  const n = state.tabs.length;
  for (let i = 1; i < n; i++) {
    const btns = page.locator(".nav button");
    await btns.nth(i).click();
    await page.waitForTimeout(350);
    await btns.nth(0).click();
    await page.waitForTimeout(150);
  }

  // Mobile-Ansicht: kein horizontaler Scroll auf Standard-Seiten
  await page.setViewportSize({ width: 390, height: 780 });
  await page.waitForTimeout(300);
  const mobile = await page.evaluate(() => ({
    bodyScrollW: document.body.scrollWidth,
    winW: window.innerWidth,
    docScrollW: document.documentElement.scrollWidth,
  }));

  await page.screenshot({ path: "qa/__dist.png" });
  const core = await page.evaluate(() => ({
    SaniCore: typeof window.SaniCore,
    Store: typeof window.Store,
    g: typeof window.g,
    version: typeof window.SANI_VERSION,
  }));
  return { state, core, mobile, pageErrors: errs };
}
