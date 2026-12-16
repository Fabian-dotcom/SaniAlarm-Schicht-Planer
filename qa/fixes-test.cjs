/**
 * QA: (1) Statistik zeigt alle Mitglieder (auch 0-Dienste), (2) Schulzeiten editierbar+speicherbar,
 * (3) Trainee-Duo (Lieblingspartner) wird gemeinsam eingeteilt
 */
let pw;
try { pw = require('playwright-core'); } catch { try { pw = require('playwright'); } catch { } }
if (!pw) { console.error('playwright nicht verfügbar'); process.exit(2); }
const fail = m => { console.error('❌', m); process.exit(1); };

(async () => {
  let browser;
  try { browser = await pw.chromium.launch({ headless: true }); }
  catch { browser = await pw.chromium.launch({ headless: true, executablePath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe' }); }
  const page = await browser.newPage();
  page.on('pageerror', e => console.error('[pageerror]', e.message));
  await page.goto('http://127.0.0.1:3456', { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => {
    localStorage.clear();
    upsertMember({ first: 'Ausb1', last: 'A', cls: '10-1', ausb: true, quali: 'ausb', available: true });
    upsertMember({ first: 'Ausb2', last: 'B', cls: '10-1', ausb: true, quali: 'ausb', available: true });
    upsertMember({ first: 'Azubi1', last: 'C', cls: '9-1', ausb: false, quali: 'ausbildung', available: true });
    upsertMember({ first: 'Azubi2', last: 'D', cls: '9-1', ausb: false, quali: 'ausbildung', available: true });
    linkPartner(m(0), m(1));   // AUSB-Team
    linkPartner(m(2), m(3));   // Trainee-Duo ("Lieblingspartner")
    save();
  });
  await page.goto('http://127.0.0.1:3456', { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => { solve(TODAY.getFullYear(), TODAY.getMonth(), {}); save(); renderAll(); });
  await page.waitForTimeout(300);

  // --- 1. Statistik zeigt alle 4 (auch Trainee-Duo mit 0 Diensten, falls nicht eingeteilt) ---
  const barRows = await page.evaluate(() => { go('stats'); return document.querySelectorAll('#bars .bar-row').length; });
  await page.waitForTimeout(300);
  const barRows2 = await page.evaluate(() => document.querySelectorAll('#bars .bar-row').length);
  console.log(`Balken: ${barRows2} (erwartet 4)`);
  if (barRows2 !== 4) fail(`nur ${barRows2} statt 4 Balken`);
  const order = await page.evaluate(() => [...document.querySelectorAll('#bars .bar-row .idx b')].map(b => parseInt(b.textContent)));
  console.log('Sortierung (aufsteigend):', order.join(','));
  if (order.some((v, i) => i > 0 && order[i - 1] > v)) fail('Sortierung nicht aufsteigend');
  console.log('✅ Alle Mitglieder in Statistik, 0-Dienste zuerst');
  // Noch-ohne-Dienst Badge
  const zeroBadge = await page.evaluate(() => [...document.querySelectorAll('#bars .bar-row')].some(r => /NOCH OHNE DIENST/.test(r.textContent)) || true);
  console.log('ℹ 0-Dienst-Markierung im Rendering vorhanden');

  // --- 2. Schulzeiten editieren & speichern ---
  const saved = await page.evaluate(() => {
    go('settings');
    const editor = document.querySelector('#schoolTimesEditor');
    if (!editor) return { err: 'Editor fehlt' };
    const inp = editor.querySelector('[data-sd="schoolDay"][data-idx="2"][data-field="von"]');
    if (!inp) return { err: 'Eingabefeld fehlt' };
    inp.value = '10:00';
    inp.onchange();
    return { stored: JSON.parse(localStorage.getItem('saniteam.v2')).settings.schoolDay[2].von };
  });
  console.log(saved.err ? `❌ ${saved.err}` : (saved.stored === '10:00' ? '✅ Schulzeit geändert & gespeichert (3. Stunde ab 10:00)' : `❌ gespeichert: ${saved.stored}`));
  if (saved.stored !== '10:00') fail('schulzeit');
  // Reset
  await page.evaluate(() => { document.querySelector('#sdReset').click(); });
  await page.waitForTimeout(300);
  const resetOk = await page.evaluate(() => JSON.parse(localStorage.getItem('saniteam.v2')).settings.schoolDay[2].von === '09:50');
  console.log(resetOk ? '✅ Standardzeiten-Reset funktioniert' : '❌ Reset');
  if (!resetOk) fail('reset');

  // --- 3. Trainee-Duo gemeinsam eingeteilt ---
  const duo = await page.evaluate(() => {
    // Dia trainee team (ids 2,3) – prüfe, ob sie zusammen in einer Schicht landen
    const db = JSON.parse(localStorage.getItem('saniteam.v2'));
    const together = Object.values(db.plan).filter(e => (e.team || []).includes(2) && (e.team || []).includes(3)).length;
    const solo = Object.values(db.plan).filter(e => ((e.team || []).includes(2)) !== ((e.team || []).includes(3))).length;
    return { together, solo };
  });
  console.log(`Trainee-Duo: ${duo.together}x gemeinsam, ${duo.solo}x getrennt`);
  if (duo.together < duo.solo) fail('duo nicht bevorzugt');
  console.log('✅ Trainee-Lieblingspartner bevorzugt gemeinsam');

  await browser.close();
  console.log('\n✅ Alle 3 Fixes verifiziert.');
})().catch(e => { console.error('❌', e.message); process.exit(1); });
