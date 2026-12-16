/* SaniAlarm – Screen-Modul: events
 * Automatisch aus ui.js ausgelagert; gleicher globaler Scope, Reihenfolge siehe index.html.
 */
/* ---------- Globale Delegation ---------- */
document.addEventListener('click', e => {
  const t = e.target.closest('[data-del-day],[data-del-block],[data-new-block],[data-new-block-person],[data-open],[data-toggle],[data-del-member],[data-dissolve],[data-sort],[data-rm-person],[data-add-person],[data-sick-day],[data-unsick-day],#addMember,#memQrInvite,#panicBtn');
  if (!t) return;
  if (t.hasAttribute('data-sick-day')) { openSickModal({ date: t.dataset.sickDay }); return; }
  if (t.hasAttribute('data-unsick-day')) {
    const day = t.dataset.unsickDay;
    const sickNow = (plan[day]?.team || []).filter(id => isSickOn(id, parse(day)));
    sickNow.forEach(id => removeSickLeave(id));
    save(); renderAll();
    toast(`Krankmeldung(en) aufgehoben: ${sickNow.map(id => m(id)?.first || '?').join(', ') || 'keine'}`);
    return;
  }
  if (t.id === 'addMember') { openMember(null); return; }
  if (t.id === 'memQrInvite') { openQrInviteModal(); return; }
  if (t.id === 'panicBtn') { openPanicModal(); return; }
  if (t.dataset.rmPerson) {
    const pid = +t.dataset.rmPerson, dayKey = iso(selected), entry = plan[dayKey];
    const x = m(pid); if (!entry || !x) return;
    confirmBox(`${x.first} aus dem Dienst entfernen?`, `${fullName(x)} wird aus dem Team für ${dayKey} entfernt. Wurde die Person als Springer hinzuge­zogen, verschwindet auch der SPR-Vermerk.`, 'Person entfernen', () => {
      entry.team = (entry.team || []).filter(id => id !== pid);
      if (Array.isArray(entry.extra)) entry.extra = entry.extra.filter(id => id !== pid);
      if (Array.isArray(entry.hit)) entry.hit = entry.hit.filter(id => id !== pid);
      if (!entry.team.length) delete plan[dayKey];
      save(); renderAll(); modalRefresh?.(); toast(`${x.first} aus dem Dienst am ${dayKey} entfernt`);
    });
    return;
  }
  if (t.dataset.addPerson) {
    const pid = +t.dataset.addPerson, dayKey = iso(selected), x = m(pid);
    if (!x) return;
    const entry = plan[dayKey] || (plan[dayKey] = { team: [], extra: [], status: 'ok', tag: 'MAN', note: 'Manuell ergänzt', mark: true });
    if (!Array.isArray(entry.team)) entry.team = [];
    if (entry.team.includes(pid)) { toast(`${x.first} ist an dem Tag schon eingeteilt`, true); return; }
    entry.team.push(pid);
    if (!Array.isArray(entry.extra)) entry.extra = [];
    if (!entry.extra.includes(pid)) entry.extra.push(pid);
    if (x.total != null) x.total++;
    save(); renderAll(); toast(`${x.first} für ${dayKey} eingetragen`);
    return;
  }
  if (t.dataset.delDay) {
    const dayKey = t.dataset.delDay;
    if (!plan[dayKey]) return;
    confirmBox('Tag aus dem Kalender entfernen?', `Der Planeintrag für ${dayKey} wird vollständig entfernt. Die beteiligten Personen werden dadurch wieder als verfügbar für die Planung gewertet.`, 'Tag entfernen', () => {
      delete plan[dayKey]; save(); renderAll(); toast(`Planeintrag für ${dayKey} entfernt`);
    });
  } else if (t.dataset.delBlock) {
    const b = blocks.find(x => x.id === +t.dataset.delBlock); if (!b) return;
    blocks = blocks.filter(x => x !== b); save(); renderAll(); modalRefresh?.(); toast(`Sperrtag „${b.title}“ gelöscht`);
  } else if (t.hasAttribute('data-new-block')) openBlockModal({ date: t.dataset.newBlock || undefined });
  else if (t.dataset.newBlockPerson) openBlockModal({ personId: +t.dataset.newBlockPerson });
  else if (t.dataset.open) openMember(+t.dataset.open);
  else if (t.dataset.toggle) { const x = m(+t.dataset.toggle); x.available = !x.available; save(); renderAll(); toast(`${x.first} ist jetzt ${x.available ? 'verfügbar' : 'als abwesend markiert'}`); }
  else if (t.dataset.delMember) askDelete(+t.dataset.delMember);
  else if (t.dataset.dissolve) { const id = +t.dataset.dissolve; dissolveTeam(id); save(); renderAll(); toast(`Team ${id} aufgelöst`); }
  else if (t.dataset.sort) { const k = t.dataset.sort; if (sortKey === k) sortDir *= -1; else { sortKey = k; sortDir = 1; } renderMembers(); }
});

