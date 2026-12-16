export default async function run(page, ui) {
  const out = { errors: [] };
  page.on("console", (m) => {
    if (m.type() === "error") out.errors.push(m.text());
  });
  page.on("pageerror", (e) => out.errors.push("pageerror: " + e.message));

  // Undo-Button vorhanden und initial deaktiviert?
  out.initial = await page.evaluate(() => {
    const b = document.querySelector("#undoBtn");
    return b ? { disabled: b.disabled, title: b.title } : null;
  });

  // Plan generieren -> Undo-Stack muss wachsen
  await page.click("#generate");
  await page.waitForTimeout(1600);
  await page.evaluate(() => {
    const d = document.querySelector("#modal");
    if (d.open) d.close();
  });
  out.afterGenerate = await page.evaluate(() => {
    const b = document.querySelector("#undoBtn");
    return {
      disabled: b.disabled,
      title: b.title,
      count: document.querySelector("#undoCount")?.textContent,
    };
  });

  // Plan-Stand merken, dann Undo
  const before = await page.evaluate(() =>
    JSON.stringify(
      Object.keys(JSON.parse(localStorage.getItem("saniteam.v2")).plan).sort(),
    ),
  );
  await page.click("#undoBtn");
  await page.waitForTimeout(600);
  const after = await page.evaluate(() =>
    JSON.stringify(
      Object.keys(JSON.parse(localStorage.getItem("saniteam.v2")).plan).sort(),
    ),
  );
  out.undoWorked = before !== after;
  out.planCounts = {
    before: JSON.parse(before).length,
    after: JSON.parse(after).length,
  };
  out.afterUndo = await page.evaluate(() => {
    const b = document.querySelector("#undoBtn");
    return {
      disabled: b.disabled,
      count: document.querySelector("#undoCount")?.textContent,
    };
  });
  return out;
}
