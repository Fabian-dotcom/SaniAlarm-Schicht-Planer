export default async function run(page, ui) {
  const out = {};
  // Konsole sammeln
  const errors = [];
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));

  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForTimeout(1200);

  out.favicon = await page.evaluate(
    () => !!document.querySelector('link[rel="icon"]'),
  );
  out.banner = await page.evaluate(() => {
    const b = document.querySelector("#panicBanner");
    return b ? { html: b.innerHTML.slice(0, 80) } : null;
  });
  // Screens einzeln prüfen: nach Nav-Klick sind Inhalte vorhanden?
  const screens = ["home", "members", "log", "stats", "settings"];
  out.screens = {};
  for (const s of screens) {
    await page.click(`#nav [data-tab="${s}"]`);
    await page.waitForTimeout(250);
    out.screens[s] = await page.evaluate(() => {
      const sec = document.querySelector(".screen.active");
      const heads = sec
        ? sec.querySelectorAll("h1, h2, table, .card").length
        : 0;
      return {
        id: sec && sec.id,
        elements: heads,
        chars: sec ? sec.innerText.length : 0,
      };
    });
  }
  // Zoom-Setup prüfen
  out.zoom = await page.evaluate(() => {
    const vp = document.querySelector('meta[name="viewport"]').content;
    const st = getComputedStyle(document.documentElement);
    return {
      viewport: vp,
      textAdjust: st.webkitTextSizeAdjust || st.textSizeAdjust,
    };
  });
  // Manifest-Icon lokal?
  out.manifestIcon = await page.evaluate(async () => {
    const r = await fetch("manifest.json");
    const j = await r.json();
    return j.icons && j.icons[0] ? j.icons[0].src.slice(0, 40) : null;
  });
  out.errors = errors;
  return out;
}
