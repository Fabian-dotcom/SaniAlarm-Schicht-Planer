/* SaniAlarm – Screen-Modul: bulk
 * Automatisch aus ui.js ausgelagert; gleicher globaler Scope, Reihenfolge siehe index.html.
 */
/* ---------- Massenbearbeitung: mehrere Tage wählen, leeren oder voll belegen ---------- */
let bulkMode = false, bulkSel = new Set();

function updateBulkBar() {
  const bar = $('#bulkBar');
  if (!bar) return;
  bar.hidden = !bulkMode;
  $('#bulkCount').textContent = `${bulkSel.size} Tag${bulkSel.size === 1 ? '' : 'e'} ausgewählt`;
  $('#bulkFill').disabled = !bulkSel.size;
  $('#bulkClear').disabled = !bulkSel.size;
  $('#bulkModeBtn')?.setAttribute('aria-pressed', bulkMode);
}

function setBulkMode(on) {
  bulkMode = !!on; bulkSel.clear(); swapFirst = null;
  renderCal(); renderDetail(); icons(); updateBulkBar();
}

const swapPending = () => swapFirst != null;

function swapModeStart() {
  if (!bulkMode) setBulkMode(true);
  if (swapPending()) { swapFirst = null; renderCal(); icons(); toast('Tausch abgebrochen'); return; }
  toast('Ersten Tag zum Tauschen anklicken');
  renderCal(); icons();
}

function bulkClearDays(keys) {
  if (window.SaniUndo) window.SaniUndo.pushUndo(`${keys.length} Tag(e) leeren`);
  keys.forEach(k => delete plan[k]);
  save(); renderAll();
  toast(`${keys.length} Tag(e) geleert`);
}

/* Massenbelegung: Bestehende Einträge bleiben unangetastet, es werden nur
   noch offene Tage gefüllt. Nur wenn ein bestehender Eintrag gegen harte
   Regeln verstößt (Sperrtag, Abwesenheit, kein AUSB), wird gewarnt und
   erst nach Bestätigung neu belegt. */
/* Berechnet für jede Auswahl die angrenzenden bestehenden Tage derselben Kalenderwochen
   (inkl. Wochen über Monatsgrenzen), damit der Solver keine Doppel-Dienste erzeugt. */
function bulkContextKeys(keys) {
  const sel = new Set(keys);
  const weeks = new Set(keys.map(k => weekKey(parse(k))));
  const ctx = new Set();
  Object.keys(plan).forEach(k => {
    if (sel.has(k) || !/^\d{4}-\d{2}-\d{2}$/.test(k)) return;
    if (!plan[k]?.team?.length) return;
    if (weeks.has(weekKey(parse(k)))) ctx.add(k);
  });
  return [...ctx];
}

/* Simuliert die Belegung ohne den Plan zu verändern und liefert die Tage + Besetzungen zurück. */
function bulkPreviewFill(fillKeys, contextKeys) {
  const backup = JSON.parse(JSON.stringify(plan));
  fillKeys.forEach(k => delete plan[k]);
  const months = new Set(fillKeys.map(k => k.slice(0, 7)));
  months.forEach(ymKey => {
    const [yy, mm] = ymKey.split('-').map(Number);
    const inMonth = fillKeys.filter(k => k.slice(0, 7) === ymKey);
    solve(yy, mm - 1, { from: inMonth[0], to: inMonth[inMonth.length - 1], replaceExisting: false, contextKeys });
  });
  const result = {};
  fillKeys.forEach(k => { if (plan[k]) result[k] = JSON.parse(JSON.stringify(plan[k])); });
  plan = backup;
  return result;
}

function previewEntryHtml(k, e) {
  const names = (e.team || []).map(id => m(id)?.first || '?').join(' & ') || 'offen';
  const extra = (e.extra || []).filter(id => !(e.team || []).includes(id)).map(id => m(id)?.first || '?');
  const warn = e.status === 'bad' || (e.rules && e.rules.length);
  return `<div class="set-line"><span>${fmtS(parse(k))}<small>${esc(names)}${extra.length ? ` · Springer: ${esc(extra.join(', '))}` : ''}${e.status === 'bad' ? ' · OFFEN' : ''}</small></span><span class="status-pill ${e.status === 'bad' ? 'bad' : e.rules && e.rules.length ? 'warn' : 'ok'}">${esc(e.tag || 'OK')}</span></div>`;
}

