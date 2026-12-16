const pw = require('playwright-core');
(async () => {
  let browser;
  try { browser = await pw.chromium.launch({ headless: true }); }
  catch { browser = await pw.chromium.launch({ headless: true, executablePath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe' }); }
  const page = await browser.newPage();
  page.on('pageerror', e => console.error('[pageerror]', e.message));
  await page.goto('http://127.0.0.1:3456', { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => {
    localStorage.clear();
    upsertMember({ first: 'Ausb1', last: 'A', cls: '10-1', ausb: true, quali: 'ausb', available: true, total: 10 });
    upsertMember({ first: 'Ausb2', last: 'B', cls: '10-1', ausb: true, quali: 'ausb', available: true, total: 10 });
    upsertMember({ first: 'Azubi1', last: 'C', cls: '9-1', ausb: false, quali: 'ausbildung', available: true, total: 0 });
    upsertMember({ first: 'Azubi2', last: 'D', cls: '9-1', ausb: false, quali: 'ausbildung', available: true, total: 0 });
    linkPartner(m(0), m(1));
    linkPartner(m(2), m(3)); // Trainee-Duo = Lieblingspartner
    save();
    solve(TODAY.getFullYear(), TODAY.getMonth(), {});
    const db = JSON.parse(localStorage.getItem('saniteam.v2'));
    let together = 0, solo = 0, withTrainee = 0;
    Object.values(db.plan).forEach(e => {
      const has2 = (e.team || []).includes(2), has3 = (e.team || []).includes(3);
      if (has2 && has3) together++;
      else if (has2 !== has3) solo++;
      if (has2 || has3) withTrainee++;
    });
    return { together, solo, withTrainee };
  });
  await page.evaluate(() => { });
  const r = await page.evaluate(() => {
    const db = JSON.parse(localStorage.getItem('saniteam.v2'));
    let together = 0, solo = 0, withTrainee = 0;
    Object.values(db.plan).forEach(e => {
      const has2 = (e.team || []).includes(2), has3 = (e.team || []).includes(3);
      if (has2 && has3) together++;
      else if (has2 !== has3) solo++;
      if (has2 || has3) withTrainee++;
    });
    return { together, solo, withTrainee };
  });
  console.log(`Trainee-Duo: ${r.together}x gemeinsam, ${r.solo}x getrennt, in ${r.withTrainee} Schichten insgesamt`);
  if (r.withTrainee > 0 && r.together < r.solo) { console.error('❌ Duo nicht bevorzugt'); process.exit(1); }
  console.log('✅ Trainee-Duo korrekt (gemeinsam bevorzugt)');
  await browser.close();
})().catch(e => { console.error('❌', e.message); process.exit(1); });
