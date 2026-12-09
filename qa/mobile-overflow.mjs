export default async function run(page, ui) {
  const out = {};
  // Mobile-Viewport erzwingen
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(400);
  const check = async () =>
    page.evaluate(() => {
      const doc = document.documentElement;
      const offenders = [];
      document.querySelectorAll(".screen.active *").forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.width > 0 && r.right > window.innerWidth + 1) {
          offenders.push({
            tag: el.tagName,
            cls: (el.className || "").toString().slice(0, 40),
            right: Math.round(r.right),
          });
        }
      });
      return {
        scrollW: doc.scrollWidth,
        innerW: window.innerWidth,
        overflow: doc.scrollWidth - window.innerWidth,
        offenders: offenders.slice(0, 8),
      };
    });
  out.screens = {};
  for (const s of ["home", "members", "log", "stats", "settings"]) {
    await page.click(`#nav [data-tab="${s}"]`);
    await page.waitForTimeout(300);
    out.screens[s] = await check();
  }
  return out;
}