function bulkFillDays(keys) {
  if (!keys.length) return;
  const daysChosen = [...keys].sort();
  const empty = daysChosen.filter(k => !plan[k]);
  const existing = daysChosen.filter(k => plan[k]);
  const contextKeys = bulkContextKeys(daysChosen);
  // Bestehende Tage prüfen: Verstöße gegen harte Regeln (Sperrtage, Abwesenheit, AUSB-Pflicht)
  const conflicts = existing.filter(k => {
    const e = evaluate(parse(k));
    return e && (e.status === 'bad' || (!e.manualOverride && (Array.isArray(e.hit) && e.hit.length)));
  });
  const commitFill = (fillKeys, preview) => {
    if (window.SaniUndo) window.SaniUndo.pushUndo(`Vollbelegung (${fillKeys.length} Tage)`);
    const prev = JSON.parse(JSON.stringify(plan));
    Object.entries(preview).forEach(([k, e]) => { plan[k] = JSON.parse(JSON.stringify(e)); });
    fillKeys.forEach(k => { if (!plan[k]) delete plan[k]; });
    save(); renderAll();
    openModal(`<h3 id="mTitle">Tage voll belegt</h3>
      <p class="lead">${Object.keys(preview).length} von ${fillKeys.length} Tagen wurden nach den Regeln belegt. ${conflicts.length && fillKeys.length > empty.length ? `Bestehende Konflikt-Tage wurden neu belegt.` : 'Bestehende Einträge blieben unangetastet.'}</p>
      ${Object.keys(preview).length < fillKeys.length ? `<div class="alert info"><i data-lucide="triangle-alert"></i><span>Nicht belegt (z. B. Sperrtage, kein gültiges Team oder FREI-Tag): ${fillKeys.filter(k => !preview[k]).map(k => fmtS(parse(k))).join(', ')}</span></div>` : ''}
      <p class="muted-s" style="margin:10px 0">Angrenzende bestehende Tage (Wochen-Regel) wurden als Randbedingung beachtet.</p>
      <div class="modal-actions"><button class="btn ghost" id="bulkUndo"><i data-lucide="undo-2"></i>Rückgängig</button><button class="btn primary" data-close>Fertig</button></div>`);
    $('#bulkUndo').onclick = () => { plan = prev; prevPlan = null; save(); renderAll(); closeModal(); toast('Massenbelegung zurückgenommen'); };
  };
  const showPreview = extraKeys => {
    const fillKeys = [...empty, ...extraKeys].sort();
    if (!fillKeys.length) {
      openModal(`<h3 id="mTitle">Nichts zu belegen</h3><p class="lead">Alle ausgewählten Tage sind bereits vollständig eingetragen und regelkonform.</p>
        <div class="modal-actions"><button class="btn primary" data-close>Fertig</button></div>`);
      return;
    }
    // Vorschau: Simulation ohne Planänderung, inkl. angrenzender Randbedingungen
    const preview = bulkPreviewFill(fillKeys, contextKeys);
    const rows = fillKeys.map(k => preview[k]
      ? previewEntryHtml(k, preview[k])
      : `<div class="set-line"><span>${fmtS(parse(k))}<small>bleibt offen – Sperrtage/Verfügbarkeit</small></span><span class="status-pill bad">OFFEN</span></div>`).join('');
    const ctxInfo = contextKeys.length ? `${contextKeys.length} angrenzende(r) bestehende(r) Tag(e) in denselben Wochen wurden als Randbedingung beachtet (keine Doppel-Dienste).` : '';
    openModal(`<h3 id="mTitle">Vorschau: Tage voll belegen</h3>
      <p class="lead">${fillKeys.length} Tag(e) werden belegt. Bestehende, regelkonforme Einträge bleiben unangetastet.</p>
      ${ctxInfo ? `<div class="alert info"><i data-lucide="link"></i><span>${esc(ctxInfo)}</span></div>` : ''}
      <div class="list" style="margin:10px 0">${rows}</div>
      <div class="modal-actions"><button class="btn ghost" data-close>Abbrechen</button><button class="btn primary" id="bulkApply"><i data-lucide="check"></i>Übernehmen</button></div>`);
    $('#bulkApply').onclick = () => { closeModal(); commitFill(fillKeys, preview); };
  };
  if (!conflicts.length) { showPreview([]); return; }
  // Warnung vor Neu-Belegung regelwidriger Tage
  const list = conflicts.map(k => {
    const e = evaluate(parse(k));
    return `<div class="set-line"><span>${fmtS(parse(k))}<small>${esc(e?.note || 'regelwidrig')}</small></span><span class="status-pill bad">Konflikt</span></div>`;
  }).join('');
  openModal(`<h3 id="mTitle">Regelwidrige Tage gefunden</h3>
    <p class="lead">${conflicts.length} von ${existing.length} bereits eingetragenen Tagen verstoßen gegen harte Regeln (Sperrtage, Abwesenheit oder fehlende AUSB-Person). Diese müssen neu belegt werden, sonst bleiben sie konfliktbehaftet.</p>
    <div class="list" style="margin:10px 0">${list}</div>
    <p class="muted-s">Alle regelkonformen Tage bleiben unverändert – es wird nur ergänzt.</p>
    <div class="modal-actions"><button class="btn ghost" data-close>Nur leere Tage füllen</button><button class="btn primary" id="bulkRefill">Konflikte neu belegen</button></div>`);
  $('#bulkRefill').onclick = () => { closeModal(); showPreview(conflicts); };
}


/* ---------- Tauschen: zwei Kalendertage gegeneinander tauschen ---------- */
let swapFirst = null;
function bulkSwapDay(k) {
  if (!swapFirst) {
    swapFirst = k;
    toast(`${fmtS(parse(k))} zum Tauschen gewählt – jetzt Zietag anklicken`);
    renderCal(); icons();
    return;
  }
  const a = swapFirst, b = k;
  swapFirst = null;
  if (a === b) { renderCal(); icons(); return; }
  const ea = plan[a], eb = plan[b];
  if (!ea && !eb) { toast('Beide Tage sind leer – nichts zu tauschen', true); renderCal(); icons(); return; }
  if (ea && !ea.mark && eb && !eb.mark) {
    // Beide automatisch generiert: Besetzungen gegeneinander tauschen
    const prev = JSON.parse(JSON.stringify(plan));
    plan[a] = JSON.parse(JSON.stringify(eb));
    plan[b] = JSON.parse(JSON.stringify(ea));
    // Regelprüfung nach dem Tausch
    const badA = evaluate(parse(a)), badB = evaluate(parse(b));
    const weekCheck = wk => {
      const cnt = new Map();
      Object.entries(plan).forEach(([k, e]) => {
        if (!e?.team?.length || weekKey(parse(k)) !== wk) return;
        e.team.forEach(id => cnt.set(id, (cnt.get(id) || 0) + 1));
      });
      return [...cnt.entries()].filter(([, n]) => n > 1);
    };
    const dupes = [...new Set([weekKey(parse(a)), weekKey(parse(b))])].flatMap(weekCheck);
    const conflictsAfter = [badA, badB].filter(e => e.status === 'bad' || (e.hit && e.hit.length && !e.manualOverride));
    if (!conflictsAfter.length && !dupes.length) {
      save(); renderAll(); toast(`Tage getauscht: ${fmtS(parse(a))} ↔ ${fmtS(parse(b))}`);
      icons(); return;
    }
    plan = prev;
    // Warnung mit Details anzeigen
    const warnRows = [
      ...conflictsAfter.map(e => `<div class="set-line"><span><small>${esc(e.note || 'Konflikt')}</small></span><span class="status-pill bad">Konflikt</span></div>`),
      ...dupes.map(([id]) => `<div class="set-line"><span><small>${esc(m(id)?.first || '?')} hätte danach 2 Dienste in derselben Woche</small></span><span class="status-pill warn">Wochen-Regel</span></div>`),
    ].join('');
    openModal(`<h3 id="mTitle">Tausch verstößt gegen Regeln</h3>
      <p class="lead">Der Tausch von ${fmtS(parse(a))} und ${fmtS(parse(b))} würde gegen Regeln verstoßen:</p>
      <div class="list" style="margin:10px 0">${warnRows}</div>
      <div class="modal-actions"><button class="btn ghost" data-close>Abbrechen</button><button class="btn primary" id="swapAnyway"><i data-lucide="check"></i>Trotzdem tauschen</button></div>`);
    $('#swapAnyway').onclick = () => {
      plan = JSON.parse(JSON.stringify(prev));
      plan[a] = JSON.parse(JSON.stringify(eb));
      plan[b] = JSON.parse(JSON.stringify(ea));
      save(); renderAll(); closeModal();
      toast(`Tage getauscht (mit Regel-Abweichung): ${fmtS(parse(a))} ↔ ${fmtS(parse(b))}`);
    };
    icons(); return;
  }
  // Mind. ein Tag ist manuell fixiert: tauschen nur nach Bestätigung
  openModal(`<h3 id="mTitle">Manuell fixierte Tage tauschen?</h3>
    <p class="lead">Mindestens einer der beiden Tage ist manuell fixiert. Der Tausch übernimmt die Besetzungen, behält die Fixierung bei und überschreibt die jeweiligen Einträge.</p>
    <div class="modal-actions"><button class="btn ghost" data-close>Abbrechen</button><button class="btn primary" id="swapFixed"><i data-lucide="arrow-left-right"></i>Trotzdem tauschen</button></div>`);
  $('#swapFixed').onclick = () => {
    plan[a] = JSON.parse(JSON.stringify(eb || { team: [], extra: [], status: 'ok', tag: 'MAN', note: 'Manuell ergänzt', mark: true }));
    plan[b] = JSON.parse(JSON.stringify(ea || { team: [], extra: [], status: 'ok', tag: 'MAN', note: 'Manuell ergänzt', mark: true }));
    plan[a].mark = !!ea?.mark || !!eb?.mark ? true : plan[a].mark;
    plan[b].mark = !!ea?.mark || !!eb?.mark ? true : plan[b].mark;
    save(); renderAll(); closeModal();
    toast(`Tage getauscht: ${fmtS(parse(a))} ↔ ${fmtS(parse(b))}`);
  };
  icons();
}

