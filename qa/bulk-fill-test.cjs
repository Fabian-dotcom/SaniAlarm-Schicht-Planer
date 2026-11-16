/* QA: Massenbelegung füllt nur leere Tage; regelkonforme Einträge bleiben unangetastet;
   regelwidrige Einträge werden erst nach Bestätigung neu belegt. */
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
    upsertMember({ first: 'Ana', last: 'X', cls: '10-1', ausb: true, quali: 'ausb', available: true, total: 10 });
    upsertMember({ first: 'Ben', last: 'Y', cls: '10-1', ausb: true, quali: 'ausb', available: true, total: 10 });
    upsertMember({ first: 'Cara', last: 'Z', cls: '10-1', ausb: true, quali: 'ausb', available: true, total: 2 });
    linkPartner(m(0), m(1));
    save();
  });
  await page.reload({ waitUntil: 'domcontentloaded' });

  // 1. Manuellen, regelkonformen Eintrag anlegen (morgen) und Auswahl: morgen + übermorgen
  const r1 = await page.evaluate(() => {
    const d1 = addDays(TODAY, 1), d2 = addDays(TODAY, 2);
    const k1 = iso(d1), k2 = iso(d2);
    plan[k1] = { team: [0, 1], teamId: 1, extra: [], status: 'ok', tag: 'OK', rules: [], note: 'Team Ana & Ben', mark: false };
    save();
    bulkMode = true; bulkSel = new Set([k1, k2]);
    bulkFillDays([...bulkSel]);
    return { k1, k2 };
  });
  await page.waitForTimeout(200);
  // Vorschau-Modal erscheint zuerst – dann Übernehmen
  const s0 = await page.evaluate(() => ({ modal: document.querySelector('#mTitle')?.textContent || '', hasApply: !!document.querySelector('#bulkApply') }));
  if (!/Vorschau/.test(s0.modal)) fail(`keine Vorschau: ${s0.modal}`);
  ok('Vorschau vor dem Füllen angezeigt');
  await page.evaluate(() => { document.querySelector('#bulkApply')?.click(); });
  await page.waitForTimeout(300);
  const s1 = await page.evaluate(r => {
    const db = JSON.parse(localStorage.getItem('saniteam.v2'));
    const e1 = db.plan[r.k1], e2 = db.plan[r.k2];
    return { kept: e1 && e1.note === 'Team Ana & Ben' && e1.team.join() === '0,1', filled: !!(e2 && e2.team.length), modal: document.querySelector('#mTitle')?.textContent || '' };
  }, r1);
  if (!s1.kept) fail('regelkonformer Eintrag wurde verändert');
  ok('regelkonformer Eintrag blieb unangetastet');
  if (!s1.filled) fail('leerer Tag wurde nicht gefüllt');
  ok('leerer Tag wurde gefüllt');
  if (!/voll belegt/.test(s1.modal)) fail(`unerwartetes Modal: ${s1.modal}`);
  await page.keyboard.press('Escape');

  // 2. Regelwidrigen Eintrag (gesperrte Person) → Warnung, erst nach Bestätigung neu belegt
  const r2 = await page.evaluate(() => {
    const d3 = addDays(TODAY, 3);
    const k3 = iso(d3);
    blocks.push({ id: 991, type: 'Krank', title: 'Test-Krank', from: k3, to: k3, scope: { kind: 'person', value: [0] } });
    plan[k3] = { team: [0, 1], teamId: 1, extra: [], status: 'ok', tag: 'OK', rules: [], note: 'Team Ana & Ben', mark: false };
    save();
    bulkMode = true; bulkSel = new Set([k3]);
    bulkFillDays([...bulkSel]);
    return { k3 };
  });
  await page.waitForTimeout(200);
  const s2 = await page.evaluate(r => ({ modal: document.querySelector('#mTitle')?.textContent || '' }), r2);
  if (!/Regelwidrige|regelwidrig/i.test(s2.modal)) fail(`keine Warnung: ${s2.modal}`);
  ok('Warnung bei regelwidrigem Eintrag angezeigt');
  await page.evaluate(() => { closeModal(); });
  // Ohne Bestätigung: Eintrag unverändert
  const keptBad = await page.evaluate(r => { const db = JSON.parse(localStorage.getItem('saniteam.v2')); return !!db.plan[r.k3]; }, r2);
  if (!keptBad) fail('Eintrag wurde ohne Bestätigung gelöscht');
  ok('ohne Bestätigung blieb der Eintrag erhalten');
  // Mit Bestätigung neu belegen
  await page.evaluate(() => { bulkMode = true; bulkSel = new Set([...bulkSel]); });
  const k3 = r2.k3;
  await page.evaluate(k => { bulkMode = true; bulkSel = new Set([k]); bulkFillDays([...bulkSel]); }, k3);
  await page.waitForTimeout(200);
  await page.evaluate(() => { const b = document.querySelector('#bulkRefill'); if (b) b.click(); });
  await page.waitForTimeout(200);
  await page.evaluate(() => { const b = document.querySelector('#bulkApply'); if (b) b.click(); });
  await page.waitForTimeout(400);
  const refilled = await page.evaluate(k => {
    const db = JSON.parse(localStorage.getItem('saniteam.v2'));
    const e = db.plan[k];
    return e && e.team.length && !e.team.includes(0);
  }, k3);
  if (!refilled) fail('Konflikt-Tag wurde nach Bestätigung nicht neu belegt');
  ok('nach Bestätigung wurde der Konflikt-Tag neu belegt (ohne gesperrte Person)');

  await browser.close();
  console.log('\n✅ Massenbelegung-Verhalten verifiziert.');
})().catch(e => { console.error('❌', e.message); process.exit(1); });
