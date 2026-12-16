/* SaniAlarm – Screen-Modul: settings
 * Automatisch aus ui.js ausgelagert; gleicher globaler Scope, Reihenfolge siehe index.html.
 */
/* ---------- Einstellungen & Daten ---------- */
const settingsRow = (k, t, s) => `<div class="set-row"><span>${t}<small>${s}</small></span><button class="switch" role="switch" aria-checked="${settings[k]}" data-set="${k}" aria-label="${t}"></button></div>`;
const dbInfo = () => `${members.length} Personen · ${teamsList().length} Teams · ${blocks.length} Sperrtage · ${Object.keys(plan).length} Plantage${lastSaved ? ` · gespeichert ${pad(lastSaved.getHours())}:${pad(lastSaved.getMinutes())}` : ''}`;
const REPO_RELEASES_URL = 'https://api.github.com/repos/Fabian-dotcom/SaniAlarm-Schicht-Planer/releases/latest';
const REPO_RELEASE_PAGE = 'https://github.com/Fabian-dotcom/SaniAlarm-Schicht-Planer/releases/latest';
// Fallback: Release-Seite, wenn kein Asset gefunden wird
let deferredPwaPrompt = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredPwaPrompt = e; const b = $('#pwaInstall'); if (b) { b.style.display = ''; b.disabled = false; } });
window.addEventListener('appinstalled', () => { deferredPwaPrompt = null; toast('SaniAlarm als Web-App installiert!'); });
function setupPwaInstall() {
  const btn = $('#pwaInstall');
  if (!btn) return;
  if (deferredPwaPrompt) { btn.disabled = false; return; }
  // Safari/Firefox: kein beforeinstallprompt – Hinweis statt Button-Aktion
  btn.onclick = () => {
    if (deferredPwaPrompt) { deferredPwaPrompt.prompt(); deferredPwaPrompt = null; return; }
    openModal(`<h3 id="mTitle">Als Web-App installieren</h3>
      <p class="lead">Dein Browser unterstützt die One-Klick-Installation nicht. So geht es manuell:</p>
      <div class="algo"><b>Android / Chrome:</b> Menü (⋮) → „App installieren“ bzw. „Zum Startbildschirm hinzufügen“.<br><b>iPhone / Safari:</b> Teilen-Symbol → „Zum Home-Bildschirm“.<br><b>Desktop:</b> Adressleiste → Installations-Symbol.</div>
      <div class="modal-actions"><button class="btn primary" data-close>Verstanden</button></div>`);
    icons();
  };
}
async function checkForUpdate() {
  const box = $('#updateStatus');
  if (!box) return null;
  const local = (window.APP_VERSION && APP_VERSION.version) || '?';
  box.innerHTML = '<span class="status-pill">Suche …</span>';
  try {
    const res = await fetch(REPO_RELEASES_URL, { headers: { 'Accept': 'application/vnd.github+json' } });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const rel = await res.json();
    const remote = String(rel.tag_name || '').replace(/^v/, '');
    const isNewer = compareVersions(remote, local) > 0;
    box.innerHTML = isNewer
      ? `<span class="status-pill warn">Neu: v${esc(remote)}</span>`
      : `<span class="status-pill ok">Aktuell (v${esc(local)})</span>`;
    if (isNewer) {
      const zip = (rel.assets || []).find(a => /projekt\.zip$/i.test(a.name) || (/\.zip$/i.test(a.name)));
      const html = (rel.assets || []).find(a => /\.html$/i.test(a.name));
      window.SANI_RELEASE_ASSETS = { zip: zip?.browser_download_url, html: html?.browser_download_url, tag: rel.tag_name };
      const hint = $('#installHint');
      if (hint) hint.textContent = `Version ${remote} ist verfügbar – Download-Buttons unten holen die neue Version direkt.`;
      $('#btnInstallUpdate').style.display = '';
      $('#btnInstallUpdate').onclick = () => {
        // Handy: ZIP (ganzer Projektordner) bevorzugen; Fallback HTML, sonst Release-Seite
        const a = window.SANI_RELEASE_ASSETS || {};
        location.href = (isHandy() && a.zip) || a.html || REPO_RELEASE_PAGE;
      };
    }
    // Download-Buttons immer mit den neuesten Asset-URLs versorgen (auch wenn lokal aktuell)
    wireDownloadButtons(rel);
    return { remote, isNewer };
  } catch (err) {
    box.innerHTML = '<span class="status-pill">Offline – keine Prüfung möglich</span>';
    return null;
  }
}
function compareVersions(a, b) {
  const pa = String(a || '').split('.').map(n => parseInt(n, 10) || 0);
  const pb = String(b || '').split('.').map(n => parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) { if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) - (pb[i] || 0); }
  return 0;
}
// Grobe Handy-Erkennung (fuer ZIP-bevorzugung beim Update-Download)
const isHandy = () => /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && window.innerWidth < 900);
// Neueste Release-Assets holen und die Download-Buttons verdrahten.
// ZIP = ganzer Projektordner (auf dem Handy entpacken + hosten, wie bisher),
// HTML = Einzeldatei (Desktop/file://).
async function wireDownloadButtons(rel) {
  try {
    if (!rel) {
      const res = await fetch(REPO_RELEASES_URL, { headers: { 'Accept': 'application/vnd.github+json' } });
      if (!res.ok) return;
      rel = await res.json();
    }
    const assets = rel.assets || [];
    const zip = assets.find(a => /\.zip$/i.test(a.name));
    const html = assets.find(a => /\.html$/i.test(a.name));
    const zipBtn = $('#updDownloadZip');
    const htmlBtn = $('#updDownloadHtml');
    if (zipBtn) {
      zipBtn.disabled = !zip;
      zipBtn.onclick = () => zip ? location.href = zip.browser_download_url : window.open(REPO_RELEASE_PAGE, '_blank');
    }
    if (htmlBtn) {
      htmlBtn.disabled = !html;
      htmlBtn.onclick = () => html ? location.href = html.browser_download_url : window.open(REPO_RELEASE_PAGE, '_blank');
    }
  } catch (e) { /* offline: Buttons bleiben mit Release-Seite-Fallback */ }
}
function renderSettings() {
  const ver = (window.APP_VERSION && APP_VERSION) || {};
  const isStandalone = window.matchMedia && window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone;
  $('#versionCard').innerHTML = `<div class="card-head"><h2>Version &amp; Installation</h2></div>
    <div class="set-row"><span>Installierte Version<small>Kanal ${esc(ver.channel || '-')} · Datenformat v${esc(ver.schemaVersion ?? '-')}</small></span><span class="status-pill ok" id="verCur">v${esc(ver.version || '?')}</span></div>
    <div class="set-row"><span>Build<small>Datum dieses Builds</small></span><b id="verBuild">${esc(ver.build || '-')}</b></div>
    <div class="set-row"><span>Installation<small>${isStandalone ? 'Als Web-App installiert' : 'Läuft im Browser-Tab'}</small></span>${isStandalone ? '<span class="status-pill ok">Web-App</span>' : '<button class="btn small primary" id="pwaInstall"><i data-lucide="download"></i>Installieren</button>'}</div>
    <div class="set-row"><span>Neue Version suchen<small>Prüft das neueste GitHub-Release</small></span><button class="btn small ghost" id="updCheck"><i data-lucide="refresh-cw"></i>Suchen</button></div>
    <p class="muted-s" id="installHint" style="margin:6px 0 10px">Handy: ZIP herunterladen, entpacken und den Ordner hosten (wie bisher) – Anleitung liegt im ZIP. Desktop: HTML-Einzeldatei offline öffnen.</p>
    <div class="form-row" style="margin-top:4px"><button class="btn primary wide" id="updDownloadZip"><i data-lucide="folder-down"></i>Projektordner (.zip) herunterladen</button></div>
    <div class="form-row" style="margin-top:6px"><button class="btn ghost wide" id="updDownloadHtml"><i data-lucide="file-down"></i>Einzeldatei (.html) herunterladen</button><button class="btn ghost wide" id="btnInstallUpdate" style="display:none"><i data-lucide="arrow-down-circle"></i>Neue Version installieren</button></div>`;
  $('#updCheck').onclick = () => checkForUpdate();
  wireDownloadButtons(null); // Assets laden + Buttons verdrahten (Fallback: Release-Seite)
  setupPwaInstall();
  const mobile = window.matchMedia && window.matchMedia('(max-width:720px)').matches;
  const sec = (title, open, body) => `<details class="set-sec" ${open || !mobile ? 'open' : ''}><summary>${title}</summary><div class="set-sec-body">${body}</div></details>`;
  $('#rulesCard').innerHTML = `<div class="card-head"><h2>Planung</h2></div>
    ${sec('Besetzungs-Regeln', false, `
    <div class="set-row"><span>Sanis pro Dienst<small>Fehlende Plätze füllen Springer</small></span><div class="stepper"><button data-step="-1" aria-label="Weniger"><i data-lucide="minus"></i></button><b id="perShift">${settings.perShift}</b><button data-step="1" aria-label="Mehr"><i data-lucide="plus"></i></button></div></div>
    <div class="set-row"><span>Max. Personen pro Schicht<small>Hartes Limit inkl. Springer &amp; Auszubildende (empfohlen 3–4)</small></span><div class="stepper"><button data-maxstep="-1" aria-label="Weniger"><i data-lucide="minus"></i></button><b id="maxShift">${settings.maxShift || 4}</b><button data-maxstep="1" aria-label="Mehr"><i data-lucide="plus"></i></button></div></div>
    <div class="set-row"><span>Min. Personen pro Dienst<small>Harte Untergrenze – darunter gilt der Tag als unterbesetzt</small></span><div class="stepper"><button data-minstep="-1" aria-label="Weniger"><i data-lucide="minus"></i></button><b id="minPerShift">${settings.minPerShift || 1}</b><button data-minstep="1" aria-label="Mehr"><i data-lucide="plus"></i></button></div></div>
    <div class="set-row lockrow"><span>Sperrtage, Verfügbarkeit &amp; AUSB-Pflicht<small>Immer hart – werden nie gelockert</small></span><i data-lucide="lock"></i></div>`)}
    ${sec('Qualität & Abstände', false, `
    <div class="set-row"><span>AUSB-Ziel pro Dienst<small>Angestrebte Zahl ausgebildeter Personen (Standard 2). Weniger ist möglich, kostet aber deutlich.</small></span><div class="stepper"><button data-ausbstep="-1" aria-label="Weniger"><i data-lucide="minus"></i></button><b id="targetAusb">${settings.targetAusb || 2}</b><button data-ausbstep="1" aria-label="Mehr"><i data-lucide="plus"></i></button></div></div>
    <div class="set-row"><span>Wochenabstand (Tage)<small>Zwischen Diensten derselben Person (Standard 6 = Wochenende frei). Wird bei Knappheit bevorzugt gebrochen – nie zulasten der AUSB-Zahl.</small></span><div class="stepper"><button data-reststep="-1" aria-label="Weniger"><i data-lucide="minus"></i></button><b id="minRestDays">${settings.minRestDays ?? 6}</b><button data-reststep="1" aria-label="Mehr"><i data-lucide="plus"></i></button></div></div>
    <div class="set-row"><span>Trainees pro erfahrenem Team<small>Azubis, die zur Ausbildung zugeteilt werden (0–2)</small></span><div class="stepper"><button data-trainstep="-1" aria-label="Weniger"><i data-lucide="minus"></i></button><b id="traineesPerShift">${settings.traineesPerShift ?? 2}</b><button data-trainstep="1" aria-label="Mehr"><i data-lucide="plus"></i></button></div></div>
    <div class="set-row"><span>Mindestpause zwischen Diensten<small>Mindestens so viele Schultage Abstand pro Team (0 = aus, weiche Regel)</small></span><div class="stepper"><button data-pausestep="-1" aria-label="Weniger"><i data-lucide="minus"></i></button><b id="minDaysBetween">${settings.minDaysBetween ?? 0}</b><button data-pausestep="1" aria-label="Mehr"><i data-lucide="plus"></i></button></div></div>`)}
    ${sec('Weiche Regeln', false, settingsRow('fair', 'Fairness-Ausgleich', 'Wenig belastete Teams zuerst') + settingsRow('weekday', 'Kein Wochentag doppelt', 'Pro Team und Monat (lockerbar)') + settingsRow('friMon', 'Kein Fr–Mo-Doppeldienst', 'Keine Back-to-Back-Dienste übers Wochenende (lockerbar)') + settingsRow('notify', 'Push bei Alarm', 'Benachrichtigung an eingeteilte Sanis'))}
    ${sec('Mein Profil', false, `
    <div class="set-row"><span>Ich bin<small>Für „Mein nächster Dienst“</small></span><div class="select"><label class="sr-only" for="meSel">Ich bin</label><select id="meSel"><option value="">–</option>${members.map(x => `<option value="${x.id}" ${x.id === settings.me ? 'selected' : ''}>${esc(fullName(x))}</option>`).join('')}</select><i data-lucide="chevron-down"></i></div></div>
    <div class="set-row"><span>AG-Treffen ist am<small>Für die Anwesenheits-Checkliste auf dem Dashboard</small></span><div class="select"><label class="sr-only" for="agDaySel">AG-Tag</label><select id="agDaySel">${[['','kein fester Tag'],['1','Montag'],['2','Dienstag'],['3','Mittwoch'],['4','Donnerstag'],['5','Freitag']].map(([v, l]) => `<option value="${v}" ${String(settings.agWeekday ?? 1) === v ? 'selected' : ''}>${l}</option>`).join('')}</select><i data-lucide="chevron-down"></i></div></div>`)}
    <details class="set-sec"><summary>So plant der Algorithmus</summary><div class="set-sec-body">
    <div class="algo">Backtracking mit Branch-and-Bound. Pro Tag werden alle gültigen Teams (+Springer) geprüft; Sperrtage, Verfügbarkeit und AUSB-Pflicht schließen Optionen hart aus. Max. 1 Dienst pro Woche, kein doppelter Wochentag und kein Fr→Mo-Dienst sind weiche Regeln: Ist der Plan zu eng, werden sie mit Strafkosten gelockert und der Tag erhält ein <b>REG</b>-, <b>SPR</b>- oder <b>x/y</b>-Badge.</div>
    <div class="algo" style="margin-top:10px"><b>Ausbildungs-Rollen:</b> Ausgebildete ohne Team springen als <b>AUSB-Springer</b> zwischen Teams. Auszubildende (<b>Trainees</b>) werden mit niedrigen Kosten bevorzugt an erfahrene Teams mitgesetzt (Mentoring). Manuell nachgetragene zukünftige Schichten bleiben beim Neu-Generieren erhalten.</div>
    </div></details>
    ${sec('Datenschutz & Verschlüsselung', true, `
    <div class="algo" id="privCard" style="margin-top:4px">
      <div><b>Datenschutz &amp; Verschlüsselung</b> <small class="muted-s">Datenbank &amp; Verschlüsselung</small></div>
      <div class="set-row"><span>Speicher-Backend<small id="storeInfo">Ermittele …</small></span><span class="status-pill ok" id="storePill">Store</span></div>
      <div class="set-row"><span>Verschlüsselung sensible Daten<small>Kontakte, Krankmeldungen, Stundenpläne (AES-256-GCM)</small></span><b id="storeEnc">aus</b></div>
      <div class="form-row" style="margin-top:8px;gap:8px">
        <label class="sr-only" for="encPass">Passphrase</label>
        <input class="inp" type="password" id="encPass" placeholder="Passphrase für Verschlüsselung" autocomplete="new-password" style="max-width:220px">
        <button class="btn ghost small" id="encUnlock"><i data-lucide="lock-open"></i>Aktivieren</button>
      </div>
      <div class="form-row" style="margin-top:6px;gap:8px">
        <button class="btn ghost small" id="passkeySetup" ${window.SaniStore?.hasPasskey?.() ? 'hidden' : ''}><i data-lucide="fingerprint"></i>Passkey einrichten (Fingerabdruck/Gesicht/Windows Hello)</button>
        <button class="btn ghost small" id="passkeyUnlock" ${window.SaniStore?.hasPasskey?.() ? '' : 'hidden'}><i data-lucide="fingerprint"></i>Mit Passkey entsperren</button>
      </div>
      <p class="muted-s" style="margin-top:6px">Nach der Aktivierung werden sensible Daten verschlüsselt gespeichert. Ohne Passphrase sind sie nicht lesbar – vergiss sie nicht! Passkey: gerätegebundene Entsperrung per Biometrie. Beim Passkey-Reset die Passphrase behalten, sonst sind die Daten weg.</p>
    </div>`)}
    ${sec('Schulstruktur', false, `
    <div class="algo" style="margin-top:4px">Zeiten der Schulstunden anpassen (gilt für Zeitraster & Stundenplan).</div>
    <div class="algo" id="schoolTimesEditor" style="margin-top:6px">
      <div><b>Normaler Schultag</b></div>
      ${(settings.schoolDay || []).map((h, i) => `<div class="set-row"><span>${h.h}. Stunde</span><span style="display:flex;gap:6px;align-items:center"><input class="inp" type="time" data-sd="schoolDay" data-idx="${i}" data-field="von" value="${h.von}" style="max-width:110px"> – <input class="inp" type="time" data-sd="schoolDay" data-idx="${i}" data-field="bis" value="${h.bis}" style="max-width:110px"></span></div>`).join('')}
      <div style="margin-top:10px"><b>Kurzstunden-Tag</b></div>
      ${(settings.schoolDayShort || []).map((h, i) => `<div class="set-row"><span>${h.h}. Stunde</span><span style="display:flex;gap:6px;align-items:center"><input class="inp" type="time" data-sd="schoolDayShort" data-idx="${i}" data-field="von" value="${h.von}" style="max-width:110px"> – <input class="inp" type="time" data-sd="schoolDayShort" data-idx="${i}" data-field="bis" value="${h.bis}" style="max-width:110px"></span></div>`).join('')}
      <div class="form-row" style="margin-top:10px">
        <button class="btn ghost small" id="sdReset"><i data-lucide="rotate-ccw"></i>Standardzeiten wiederherstellen</button>
      </div>
    </div>
    <div class="algo" id="roomEditor" style="margin-top:10px">
      <div><b>Saniraum-Standort</b> <small class="muted-s">(wird in Dashboard, Export &amp; Lagerbestand verwendet)</small></div>
      <div class="form-row" style="margin-top:8px;gap:8px">
        <label>Name <input class="inp" id="roomName" value="${esc(saniRoom()?.name ?? 'Sanitätsraum')}" placeholder="Sanitätsraum" autocomplete="off"></label>
        <label>Gebäude <input class="inp" id="roomBuilding" value="${esc(saniRoom()?.building ?? 'B')}" maxlength="2" style="max-width:80px" autocomplete="off"></label>
        <label>Etage <input class="inp" id="roomFloor" value="${esc(saniRoom()?.floor ?? '0')}" inputmode="numeric" style="max-width:70px" autocomplete="off"></label>
        <label>Raum <input class="inp" id="roomNumber" value="${esc(saniRoom()?.number ?? '14')}" inputmode="numeric" style="max-width:80px" autocomplete="off"></label>
      </div>
      <div class="set-row" style="padding-top:10px"><span>Vorschau<small>So erscheint der Raum jetzt</small></span><b id="roomPreviewLabel">${esc(saniRoomLabel())}</b></div>
      <div class="form-row"><button class="btn ghost small" id="roomReset"><i data-lucide="rotate-ccw"></i>Standard (B014)</button><button class="btn primary small" id="roomSave"><i data-lucide="save"></i>Raum speichern</button></div>
    </div>`)}
    `;
  $('#dataCard').innerHTML = `<div class="card-head"><h2>Daten &amp; Backup (.sani)</h2></div>
    <div class="set-row"><span>Lokale Datenbank<small id="dbInfo">${dbInfo()}</small></span><span class="status-pill ok" id="storeMode">DB: ${window.SaniStore ? (window.SaniStore.cryptoEnabled ? 'verschlüsselt' : 'aktiv') : 'JSON'}</span></div>
    <div class="form-row" style="margin-top:8px;gap:8px">
      <button class="btn ghost small" id="dbConvert"><i data-lucide="database-zap"></i>In DB konvertieren</button>
      <button class="btn ghost small" id="dbVerify"><i data-lucide="shield-check"></i>DB prüfen</button>
    </div>
    <div class="export-grid">
      <button class="ex-btn" id="bkExport"><span class="ei"><i data-lucide="download"></i></span><span>Komplett-Backup<small>.saniteam exportieren</small></span></button>
      <button class="ex-btn" id="bkImport"><span class="ei"><i data-lucide="upload"></i></span><span>Importieren<small>.sani / .saniteam laden</small></span></button>
      <button class="ex-btn" id="bkExportPlan"><span class="ei"><i data-lucide="calendar"></i></span><span>Nur Dienstplan<small>.saniplan exportieren</small></span></button>
      <button class="ex-btn" id="bkExportLog"><span class="ei"><i data-lucide="clipboard-list"></i></span><span>Nur Einsätze<small>.sanilog exportieren</small></span></button>
      <button class="ex-btn" id="bkExportBlocks"><span class="ei"><i data-lucide="calendar-x"></i></span><span>Nur Sperrtage<small>.saniblocks exportieren</small></span></button>
      <button class="ex-btn" id="bkExportMembers"><span class="ei"><i data-lucide="users"></i></span><span>Nur Teams &amp; Sanis<small>.saniteam (Team-only)</small></span></button>
    </div>
    <input type="file" id="bkFile" accept=".saniteam,.saniplan,.sanilog,.saniblocks,.sani,application/json" hidden>
    <div class="form-row" style="margin-top:12px"><button class="btn ghost wide" id="bkReset"><i data-lucide="rotate-ccw"></i>Demo-Daten laden</button><button class="btn danger wide" id="bkEmpty"><i data-lucide="eraser"></i>Leere Datenbank</button></div>
    <p class="muted-s" style="margin-top:14px">Alle dynamischen Daten (Sanis, Teams, Dienstpläne, Sperrtage, Einsätze) können modular als <b>.saniteam</b>, <b>.saniplan</b>, <b>.sanilog</b> oder <b>.saniblocks</b> exportiert und jederzeit geräteübergreifend geladen werden. Der Import erkennt den Dateityp automatisch.</p>`;
  $('#bkExport').onclick = () => deliver(new Blob([JSON.stringify(snapshot('all'), null, 2)], { type: 'application/json' }), `SaniAlarm-Komplett-${iso(TODAY)}.saniteam`);
  $('#bkExportPlan').onclick = () => deliver(new Blob([JSON.stringify(snapshot('plan'), null, 2)], { type: 'application/json' }), `SaniPlan-${iso(TODAY)}.saniplan`);
  $('#bkExportLog').onclick = () => deliver(new Blob([JSON.stringify(snapshot('log'), null, 2)], { type: 'application/json' }), `SaniLog-${iso(TODAY)}.sanilog`);
  $('#bkExportBlocks').onclick = () => deliver(new Blob([JSON.stringify(snapshot('blocks'), null, 2)], { type: 'application/json' }), `SaniSperrtage-${iso(TODAY)}.saniblocks`);
  $('#bkExportMembers').onclick = () => deliver(new Blob([JSON.stringify(snapshot('team'), null, 2)], { type: 'application/json' }), `SaniTeam-${iso(TODAY)}.saniteam`);
  $('#bkImport').onclick = () => $('#bkFile').click();
  // Issue #181: DB-Integration – Konvertierung + Verifikation
  const convBtn = $('#dbConvert');
  if (convBtn && window.SaniStore) convBtn.onclick = async () => {
    try {
      const blob = snapshot('all');
      const res = await window.SaniStore.migrateFromLegacy(blob);
      toast(`DB-Konvertierung abgeschlossen: ${res.migrated} Bereiche übernommen${window.SaniStore.cryptoEnabled ? ' (sensible verschlüsselt)' : ''}`);
      const mode = $('#storeMode'); if (mode) mode.textContent = 'DB: aktiv';
    } catch (e) { toast('DB-Konvertierung fehlgeschlagen: ' + (e.message || e), true); }
  };
  const verifyBtn = $('#dbVerify');
  if (verifyBtn && window.SaniStore) verifyBtn.onclick = async () => {
    try {
      const dbMembers = await window.SaniStore.get('members');
      const same = JSON.stringify(dbMembers) === JSON.stringify(members);
      toast(same ? 'DB stimmt mit den aktuellen Daten überein ✓' : 'DB weicht ab – bitte „In DB konvertieren" ausführen', !same);
    } catch (e) {
      toast(e.message === 'locked:members' ? 'DB ist verschlüsselt gesperrt – erst entsperren' : 'DB-Prüfung fehlgeschlagen: ' + (e.message || e), true);
    }
  };
  $('#bkFile').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const parsed = JSON.parse(await f.text());
      const res = restore(parsed);
      save(); loadLog(); renderAll();
      toast(`Import erfolgreich (${res.summary})`);
    }
    catch (err) { toast(err.message || 'Import fehlgeschlagen', true); }
    e.target.value = '';
  };
  $('#bkReset').onclick = () => confirmBox('Demo-Daten laden?', 'Alle aktuellen Daten werden durch Beispieldaten ersetzt. Exportiere vorher ein Backup, falls nötig.', 'Ersetzen', () => { seed(); openMemo = null; save(); loadLog(); renderAll(); toast('Demo-Daten wiederhergestellt'); });
  $('#bkEmpty').onclick = () => confirmBox('Leere Datenbank starten?', 'Alle Personen, Teams, Sperrtage, Pläne und Einsätze werden gelöscht.', 'Alles löschen', () => { emptyDb(); openMemo = null; save(); loadLog(); renderAll(); toast('Leere Datenbank angelegt'); });
  $$('[data-set]').forEach(b => b.onclick = () => { settings[b.dataset.set] = !settings[b.dataset.set]; b.setAttribute('aria-checked', settings[b.dataset.set]); save(); });
  $$('[data-step]').forEach(b => b.onclick = () => { settings.perShift = Math.min(3, Math.max(1, settings.perShift + +b.dataset.step)); $('#perShift').textContent = settings.perShift; save(); });
  $$('[data-maxstep]').forEach(b => b.onclick = () => {
    const old = settings.maxShift || 4;
    settings.maxShift = Math.min(6, Math.max(2, old + +b.dataset.maxstep));
    $('#maxShift').textContent = settings.maxShift; save();
    if (settings.maxShift !== old) {
      // Konkrete Folgen berechnen: Welche Teams/Azubi-Gruppen passen nicht mehr?
      const traineeGroups = {};
      members.filter(x => x.quali === 'ausbildung' && x.team != null).forEach(x => { (traineeGroups[x.team] ||= []).push(x); });
      const tooBig = Object.entries(traineeGroups).filter(([, g]) => g.length + 2 > settings.maxShift);
      const why = [
        `Max. Schichtgröße: ${old} → ${settings.maxShift} Personen (inkl. Springer & Azubis).`,
        tooBig.length
          ? `Betroffene Azubi-Gruppen, die jetzt nicht mehr komplett neben einem 2er-Team passen: ${tooBig.map(([tid, g]) => `Team ${tid} (${g.map(x => x.first).join(', ')})`).join('; ')}. Diese Gruppe(n) werden künftig getrennt oder einzeln zugeteilt.`
          : 'Aktuell sind keine Azubi-Gruppen betroffen – die Änderung wirkt nur auf künftige Zuteilungen.',
        'Händisch nachgetragene Tage bleiben immer erhalten.',
        '',
        '• "Jetzt neu generieren": der laufende Plan wird sofort neu berechnet (händische Tage bleiben unangetastet).',
        '• "Erst bei nächster Generierung": die Einstellung wird gespeichert und die bereits eingetragenen Tage bleiben unverändert.'
      ].join('\n');
      openModal(`<h3 id="mTitle">Dienstplan durch Größenänderung betroffen</h3>
        <p class="lead">Die maximale Schichtgröße wurde von ${old} auf ${settings.maxShift} Personen geändert. Der bestehende Plan kann dadurch anders strukturiert werden müssen.</p>
        <details class="confirm-details" open style="margin:10px 0;border:1px solid var(--border,#444);border-radius:8px;padding:8px 12px"><summary style="cursor:pointer;font-weight:600">Warum kommt diese Meldung?</summary><div style="margin-top:8px;font-size:.9em;color:var(--muted,#aaa);white-space:pre-line">${esc(why)}</div></details>
        <div class="modal-actions"><button class="btn ghost" id="maxShiftLater">Erst bei nächster Generierung</button><button class="btn primary" id="maxShiftNow">Jetzt neu generieren</button></div>`);
      $('#maxShiftLater').onclick = () => { closeModal(); toast('Neue maximale Schichtgröße wird bei der nächsten Generierung berücksichtigt'); };
      $('#maxShiftNow').onclick = () => { closeModal(); if (typeof window.regeneratePlan === 'function') window.regeneratePlan(); else toast('Bitte generiere den Plan manuell neu', true); };
    }
  });
  $$('[data-trainstep]').forEach(b => b.onclick = () => { settings.traineesPerShift = Math.min(2, Math.max(0, (settings.traineesPerShift ?? 2) + +b.dataset.trainstep)); $('#traineesPerShift').textContent = settings.traineesPerShift; save(); });
  // Issue #83: Mindestpause zwischen Diensten (0 = aus, max. 3 Schultage)
  $$('[data-pausestep]').forEach(b => b.onclick = () => { settings.minDaysBetween = Math.min(3, Math.max(0, (settings.minDaysBetween ?? 0) + +b.dataset.pausestep)); $('#minDaysBetween').textContent = settings.minDaysBetween; save(); toast(settings.minDaysBetween ? `Mindestpause: ${settings.minDaysBetween} Schultag(e) – wirkt bei der nächsten Plan-Generierung` : 'Mindestpause ausgeschaltet'); });
  // Issue #76: Harte Mindestbesetzung (1..perShift)
  $$('[data-minstep]').forEach(b => b.onclick = () => { settings.minPerShift = Math.min(settings.perShift, Math.max(1, (settings.minPerShift || 1) + +b.dataset.minstep)); $('#minPerShift').textContent = settings.minPerShift; save(); toast(`Mindestbesetzung: ${settings.minPerShift} Person(en) – wirkt bei der nächsten Plan-Generierung`); });
  // Issue #180: AUSB-Ziel (1..perShift) und Wochenabstand (0..10 Tage)
  $$('[data-ausbstep]').forEach(b => b.onclick = () => { settings.targetAusb = Math.min(settings.perShift, Math.max(1, (settings.targetAusb || 2) + +b.dataset.ausbstep)); $('#targetAusb').textContent = settings.targetAusb; save(); toast(`AUSB-Ziel: ${settings.targetAusb} pro Dienst`); });
  $$('[data-reststep]').forEach(b => b.onclick = () => { settings.minRestDays = Math.min(10, Math.max(0, (settings.minRestDays ?? 6) + +b.dataset.reststep)); $('#minRestDays').textContent = settings.minRestDays; save(); toast(settings.minRestDays ? `Wochenabstand: ${settings.minRestDays} Tage` : 'Wochenabstand ausgeschaltet'); });
  const agSel = $('#agDaySel'); if (agSel) agSel.onchange = e => { settings.agWeekday = e.target.value === '' ? null : +e.target.value; save(); renderAgDayCard(); };
  // Saniraum-Editor (Issue #62): additiv in settings.room gespeichert, alte Dateien bleiben gültig
  const roomDraft = () => ({ name: ($('#roomName')?.value || '').trim() || 'Sanitätsraum',
    building: ($('#roomBuilding')?.value || '').trim().toUpperCase() || 'B',
    floor: String($('#roomFloor')?.value || '').trim().replace(/\D/g, '') || '0',
    number: String($('#roomNumber')?.value || '').trim().replace(/\D/g, '') || '14' });
  const roomLabelOf = r => {
    const num = String(r.floor || '').trim() + String(r.number || '').padStart(2, '0');
    const room = String(r.building || '').trim().toUpperCase() + '-' + (num || '???');
    const name = String(r.name || '').trim();
    return name ? `${name} ${room}` : room;
  };
  const roomPreview = () => { const b = $('#roomPreviewLabel'); if (b) b.textContent = roomLabelOf(roomDraft()); };
  ['#roomName', '#roomBuilding', '#roomFloor', '#roomNumber'].forEach(sel => { const el = $(sel); if (el) el.oninput = roomPreview; });
  const roomSave = $('#roomSave'); if (roomSave) roomSave.onclick = () => {
    settings.room = roomDraft(); save();
    toast(`Saniraum gespeichert: ${saniRoomLabel()}`);
    renderDashboard();
  };
  const roomReset = $('#roomReset'); if (roomReset) roomReset.onclick = () => {
    settings.room = { ...DEFAULT_SETTINGS.room }; save();
    renderSettings(); toast('Saniraum auf Standard (B014) zurückgesetzt'); renderDashboard();
  };
  // Schulzeiten-Editor: Zeiten ändern & speichern
  $$('[data-sd]').forEach(inp => inp.onchange = () => {
    const key = inp.dataset.sd, i = +inp.dataset.idx, f = inp.dataset.field;
    if (settings[key] && settings[key][i]) { settings[key][i][f] = inp.value; save(); }
  });
  const sdReset = $('#sdReset'); if (sdReset) sdReset.onclick = () => {
    settings.schoolDay = [{ h: 1, von: '07:55', bis: '08:40' }, { h: 2, von: '08:45', bis: '09:30' }, { h: 3, von: '09:50', bis: '10:35' }, { h: 4, von: '10:40', bis: '11:25' }, { h: 5, von: '11:40', bis: '12:25' }, { h: 6, von: '12:30', bis: '13:15' }, { h: 7, von: '13:30', bis: '14:15' }];
    settings.schoolDayShort = [{ h: 1, von: '07:55', bis: '08:35' }, { h: 2, von: '08:40', bis: '09:20' }, { h: 3, von: '09:25', bis: '10:05' }, { h: 4, von: '10:15', bis: '10:55' }, { h: 5, von: '11:00', bis: '11:40' }, { h: 6, von: '11:45', bis: '12:25' }];
    save(); renderSettings(); toast('Standardzeiten wiederhergestellt');
  };
  $('#meSel').onchange = e => { settings.me = e.target.value === '' ? null : +e.target.value; save(); renderHeader(); renderNext(); icons(); };
  // Issue #181: Store-Backend-Anzeige + Entsperrung der Verschlüsselung
  if (window.SaniStore) {
    window.SaniStore.backend().then(b => {
      const info = $('#storeInfo'); if (info) info.textContent = `${b.indexedDB ? 'IndexedDB' : 'localStorage-Fallback'} · ${b.sensitiveKinds.length} sensible Bereiche`;
      const pill = $('#storeEnc'); if (pill) pill.textContent = b.encrypted ? 'aktiv' : 'aus';
    });
    const unlockBtn = $('#encUnlock');
    if (unlockBtn) unlockBtn.onclick = async () => {
      const pass = $('#encPass')?.value;
      if (!pass || pass.length < 8) { toast('Passphrase: mindestens 8 Zeichen', true); return; }
      const res = await window.SaniStore.unlock(pass);
      if (res.ok) {
        const pill = $('#storeEnc'); if (pill) pill.textContent = 'aktiv';
        $('#encPass').value = '';
        toast('Verschlüsselung aktiviert – sensible Daten werden ab jetzt verschlüsselt');
        save(); // sofort spiegeln (verschlüsselt)
      } else {
        toast(res.reason === 'wrong-passphrase' ? 'Falsche Passphrase' : 'WebCrypto nicht verfügbar', true);
      }
    };
    // Passkey/Biometrie
    const pkSetup = $('#passkeySetup'), pkUnlock = $('#passkeyUnlock');
    if (pkSetup) pkSetup.onclick = async () => {
      const res = await window.SaniStore.setupPasskey('SaniAlarm');
      if (res.ok) {
        pkSetup.hidden = true; pkUnlock.hidden = false;
        const pill = $('#storeEnc'); if (pill) pill.textContent = 'Passkey eingerichtet';
        toast('Passkey eingerichtet – jetzt mit Fingerabdruck/Gesicht entsperren');
        setTimeout(() => pkUnlock.click(), 400); // direkt entkoppeln, um Key abzuleiten
      } else {
        const msgs = {
          'no-webauthn': 'Dieser Browser unterstützt keine Passkeys – bitte Passphrase nutzen',
          'no-prf-support': 'Dieser Authenticator unterstützt keine schlüsselableitenden Passkeys (PRF) – bitte Passphrase nutzen',
          'abgebrochen': 'Einrichtung abgebrochen',
          'not-allowed': 'Einrichtung abgebrochen oder blockiert (auch: nur über HTTPS/localhost möglich)'
        };
        toast(msgs[res.reason] || 'Passkey-Fehler: ' + res.reason, true);
      }
    };
    if (pkUnlock) pkUnlock.onclick = async () => {
      const res = await window.SaniStore.unlockPasskey();
      if (res.ok) {
        const pill = $('#storeEnc'); if (pill) pill.textContent = 'aktiv (Passkey)';
        toast('Entsperrt – sensible Daten verfügbar');
        save();
      } else {
        const msgs = {
          'no-passkey': 'Kein Passkey eingerichtet',
          'no-webauthn': 'Dieser Browser unterstützt keine Passkeys',
          'no-prf-support': 'Passkey ohne Schlüsselableitung (PRF) – bitte Passphrase nutzen',
          'abgebrochen': 'Entsperrung abgebrochen',
          'not-allowed': 'Abgebrochen oder blockiert (Passkeys brauchen HTTPS oder localhost)'
        };
        toast(msgs[res.reason] || 'Entsperrung fehlgeschlagen: ' + res.reason, true);
      }
    };
  }
  icons();
}