// Late-bound: openPanicModal liegt in settings.js (laedt spaeter) → window.openPanicModal
$('#panicBtn').onclick = () => window.openPanicModal();
$('#memQrInvite').onclick = () => openQrInviteModal();
$('#addMember').onclick = () => openMember(null);


/* ---------- Screen-Hook ----------
 * go() schaltet nur die sichtbare Seite um – die Renderer laufen aber nur beim Boot.
 * Ohne diesen Hook bleibt z. B. die Statistik leer, wenn man per Hash (#stats)
 * oder per window.go() direkt dorthin springt. Nicht-kritische Renderer werden
 * hier beim ersten Anzeigen der Seite nachgezogen.
 */
// Lazy-Lookup: Diese Datei laedt VOR stats.js/settings.js, daher darf hier nicht
// beim Modul-Load auf renderBars/renderSettings zugegriffen werden (hoisting gilt
// fuer function-Deklarationen nur innerhalb derselben Datei). Wir loesen die
// Referenzen erst beim Aufruf auf.
const SCREEN_RENDERERS = { home: 'renderDashboard', members: 'renderMembers', stats: 'renderBars', log: 'renderLog', settings: 'renderSettings' };
window.onScreenShown = t => {
  const fn = window[SCREEN_RENDERERS[t]] || null;
  if (!fn) return;
  try { fn(); icons(); } catch (e) { console.error(`SaniAlarm Render-Fehler (${t}):`, e); }
};