function renderMonthCalInner() {
  const y = viewMonth.getFullYear(), mo = viewMonth.getMonth();
  $('#calTitle').textContent = `${MONTHS[mo]} ${y}`;
  const len = new Date(y, mo + 1, 0).getDate();
  let html = '', first = true;
  for (let d = 1; d <= len; d++) {
    const dt = new Date(y, mo, d); if (!isSchool(dt)) continue;
    if (first) { for (let i = 0; i < (dt.getDay() + 6) % 7; i++) html += `<div class="day empty"></div>`; first = false; }
    const info = evaluate(dt), bl = blocksOn(dt), mode = getDayMode(dt);
    // Kalender-Marker: wöchentliche Sperren treffen auch Tage außerhalb 'from/to'
    blocks.forEach(b => {
      if (b.weekly?.enabled && b.weekly.days?.includes(dt.getDay()) && !bl.includes(b)) bl.push(b);
    });
    const c = ['day']; if (dt < TODAY) c.push('past'); if (same(dt, TODAY)) c.push('today'); if (same(dt, selected)) c.push('selected');
    let tag = `<span class="tag" style="visibility:hidden">–</span>`;
    let who = 'kein Plan';
    if (mode.key === 'free') {
      tag = `<span class="tag off">FREI</span>`;
      who = 'Wandertag / Frei';
    } else if (info) {
      tag = `<span class="tag ${info.status}">${esc(info.tag || mode.tag || 'OK')}</span>`;
      who = info.team.length ? info.team.map(id => m(id)?.first || '?').join(' & ') : (mode.key === 'event' ? 'Großevent' : 'offen');
    }
    const label = `${d}. ${MONTHS[mo]}, ${mode.label}, ${info ? info.note : 'noch kein Plan'}${bl.length ? `, ${bl.length} Sperrtag(e)` : ''}`;
    html += `<button class="${c.join(' ')}" data-d="${d}" aria-label="${esc(label)}" aria-pressed="${same(dt, selected)}">
      <span class="top"><span class="num">${d}${bl.length ? '<i class="bdot"></i>' : ''}</span>${tag}</span><span class="who">${esc(who)}</span></button>`;
  }
  $('#days').innerHTML = html;
  $$('#days .day[data-d]').forEach(b => b.onclick = () => {
    if (bulkMode) {
      const k = `${y}-${pad(mo + 1)}-${pad(+b.dataset.d)}`;
      if (swapPending()) { bulkSwapDay(k); return; }
      if (bulkSel.has(k)) bulkSel.delete(k); else bulkSel.add(k);
      b.classList.toggle('bulk-selected', bulkSel.has(k));
      b.setAttribute('aria-pressed', bulkSel.has(k));
      updateBulkBar();
      return;
    }
    selected = new Date(y, mo, +b.dataset.d); renderCal(); renderDetail(); icons();
  });
  if (bulkMode) {
    $$('#days .day[data-d]').forEach(b => {
      const k = `${y}-${pad(mo + 1)}-${pad(+b.dataset.d)}`;
      if (bulkSel.has(k)) { b.classList.add('bulk-selected'); b.setAttribute('aria-pressed', 'true'); }
      if (swapFirst === k) b.classList.add('swap-first');
    });
  }
  const hasPlan = monthDays(y, mo).some(d => plan[iso(d)]), btn = $('#generate');
  if (!btn.disabled) btn.innerHTML = `<i data-lucide="${hasPlan ? 'refresh-cw' : 'sparkles'}"></i><span>${hasPlan ? 'Plan neu generieren' : `Plan für ${MONTHS[mo]} generieren`}</span>`;
}

function blockRow(b) {
  const n = affected(b.scope).length, t = BTYPES[b.type] || BTYPES.Verhindert;
  return `<div class="blk"><span class="ico"><i data-lucide="${t.icon}"></i></span><div class="t">${esc(b.type)} · ${esc(b.title)}<small>${esc(scopeLabel(b.scope))} · ${n} Sanis · ${rangeLabel(b)}</small></div>
    <button class="icon-btn del" data-del-block="${b.id}" aria-label="Sperrtag ${esc(b.title)} löschen"><i data-lucide="trash-2"></i></button></div>`;
}

