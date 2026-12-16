export default async function run(page, ui) {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.evaluate(() => {
    localStorage.clear();
    const trainees = [
      { id: 1, first: 'Azubi', last: 'A', cls: '10-1', ausb: false, quali: 'ausbildung', springer: true, available: true, total: 0, team: 1 },
      { id: 2, first: 'Ausb', last: 'B', cls: '10-1', ausb: true, quali: 'ausb', springer: true, available: true, total: 0, team: 1 },
    ];
    const today = new Date(2026, 10, 11);
    let date = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
    while (date.getDay() === 0 || date.getDay() === 6) date.setDate(date.getDate() + 1);
    const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    localStorage.setItem('saniteam.v2', JSON.stringify({ app: 'SaniAlarm', format: 'saniteam', type: 'all', version: 2, members: trainees, plan: {}, blocks: [], settings: { perShift: 2, maxShift: 2, traineesPerShift: 2, fair: true, weekday: true, friMon: true, me: 1 }, history: [], dayModes: {}, inventory: {} }));
    sessionStorage.setItem('qaRangeStart', iso(date));
  });
  await page.reload();
  await page.waitForSelector('#generate');
  const start = await page.evaluate(() => sessionStorage.getItem('qaRangeStart'));
  const last = new Date(`${start}T00:00:00`); last.setDate(last.getDate() + 8);
  const end = `${last.getFullYear()}-${String(last.getMonth() + 1).padStart(2, '0')}-${String(last.getDate()).padStart(2, '0')}`;
  await page.locator('#generateFrom').fill(start);
  await page.locator('#generateTo').fill(end);
  await page.locator('#generate').click();
  await page.waitForSelector('#resUndo');
  const result = await page.evaluate(() => ({
    warningRows: document.querySelectorAll('#modalBody .warning-explanation').length,
    summary: [...document.querySelectorAll('#modalBody .result-warnings')].map(e => e.innerText),
    rows: [...document.querySelectorAll('#modalBody .set-line')].map(e => e.innerText),
  }));
  if (!result.warningRows || !result.summary.some(s => s.includes('Warnung'))) throw new Error(`Warnhinweise fehlen: ${JSON.stringify(result)}`);
  if (errors.length) throw new Error(`JS-Fehler: ${errors.join('; ')}`);
  return { ...result, errors };
}