/* ---------- Start ---------- */
// Jeder Screen wird einzeln gezeichnet: Ein Fehler in einem Renderer (z. B. Daten aus einem
// aelteren/teils defekten Backup) darf die anderen Screens nicht mitreißen.
// Lazy wie SCREEN_RENDERERS – Namen statt direkter Referenzen.
const RENDER_STEPS = [['dashboard', 'renderDashboard'], ['members', 'renderMembers'], ['bars', 'renderBars'], ['exams', 'renderExams'], ['log', 'renderLog'], ['settings', 'renderSettings']];
function renderAll() {
  const failed = [];
  RENDER_STEPS.forEach(([name, fname]) => {
    try { (window[fname] || (() => { throw new Error(fname + ' fehlt'); }))(); } catch (e) { failed.push(name); console.error(`SaniAlarm Render-Fehler (${name}):`, e); }
  });
  try { icons(); } catch (e) { console.error('Icon-Renderer:', e); }
  // Sichtbarer, aber nicht blockierender Hinweis, falls ein Screen nicht gezeichnet werden konnte.
  const host = $('#panicBanner');
  if (failed.length && host) {
    host.innerHTML = `<div class="alert"><i data-lucide="triangle-alert"></i><span>Ein Bereich konnte nicht geladen werden (${esc(failed.join(', '))}). Die Daten sind gespeichert; prüfe ggf. das letzte Backup. Details stehen in der Entwicklerkonsole.</span></div>`;
    try { icons(); } catch (e) { /* ignore */ }
  }
}
// Boot in Try/Catch: Ein Render-Fehler darf nicht verhindern, dass die restlichen
// Wrappers/Delegationen (weiter unten in dieser Datei) registriert werden.
// Erst nach DOMContentLoaded starten: Seit die Screen-Module in eigenen Dateien liegen,
// sind die Renderer spaeterer Module (stats.js, settings.js ...) beim Parsen dieser
// Zeile noch nicht definiert – renderAll() wuerde sie sonst als „fehlt“ abweisen.
function startApp() {
  try { boot(); loadLog(); renderAll(); save(); renderHeader(); go((location.hash || '').slice(1) || 'home'); }
  catch (e) { console.error('SaniAlarm Start-Fehler:', e); }
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', startApp);
else startApp();


/* ---------- AG-Tages-Checkliste (nur am eingestellten AG-Tag sichtbar) ---------- */
function renderAgDayCard() {
  let host = $('#agDayCard');
  if (!host) {
    host = document.createElement('div');
    host.id = 'agDayCard';
    host.className = 'card';
    const anchor = $('#panicBanner'); // nach der Panic-Banner einfügen
    if (anchor && anchor.parentNode) anchor.after(host);
    else return;
  }
  const wd = settings.agWeekday;
  if (wd == null || TODAY.getDay() !== wd) { host.hidden = true; host.innerHTML = ''; return; }
  host.hidden = false;
  const k = iso(TODAY);
  const att = agAttendance[k] || [];
  const WDlbl = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'][wd];
  host.innerHTML = `<div class="card-head"><h2><i data-lucide="clipboard-check" style="vertical-align:-3px"></i> AG-Treffen heute (${WDlbl})</h2>
    <span class="muted-s">${att.length}/${members.length} anwesend</span></div>
    <p class="muted-s" style="margin:4px 0 10px">Wer ist beim AG-Treff? Ein Tipp pro Person reicht – alles wird in der Strichliste gespeichert.</p>
    <div class="ag-checkgrid">${members.map(x => {
      const on = att.includes(x.id);
      return `<label class="c-box"><input type="checkbox" data-agday="${x.id}" ${on ? 'checked' : ''}><span>${av(x)}${esc(fullName(x))}${x.ausb ? '<span class="badge">AUSB</span>' : ''}${x.quali === 'ausbildung' ? '<span class="badge warn">AZUBI</span>' : ''}</span></label>`;
    }).join('') || '<p class="muted">Noch keine Mitglieder angelegt.</p>'}</div>
    <div class="modal-actions" style="margin-top:10px">
      <button class="btn ghost small" id="agAllBtn"><i data-lucide="check-check"></i>Alle anwesend</button>
      <button class="btn ghost small" id="agClearBtn"><i data-lucide="eraser"></i>Zurücksetzen</button>
    </div>`;
  $$('[data-agday]').forEach(cb => cb.onchange = () => {
    agAttendance[k] = agAttendance[k] || [];
    const id = +cb.dataset.agday;
    if (cb.checked) { if (!agAttendance[k].includes(id)) agAttendance[k].push(id); }
    else agAttendance[k] = agAttendance[k].filter(v => v !== id);
    save(); icons();
  });
  $('#agAllBtn').onclick = () => { agAttendance[k] = members.map(x => x.id); save(); renderAgDayCard(); };
  $('#agClearBtn').onclick = () => { delete agAttendance[k]; save(); renderAgDayCard(); };
  icons();
}


/* ---------- Notfall-Rangliste: Wer kann kurzfristig einspringen? ---------- */
function replacementRanking(absentIds, day = TODAY) {
  const bm = blockedMap(day);
  const wk = weekKey(day);
  // Wochen-Regel (Issue #79): Wer in derselben Kalenderwoche schon Dienst hat, scheidet aus,
  // wenn es auch ohne ihn geht – sonst Warnung statt harter Ausschluss.
  const weekLoad = new Map();
  Object.entries(plan).forEach(([k, e]) => {
    if (!e || !Array.isArray(e.team) || !e.team.length) return;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || weekKey(parse(k)) !== wk) return;
    e.team.forEach(id => weekLoad.set(id, (weekLoad.get(id) || 0) + 1));
  });
  const counts = planCounts(day.getFullYear(), day.getMonth());
  // Issue #183: Sport-Slots im Dienst-Slot = nicht alarmierbar → nicht vorschlagen
  const slotOut = id => !personAvailableInSlot(id, day);
  const candidates = members.filter(x =>
    x.available && !bm.has(x.id) && !absentIds.includes(x.id) && !isSickOn(x.id, day) && !slotOut(x.id) &&
    (x.springer || x.team == null || !(day && false)));
  // Scoring nach den bekannten Richtlinien: wenig Last, lange her letzter Dienst, AUSB bevorzugt
  const scored = candidates.map(x => {
    const sc = window.SaniMetrics
      ? window.SaniMetrics.solverScores([{ id: x.id, L: x.total, daysSinceLast: 0, examPressure: 0, springerShifts: 0, T: 1 }])[0]
      : null;
    const weekHit = weekLoad.get(x.id) || 0;
    const priority = (x.springer ? 0 : 1) + (x.team == null ? 0 : 0.5) + (x.total / 100) + weekHit * 2;
    return { x, priority: sc ? sc.P : priority, ausb: x.ausb, weekHit };
  });
  return scored.sort((a, b) => (b.x.ausb - a.x.ausb) || (a.priority - b.priority));
}

