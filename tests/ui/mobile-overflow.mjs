/**
 * Test: Kein horizontaler Overflow auf Standard-Seiten (mobiler Viewport 390px).
 * Große Tabellen dürfen scrollen – geprüft wird nur, dass die Dokumentbreite
 * nicht über den Viewport hinauswächst.
 */
export default {
  name: "mobile-overflow",
  async run(page) {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(400);
    const problems = [];
    for (const s of ["home", "members", "log", "stats", "settings"]) {
      await page.click(`#nav [data-tab="${s}"]`);
      await page.waitForTimeout(300);
      const r = await page.evaluate(() => {
        const doc = document.documentElement;
        return { scrollW: doc.scrollWidth, innerW: window.innerWidth };
      });
      const overflow = r.scrollW - r.innerW;
      if (overflow > 1)
        problems.push(`${s}: +${overflow}px (${r.scrollW}/${r.innerW})`);
    }
    return problems;
  },
};
