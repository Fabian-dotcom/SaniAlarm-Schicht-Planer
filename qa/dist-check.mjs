// qa/dist-check.mjs — Standalone-Build (dist/SaniAlarm.html) per file:// prüfen.
// Aufruf: node <browser-automation>/browser.mjs "file:///.../dist/SaniAlarm.html" --script qa/dist-check.mjs
export default async function run(page) {
  const errs = [];
  page.on("pageerror", (e) =>
    errs.push("pageerror: " + String((e && e.message ? e.message : e) || e)),
  );
  page.on("console", (m) => {
    if (m.type() === "error") errs.push("console: " + m.text());
  });
  page.on("requestfailed", (r) => {
    const u = r.url();
    if (u.startsWith("data:") || u.endsWith("favicon.ico")) return;
    errs.push("reqfail: " + u);
  });

  await page.goto(page.url(), { waitUntil: "domcontentloaded" }).catch(() => {});
  await page.waitForFunction(
    () => document.querySelector("#hello") && document.querySelectorAll(".nav button").length > 0,
    { timeout: 15000 },
  );
  await page.waitForTimeout(600);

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
  }));

  // Jeden Tab einmal öffnen und wieder zurück.
  const n = state.tabs.length;
  const tabScroll = [];
  for (let i = 1; i < n; i++) {
    const btns = page.locator(".nav button");
    await btns.nth(i).click();
    await page.waitForTimeout(350);
    tabScroll.push(
      await page.evaluate(() => ({
        active: (document.querySelector(".screen.active") || {}).id,
        bodyScrollW: document.body.scrollWidth,
        winW: window.innerWidth,
      })),
    );
    await btns.nth(0).click();
    await page.waitForTimeout(150);
  }

  // Mobile-Ansicht (alle Tabs)
  await page.setViewportSize({ width: 390, height: 780 });
  await page.waitForTimeout(300);
  const mobile = await page.evaluate(() => ({
    bodyScrollW: document.body.scrollWidth,
    winW: window.innerWidth,
    docScrollW: document.documentElement.scrollWidth,
  }));

  await page.screenshot({ path: "qa/__dist.png", fullPage: false });
  return { state, tabScroll, mobile, pageErrors: errs };
}
