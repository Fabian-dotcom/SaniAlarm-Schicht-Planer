/* QA: (1) Vorschau-Modal vor Massenbelegung, (2) angrenzende Tage als Randbedingung
   (keine Doppel-Dienste in derselben Woche), (3) Tag-Tausch mit Regelwarnung. */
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
    upsertMember({ first: 'Dana', last: 'W', cls: '10-1', ausb: true, quali: 'ausb', available: true, total: 2 });
    linkPartner(m(0), m(1));
    linkPartner(m(2), m(3));
    save();
  });
  await page.reload({ waitUntil: 'domcontentloaded' });

  // --- 1+2. Vorschau + Randbedingungen: bestehender benachbarter Tag in derselben Woche ---
  // Setup: Mo der nächsten Woche hat bereits Team Ana & Ben (manuell). Mi + Do werden gefüllt.
  const r1 = await page.evaluate(() => {
    // Nächster Montag und Mittwoch/Donnerstag danach
    let mo = addDays(TODAY, 1);
    while (mo.getDay() !== 1) mo = addDays(mo, 1);
    const kMo = iso(mo), kMi = iso(addDays(mo, 2)), kDo = iso(addDays(mo, 3));
    plan[kMo] = { team: [0, 1], teamId: 1, extra: [], status: 'ok', tag: 'OK', rules: [], note: 'Mo-Team', mark: false };
    save();
    bulkMode = true; bulkSel = new Set([kMi, kDo]);
    bulkFillDays([...bulkSel]);
    return { kMo, kMi, kDo };
  });
  await page.waitForTimeout(300);
  const s1 = await page.evaluate(r => {
    const db = JSON.parse(localStorage.getItem('saniteam.v2'));
    return {
      modal: document.querySelector('#mTitle')?.textContent || '',
      moKept: db.plan[r.kMo]?.note === 'Mo-Team',
      miFilled: !!db.plan[r.kMi]?.team?.length,
      doFilled: !!db.plan[r.kDo]?.team?.length,
      mi: db.plan[r.kMi]?.team || [],
      do_: db.plan[r.kDo]?.team || [],
      list: [...document.querySelectorAll('.list .set-line')].length
    };
  }, r1);
  if (!/Vorschau/.test(s1.modal)) fail(`keine Vorschau: ${s1.modal}`);
  ok('Vorschau-Modal wird vor dem Füllen angezeigt');
  await page.keyboard.press('Escape');

  // Randbedingung: Ana/Ben (Mo) dürfen nicht erneut an Mi/Do derselben Woche erscheinen
  await page.evaluate(r => { bulkMode = true; bulkSel = new Set([r.kMi, r.kDo]); bulkFillDays([...bulkSel]); }, r1);
  await page.waitForTimeout(300);
  const previewTeams = await page.evaluate(r => {
    const rows = [...document.querySelectorAll('.list .set-line')].map(x => x.textContent);
    const btn = document.querySelector('#bulkApply');
    if (btn) btn.click();
    return rows;
  }, r1);
  await page.waitForTimeout(400);
  const s2 = await page.evaluate(r => {
    const db = JSON.parse(localStorage.getItem('saniteam.v2'));
    const mi = db.plan[r.kMi]?.team || [], do_ = db.plan[r.kDo]?.team || [];
    return { moKept: db.plan[r.kMo]?.note === 'Mo-Team', anaDup: [...mi, ...do_].filter(id => [0, 1].includes(id)).length };
  }, r1);
  if (!s2.moKept) fail('bestehender Mo-Eintrag wurde verändert');
  ok('bestehender angrenzender Tag blieb unangetastet');
  if (s2.anaDup > 0) fail(`Ana/Ben doppelt in derselben Woche (${s2.anaDup}x)`);
  ok('Wochen-Randbedingung beachtet: keine Doppel-Dienste der Mo-Teams an Mi/Do');
  await page.keyboard.press('Escape');

  // --- 3. Tausch ohne Regelverstoß: Mo-Team gegen ein anderes Tag-Team ---
  const r3 = await page.evaluate(() => {
    // Do der Woche nach next: freier Tag mit Eintrag von Cara & Dana
    let mo2 = addDays(TODAY, 1);
    while (mo2.getDay() !== 1) mo2 = addDays(mo2, 1);
    mo2 = addDays(mo2, 7);
    const kA = iso(mo2), kB = iso(addDays(mo2, 2)); // Mo vs Mi gleiche Woche
    plan[kA] = { team: [0, 1], teamId: 1, extra: [], status: 'ok', tag: 'OK', rules: [], note: 'A', mark: false };
    plan[kB] = { team: [2, 3], teamId: 2, extra: [], status: 'ok', tag: 'OK', rules: [], note: 'B', mark: false };
    save();
    bulkMode = true; swapFirst = null;
    bulkSwapDay(kA);
    return { kA, kB, first: swapFirst };
  });
  const s3 = await page.evaluate(() => swapFirst);
  if (!s3) fail('Swap-Erstag nicht gesetzt');
  ok('Tausch: erster Tag markiert');
  const s4 = await page.evaluate(r => { bulkSwapDay(r.kB); return true; }, r3);
  await page.waitForTimeout(200);
  const swapped = await page.evaluate(r => {
    const db = JSON.parse(localStorage.getItem('saniteam.v2'));
    return { a: db.plan[r.kA]?.note, b: db.plan[r.kB]?.note, modal: document.querySelector('#mTitle')?.textContent || '' };
  }, r3);
  if (swapped.a !== 'B' || swapped.b !== 'A') fail(`Tausch nicht ausgeführt: A=${swapped.a}, B=${swapped.b}, Modal=${swapped.modal}`);
  ok('regelfreier Tausch ohne Warnung direkt ausgeführt');
  await page.keyboard.press('Escape');

  // --- 3b. Tausch MIT Regelverstoß (Wochen-Doppel) → Warnung + "Trotzdem tauschen" ---
  const r5 = await page.evaluate(() => {
    // In der vorherigen KW hat Ana/Ben (Mo) und Cara/Dana (Mi) gedient.
    // Tausch würde Ana an Mi + Cara an Mo bringen - ok. Stattdessen: Tausch eines
    // Tages der VORwoche, in dem Ana/Ben schon an Mo + Do dran sind:
    let mo2 = addDays(TODAY, 1);
    while (mo2.getDay() !== 1) mo2 = addDays(mo2, 1);
    mo2 = addDays(mo2, 7);
    const kC = iso(mo2);             // Mo: Ana & Ben (nach Tausch B: Cara & Dana)
    const kD = iso(addDays(mo2, 3)); // Do: Ana & Ben → Wochen-Doppel bei Ana
    plan[kC] = { team: [2, 3], teamId: 2, extra: [], status: 'ok', tag: 'OK', rules: [], note: 'C', mark: false };
    plan[kD] = { team: [0, 1], teamId: 1, extra: [], status: 'ok', tag: 'OK', rules: [], note: 'D', mark: false };
    save();
    bulkMode = true; swapFirst = null;
    bulkSwapDay(kC);
    return { kC, kD };
  });
  await page.evaluate(r => { bulkSwapDay(r.kD); }, r5);
  await page.waitForTimeout(200);
  const s5 = await page.evaluate(() => ({ modal: document.querySelector('#mTitle')?.textContent || '' }));
  if (!/Regeln/.test(s5.modal)) fail(`keine Warnung beim Tausch: ${s5.modal}`);
  ok('Warnung bei regelwidrigem Tausch angezeigt (Wochen-Regel)');
  const before = await page.evaluate(r => { const db = JSON.parse(localStorage.getItem('saniteam.v2')); return { c: db.plan[r.kC]?.note, d: db.plan[r.kD]?.note }; }, r5);
  if (before.c !== 'C' || before.d !== 'D') fail('ohne Bestätigung wurde trotzdem getauscht');
  ok('ohne Bestätigung wurde nicht getauscht');
  await page.evaluate(() => { const b = document.querySelector('#swapAnyway'); if (b) b.click(); });
  await page.waitForTimeout(300);
  const after = await page.evaluate(r => { const db = JSON.parse(localStorage.getItem('saniteam.v2')); return { c: db.plan[r.kC]?.note, d: db.plan[r.kD]?.note }; }, r5);
  if (after.c !== 'D' || after.d !== 'C') fail(`nach Bestätigung nicht getauscht: C=${after.c}, D=${after.d}`);
  ok('nach Bestätigung wurde getauscht');

  await browser.close();
  console.log('\n✅ Vorschau, Randbedingungen und Tausch verifiziert.');
})().catch(e => { console.error('❌', e.message); process.exit(1); });
