export default async function run(page, ui) {
  const out = { errors: [] };
  page.on("console", (m) => {
    if (m.type() === "error") out.errors.push(m.text());
  });
  page.on("pageerror", (e) => out.errors.push("pageerror: " + e.message));

  // Seed-Daten laden, damit Flows echt sind
  await page.evaluate(() => {
    try {
      SaniPlanerData && 0;
    } catch (e) {}
  });
  const names = await page.evaluate(() =>
    new Function("return typeof renderAll")(),
  );
  out.show = names;

  // 1) Generieren-Flow
  await page.click('#nav [data-tab="home"]');
  await page.click("#generate");
  await page.waitForTimeout(1500);
  out.generate = await page.evaluate(() => {
    const d = document.querySelector("#modal");
    return d && d.open
      ? {
          title: d.querySelector("#mTitle")?.innerText,
          chars: d.innerText.length,
        }
      : null;
  });
  await page.evaluate(() => document.querySelector("#modal").close());

  // 2) Notfall-Modal
  await page.click("#panicBtn");
  await page.waitForTimeout(500);
  out.panic = await page.evaluate(() => {
    const d = document.querySelector("#modal");
    return d && d.open
      ? {
          title: d.querySelector("#mTitle")?.innerText,
          standbys: document.querySelectorAll("[data-sub-in]").length,
        }
      : null;
  });
  await page.evaluate(() => {
    const d = document.querySelector("#modal");
    if (d.open) d.close();
  });

  // 3) Vollbelegung: Massenmodus + Voll belegen
  await page.click("#bulkModeBtn");
  await page.waitForTimeout(300);
  await page.click("#bulkSelectAll");
  await page.waitForTimeout(300);
  await page.click("#bulkFill");
  await page.waitForTimeout(1800);
  out.bulkFill = await page.evaluate(() => {
    const d = document.querySelector("#modal");
    return d && d.open
      ? {
          title: d.querySelector("#mTitle")?.innerText,
          hasPreview: !!d.querySelector("#bulkApply"),
          text: d.innerText.slice(0, 120),
        }
      : null;
  });
  await page.evaluate(() => {
    const d = document.querySelector("#modal");
    if (d.open) d.close();
  });

  // 4) Statistik-Toggle
  await page.click('#nav [data-tab="stats"]');
  await page.waitForTimeout(300);
  out.range = await page.evaluate(
    () => document.querySelector("#statRangeToggle")?.innerText,
  );

  // 5) Saniraum speichern
  await page.click('#nav [data-tab="settings"]');
  await page.waitForTimeout(300);
  await page.fill("#roomNumber", "21");
  await page.click("#roomSave");
  await page.waitForTimeout(300);
  out.room = await page.evaluate(
    () => JSON.parse(localStorage.getItem("saniteam.v2")).settings.room,
  );
  await page.click("#roomReset");
  return out;
}