window.openPanicModal = openPanicModal; // Late-binding fuer events.js/stats.js (Ladereihenfolge)
function openPanicModal() {
  const em = morningEmergencyCheck(TODAY);
  if (!em) { toast('Heute kein regulärer Schultag', true); return; }

  const currentNames = em.entry.team.map(id => {
    const p = m(id);
    if (!p) return 'Unbekannt';
    const isSick = !p.available || blockedMap(TODAY).has(p.id) || isSickOn(p.id, TODAY);
    const sickTag = isSickOn(p.id, TODAY);
    return `<span class="chip-person ${isSick ? 'hit' : ''}">${av(p)}${esc(p.first)} ${sickTag ? '(krank)' : isSick ? '(abwesend)' : (p.ausb ? '<span class="badge">AUSB</span>' : '')}</span>`;
  }).join(' ');

  const standbysHTML = em.standbys.length ? em.standbys.slice(0, 10).map(s => {
    return `
      <div class="prow" style="border-bottom:1px solid var(--line);padding:8px 0">
        ${av(s)}
        <div class="t">
          <span><b>${esc(fullName(s))}</b> ${s.ausb ? '<span class="badge">AUSB</span>' : ''} ${s.springer ? '<span class="badge spr">SPR</span>' : ''}</span>
          <small>Klasse ${esc(s.cls)} · bisher ${s.total} Dienste</small>
        </div>
        <button class="btn small primary" data-sub-in="${s.id}"><i data-lucide="user-plus"></i>Einwechseln</button>
      </div>`;
  }).join('') : '<p class="muted" style="padding:10px 0">Keine weiteren verfügbaren Sanis gefunden!</p>';

  // Erklärung, wer durch wen ersetzt wird – wichtig für Nachvollziehbarkeit im Notfall
  const absentHint = em.absentOrSick.length
    ? `<p class="muted-s" style="margin:4px 0 0">Ausgefallen: <b>${esc(absentOrSickNames(em.absentOrSick))}</b>. Beim Klick auf „Einwechseln“ wird die erste abwesende Person ersetzt.</p>`
    : `<p class="muted-s" style="margin:4px 0 0">Keine abwesende Person im heutigen Team – Einwechseln ergänzt die Person zur Absicherung.</p>`;

  openModal(`<h3 id="mTitle" style="color:var(--red)"><i data-lucide="siren" style="vertical-align:-3px"></i> Morgen-Notfall &amp; Panik-Modus</h3>
    <p class="lead">Spontaner Ausfall am heutigen Schultag (${fmt(TODAY)}). Sanitäter können mit einem Klick durch anwesende Springer ersetzt werden.</p>
    
    <div style="background:#FFF0F2;border:1px solid #FFCCD3;border-radius:14px;padding:12px 14px;margin-bottom:14px">
      <div style="font-size:12px;color:var(--red);font-weight:600;text-transform:uppercase">Aktuell eingeteiltes Team</div>
      <div style="display:flex;gap:8px;margin-top:6px;flex-wrap:wrap">${currentNames}</div>
      <div style="margin-top:8px;font-size:13px;color:var(--ink)">
        Status: ${!em.hasAusb ? '<b style="color:var(--red)">AUSB-Mangel! Kein anwesender Sani ist ausgebildet.</b>' : '<b style="color:var(--green)">Mindestens eine ausgebildete Person vor Ort.</b>'}
        ${em.absentOrSick.length ? ` · ${em.absentOrSick.length} Person(en) ausgefallen.` : ''}
      </div>
    </div>

    <div class="sub-h">Verfügbare Standby-Springer an der Schule</div>
    ${absentHint}
    <div class="list" id="panicStandbyList">${standbysHTML}</div>

    ${em.entry.team.filter(id => m(id) && !isSickOn(id, TODAY)).length ? `
    <div class="sub-h" style="margin-top:14px">Krankmeldung nachträglich</div>
    <p class="muted-s" style="margin:4px 0 8px">Person im heutigen Team kurzfristig als erkrankt markieren – danach wird automatisch nach Ersatz gesucht.</p>
    <div class="list">${em.entry.team.filter(id => m(id) && !isSickOn(id, TODAY)).map(id => {
      const p = m(id);
      return `<div class="prow" style="border-bottom:1px solid var(--line);padding:6px 0">
        ${av(p)}<div class="t"><span>${esc(fullName(p))}${p.ausb ? ' <span class="badge">AUSB</span>' : ''}</span><small>Klasse ${esc(p.cls)}</small></div>
        <button class="btn small ghost" data-sick-person="${id}" data-sick-day="${iso(TODAY)}"><i data-lucide="thermometer"></i>Krank melden</button>
      </div>`;
    }).join('')}</div>` : ''}

    <div class="modal-actions" style="margin-top:16px">
      <button class="btn ghost" data-close>Schließen</button>
    </div>`);

  $$('[data-sub-in]').forEach(b => b.onclick = () => {
    const saniId = +b.dataset.subIn;
    // Issue #68: Wechsel laeuft ueber die zentrale, getestete Logik (Guards vor Mutation,
    // Krankmeldung zaehlt als Ausfall). Das UI entscheidet nur noch ueber das Feedback.
    const res = swapIntoShift(iso(TODAY), saniId);
    if (!res.ok) { toast(res.reason || 'Wechsel nicht möglich', true); return; }
    const x = m(saniId);
    save();
    renderAll();
    closeModal();
    // Pruefen, ob danach noch ein Ausfall offen ist → Ersatzliste erneut oeffnen
    const emNow = morningEmergencyCheck(TODAY);
    if (emNow && emNow.absentOrSick.length) {
      toast(`${x?.first} eingewechselt – weitere Ausfälle offen!`, true);
      setTimeout(() => openPanicModal(), 350);
    } else {
      toast(`${x?.first} erfolgreich eingewechselt!`);
    }
  });
  // Krankmeldung direkt aus dem Notfall-Modal heraus (Issue #61)
  $$('[data-sick-person]').forEach(b => b.onclick = () => {
    const id = +b.dataset.sickPerson;
    const x = m(id); if (!x) return;
    addSickLeave(id, iso(TODAY), iso(TODAY), '');
    const after = morningEmergencyCheck(TODAY);
    save(); renderAll(); closeModal();
    toast(`${x.first} als krank gemeldet`);
    if (after && after.absentOrSick.length) setTimeout(() => openSubstituteModal(after.absentOrSick, TODAY), 350);
  });
  icons();
}