function rankDayCandidates(d, info) {
  const assigned = new Set(info?.team || []), blocked = blockedMap(d);
  const teamId = info?.teamId ?? null;
  const hasAusb = [...assigned].some(id => m(id)?.ausb);
  const counts = planCounts(d.getFullYear(), d.getMonth());
  // Wochen-Regel: Wer in derselben Kalenderwoche schon Dienst hat, ist für diesen Tag raus
  const wk = weekKey(d);
  const weekLoad = new Map();
  Object.entries(plan).forEach(([k, e]) => {
    if (!e || !Array.isArray(e.team) || !e.team.length) return;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(k)) return;
    if (weekKey(parse(k)) !== wk) return;
    e.team.forEach(id => weekLoad.set(id, (weekLoad.get(id) || 0) + 1));
  });
  // Fair-Share: Wer diesen Monat bereits so viele Dienste wie der Schnitt hergibt, wird nicht mehr vorgeschlagen
  const loads = [...counts.values()];
  const totalDuties = loads.reduce((a, b) => a + b, 0);
  const eligible = Math.max(1, members.filter(x => x.available).length);
  const fairShare = Math.max(1, Math.ceil(totalDuties / eligible));
  const build = x => {
    const prefMatch = x.quali === 'ausbildung' && x.ausbilderTeamsSpecified && teamId != null && x.ausbilderTeams.includes(teamId);
    const incompatible = x.quali === 'ausbildung' && x.ausbilderTeamsSpecified && teamId != null && !x.ausbilderTeams.includes(teamId);
    const wouldHaveAusb = hasAusb || x.ausb;
    const teamLoad = counts.get(x.id) || 0;
    const weekHit = weekLoad.get(x.id) || 0;
    // Issue #178: Gesperrte Personen bleiben waehlbar (manueller Nachtrag uebersteuert die Sperre),
    // bekommen aber eine sichtbare Warnung und landen weiter hinten in der Liste.
    const isBlocked = blocked.has(x.id);
    const score = (wouldHaveAusb ? 1000 : -1000) + (prefMatch ? 250 : 0) - (incompatible ? 500 : 0) - x.total * 12 - teamLoad * 30 - weekHit * 400 + (x.springer ? 5 : 0) - (isBlocked ? 2000 : 0);
    const reasons = [x.ausb ? 'AUSB' : x.quali === 'ausbildung' ? (prefMatch ? 'Azubi · Wunschteam' : 'Azubi') : 'Helfer', `${x.total} Dienste`];
    if (isBlocked) reasons.push('an dem Tag eigentlich verhindert (Eintrag übersteuert die Sperre)');
    if (incompatible) reasons.push('Wunschteam passt nicht');
    if (!wouldHaveAusb) reasons.push('AUSB im Team fehlt');
    if (weekHit) reasons.push('diese Woche schon dran');
    if (teamLoad >= fairShare) reasons.push('Monats-Kontingent erreicht');
    return { x, score, reasons };
  };
  // Issue #178: Gesperrte Personen werden nicht mehr hart ausgefiltert – sie sind
  // waehlbar (mit Warnung), stehen aber ganz hinten.
  const pool = members.filter(x => x.available && !assigned.has(x.id));
  const strict = pool.filter(x => !blocked.has(x.id) && !weekLoad.get(x.id) && (counts.get(x.id) || 0) < fairShare);
  // Fallback: Wenn die harten Filter niemanden übrig lassen, wieder alle anzeigen (mit Begründung)
  return (strict.length ? strict : pool).map(build)
    .sort((a, b) => b.score - a.score || fullName(a.x).localeCompare(fullName(b.x), 'de'));
}