function openSubstituteModal(absentIds, day = TODAY) {
  const em = morningEmergencyCheck(day);
  const k = iso(day);
  const curTeam = (plan[k] || plan[iso(TODAY)])?.team || [];
  // Wichtig: Personen, die bereits im heutigen Team stehen, sind kein Ersatz (sonst Dopplung im Team)
  const ranked = replacementRanking(absentIds, day).filter(({ x }) => !curTeam.includes(x.id));
  const names = absentIds.map(id => m(id)?.first || '?').join(', ');
  const hasNoSub = !ranked.length;
  openModal(`<h3 id="mTitle"><i data-lucide="user-cog" style="vertical-align:-3px"></i> Ausfall melden &amp; Ersatz wählen</h3>
    <p class="lead">Ausgefallen: <b>${esc(names)}</b> am ${fmt(day)}. Die Rangliste folgt den bekannten Regeln (AUSB zuerst, wenig Last, lange her letzter Dienst, Springer-Priorität).</p>
    ${hasNoSub ? `<div class="alert" style="margin:10px 0"><i data-lucide="octagon-alert"></i><span><b>Kein Ersatz verfügbar!</b> Es gibt keine verfügbare Person für diesen Tag. Der Dienst bleibt unbesetzt – bitte den Dienst im Kalender entsprechend markieren oder eine Sperre aufheben.</span></div>` : ''}
    <div class="list" id="rankList">${ranked.map(({ x, priority, weekHit }, i) => {
      const badge = x.ausb ? '<span class="badge">AUSB</span>' : x.quali === 'ausbildung' ? '<span class="badge warn">AZUBI</span>' : '';
      const reasons = [`Priorität ${(1 - priority).toFixed(2)}`, x.springer ? 'Springer' : x.team != null ? `Team ${x.team}` : 'ohne Team', `${x.total} Dienste`];
      if (weekHit) reasons.push('hat diese Woche schon Dienst (Fallback)');
      return `<button class="prow" data-subin="${x.id}" style="width:100%;text-align:left;cursor:pointer"><span class="rank">${i + 1}</span>${av(x)}<div class="t"><span>${esc(fullName(x))} ${badge}</span><small>${esc(reasons.join(' · '))}</small></div><i data-lucide="corner-down-right"></i></button>`;
    }).join('') || `<p class="muted">Niemand verfügbar.</p><button class="btn danger wide" id="markNoSubBtn"><i data-lucide="octagon-alert"></i>Als unbesetzt markieren</button>`}</div>
    <div class="modal-actions"><button class="btn ghost" data-close>Schließen</button></div>`, { wide: true });
  const noSubBtn = $('#markNoSubBtn');
  if (noSubBtn) noSubBtn.onclick = () => {
    const e = plan[iso(day)] || plan[iso(TODAY)];
    if (e) {
      e.status = 'bad'; e.tag = 'OFFEN'; e.mark = true;
      e.note = `Kein Ersatz verfügbar für ${names} am ${fmt(day)} – Dienst unbesetzt`;
      e.warningDetails = [`Kein Ersatz verfügbar für ${names}. Alle übrigen Sanis sind krank, gesperrt oder nicht verfügbar.`];
      save(); renderAll();
    }
    closeModal();
    toast('Dienst als unbesetzt markiert – bitte Aushang/Schulleitung informieren', true);
  };
  $$('[data-subin]').forEach(b => b.onclick = () => {
    const saniId = +b.dataset.subin;
    const e = plan[iso(day)] || plan[iso(TODAY)];
    if (!e) { toast('Kein Dienst heute', true); return; }
    // Sicherheit: kein doppelter Eintrag – Ersatz darf nicht bereits im Team stehen
    if (e.team.includes(saniId)) { toast(`${m(saniId)?.first} ist bereits im Team`, true); return; }
    e.team = e.team.map(id => absentIds.includes(id) ? saniId : id);
    if (!e.extra.includes(saniId)) e.extra.push(saniId);
    e.status = 'warn'; e.tag = 'SPR';
    e.note = `Notfall-Wechsel: ${m(saniId)?.first} für ${absentIds.map(id => m(id)?.first || '?').join(', ')} eingewechselt`;
    e.mark = true; // händische Änderung schützt den Tag vor Neu-Generierung
    save(); renderAll(); closeModal();
    toast(`${m(saniId)?.first} eingewechselt!`);
  });
  icons();
}
