/**
 * QA-E2E: Beitritts-Workflow — Desktop-App erzeugt QR-Link → Website zeigt
 * Formular → Antwortcode entschlüsseln → korrekte Person importiert.
 *
 * Nutzt vite dev server für die Beitritts-Website.
 * Voraussetzung: Node + installiertes vite (beitritt-website/node_modules).
 */
const fs = require('fs');
const pw = require('playwright-core');

const APP_URL = process.env.APP_URL || 'http://127.0.0.1:3456';
const SITE_PORT = process.env.SITE_PORT || '4173';
const SITE_URL = `http://127.0.0.1:${SITE_PORT}/`;

(async () => {
  let browser;
  try { browser = await pw.chromium.launch({ headless: true }); }
  catch {
    browser = await pw.chromium.launch({
      headless: true,
      executablePath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    });
  }
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const appPage = await ctx.newPage();
  appPage.on('pageerror', e => console.error('[app pageerror]', e.message));

  // 1. App öffnen, QR-Einladung erzeugen und Link extrahieren
  await appPage.goto(APP_URL, { waitUntil: 'domcontentloaded' });
  await appPage.evaluate(() => { try { localStorage.clear(); sessionStorage.clear(); } catch { } });
  await appPage.reload({ waitUntil: 'domcontentloaded' });

  await appPage.click('#nav [data-tab="members"]');
  await appPage.click('#memQrInvite');
  await appPage.waitForSelector('#qrElement svg, #qrElement canvas, #qrElement img', { timeout: 8000 });
  const joinUrl = await appPage.evaluate(() => {
    // Link-Button enthält die URL im onclick-Handler → über Clipboard lesen geht in headless nicht,
    // also aus dem QR-Tooltip bzw. wir rufen openQrInviteModal-Logik nach.
    // Stattdessen: copyLinkBtn klicken und aus Clipboard auslesen ist im Headless eingeschränkt.
    // Einfacher Weg: Wir bauen die URL aus dem Datenbank-State: key ist zufällig pro Modal-Öffnung.
    // Deshalb: click copyLinkBtn und lese navigator.clipboard via evaluate (Permissions).
    return null;
  });

  // Clipboard-Permission gewähren und Link auslesen
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: APP_URL });
  await appPage.click('#copyLinkBtn');
  await appPage.waitForTimeout(400);
  const clipboard = await appPage.evaluate(() => navigator.clipboard.readText());
  const key = new URL(clipboard.replace(/^.*?#/, 'http://x/?')).searchParams.get('key');
  if (!key) { console.error('❌ Konnte Beitritts-Key nicht auslesen:', clipboard); process.exit(1); }
  console.log('✅ Beitritts-Link gelesen, Key-Länge:', key.length);

  // 2. Beitritts-Website im gleichen Kontext öffnen (mit #key=...)
  const sitePage = await ctx.newPage();
  sitePage.on('pageerror', e => console.error('[site pageerror]', e.message));
  await sitePage.goto(SITE_URL + '#key=' + key, { waitUntil: 'domcontentloaded' });
  await sitePage.waitForSelector('#form:not([hidden])', { timeout: 10000 })
    .then(() => console.log('✅ Formular sichtbar (Key akzeptiert)'))
    .catch(async () => {
      const unavail = await sitePage.$eval('#unavailable', el => !el.hidden);
      console.error(unavail ? '❌ "Einladung fehlt" – Key-Erkennung fehlgeschlagen' : '❌ Formular blieb verborgen');
      process.exit(1);
    });

  // 3. Formular ausfüllen: Stufe 10 → Klasse muss erscheinen
  await sitePage.fill('input[name="givenName"]', 'Lena');
  await sitePage.fill('input[name="familyName"]', 'Testperson');
  await sitePage.selectOption('#stufeSelect', '10');
  const klasseVisible = await sitePage.$eval('#klasseLabel', el => !el.hidden);
  if (!klasseVisible) { console.error('❌ Klasse-Feld sollte bei Stufe 10 sichtbar sein'); process.exit(1); }
  await sitePage.selectOption('#klasseSelect', '2');

  // 4. Stufe Q3 → Klasse muss verschwinden
  await sitePage.selectOption('#stufeSelect', 'Q3');
  const klasseHidden = await sitePage.$eval('#klasseLabel', el => el.hidden);
  if (!klasseHidden) { console.error('❌ Klasse-Feld sollte bei Q3 verborgen sein'); process.exit(1); }
  console.log('✅ Stufe/Klasse-Logik korrekt (10 → Klasse sichtbar, Q3 → versteckt)');

  await sitePage.selectOption('#stufeSelect', '10');
  await sitePage.check('#consent');
  await sitePage.click('#create');
  await sitePage.waitForSelector('#result:not([hidden])', { timeout: 10000 });
  const responseCode = await sitePage.$eval('#responseText', el => el.value);
  if (!responseCode.startsWith('sani-alarm-beitritt-v2:')) {
    console.error('❌ Unerwarteter Antwortcode:', responseCode.slice(0, 40));
    process.exit(1);
  }
  console.log('✅ Antwortcode erzeugt:', responseCode.slice(0, 40) + '…');

  // 5. In der App importieren
  await appPage.fill('#pasteStudentToken', responseCode);
  await appPage.click('#importStudentBtn');
  await appPage.waitForTimeout(800);
  const toastText = await appPage.$eval('#toast span', el => el.textContent);
  console.log('App-Toast:', toastText);
  if (/ungültig/i.test(toastText)) { console.error('❌ Import in App fehlgeschlagen'); process.exit(1); }

  // 6. Neue Person in Kartei prüfen
  await appPage.keyboard.press('Escape');
  await appPage.waitForTimeout(300);
  await appPage.click('#nav [data-tab="members"]');
  await appPage.waitForTimeout(400);
  const tableText = await appPage.$eval('#memTable', el => el.textContent);
  if (!tableText.includes('Lena') || !tableText.includes('Testperson')) {
    console.error('❌ importedPerson fehlt in der Kartei');
    process.exit(1);
  }
  if (!tableText.includes('10-2') && !tableText.includes('102')) {
    console.error('⚠️ Klasse nicht als „10-2“ erkannt – Tabelle:', tableText.slice(0, 200));
  } else {
    console.log('✅ Import: Lena Testperson mit Klasse „10-2“ gefunden.');
  }

  await browser.close();
  console.log('✅ E2E-Beitritts-Workflow erfolgreich.');
})().catch(err => { console.error('❌ E2E-Test fehlgeschlagen:', err.message); process.exit(1); });