function renderDetail() {
  const d = selected, el = $('#dayDetail');
  if (d.getMonth() !== viewMonth.getMonth() || d.getFullYear() !== viewMonth.getFullYear() || !isSchool(d)) {
    el.innerHTML = `<div class="note"><i data-lucide="info"></i>Wähle einen Schultag im Kalender, um Besetzung und Sperrtage zu sehen.</div>`; icons(); return;
  }
  const info = evaluate(d), bl = blocksOn(d), curMode = getDayMode(d);
  let html = '';

  const modeOptions = Object.values(DAY_MODES).map(dm => `<option value="${dm.key}" ${dm.key === curMode.key ? 'selected' : ''}>${dm.label}</option>`).join('');

  html += `<div class="hd"><div><h2>${fmt(d)}</h2><p class="muted-s" style="margin-top:2px"><i data-lucide="clock-3" style="width:13px;height:13px;vertical-align:-2px"></i> ${curMode.shiftWindow}</p></div>
    <select class="inp small" id="dayModeSel" style="max-width:170px" aria-label="Tages-Modus">${modeOptions}</select></div>`;

  if (curMode.key === 'free') {
    html += `<div class="alert info"><i data-lucide="sun"></i><span>Wandertag / Schulfrei – Kein regulärer Schulsanitätsdienst eingeteilt. Fairness-Zähler bleiben neutral.</span></div>`;
  } else if (!info) {
    html += `<div class="note"><i data-lucide="info"></i>Für diesen Tag gibt es noch keinen Plan.</div>`;
  } else {
    const icon = { ok: 'circle-check', warn: 'circle-alert', bad: 'octagon-alert' }[info.status];
    const color = { ok: '#1E8E3E', warn: '#B08000', bad: 'var(--red)' }[info.status];
    const editable = !!(info && plan[iso(d)]);
    html += `
      <div class="note"><i data-lucide="${icon}" style="color:${color}"></i><span>${esc(info.note)}</span></div>
      <div class="team">${info.team.length ? info.team.map(id => m(id) ? `<span class="chip-person ${info.hit.includes(id) && !info.manualOverride ? 'hit' : ''}">${av(m(id))}${esc(short(m(id)))}${info.extra?.includes(id) ? ' <span class="badge spr">SPR</span>' : ''}${m(id).ausb ? ' <span class="badge">AUSB</span>' : ''}${isSickOn(id, d) ? ' <span class="badge warn">KRANK</span>' : ''}${!personAvailableInSlot(id, d) ? ' <span class="badge warn" title="Stundenplan: im Dienst-Slot frei oder Sport – nicht alarmierbar">STP</span>' : ''}${info.manualOverride && info.overrideIds?.includes(id) ? ' <span class="badge warn" title="Manueller Nachtrag übersteuert die persönliche Sperre">MAN</span>' : ''}${editable ? `<button class="icon-btn del chip-rm" data-rm-person="${id}" title="${esc(fullName(m(id)))} aus diesem Dienst entfernen" aria-label="${esc(fullName(m(id)))} aus diesem Dienst entfernen"><i data-lucide="x"></i></button>` : ''}</span>` : '').join('') : '<span class="muted-s">Noch niemand eingeteilt</span>'}</div>`;
  }
  if (curMode.key !== 'free') {
    const candidates = rankDayCandidates(d, info);
    const assignedCount = info?.team.length || 0;
    const maxShift = Math.max(settings.maxShift || settings.perShift, settings.perShift);
    html += `<details class="day-candidates"><summary><i data-lucide="user-search"></i> Geeignete Personen anzeigen <small>${candidates.length}</small></summary>
      <p class="muted-s">${assignedCount ? 'Zusätzliche oder austauschbare Personen, sortiert nach Eignung: AUSB-Absicherung, Teampräferenz und bisherige Dienste.' : 'Für diesen Tag verfügbare Personen, sortiert nach Eignung und bisheriger Dienstzahl.'}</p>
      <div class="list">${candidates.map(({ x, reasons }, i) => `<div class="prow"><span class="rank">${i + 1}</span>${av(x)}<div class="t"><span>${esc(fullName(x))}</span><small>${esc(reasons.join(' · '))}</small></div><button class="icon-btn" data-add-person="${x.id}" title="${esc(fullName(x))} für diesen Tag einplanen" aria-label="${esc(fullName(x))} für diesen Tag einplanen"><i data-lucide="user-plus"></i></button></div>`).join('') || '<p class="muted">Keine geeigneten Personen verfügbar.</p>'}</div>
      ${assignedCount ? `<small class="muted-s">${assignedCount >= maxShift ? 'Die Schicht ist bereits voll; die Liste zeigt mögliche Ersatz- bzw. Austauschpersonen.' : `Noch ${maxShift - assignedCount} Platz/Plätze bis zur maximalen Schichtgröße.`}</small>` : ''}
    </details>`;
  }
  if (info && plan[iso(d)]) html += `<div class="form-row" style="margin-top:10px"><button class="btn danger wide" data-del-day="${iso(d)}"><i data-lucide="trash-2"></i>Tag aus dem Kalender entfernen</button></div>`;
  // Krankmeldung direkt aus der Tagesansicht (Alternative zum Weg-Löschen aus dem Plan)
  if (curMode.key !== 'free') {
    const sickToday = info?.team.filter(id => isSickOn(id, d)) || [];
    html += `<div class="form-row" style="margin-top:10px">
      <button class="btn ghost wide" data-sick-day="${iso(d)}"><i data-lucide="thermometer"></i>Person krank melden</button>
      ${sickToday.length ? `<button class="btn ghost wide" data-unsick-day="${iso(d)}"><i data-lucide="rotate-ccw"></i>Krankmeldung aufheben (${sickToday.map(id => esc(short(m(id)))).join(', ')})</button>` : ''}
    </div>`;
  }
  if (bl.length) html += `<div class="sub-h" style="margin-top:14px">Sperrtage &amp; Stundenblöcke <small>${bl.length}</small></div>${bl.map(blockRow).join('')}`;
  // Issue #103: Klausurenkalender – anstehende Klassen-/Stufenarbeiten in den nächsten 14 Tagen
  if (curMode.key !== 'free') {
    const in14 = iso(addDays(d, 14));
    const exams = blocks.filter(b => b.type === 'Klausur' && b.to >= iso(d) && b.from <= in14)
      .sort((a, b) => a.from < b.from ? -1 : 1);
    if (exams.length) {
      html += `<details class="day-candidates" style="margin-top:12px"><summary><i data-lucide="graduation-cap"></i> Klausuren in den nächsten 14 Tagen <small>${exams.length}</small></summary>
        <div class="list">${exams.map(b => `<div class="prow"><span class="rank">!</span><div class="t"><span>${esc(b.title || 'Klausur')}</span><small>${fmtS(parse(b.from))} · ${esc(scopeLabel(b.scope))}${blockedMap(d).size ? '' : ''}</small></div></div>`).join('')}</div>
        <p class="muted-s">Personen mit Klausur sind an diesen Tagen gesperrt und bekommen weniger Belastungs-Priorität in den Folgetagen (Exam-Pressure).</p></details>`;
    }
  }
  if (info && !info.mark) html += `<div class="form-row" style="margin-top:12px"><button class="btn ghost wide" id="lockCurrentDay"><i data-lucide="lock"></i>Tag manuell fixieren</button></div>`;
  html += `<div class="form-row" style="margin-top:12px"><button class="btn ghost wide" data-new-block="${iso(d)}"><i data-lucide="calendar-x"></i>Sperre für diesen Tag</button></div>`;
  el.innerHTML = html;
  $('#dayModeSel').onchange = e => {
    setDayMode(d, e.target.value);
    renderAll();
    toast(`Tages-Modus auf „${DAY_MODES[e.target.value]?.label}“ gesetzt`);
  };
  const lockDay = $('#lockCurrentDay');
  if (lockDay) lockDay.onclick = () => { if (plan[iso(d)]) { plan[iso(d)].mark = true; save(); renderAll(); toast('Tag ist jetzt manuell fixiert'); } };
  icons();
}

