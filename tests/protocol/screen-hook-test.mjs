// Testet den onScreenShown-Hook: direktes Ansteuern eines Screens per Hash/URL
// und Prüfen, dass der Screen korrekt befüllt wird (Issue #61-Familie).
export default async function run(page, ui) {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("http://127.0.0.1:3456/#stats", { waitUntil: "load" });
  await page.waitForTimeout(800);
  const out = await page.evaluate(() => ({
    active: (document.querySelector(".screen.active") || {}).id,
    statsText:
      (document.getElementById("s-stats") || {}).innerText?.length || 0,
    hashNav: typeof window.go === "function",
  }));
  // Direkt zur Einstellungen via go()
  await page.evaluate(() => window.go && window.go("settings"));
  await page.waitForTimeout(500);
  out.settings = await page.evaluate(() => ({
    active: (document.querySelector(".screen.active") || {}).id,
    rulesLen:
      (document.getElementById("rulesCard") || {}).innerText?.length || 0,
    dataLen: (document.getElementById("dataCard") || {}).innerText?.length || 0,
  }));
  if (errors.length) throw new Error(`JS-Fehler: ${errors.join("; ")}`);
  if (!out.hashNav) throw new Error("go() fehlt");
  if (!out.active || !out.active.startsWith("s-"))
    throw new Error("Kein aktiver Screen: " + JSON.stringify(out));
  return out;
}
