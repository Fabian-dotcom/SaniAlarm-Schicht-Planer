export default async function run(page, ui) {
  const out = {};
  out.panic = await page.evaluate(
    () => {
      try {
        document.querySelector("#panicBtn").click();
        return !!document.querySelector("#modal[open], dialog#modal[open]");
      } catch (e) {
        return "ERR:" + e.message;
      }
    },
    undefined,
    undefined,
    false,
  );
  await page.evaluate(() => {
    document.querySelector("#modal [data-close]")?.click();
  });
  await page.waitForTimeout(200);
  out.exportBtn = await page.evaluate(
    () => {
      try {
        document.querySelector("#exportBtn").click();
        return !!document.querySelector("dialog#modal[open]");
      } catch (e) {
        return "ERR:" + e.message;
      }
    },
    undefined,
    undefined,
    false,
  );
  await page.evaluate(() => {
    document.querySelector("#modal [data-close]")?.click();
  });
  await page.waitForTimeout(200);
  out.settings = await page.evaluate(
    () => {
      try {
        document.querySelector('[data-tab="settings"]').click();
        document.querySelector('[data-maxstep="1"]')?.click();
        const max = document.querySelector("#maxShift")?.textContent;
        document.querySelector('[data-pausestep="1"]')?.click();
        const pause = document.querySelector("#minDaysBetween")?.textContent;
        document.querySelector("#forecastBtn")?.click();
        return {
          max,
          pause,
          settingsFilled: (
            document.querySelector("#rulesCard")?.innerHTML || ""
          ).length,
        };
      } catch (e) {
        return "ERR:" + e.message;
      }
    },
    undefined,
    undefined,
    false,
  );
  await page.waitForTimeout(300);
  out.forecastModal = await page.evaluate(
    () => !!document.querySelector("dialog#modal[open]"),
    undefined,
    undefined,
    false,
  );
  return out;
}
