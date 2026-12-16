/* SaniAlarm – Screen-Modul: log
 * Automatisch aus ui.js ausgelagert; gleicher globaler Scope, Reihenfolge siehe index.html.
 */
/* ---------- Einsatz-Log ---------- */
let logDate = new Date(TODAY), logRows = [], logType = 'Sportunfall', pickerOpen = false;

function currentLogTime() {
  const d = new Date();
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function updateRoomPreview() {
  const b = $('#logBuilding')?.value || 'B';
  const f = $('#logFloor')?.value || '0';
  const rawNr = parseInt($('#logRoomNr')?.value, 10);
  const n = isNaN(rawNr) ? 0 : Math.max(0, Math.min(99, rawNr));
  const fullNr = `${f}${pad(n)}`;
  const code = `${b}-${fullNr}`;
  const el = $('#roomPreview');
  const exp = $('#roomExplanation');
  if (el) el.textContent = code;
  if (exp) {
    const flTxt = f === '0' ? 'Erdgeschoss (EG)' : `${f}. Obergeschoss`;
    exp.textContent = `Gebäudeteil ${b} · ${flTxt} · Raumnummer ${n}`;
  }
  return code;
}

function currentSelectedPlace() {
  const type = $('#logPlaceType')?.value || 'special';
  if (type === 'room') {
    return updateRoomPreview();
  }
  const sp = $('#logPlaceSpecial')?.value || 'Sporthalle';
  if (sp === 'custom') {
    return $('#logPlaceCustom')?.value.trim() || 'Sonstiges';
  }
  return sp;
}

function syncPlaceControls() {
  const type = $('#logPlaceType')?.value || 'special';
  const isRoom = type === 'room';
  const roomRow = $('#placeRoomRow');
  const specRow = $('#placeSpecialRow');
  const customWrap = $('#placeCustomWrap');
  if (roomRow) roomRow.hidden = !isRoom;
  if (specRow) specRow.hidden = isRoom;
  if (customWrap) {
    const isCustom = !isRoom && $('#logPlaceSpecial')?.value === 'custom';
    customWrap.hidden = !isCustom;
    if (isCustom) $('#logPlaceCustom')?.focus();
  }
  if (isRoom) updateRoomPreview();
}

let logUsedInventory = {};

function renderInvCounters() {
  const el = $('#logInvCounters');
  if (!el) return;
  el.innerHTML = Object.entries(inventory).map(([k, it]) => {
    const used = logUsedInventory[k] || 0;
    return `
      <div class="inv-item">
        <span class="lbl" title="${esc(it.label)}">${esc(it.label)}</span>
        <div class="acts">
          <button type="button" data-inv-dec="${k}">-</button>
          <b>${used}</b>
          <button type="button" data-inv-inc="${k}">+</button>
        </div>
      </div>`;
  }).join('');
  $$('[data-inv-inc]').forEach(b => b.onclick = () => {
    const k = b.dataset.invInc;
    const max = inventory[k]?.count ?? 99;
    logUsedInventory[k] = Math.min(max, (logUsedInventory[k] || 0) + 1);
    renderInvCounters();
  });
  $$('[data-inv-dec]').forEach(b => b.onclick = () => {
    const k = b.dataset.invDec;
    logUsedInventory[k] = Math.max(0, (logUsedInventory[k] || 0) - 1);
    renderInvCounters();
  });
}

function openInventoryModal() {
  const draw = () => {
    openModal(`<h3 id="mTitle">Verbandsmaterial-Lagerbestand</h3>
      <p class="lead">Bestand im ${esc(saniRoomLabel())} prüfen und Nachbestellungen organisieren.</p>
      <div class="list" style="margin-top:14px">
        ${Object.entries(inventory).map(([k, it]) => {
          const isLow = it.count <= it.warnAt;
          return `
            <div class="set-line">
              <div>
                <b>${esc(it.label)}</b>
                <small>${isLow ? '<span style="color:var(--red);font-weight:600">Nachbestellen nötig!</span> · ' : ''}Mindestbestand: ${it.warnAt}</small>
              </div>
              <div class="stepper">
                <button type="button" data-adj-inv="${k}" data-val="-1"><i data-lucide="minus"></i></button>
                <b style="font-size:17px;min-width:32px;text-align:center;color:${isLow ? 'var(--red)' : 'inherit'}">${it.count}</b>
                <button type="button" data-adj-inv="${k}" data-val="1"><i data-lucide="plus"></i></button>
              </div>
            </div>`;
        }).join('')}
      </div>
      <div class="modal-actions">
        <button class="btn ghost" id="reorderMailBtn" style="margin-right:auto"><i data-lucide="mail-plus"></i>Material-Nachbestellung anfordern</button>
        <button class="btn primary" data-close>Schließen</button>
      </div>`, { refresh: draw });
    $$('[data-adj-inv]').forEach(b => b.onclick = () => {
      const k = b.dataset.adjInv;
      const diff = +b.dataset.val;
      inventory[k].count = Math.max(0, inventory[k].count + diff);
      save();
      draw();
      renderInvCounters();
    });
    $('#reorderMailBtn').onclick = () => reorderRequest();
    icons();
  };
  draw();
}


/* ---------- Material-Nachbestellung: Text-Template + mailto ---------- */
function reorderRequest() {
  const low = Object.entries(inventory).filter(([, it]) => it.count <= it.warnAt);
  if (!low.length) { toast('Alle Bestände über dem Mindestbestand', false); return; }
  const lines = low.map(([k, it]) => `- ${it.label}: aktuell ${it.count} (Mindestbestand ${it.warnAt}) → bitte ${Math.max(it.warnAt * 2 - it.count, it.warnAt)} Stück nachbestellen`);
  const subject = encodeURIComponent('Nachbestellung Schulsanitätsdienst – Material niedrig');
  const body = encodeURIComponent(`Liebe Verwaltung / liebe betreuende Lehrkraft,\n\nfolgende Materialien des Schulsanitätsdienstes sind unter dem Mindestbestand und sollten nachbestellt werden:\n\n${lines.join('\n')}\n\nVielen Dank!\n(automatisch erstellt mit SaniAlarm am ${TODAY.toLocaleDateString('de-DE')})`);
  const mailto = `mailto:?subject=${subject}&body=${body}`;
  openModal(`<h3 id="mTitle">Material-Nachbestellung anfordern</h3>
    <p class="lead">Folgende Artikel liegen unter dem Mindestbestand:</p>
    <div class="list">${low.map(([k, it]) => `<div class="set-line"><div><b>${esc(it.label)}</b><small>aktuell ${it.count} · Mindestbestand ${it.warnAt}</small></div><span class="badge warn">nachbestellen</span></div>`).join('')}</div>
    <label style="display:block;margin-top:12px"><span class="form-label">Nachricht zum Kopieren</span><textarea class="inp" id="reorderText" rows="7" style="width:100%;font-family:inherit">${esc(decodeURIComponent(body))}</textarea></label>
    <div class="modal-actions">
      <button class="btn ghost" id="reorderCopy"><i data-lucide="copy"></i>Text kopieren</button>
      <a class="btn primary" id="reorderMail" href="${mailto}"><i data-lucide="send"></i>E-Mail öffnen</a>
    </div>`);
  $('#reorderCopy').onclick = async () => {
    try { await navigator.clipboard.writeText($('#reorderText').value); toast('Text kopiert'); }
    catch { $('#reorderText').select(); }
  };
}

function loadLog() {
  const info = isSchool(logDate) ? evaluate(logDate) : null;
  logRows = (info ? info.team.filter(id => m(id)) : []).map(id => ({ id, present: !info.hit.includes(id), spont: false }));
  pickerOpen = false;
  logUsedInventory = {};
  if ($('#logTime') && !$('#logTime').value) $('#logTime').value = currentLogTime();
  if ($('#logCall112')) $('#logCall112').checked = false;
  if ($('#logSekretariat')) $('#logSekretariat').checked = false;
  if ($('#logRtwGate')) $('#logRtwGate').checked = false;
  if ($('#logGuv')) $('#logGuv').checked = false;
  syncPlaceControls();
  renderInvCounters();
  renderLog();
}
function renderLog() {
  logRows = logRows.filter(r => m(r.id));      // gelöschte Personen aus laufendem Log entfernen
  $('#logDate').textContent = fmt(logDate);
  $('#logTypes').innerHTML = ['Sportunfall', 'Kreislauf', 'Schnittwunde', 'Sonstiges'].map(t => `<button class="fchip" aria-pressed="${t === logType}" data-type="${t}">${t}</button>`).join('');
  $$('[data-type]').forEach(b => b.onclick = () => { logType = b.dataset.type; renderLog(); });
  $('#soll').textContent = logRows.filter(r => !r.spont).length;
  $('#ist').textContent = logRows.filter(r => r.present).length;
  $('#spont').textContent = logRows.filter(r => r.spont).length;
  $('#logList').innerHTML = logRows.length ? logRows.map((r, i) => { const x = m(r.id); return `
    <div class="mem ${r.present ? '' : 'absent'}">${av(x)}<div class="info"><div class="name">${esc(fullName(x))} ${r.spont ? '<span class="badge spont">SPONTAN</span>' : ''}${x.ausb ? '<span class="badge">AUSB</span>' : ''}</div>
    <div class="sub">Klasse ${esc(x.cls)} · ${r.present ? 'Anwesend' : 'Abwesend'}</div></div>
    ${r.spont ? `<button class="check no" data-rm="${i}" aria-label="${esc(x.first)} entfernen"><i data-lucide="trash-2"></i></button>` : ''}
    <button class="check ${r.present ? 'yes' : 'no'}" data-pres="${i}" aria-pressed="${r.present}" aria-label="${esc(x.first)} ${r.present ? 'als abwesend markieren' : 'als anwesend markieren'}"><i data-lucide="${r.present ? 'check' : 'x'}"></i></button></div>`; }).join('')
    : `<div class="empty-state" style="padding:20px 0">Kein Dienst geplant. Füge Helfer spontan hinzu.</div>`;
  $$('[data-pres]').forEach(b => b.onclick = () => { const r = logRows[+b.dataset.pres]; r.present = !r.present; renderLog(); });
  $$('[data-rm]').forEach(b => b.onclick = () => { logRows.splice(+b.dataset.rm, 1); renderLog(); });
  const picker = $('#picker'); picker.hidden = !pickerOpen; $('#addHelper').setAttribute('aria-expanded', pickerOpen);
  if (pickerOpen) {
    const ids = logRows.map(r => r.id);
    picker.innerHTML = members.filter(x => x.available && !ids.includes(x.id)).map(x => `<button data-add="${x.id}">${av(x)}${esc(fullName(x))}<span class="cls">${esc(x.cls)}${x.ausb ? ' · AUSB' : ''}</span></button>`).join('') || '<div class="muted" style="padding:12px 14px">Niemand mehr verfügbar.</div>';
    $$('[data-add]').forEach(b => b.onclick = () => { logRows.push({ id: +b.dataset.add, present: true, spont: true }); pickerOpen = false; renderLog(); });
  }
  $('#history').innerHTML = einsaetze.slice(0, 10).map(h => {
    const flags = [];
    if (h.call112) flags.push('<span class="status-pill bad" style="font-size:11px;padding:2px 6px">112</span>');
    if (h.sekretariat) flags.push('<span class="status-pill warn" style="font-size:11px;padding:2px 6px">Sekretariat</span>');
    if (h.rtwGate) flags.push('<span class="status-pill ok" style="font-size:11px;padding:2px 6px">Tor-Einweisung</span>');
    if (h.guv) flags.push('<span class="status-pill spr" style="font-size:11px;padding:2px 6px">GUV</span>');
    const usedMat = h.usedInventory ? Object.entries(h.usedInventory).filter(([, v]) => v > 0).map(([k, v]) => `${v}× ${inventory[k]?.label || k}`).join(', ') : '';
    return `<div class="hist"><span class="ico"><i data-lucide="siren"></i></span><div style="flex:1"><div><b>${esc(h.type)}</b>${h.time ? ` · ${esc(h.time)}` : ''} ${flags.join(' ')}</div>
      <div class="muted-s">${fmt(parse(h.d))} · ${esc(h.place)}${h.note ? ` · ${esc(h.note)}` : ''}</div>
      ${usedMat ? `<div style="font-size:12px;color:var(--muted);margin-top:2px"><i data-lucide="package-check" style="width:12px;height:12px;vertical-align:-1px"></i> Material: ${esc(usedMat)}</div>` : ''}
    </div>
    <div class="r">Ist ${h.ist} / Soll ${h.soll}<br><span style="color:${h.ist >= h.soll ? '#1E8E3E' : 'var(--red)'}">${h.ist >= h.soll ? 'vollständig' : 'unterbesetzt'}</span></div></div>`;
  }).join('') || '<p class="muted">Noch keine Einsätze erfasst.</p>';
  icons();
}
$('#openInvBtn').onclick = openInventoryModal;
$('#addHelper').onclick = () => { pickerOpen = !pickerOpen; renderLog(); };
$('#logPrev').onclick = () => { logDate = addDays(logDate, -1); loadLog(); };
$('#logNext').onclick = () => { logDate = addDays(logDate, 1); loadLog(); };
$('#logPlaceType').onchange = syncPlaceControls;
$('#logPlaceSpecial').onchange = syncPlaceControls;
$('#logBuilding').onchange = updateRoomPreview;
$('#logFloor').onchange = updateRoomPreview;
$('#logRoomNr').oninput = updateRoomPreview;

$('#saveLog').onclick = () => {
  const present = logRows.filter(r => r.present);
  if (!present.length) { toast('Mindestens eine Person muss anwesend sein', true); return; }
  const place = currentSelectedPlace();
  const timeVal = $('#logTime').value || currentLogTime();
  present.forEach(r => { const x = m(r.id); x.total++; if (logDate.getFullYear() === TODAY.getFullYear()) x.year++; if (logDate.getMonth() === TODAY.getMonth() && logDate.getFullYear() === TODAY.getFullYear()) x.month++; });

  // Materialbestand dekrementieren
  const deducted = {};
  Object.entries(logUsedInventory).forEach(([k, n]) => {
    if (n > 0 && inventory[k]) {
      inventory[k].count = Math.max(0, inventory[k].count - n);
      deducted[k] = n;
    }
  });

  const entry = {
    d: iso(logDate),
    time: timeVal,
    type: logType,
    place,
    note: $('#logNote').value.trim(),
    call112: !!$('#logCall112')?.checked,
    sekretariat: !!$('#logSekretariat')?.checked,
    rtwGate: !!$('#logRtwGate')?.checked,
    guv: !!$('#logGuv')?.checked,
    usedInventory: deducted,
    ist: present.length,
    soll: logRows.filter(r => !r.spont).length,
    // Teilnehmer für Statistik: {id, spont} — wer war wirklich dabei?
    crew: present.map(r => ({ id: r.id, spont: !!r.spont })),
    // Geplante (eingeteilte) Personen am Tag – für Soll/Ist-Abgleich & Abwesenheits-Statistik
    planned: logRows.filter(r => !r.spont).map(r => r.id),
  };
  einsaetze.unshift(entry);
  $('#logNote').value = '';
  logUsedInventory = {};
  save(); renderAll(); toast(`Einsatz gespeichert · Ort: ${place}`);
};