function openQrInviteModal() {
  const secretKey = Array.from(crypto.getRandomValues(new Uint8Array(24))).map(b => b.toString(16).padStart(2, '0')).join('');
  const invitePayload = {
    app: 'SaniAlarm',
    typ: 'einladung',
    version: 1,
    school: 'Schulsanitätsdienst',
    key: secretKey,
    createdAt: new Date().toISOString()
  };
  const jsonStr = JSON.stringify(invitePayload);
  const base64Str = btoa(unescape(encodeURIComponent(jsonStr)));
  const inviteCode = `sani-alarm-beitritt:${base64Str}`;
  // Ausbilder-Teams (erfahrene Teams) als Komma-Liste an die Beitritts-Website übergeben –
  // dort können Azubis dort abwählen, welche Teams sie NICHT möchten.
  const ausbTeams = teamsList().filter(t => teamHasAusb(t.ids));
  const ausbTeamIds = ausbTeams.map(t => t.id);
  // Der QR-Link transportiert ausschließlich die kompakten Team-IDs. Teamnamen
  // werden bewusst nicht in den QR-Payload geschrieben, damit er klein und scannbar bleibt.
  const teamsParam = ausbTeamIds.length ? `&t=${ausbTeamIds.join('.')}` : '';
  const webJoinUrl = `https://sani-alarm-planer.netlify.app/?b=1#${secretKey}${teamsParam}`;

  openModal(`<h3 id="mTitle"><i data-lucide="qr-code" style="vertical-align:-3px"></i> Neuer Sani: Beitritt &amp; Einladung</h3>
    <p class="lead">Schüler können den echten QR-Code scannen, den Link öffnen oder ihren Anmeldecode direkt an dich übermitteln.</p>
    
    <div class="qr-box">
      <div class="qr-frame" id="qrContainer" style="min-width:200px;min-height:200px;display:flex;align-items:center;justify-content:center">
        <div id="qrElement"></div>
      </div>
      <small class="muted-s" style="max-width:400px">Echter scannbarer QR-Code für Smartphones &amp; Kameras (öffnet das Beitrittsformular).</small>
    </div>

    <div class="set-line">
      <span>Beitritts-Link für Schüler<small>Per Messenger / Schul-Chat / E-Mail verschicken</small></span>
      <button class="btn small ghost" id="copyLinkBtn"><i data-lucide="link"></i>Link kopieren</button>
    </div>

    <div class="set-line" style="margin-top:6px">
      <span>Oder Einladungs-Token kopieren<small>Für SaniAlarm-Apps</small></span>
      <button class="btn small ghost" id="copyTokenBtn"><i data-lucide="copy"></i>Token kopieren</button>
    </div>

    <div class="sub-h" style="margin-top:16px">Schüler-Rückmeldung einlösen (Text oder Token)</div>
    <p class="muted-s" style="margin-bottom:8px">Da Laptops meist keine Rück-Kamera haben: Schüler kopieren den generierten Antwortcode auf ihrer Beitrittsseite (oder schicken ihn dir) und du fügst ihn hier ein:</p>
    <div style="display:flex;gap:8px">
      <input class="inp" id="pasteStudentToken" placeholder="sani-alarm-beitritt:... oder JSON mit Kontaktdaten" autocomplete="off">
      <button class="btn primary" id="importStudentBtn" style="flex-shrink:0"><i data-lucide="user-check"></i>In Kartei übernehmen</button>
    </div>

    <div class="modal-actions" style="margin-top:18px">
      <button class="btn primary" data-close>Schließen</button>
    </div>`, { wide: true });

  // Echten QR-Code erzeugen (qrcodejs)
  drawQrCode($('#qrElement'), webJoinUrl);

  $('#copyLinkBtn').onclick = () => {
    navigator.clipboard?.writeText(webJoinUrl).then(() => toast('Beitritts-Link kopiert'))
      .catch(() => toast('Link konnte nicht kopiert werden', true));
  };

  $('#copyTokenBtn').onclick = () => {
    navigator.clipboard?.writeText(inviteCode).then(() => toast('Einladungs-Token kopiert'))
      .catch(() => toast('Token im Feld markieren & kopieren'));
  };

  $('#importStudentBtn').onclick = async () => {
    const raw = $('#pasteStudentToken')?.value.trim();
    if (!raw) { toast('Bitte Beitrittscode oder Daten einfügen', true); return; }
    try {
      let decoded = null;
      if (raw.startsWith('sani-alarm-beitritt-v2:')) {
        decoded = await decryptBeitrittV2(raw, secretKey);
      }
      if (!decoded) {
        decoded = decodeBeitritt(raw, secretKey);
      }
      const first = decoded?.vorname || decoded?.first || decoded?.v;
      if (!first) throw new Error('Kein Vorname enthalten');
      // Klasse zusammensetzen: Bei Stufe 11-13/Q1-Q4 ohne Buchstabe nur die Stufe übernehmen
      const stufeRaw = String(decoded.stufe || decoded.s || '').trim();
      const klasseRaw = String(decoded.klasse || '').trim();
      const isOberstufe = /^(q[1-4]|1[123])$/i.test(stufeRaw);
      const cls = isOberstufe ? stufeRaw.toLowerCase()
        : `${stufeRaw}-${klasseRaw}`.toLowerCase() || '10-1';
      const qualiRaw = decoded.ausbildungsStatus || (decoded.ausb ? 'ausb' : 'helfer');
      const added = upsertMember({
        first,
        last: decoded.nachname || decoded.last || '-',
        cls,
        ausb: qualiRaw === 'ausb' || !!(decoded.ausb ?? false),
        springer: true,
        available: true,
        quali: qualiRaw,
        kontakt: decoded.kontakt || '',
        ausbilderTeams: Array.isArray(decoded.ausbilderTeams) ? decoded.ausbilderTeams : [],
        ausbilderTeamLabels: Array.isArray(decoded.ausbilderTeamLabels) ? decoded.ausbilderTeamLabels : [],
        ausbilderTeamPrefs: Array.isArray(decoded.ausbilderTeamPrefs) ? decoded.ausbilderTeamPrefs : [],
        ausbilderTeamsSpecified: decoded.ausbilderTeamsSpecified ?? (Array.isArray(decoded.ausbilderTeams) && decoded.ausbilderTeams.length > 0)
      });
      save();
      renderAll();
      closeModal();
      toast(`Sani ${added.first} ${added.last !== '-' ? added.last : ''} hinzugefügt!`);
    } catch (err) {
      toast('Ungültiger oder fehlerhafter Beitritts-Code', true);
    }
  };
  icons();
}