function renderBlockList() {
  const list = blocks.filter(b => b.to >= iso(TODAY)).sort((a, b) => a.from < b.from ? -1 : 1).slice(0, 8);
  // Issue #102: Ferien-/Feiertagszeiträume unter den Sperrtagen pflegen
  const hols = [...(holidays || [])].filter(h => (h.to || h.from) >= iso(TODAY)).sort((a, b) => a.from < b.from ? -1 : 1);
  const holHtml = `<div class="sub-h" style="margin-top:12px">Ferien &amp; Feiertage <small>${hols.length}</small></div>
    ${hols.map(h => `<div class="block-row"><div class="t"><span>${esc(h.title || 'Ferien')}</span><small>${fmtS(parse(h.from))}${h.to && h.to !== h.from ? ' – ' + fmtS(parse(h.to)) : ''} · automatisch dienstfrei</small></div>
      <button class="icon-btn del" data-del-holiday="${h.id}" aria-label="${esc(h.title || 'Ferien')} löschen"><i data-lucide="trash-2"></i></button></div>`).join('') || '<p class="muted">Keine Ferien eingetragen – Schultage gelten nach Kalender.</p>'}
    <button class="btn ghost wide" id="addHoliday" style="margin-top:8px"><i data-lucide="palmtree"></i>Ferien/Feiertag eintragen</button>`;
  $('#blockList').innerHTML = list.map(blockRow).join('') + holHtml || '<p class="muted">Keine anstehenden Sperrtage.</p>';
  $('#addHoliday').onclick = openHolidayModal;
  $$('[data-del-holiday]').forEach(b => b.onclick = () => {
    holidays = holidays.filter(h => h.id !== +b.dataset.delHoliday);
    save(); renderAll(); toast('Ferien-Zeitraum gelöscht');
  });
  // Issue #104: Verwaltungs-/Veranstaltungsübersicht (Tage mit Modus event/short/free)
  const events = Object.entries(dayModes).filter(([, v]) => v !== 'normal').sort((a, b) => a[0] < b[0] ? -1 : 1).slice(0, 6);
  if (events.length) {
    const evHtml = `<div class="sub-h" style="margin-top:12px">Veranstaltungen &amp; Sonder-Tage <small>${events.length}</small></div>
      ${events.map(([k, v]) => `<div class="block-row"><div class="t"><span>${fmtS(parse(k))}</span><small>${DAY_MODES[v]?.label || v}</small></div>
        <button class="icon-btn del" data-del-daymode="${k}" aria-label="Sonder-Tag ${fmtS(parse(k))} zurücksetzen"><i data-lucide="rotate-ccw"></i></button></div>`).join('')}`;
    const host2 = $('#blockList');
    if (host2) host2.insertAdjacentHTML('beforeend', evHtml);
    $$('[data-del-daymode]').forEach(b => b.onclick = () => { setDayMode(parse(b.dataset.delDaymode), 'normal'); save(); renderAll(); toast('Sonder-Tag zurückgesetzt'); });
  }
}

/* ---------- Issue #102: Ferien-/Feiertags-Zeitraum anlegen ---------- */
function openHolidayModal() {
  const draft = { title: '', from: iso(TODAY), to: iso(TODAY) };
  openModal(`<h3 id="mTitle"><i data-lucide="palmtree" style="vertical-align:-3px"></i> Ferien / Feiertag eintragen</h3>
    <p class="lead">Alle Schultage im Zeitraum werden automatisch als „Schulfrei" behandelt: kein regulärer Dienst, Fairness-Zähler bleiben neutral, der Solver plant diese Tage nicht.</p>
    <label><span class="form-label">Bezeichnung</span><input class="inp" id="hTitle" placeholder="z. B. Weihnachtsferien, Ostermontag" autocomplete="off"></label>
    <div class="form-row" style="margin-top:10px">
      <label>Von<input class="inp" type="date" id="hFrom" value="${draft.from}"></label>
      <label>Bis<input class="inp" type="date" id="hTo" value="${draft.to}"></label>
    </div>
    <p class="muted-s" style="margin-top:8px">Einzeltag (z. B. Feiertag) einfach Von = Bis setzen.</p>
    <div class="modal-actions"><button class="btn ghost" data-close>Abbrechen</button><button class="btn primary" id="hSave"><i data-lucide="check"></i>Eintragen</button></div>`);
  $('#hFrom').onchange = () => { if ($('#hTo').value < $('#hFrom').value) $('#hTo').value = $('#hFrom').value; };
  $('#hTo').onchange = () => { if ($('#hTo').value < $('#hFrom').value) $('#hFrom').value = $('#hTo').value; };
  $('#hSave').onclick = () => {
    const title = ($('#hTitle').value || '').trim() || 'Ferien';
    const from = $('#hFrom').value, to = $('#hTo').value || from;
    if (!from || !to || from > to) { toast('Bitte einen gültigen Zeitraum wählen', true); return; }
    holidays = [...(holidays || []), { id: Date.now(), title, from, to }];
    save(); renderAll(); closeModal();
    toast(`${title} eingetragen – Tage sind jetzt dienstfrei`);
  };
}
function renderLoad() {
  const y = viewMonth.getFullYear(), mo = viewMonth.getMonth();
  $('#loadTitle').textContent = `Geplante Dienste · ${MON3[mo]}`;
  const rows = [...planCounts(y, mo)].filter(([, c]) => c > 0).sort((a, b) => b[1] - a[1]), max = Math.max(1, ...rows.map(r => r[1]));
  $('#loadBars').innerHTML = rows.length ? rows.map(([id, c]) => { const x = m(id);
    return `<div class="bar-row"><div class="top-line"><span class="n">${av(x)}${esc(fullName(x))}</span><span class="idx"><b>${c}</b></span></div>
      <div class="track"><div class="fill" style="width:${c / max * 100}%;background:${c === max && max > 2 ? 'var(--orange)' : 'var(--purple)'}"></div></div></div>`; }).join('')
    : '<p class="muted">Noch kein Plan für diesen Monat.</p>';
}

