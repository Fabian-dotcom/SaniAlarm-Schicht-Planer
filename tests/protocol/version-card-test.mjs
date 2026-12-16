// Prueft die Versions-/Update-Card in den Einstellungen (#MVP):
// - Versionsnummer aus js/version.js (VERSION.json-Spiegel) wird angezeigt
// - Buttons fuer Update-Check, Webapp-Install und Standalone-Download existieren
export default async function run(page, ui) {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("http://127.0.0.1:3456/", { waitUntil: "load" });
  await page.waitForTimeout(800);
  // Klick auf Einstellungen in der Navigation (go() ist bewusst kein window.go mehr)
  await page.evaluate(() => document.querySelector('#nav [data-tab="settings"]').click());
  await page.waitForTimeout(500);
  const out = await page.evaluate(() => {
    const card = document.getElementById("versionCard");
    return {
      active: (document.querySelector(".screen.active") || {}).id,
      cardLen: (card || {}).innerText?.length || 0,
      versionShown: (document.getElementById("verCur") || {}).textContent || "",
      buildShown: (document.getElementById("verBuild") || {}).textContent || "",
      checkBtn: !!document.getElementById("updCheck"),
      installBtn: !!document.getElementById("pwaInstall"),
      dlBtn: !!document.getElementById("updDownload"),
    };
  });
  if (errors.length) throw new Error(`JS-Fehler: ${errors.join("; ")}`);
  if (out.active !== "s-settings") throw new Error("Einstellungen-Screen nicht aktiv: " + out.active);
  if (!out.cardLen) throw new Error("Versions-Card (#versionCard) ist leer");
  if (!/4\.\d+\.\d+/.test(out.versionShown))
    throw new Error("Keine Version angezeigt: " + JSON.stringify(out.versionShown));
  if (!out.checkBtn || !out.dlBtn)
    throw new Error("Update/Download-Buttons fehlen: " + JSON.stringify(out));
  return out;
}