async function decryptBeitrittV2(encoded, secret) {
  const pfx = ['sani-alarm-beitritt-v2:', 'sani-b2:'].find(p => encoded?.startsWith(p));
  if (!pfx) return null;
  const parts = encoded.slice(pfx.length).split('.');
  if (parts.length !== 2) return null;
  // Schlüssel wird unabhängig vom Format (Hex/Base64/Text) per SHA-256 auf 32 Byte normiert
  const material = new TextEncoder().encode(String(secret ?? '').trim());
  if (!material.length) return null;
  const digest = await crypto.subtle.digest('SHA-256', material);
  const key = await crypto.subtle.importKey('raw', digest, 'AES-GCM', false, ['decrypt']);
  const nonce = base64UrlToBytes(parts[0]);
  const cipherText = base64UrlToBytes(parts[1]);
  if (nonce.length !== 12 || cipherText.length < 16) return null;
  const plainText = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: nonce }, key, cipherText);
  const raw = JSON.parse(new TextDecoder().decode(plainText));
  // Kompaktformat (sani-b2:) nutzt gekürzte Feldnamen – hier zurückübersetzen
  if (pfx === 'sani-b2:' && raw && typeof raw === 'object' && !raw.typ) {
    const F = { v: 'vorname', n: 'nachname', s: 'stufe', k: 'klasse', c: 'kontakt' };
    const ST = { h: 'helfer', a: 'ausbildung', x: 'ausb' };
    const out = { typ: 'person', version: 2 };
    for (const [short, long] of Object.entries(F)) if (raw[short] != null) out[long] = raw[short];
    out.ausbildungsStatus = ST[raw.a] || raw.a || 'helfer';
    out.ausbilderTeams = Array.isArray(raw.t) ? raw.t.map(Number).filter(Number.isFinite) : [];
    out.ausbilderTeamsSpecified = raw.f !== 0;
    return out;
  }
  return raw;
}