/* ---------- Issue #186: Wochenansicht mit Stundenraster ---------- */
let weekView = false;
function renderCal() {
  if (weekView) { renderWeekGrid(); return; }
  renderMonthCal();
}
function renderMonthCal() {
  $('#weekGrid').hidden = true; $('#days').hidden = false;
  const wd = document.querySelector('.weekdays'); if (wd) wd.hidden = false;
  renderMonthCalInner();
}
function renderWeekGrid() {
  $('#days').hidden = true;
  const wdEl = document.querySelector('.weekdays'); if (wdEl) wdEl.hidden = true;
  const el = $('#weekGrid'); el.hidden = false;
  // Montag der Woche von selected ableiten
  const monday = new Date(selected);
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  const hours = (settings.schoolDay && settings.schoolDay.length ? settings.schoolDay : [{ h: 1 }, { h: 2 }, { h: 3 }, { h: 4 }, { h: 5 }, { h: 6 }, { h: 7 }]).map(h => ({ ...h }));
  const shiftHour = settings.shiftHour || 3;
  const daysIdx = [1, 2, 3, 4, 5];
  const daysOfWeek = daysIdx.map(dd => new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + (dd - 1)));
  // Pro Tag/Stunde: Wer ist im Dienst-Slot eingeteilt? + Sport-Dominanz fürs Dimmen
  const cellPeople = {};
  daysOfWeek.forEach(d => {
    const k = iso(d);
    const entry = plan[k];
    hours.forEach(({ h }) => {
      const people = (entry?.team || []).filter(id => {
        if (!m(id)) return false;
        const slot = timetableSlot(id, d, h);
        return slot !== 'frei' && slot !== 'sport'; // sichtbar = nicht ausgefiltert
      });
      const sportCount = (entry?.team || []).filter(id => m(id) && timetableSlot(id, d, h) === 'sport').length;
      cellPeople[`${k}:${h}`] = { people, sportCount, entry };
    });
  });
  const timeOf = hh => {
    const s = settings.schoolDay?.find(x => x.h === hh);
    return s ? `${s.von}–${s.bis}` : '';
  };
  const head = `<tr><th class="wh">Stunde</th>${daysOfWeek.map((d, i) => `<th>${WD_KEYS[i + 1]} ${d.getDate()}.${d.getMonth() + 1}.</th>`).join('')}</tr>`;
  const rows = hours.map(({ h }) => {
    const t = timeOf(h);
    const cells = daysOfWeek.map(d => {
      const k = iso(d);
      const mode = getDayMode(d);
      const info = cellPeople[`${k}:${h}`];
      if (mode.key === 'free') return `<td class="wg-dim" title="Schulfrei"></td>`;
      const chips = info.people.map(id => {
        const p = m(id);
        const isExtra = info.entry?.extra?.includes(id);
        return `<span class="wg-chip ${isExtra ? 'spr' : ''}">${esc(short(p))}${p.ausb ? '*' : ''}</span>`;
      }).join('');
      const dim = info.sportCount > 0 && info.people.length === 0 ? 'wg-dim' : '';
      const sportNote = info.sportCount ? `<small class="muted-s">${info.sportCount}× Sport</small>` : '';
      const isShiftHour = h === shiftHour;
      return `<td class="wg-cell ${dim}" data-wgday="${k}" title="${isShiftHour ? 'Regulärer Dienst-Slot · ' : ''}Klick: Tages-Detail öffnen">${chips}${sportNote}${!chips && !sportNote && isShiftHour ? '<small class="muted-s">Dienst-Slot</small>' : ''}</td>`;
    }).join('');
    return `<tr><td class="wh">${h}.<br><small>${t}</small></td>${cells}</tr>`;
  }).join('');
  el.innerHTML = `<table><thead>${head}</thead><tbody>${rows}</tbody></table>
    <p class="muted-s" style="margin-top:6px">Legende: Chips = eingeteilt in dieser Stunde (graue Umrandung = Springer/Ergänzung, * = AUSB). Gestauchte Zellen = Sport/Frei dominieren. Klick auf eine Zelle öffnet das Tages-Detail.</p>`;
  $$('#weekGrid [data-wgday]').forEach(td => td.onclick = () => { selected = parse(td.dataset.wgday); renderDashboard(); });
  icons();
}
$('#viewToggle')?.addEventListener('click', () => {
  weekView = !weekView;
  $('#viewToggle').setAttribute('aria-pressed', weekView);
  $('#viewToggle').innerHTML = weekView ? '<i data-lucide="calendar-days"></i>Monat' : '<i data-lucide="calendar-range"></i>Woche';
  renderDashboard(); icons();
});
// Issue #186: Wochenansicht-Status auch nach Tab-Rückkehr erhalten
window.saniWeekView = () => weekView;
function renderDashboard() { syncGenerateRange(); renderHeader(); renderStats(); renderNext(); renderCal(); renderDetail(); renderBlockList(); renderLoad(); renderAgDayCard(); if (typeof renderOnboarding === 'function') renderOnboarding(); icons(); }

function syncGenerateRange() {
  const from = $('#generateFrom'), to = $('#generateTo');
  if (!from || !to) return;
  const monthKey = `${viewMonth.getFullYear()}-${viewMonth.getMonth()}`;
  const first = new Date(viewMonth.getFullYear(), viewMonth.getMonth(), 1);
  const last = new Date(viewMonth.getFullYear(), viewMonth.getMonth() + 1, 0);
  if (from.dataset.month !== monthKey) {
    from.value = iso(first < TODAY ? TODAY : first);
    to.value = iso(last);
    from.dataset.month = to.dataset.month = monthKey;
  } else if (!from.value || !to.value) {
    from.value = iso(first < TODAY ? TODAY : first);
    to.value = iso(last);
  }
}

$('#bulkModeBtn')?.addEventListener('click', () => setBulkMode(!bulkMode));
$('#bulkCancel')?.addEventListener('click', () => setBulkMode(false));
$('#bulkSelectAll')?.addEventListener('click', () => {
  monthDays(viewMonth.getFullYear(), viewMonth.getMonth()).forEach(d => { if (d >= TODAY) bulkSel.add(iso(d)); });
  renderCal(); updateBulkBar(); icons();
});
$('#bulkClear')?.addEventListener('click', () => {
  if (!bulkSel.size) { toast('Keine Tage ausgewählt', true); return; }
  const keys = [...bulkSel];
  confirmBox(`${keys.length} Tag(e) leeren?`, 'Alle eingetragenen Personen werden aus den gewählten Tagen entfernt. Die Tage sind danach offen.', 'Tage leeren', () => { bulkClearDays(keys); setBulkMode(false); });
});
$('#bulkSwap')?.addEventListener('click', swapModeStart);
$('#bulkFill')?.addEventListener('click', () => {
  if (!bulkSel.size) { toast('Keine Tage ausgewählt', true); return; }
  bulkFillDays([...bulkSel]); setBulkMode(false);
});

