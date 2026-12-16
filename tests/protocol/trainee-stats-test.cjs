/* QA: Azubi-Toggle in der Statistik – ausgeschlossene Azubis verzerren den
   Durchschnitt nicht; KPIs ändern sich beim Umschalten; Hinweis erscheint. */
let pw;
try { pw = require('playwright-core'); } catch { try { pw = require('playwright'); } catch { } }
if (!pw) { console.error('playwright nicht verfügbar'); process.exit(2); }
const fail = m => { console.error('❌', m); process.exit(1); };
const ok = m => console.log('✅', m);

(async () => {
  let browser;
  try { browser = await pw.chromium.launch({ headless: true }); }
  catch { browser = await pw.chromium.launch({ headless: true, executablePath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe' }); }
  const page = await browser.newPage();
  page.on('pageerror', e => console.error('[pageerror]', e.message));
  await page.goto('http://127.0.0.1:3456', { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => {
    localStorage.clear();
    // 2 erfahrene AUSB mit vielen Diensten + 1 neuer Azubi mit 1 Dienst
    upsertMember({ first: 'Ana', last: 'X', cls: '10-1', ausb: true, quali: 'ausb', available: true, total: 20 });
    upsertMember({ first: 'Ben', last: 'Y', cls: '10-1', ausb: true, quali: 'ausb', available: true, total: 18 });
    upsertMember({ first: 'Azubi', last: 'Neu', cls: '9-1', ausb: false, quali: 'ausbildung', available: true, total: 1 });
    linkPartner(m(0), m(1));
    // Plan: Ana/Ben je 6 Dienste in der Vergangenheit, Azubi nur 1
    let d = addDays(TODAY, -2);
    let placed = 0;
    for (let i = 0; placed < 13 && i < 60; i++) {
      if (isSchool(d) && iso(d) < iso(TODAY)) {
        if (placed < 6) plan[iso(d)] = { team: [0], teamId: null, extra: [], status: 'ok', tag: 'OK', rules: [], note: 'A' };
        else if (placed < 12) plan[iso(d)] = { team: [1], teamId: null, extra: [], status: 'ok', tag: 'OK', rules: [], note: 'B' };
        else plan[iso(d)] = { team: [2], teamId: null, extra: [], status: 'ok', tag: 'OK', rules: [], note: 'AZ' };
        placed++;
      }
      d = addDays(d, -1);
    }
    save();
  });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.evaluate(() => go('stats'));
  await page.waitForTimeout(300);

  const t0 = await page.evaluate(() => ({
    pressed: document.querySelector('#traineeStatToggle')?.getAttribute('aria-pressed'),
    bars: document.querySelectorAll('#bars .bar-row').length,
    hint: document.querySelector('#bars')?.parentElement?.textContent || document.body.textContent
  }));
  if (t0.bars !== 2) fail(`ohne Azubis: ${t0.bars} Balken statt 2`);
  ok('Standard: Azubis ausgeschlossen (2 Balken, Azubi fehlt)');
  if (!/ausgeschlossen/.test(t0.hint)) fail('Hinweis auf ausgeschlossene Azubis fehlt');
  ok('Hinweis über ausgeschlossene Azubis sichtbar');

  // VK/Fairness mit 2 Personen: Ana 20, Ben 18 → Werte merken
  const kpiOff = await page.evaluate(() => document.querySelector('#summary').textContent);
  await page.evaluate(() => { document.querySelector('#traineeStatToggle').click(); });
  await page.waitForTimeout(300);
  const t1 = await page.evaluate(() => ({
    pressed: document.querySelector('#traineeStatToggle')?.getAttribute('aria-pressed'),
    bars: document.querySelectorAll('#bars .bar-row').length,
    azubiRow: [...document.querySelectorAll('#bars .bar-row')].some(r => /Azubi/.test(r.textContent)),
    kpi: document.querySelector('#summary').textContent
  }));
  if (t1.bars !== 3) fail(`mit Azubis: ${t1.bars} Balken statt 3`);
  ok('Azubis einbezogen: 3 Balken inkl. Azubi');
  if (t1.kpi === kpiOff) fail('KPIs haben sich beim Umschalten nicht geändert');
  ok('KPI/Fairness-Werte ändern sich beim Umschalten');

  // Rück-Umschalten
  await page.evaluate(() => { document.querySelector('#traineeStatToggle').click(); });
  await page.waitForTimeout(200);
  const t2 = await page.evaluate(() => document.querySelectorAll('#bars .bar-row').length);
  if (t2 !== 2) fail(`Rück-Umschaltung: ${t2} Balken statt 2`);
  ok('Rück-Umschaltung funktioniert');

  await browser.close();
  console.log('\n✅ Azubi-Statistik-Toggle verifiziert.');
})().catch(e => { console.error('❌', e.message); process.exit(1); });