function decodeBeitritt(raw) {
  const clean = raw.trim();
  // V1 Antwort: Klartext Base64
  if (clean.startsWith('sani-alarm-beitritt:')) {
    const b64 = clean.replace('sani-alarm-beitritt:', '');
    const json = decodeURIComponent(escape(atob(b64.replaceAll('-', '+').replaceAll('_', '/'))));
    return JSON.parse(json);
  }
  return JSON.parse(clean);
}

function base64UrlToBytes(str) {
  const b64 = str.replaceAll('-', '+').replaceAll('_', '/');
  const bin = atob(b64);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return arr;
}

function drawQrCode(container, text) {
  if (!container) return;
  container.innerHTML = '';
  if (typeof window.QRCode === 'function') {
    try {
      new window.QRCode(container, {
        text: text,
        width: 190,
        height: 190,
        colorDark: '#151515',
        colorLight: '#ffffff',
        correctLevel: window.QRCode.CorrectLevel.M
      });
      return;
    } catch (e) { /* Fallback unten */ }
  }
  // Robuster Fallback über HTML-Canvas
  const cv = document.createElement('canvas');
  cv.width = 190;
  cv.height = 190;
  container.appendChild(cv);
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, 190, 190);
  ctx.fillStyle = '#000';
  ctx.font = '12px Outfit, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('QR-Code Modul lädt...', 95, 95);
}