$('#prevM').onclick = () => { viewMonth = new Date(viewMonth.getFullYear(), viewMonth.getMonth() - 1, 1); renderDashboard(); };
$('#nextM').onclick = () => { viewMonth = new Date(viewMonth.getFullYear(), viewMonth.getMonth() + 1, 1); renderDashboard(); };
$('#todayBtn').onclick = () => { viewMonth = new Date(TODAY.getFullYear(), TODAY.getMonth(), 1); selected = new Date(TODAY); renderDashboard(); };
$('#generateFrom').onchange = () => { const to = $('#generateTo'); if (to.value && $('#generateFrom').value > to.value) to.value = $('#generateFrom').value; };
$('#generateTo').onchange = () => { const from = $('#generateFrom'); if (from.value && $('#generateTo').value < from.value) from.value = $('#generateTo').value; };
$('#generateMode').onchange = () => {
  const v = $('#generateMode').value;
  $('#generateModeHint').textContent = v === 'replaceAll'
    ? 'Alle Tage im Zeitraum werden neu geplant – auch manuell fixierte und händisch nachgetragene.'
  : v === 'repair'
    ? 'Reparaturmodus: Nur offene und konfliktbehaftete Tage im Zeitraum werden neu besetzt – alles andere bleibt exakt bestehen.'
    : v === 'replace'
      ? 'Vorhandene automatische Einträge im Zeitraum werden neu optimiert. Manuell fixierte Tage bleiben erhalten.'
      : 'Nur noch unbelegte Schultage im Zeitraum werden geplant.';
};
// Late-bound (Bugfix: openExport ist in export.js definiert, das nach bulk.js gelaedt wird)
// Mobile Entzerrung (#188): Overflow-Menue fuer sekundaere Dashboard-Aktionen
$('#moreBtn')?.addEventListener('click', () => {
  const m = $('#moreMenu');
  const open = m.hidden;
  m.hidden = !open;
  $('#moreBtn').setAttribute('aria-expanded', open);
});
document.addEventListener('click', e => {
  const menu = $('#moreMenu');
  if (!menu || menu.hidden) return;
  if (!e.target.closest('#moreMenu') && !e.target.closest('#moreBtn')) { menu.hidden = true; $('#moreBtn').setAttribute('aria-expanded', 'false'); }
});
$('#blockBtn').onclick = () => { $('#moreMenu').hidden = true; openBlockModal({ date: isSchool(selected) ? iso(selected) : undefined }); };
$('#exportBtn').onclick = () => { $('#moreMenu').hidden = true; window.openExport(); };


/* ---------- Planungsvorschau (#70): Prognose vor der Generierung ---------- */
function openForecast() {
  const y = viewMonth.getFullYear(), mo = viewMonth.getMonth();
  syncGenerateRange();
  const from = $('#generateFrom').value, to = $('#generateTo').value;
  if (!from || !to || from > to) { toast('Bitte einen gültigen Zeitraum von/bis wählen', true); return; }
  const openDays = [];
  for (let d = parse(from); iso(d) <= to; d = addDays(d, 1)) if (isSchool(d) && d >= TODAY && !plan[iso(d)]) openDays.push(d);
  // Prognose: aktuelle Last + erwartete neue Dienste (gleichmäßig über Offene Tage × perShift)
  const base = {};
  const counts = planCounts(y, mo);
  members.forEach(x => base[x.id] = counts.get(x.id) || 0);
  const slots = openDays.length * (settings.perShift || 2);
  const eligible = members.filter(x => x.available);
  const avg = slots / Math.max(1, eligible.length);
  const forecast = eligible.map(x => ({ x, now: base[x.id], then: base[x.id] + avg }))
    .sort((a, b) => a.then - b.then);
  const deltas = forecast.map(f => f.then);
  const spread = deltas.length ? Math.max(...deltas) - Math.min(...deltas) : 0;
  const fairScore = Math.max(0, Math.round(100 - spread * 12));
  openModal(`<h3 id="mTitle"><i data-lucide="telescope" style="vertical-align:-3px"></i> Planungsvorschau</h3>
    <p class="lead">Prognose für ${from} bis ${to}: ${openDays.length} offene Schultage × ${settings.perShift} Plätze = ${slots} zu vergebende Dienste, verteilt auf ${eligible.length} verfügbare Personen.</p>
    <div class="result-grid">
      ${statCard('calendar-plus', 'var(--lav)', 'Offene Tage', openDays.length)}
      ${statCard('users', 'var(--purple)', 'Plätze', slots)}
      ${statCard('scale', fairScore >= 70 ? 'var(--green)' : 'var(--orange)', 'Fairness-Prognose', fairScore + '%')}
    </div>
    ${fairScore < 70 ? `<div class="alert info"><i data-lucide="info"></i><span>Die prognostizierte Verteilung ist unausgeglichen (Spreizung ${Math.round(spread * 10) / 10} Dienste). Der Solver gleicht beim Generieren aus – Personen mit wenig Last werden bevorzugt.</span></div>` : ''}
    <div class="list" style="max-height:300px;overflow:auto">${forecast.slice(0, 20).map(({ x, now, then }) => `
      <div class="prow"><span class="rank">+</span>${av(x)}<div class="t"><span>${esc(fullName(x))}${x.ausb ? ' <span class="badge">AUSB</span>' : ''}</span><small>bisher ${now} · prognostiziert ≈ ${Math.round(then * 10) / 10} Dienste diesen Monat</small></div></div>`).join('') || '<p class="muted">Keine verfügbaren Personen.</p>'}</div>
    <p class="muted-s">Die Prognose verteilt die Plätze gleichmäßig als Näherung. Der echte Solver berücksichtigt zusätzlich Sperrtage, AUSB-Pflicht, Wochen-/Fr-Mo-Regeln und Trainee-Mentoring.</p>
    <div class="modal-actions"><button class="btn ghost" data-close>Schließen</button><button class="btn primary" id="fcGenerate">Weiter zu „Plan generieren“</button></div>`);
  $('#fcGenerate').onclick = () => { closeModal(); $('#generate').click(); };
}
$('#forecastBtn').onclick = openForecast;
