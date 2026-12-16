export default async function run(page, ui) {
  const out = {};
  // 1) Statistik-Tab: Umschalter vorhanden?
  await page.click('#nav [data-tab="stats"]');
  await page.waitForTimeout(400);
  out.rangeToggle = await page.evaluate(() => {
    const b = document.querySelector("#statRangeToggle");
    return b
      ? { text: b.innerText.trim(), pressed: b.getAttribute("aria-pressed") }
      : null;
  });
  // umschalten
  if (out.rangeToggle) {
    await page.click("#statRangeToggle");
    await page.waitForTimeout(300);
    out.afterToggle = await page.evaluate(() => {
      const b = document.querySelector("#statRangeToggle");
      const note = document.querySelector("#summary .muted-s");
      return {
        text: b.innerText.trim(),
        note: note ? note.innerText.trim() : null,
      };
    });
  }
  // 2) Einstellungen: Saniraum-Editor
  await page.click('#nav [data-tab="settings"]');
  await page.waitForTimeout(400);
  out.roomEditor = await page.evaluate(() => {
    const f = document.querySelector("#roomName");
    return f
      ? {
          name: f.value,
          building: document.querySelector("#roomBuilding")?.value,
          preview: document.querySelector("#roomPreviewLabel")?.innerText,
        }
      : null;
  });
  if (out.roomEditor) {
    await page.fill("#roomName", "Saniraum Test");
    await page.fill("#roomBuilding", "C");
    await page.fill("#roomFloor", "2");
    await page.fill("#roomNumber", "7");
    await page.waitForTimeout(200);
    out.roomPreviewLive = await page.evaluate(
      () => document.querySelector("#roomPreviewLabel")?.innerText,
    );
    await page.click("#roomSave");
    await page.waitForTimeout(300);
    out.roomSaved = await page.evaluate(() => {
      const raw = localStorage.getItem("saniteam.v2");
      const d = raw ? JSON.parse(raw) : null;
      return d && d.settings ? d.settings.room : null;
    });
    // Zurücksetzen für sauberen Zustand
    await page.click("#roomReset");
    await page.waitForTimeout(300);
    out.roomAfterReset = await page.evaluate(() => {
      const raw = localStorage.getItem("saniteam.v2");
      const d = raw ? JSON.parse(raw) : null;
      return d && d.settings ? d.settings.room : null;
    });
  }
  out.consoleErrors = [];
  return out;
}
