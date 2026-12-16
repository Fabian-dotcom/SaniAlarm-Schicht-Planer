/* SaniAlarm – Screen-Modul: stats
 * Automatisch aus ui.js ausgelagert; gleicher globaler Scope, Reihenfolge siehe index.html.
 */
/* ---------- Statistik (Fairness-Engine & Kennzahlen) ---------- */
let tf = 'total', metricView = 'ready';
const SM = window.SaniMetrics;
function tfRange() {
  if (tf === 'month') return { from: iso(new Date(TODAY.getFullYear(), TODAY.getMonth(), 1)), to: iso(TODAY) };
  if (tf === 'term') { // Schuljahr: August–Juli
    const sy = TODAY.getMonth() >= 7 ? TODAY.getFullYear() : TODAY.getFullYear() - 1;
    return { from: iso(new Date(sy, 7, 1)), to: iso(TODAY) };
  }
  if (tf === '90') return { from: iso(addDays(TODAY, -90)), to: iso(TODAY) };
  return { from: '0000-01-01', to: '9999-12-31' };
}
/* Toggle: Auszubildende in die Statistik einbeziehen oder ausblenden.
   Auszubildende sind oft erst seit Kurzem dabei und verzerren den Durchschnitt. */
let statIncludeTrainees = false;
/* Issue #65: Geplante Zukunftstage mitzählen oder nur bereits gelaufene (bis heute) Tage auswerten.
   'today' = nur gelaufene/bisherige Tage, 'all' = geplant + gelaufen. */
let statRangeMode = (() => { const v = settings.statRangeMode; return v === 'all' || v === 'today' ? v : 'today'; })();
const isTraineeMember = x => x.quali === 'ausbildung' || x.ausbildungsStatus === 'ausbildung' || x.inAusbildung === true || x.trainee === true || x.azubi === true || x.isTrainee === true;

function metricsSnapshot() {
  const r = tfRange();
  // Nur gelaufene Tage: Zeitraum nach heute abschneiden (Zukunftstage fließen nicht ein)
  const to = statRangeMode === 'today' && r.to > iso(TODAY) ? iso(TODAY) : r.to;
  // Nur gelaufene Tage: Einsätze zählen nur für bereits vergangene/heutige Tage (keine Zukunftsschätzung)
  const einsatzPool = (statRangeMode === 'today' && r.to > iso(TODAY))
    ? einsaetze.filter(ev => ev.d <= to)
    : einsaetze;
  const memberPool = statIncludeTrainees ? members : members.filter(x => !isTraineeMember(x));
  const per = SM.memberMetrics({ members: memberPool, plan, einsaetze: einsatzPool, blocks, today: TODAY, perShift: settings.perShift, from: r.from, to });
  const group = SM.groupFairness(per);
  const kpi = SM.dashboardKPIs(per, group);
  const scores = SM.solverScores(per, { weights: { f: settings.wF, r: settings.wR, s: settings.wS, k: settings.wK, t: settings.wT } });
  const scoreById = new Map(scores.map(s => [s.id, s]));
  return { per, group, kpi, scoreById, rangeTo: to };
}
function renderBars() {
  const { per, group, kpi, scoreById, rangeTo } = metricsSnapshot();
  // --- KPI-Karten ---
  const vkColor = kpi.vkOk ? 'var(--green)' : kpi.vk < 30 ? 'var(--orange)' : 'var(--red)';
  const modeNote = statRangeMode === 'today'
    ? `Nur gelaufene Tage berücksichtigt · Stand ${fmtS(TODAY)}`
    : 'Geplante und gelaufene Tage berücksichtigt';
  $('#summary').innerHTML =
    statCard('calendar-check', 'var(--green)', 'Bereitschafts-Fairness', kpi.readinessFairness, null, '%')
    + statCard('siren', 'var(--pink)', 'Einsatz-Fairness', kpi.alarmFairness, null, '%')
    + statCard('scale', 'var(--lav)', 'Gesamtbelastung', kpi.combined, null, '%')
    + statCard('sigma', vkColor, `VK ${kpi.vkOk ? 'im Ziel' : 'zu hoch'}`, kpi.vk, null, '%')
    + `<p class="muted-s" style="grid-column:1/-1;margin:-8px 0 0"><i data-lucide="${statRangeMode === 'today' ? 'history' : 'calendar-clock'}" style="width:13px;height:13px;vertical-align:-2px"></i> ${esc(modeNote)}</p>`;
  // --- Balken je nach Metrik-Ansicht ---
  const valOf = p => metricView === 'alarm' ? p.alarms : p.duties;
  // ALLE Mitglieder – auch ohne Dienste (0-Werte); sie werden ganz unten sortiert und sind zuerst einzuteilen
  const alleMembers = members.map(x => per.find(pp => pp.id === x.id)).filter(Boolean);
  const active = alleMembers;
  const vals = active.map(valOf);
  const avgL = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
  $('#bars').innerHTML = active.length ? [...active].sort((a, b) => valOf(a) - valOf(b)).map(p => {
    const x = m(p.id);
    const idx = avgL ? Math.round(valOf(p) / avgL * 100) : 0;
    const color = idx >= 130 ? 'var(--red)' : idx >= 105 ? 'var(--orange)' : 'var(--green)';
    const sc = scoreById.get(p.id);
    const devTxt = group.perMember[p.id] ? `D=${group.perMember[p.id].D > 0 ? '+' : ''}${group.perMember[p.id].D}` : '';
    const sub = metricView === 'fair' && sc ? ` · P=${sc.P}` : '';
    return `<div class="bar-row" data-profile="${p.id}" role="button" tabindex="0" aria-label="Profil ${esc(x.first)} öffnen"><div class="top-line"><span class="n">${av(x)}${esc(fullName(x))}<small>${esc(x.cls || '')}${x.ausb ? ' · AUSB' : ''}${x.quali === 'ausbildung' ? ' · AZUBI' : ''}${x.springer ? ' · SPR' : ''}${valOf(p) === 0 ? ' · NOCH OHNE DIENST' : ''}</small></span><span class="idx"><b>${idx}%</b> · ${valOf(p)}${sub}<small>${devTxt}</small></span></div>
      <div class="track" role="progressbar" aria-label="Belastungsindex ${esc(x.first)}" aria-valuenow="${idx}" aria-valuemin="0" aria-valuemax="200"><div class="fill" style="width:${Math.min(idx / 2, 100)}%;background:${color}"></div><span class="avgmark"></span></div></div>`;
  }).join('') + `<div class="bars-legend"><span>0%</span><span>Ø 100%</span><span>200%</span></div>`
    + (statIncludeTrainees ? '' : (() => {
        const excluded = members.filter(isTraineeMember);
        return excluded.length ? `<p class="muted-s" style="margin-top:8px"><i data-lucide="graduation-cap" style="width:13px;height:13px;vertical-align:-2px"></i> ${excluded.length} Azubi(s) ausgeschlossen (Dienstzahl-Verzerrung): ${esc(excluded.map(x => x.first).join(', '))}</p>` : '';
      })())
    : '<p class="muted">Noch keine Dienste erfasst.</p>';
  $$('#bars [data-profile]').forEach(el => el.onclick = () => openMemberProfile(+el.dataset.profile));
  // --- Schicht-nachtragen-Dropdowns (bestehende Logik) ---
  const sel = $('#shiftPerson'), cur = sel.value;
  sel.innerHTML = members.map(x => `<option value="${x.id}">${esc(fullName(x))} (${esc(x.cls)})</option>`).join('');
  if (cur && m(+cur)) sel.value = cur;
  const tSel = $('#shiftTeam'), tCur = tSel.value;
  const tl = teamsList();
  tSel.innerHTML = tl.length ? tl.map(t => `<option value="${t.id}">Team ${t.id} · ${t.ids.slice(0, 3).map(id => m(id)?.first || '?').join(', ')}${t.ids.length > 3 ? ` +${t.ids.length - 3}` : ''}</option>`).join('') : '<option value="">Noch keine Teams</option>';
  if (tCur && tl.some(t => t.id === +tCur)) tSel.value = tCur;
  if (!$('#shiftDate').value) $('#shiftDate').value = iso(addDays(TODAY, -1));
  icons();
}
$$('[data-tf]').forEach(b => b.onclick = () => { tf = b.dataset.tf; $$('[data-tf]').forEach(x => x.setAttribute('aria-pressed', x === b)); renderBars(); });
$$('[data-mv]').forEach(b => b.onclick = () => { metricView = b.dataset.mv; $$('[data-mv]').forEach(x => x.setAttribute('aria-pressed', x === b)); renderBars(); });
const traineeToggle = $('#traineeStatToggle');
if (traineeToggle) traineeToggle.onclick = () => {
  statIncludeTrainees = !statIncludeTrainees;
  traineeToggle.setAttribute('aria-pressed', statIncludeTrainees);
  traineeToggle.innerHTML = `<i data-lucide="graduation-cap"></i> ${statIncludeTrainees ? 'Azubis einbezogen' : 'Azubis ausgeschlossen'}`;
  icons(); renderBars();
};
/* Issue #65: Umschalter geplant/gelaufen – in settings persistiert */
let statRangeToggle = $('#statRangeToggle');
if (!statRangeToggle) {
  const host = $('#mv');
  if (host) {
    statRangeToggle = document.createElement('button');
    statRangeToggle.id = 'statRangeToggle';
    statRangeToggle.className = 'fchip';
    statRangeToggle.title = 'Geplante Zukunftstage in die Statistik einbeziehen oder nur bereits gelaufene Tage auswerten';
    statRangeToggle.setAttribute('aria-pressed', 'false');
    host.appendChild(statRangeToggle);
  }
}
function refreshStatRangeToggle() {
  if (!statRangeToggle) return;
  const planned = statRangeMode === 'all';
  statRangeToggle.setAttribute('aria-pressed', planned);
  statRangeToggle.innerHTML = `<i data-lucide="${planned ? 'calendar-clock' : 'history'}"></i> ${planned ? 'Geplante Tage einbezogen' : 'Nur gelaufene Tage'}`;
  icons();
}
refreshStatRangeToggle();
if (statRangeToggle) statRangeToggle.onclick = () => {
  statRangeMode = statRangeMode === 'all' ? 'today' : 'all';
  settings.statRangeMode = statRangeMode; save();
  refreshStatRangeToggle(); renderBars();
  toast(statRangeMode === 'all' ? 'Statistik: geplante + gelaufene Tage' : 'Statistik: nur bereits gelaufene Tage');
};


/* ---------- Mitglieder-Profil: GitHub-Heatmap + Verlauf + Zeugnis ---------- */
function openMemberProfile(id) {
  const x = m(id); if (!x) return;
  const { per } = metricsSnapshot();
  const p = per.find(q => q.id === id) || {};
  const from = iso(addDays(TODAY, -365)), to = iso(TODAY);
  const heat = SM.heatmap(id, plan, einsaetze, blocks, members, from, to, TODAY);
  // GitHub-Raster: 52 Wochen × 7 Tage (Spalten = Wochen)
  const weeks = [];
  let d = addDays(TODAY, -364);
  // auf Montag ausrichten
  while (d.getDay() !== 1) d = addDays(d, -1);
  for (let wI = 0; wI < 53; wI++) {
    const col = [];
    for (let dI = 0; dI < 7; dI++) {
      const cd = addDays(d, wI * 7 + dI);
      const k = iso(cd);
      col.push(k <= iso(TODAY) ? { k, ...(heat.get(k) || { cls: 'empty', label: 'Kein Dienst' }) } : null);
    }
    weeks.push(col);
  }
  const CELL = { empty: 'hm-empty', quiet: 'hm-quiet', alarm: 'hm-alarm', extra: 'hm-extra', exam: 'hm-exam', absent: 'hm-absent' };
  const grid = weeks.map(col => `<div class="hm-col">${col.map(c => c
    ? `<span class="hm-cell ${CELL[c.cls]}" title="${c.k} – ${esc(c.label)}" data-hmd="${c.k}"></span>` : '<span class="hm-cell hm-future"></span>').join('')}</div>`).join('');
  const legend = `<div class="hm-legend"><span><i class="hm-cell hm-empty"></i>frei</span><span><i class="hm-cell hm-quiet"></i>Bereitschaft (kein Alarm)</span><span><i class="hm-cell hm-alarm"></i>Alarm/Springer-Einsatz</span><span><i class="hm-cell hm-extra"></i>Springer-Dienst</span><span><i class="hm-cell hm-exam"></i>Klausur/verhindert</span><span><i class="hm-cell hm-absent"></i>verpasst/offen</span></div>`;
  // Verlaufsliste
  const hist = [];
  Object.entries(plan).sort((a, b) => b[0] < a[0] ? -1 : 1).forEach(([k, e]) => {
    if (!(e.team || []).includes(id) && !(e.extra || []).includes(id)) return;
    const ev = einsaetze.find(v => v.d === k);
    hist.push({ k, e, ev });
  });
  const histHtml = hist.length ? hist.map(({ k, e, ev }) => {
    const d = parse(k);
    const extra = (e.extra || []).includes(id) && !(e.team || []).includes(id);
    const kind = ev ? 'Alarm: ' + esc(ev.type || '') : extra ? 'Springer-Dienst' : 'Bereitschaft';
    return `<div class="hist-row"><span class="dd"><b>${d.getDate()}</b><small>${MON3[d.getMonth()]}</small></span><div class="t"><span>${kind} · ${esc(e.note || '')}</span><small>${WDL[d.getDay()]}, ${d.getFullYear()}</small></div>${ev ? '<span class="badge">IST ' + (ev.ist ?? '?') + '</span>' : ''}</div>`;
  }).join('') : '<p class="muted">Noch keine Schichten im Plan.</p>';
  // AG-Strichliste
  const agCount = Object.values(agAttendance).filter(ids => ids.includes(id)).length;
  const agList = Object.keys(agAttendance).sort().reverse().slice(0, 8).map(k => {
    const on = agAttendance[k].includes(id);
    const d = parse(k);
    return `<label class="c-box"><input type="checkbox" data-ag="${k}" ${on ? 'checked' : ''}><span>${fmtS(d)}</span></label>`;
  }).join('') || '<p class="muted-s">Noch keine AG-Treffen erfasst.</p>';
  const qualiBadge = { ausb: '<span class="badge">AUSB</span>', ausbildung: '<span class="badge warn">In Ausbildung</span>', helfer: '<span class="badge spr">Helfer</span>' }[x.quali || (x.ausb ? 'ausb' : 'helfer')] || '';
  // Krankheits-Warnung: aktuell krank + zukünftige Dienste während einer Krankmeldung
  const sickNow = isSickOn(id);
  const futureSickDuties = sickLeaves
    .filter(s => s.id === id && (s.to || s.from) >= iso(TODAY))
    .flatMap(s => { const days = [];
      for (let dd = parse(s.from); iso(dd) <= (s.to || s.from); dd = addDays(dd, 1)) {
        if (iso(dd) >= iso(TODAY) && isSchool(dd) && evaluate(dd)?.team.includes(id)) days.push(dd);
      } return days;
    });
  const sickWarn = (sickNow || futureSickDuties.length) ? `
    <div class="alert" style="margin:10px 0"><i data-lucide="thermometer"></i><span>
      ${sickNow ? '<b>Aktuell krank gemeldet.</b> ' : ''}
      ${futureSickDuties.length ? `In den nächsten Tagen ist diese Person noch für <b>${futureSickDuties.length} Dienst(e)</b> eingeteilt (${futureSickDuties.slice(0, 5).map(fmtS).join(', ')}${futureSickDuties.length > 5 ? ' …' : ''}) – dort muss ein Ersatz eingespringen.` : ''}
    </span></div>` : '';
  openModal(`<div class="p-head">${av(x)}<div><h3 id="mTitle">${esc(fullName(x))} ${qualiBadge}${x.springer ? '<span class="badge spr">Springer</span>' : ''}${sickNow ? ' <span class="badge warn">KRANK</span>' : ''}${x.status === 'pausiert' ? ' <span class="badge warn">PAUSE</span>' : ''}${x.status === 'ausgetreten' ? ' <span class="badge" style="background:var(--red)">AUSGETRETEN</span>' : ''}</h3>
      <p class="muted-s">Klasse ${esc(x.cls)} · ${x.team != null ? 'Team ' + x.team : 'ohne Team'}${x.joinDate ? ' · dabei seit ' + fmtS(parse(x.joinDate)) : ''}${x.ausbildungsDatum ? ' · AUSB seit ' + fmtS(parse(x.ausbildungsDatum)) : ''}${x.kontakt ? ' · ' + esc(x.kontakt) : ''}</p></div></div>
    ${sickWarn}
    <div class="kpi-grid">
      <div><b>${p.duties ?? 0}</b><span>Dienste</span></div>
      <div><b>${p.alarms ?? 0}</b><span>Alarms</span></div>
      <div><b>${p.Q == null ? '–' : p.Q + '%'}</b><span>Q<sub>i</sub> Alarmquote</span></div>
      <div><b>${p.S == null ? '–' : p.S}</b><span>S<sub>i</sub> Dienstquote</span></div>
      <div><b>${p.daysSinceLast == null ? '–' : p.daysSinceLast}</b><span>Tage seit Dienst</span></div>
      <div><b>${agCount}</b><span>AG-Treffen</span></div>
    </div>
    <div class="sub-h">Aktivität (12 Monate)</div>
    <div class="heatmap" role="img" aria-label="Aktivitäts-Heatmap">${grid}</div>${legend}
    <div class="sub-h">Verlauf</div>
    ${(x.statusLog || []).length ? `<div class="hist">${[...x.statusLog].reverse().map(s => `<div class="hist-row"><span class="dd"><b>${parse(s.date).getDate()}</b><small>${MON3[parse(s.date).getMonth()]}</small></span><div class="t"><span>Status: ${esc(s.from)} → <b>${esc(s.to)}</b></span><small>${esc(s.note || '')}</small></div></div>`).join('')}</div>` : ''}
    <div class="hist">${histHtml}</div>
    <div class="sub-h">AG-Anwesenheit (Strichliste)</div>
    <div class="ag-box"><div class="ag-days">${agList}</div>
      <div class="form-row" style="margin-top:8px">
        <button class="btn ghost" id="agTodayBtn"><i data-lucide="calendar-plus"></i>Heute als AG-Treff erfassen</button>
        <button class="btn primary" id="certBtn"><i data-lucide="file-badge"></i>Zeugnis-Bescheinigung (PDF)</button>
      </div>
    </div>
    <div class="modal-actions"><button class="btn ghost" data-close>Schließen</button></div>`, { wide: true });
  $$('[data-ag]').forEach(cb => cb.onchange = () => {
    const k = cb.dataset.ag; agAttendance[k] = agAttendance[k] || [];
    if (cb.checked) { if (!agAttendance[k].includes(id)) agAttendance[k].push(id); }
    else agAttendance[k] = agAttendance[k].filter(v => v !== id);
    save();
  });
  $('#agTodayBtn').onclick = () => {
    const k = iso(TODAY);
    agAttendance[k] = agAttendance[k] || [];
    if (!agAttendance[k].includes(id)) agAttendance[k].push(id);
    save(); toast('AG-Treffen erfasst'); openMemberProfile(id);
  };
  $('#certBtn').onclick = () => generateCertificate(x, p, agCount);
  icons();
}
function generateCertificate(x, p, agCount) {
  if (!window.jspdf) { toast('PDF-Bibliothek nicht geladen', true); return; }
  const doc = new window.jspdf.jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const schoolYear = TODAY.getMonth() >= 7 ? `${TODAY.getFullYear()}/${TODAY.getFullYear() + 1}` : `${TODAY.getFullYear() - 1}/${TODAY.getFullYear()}`;
  doc.setFillColor(39, 39, 39); doc.rect(0, 0, 297, 34, 'F');
  doc.setTextColor(200, 168, 246); doc.setFontSize(11); doc.text('SaniAlarm · Schulsanitätsdienst', 20, 15);
  doc.setTextColor(255); doc.setFontSize(20); doc.text('Tätigkeitsbescheinigung', 20, 26);
  doc.setTextColor(21); doc.setFontSize(13); doc.text(`${x.first} ${x.last}` + (x.cls ? ` (Klasse ${x.cls})` : ''), 20, 52);
  doc.setFontSize(11);
  const line1 = `Hat im Schuljahr ${schoolYear} aktiv im Schulsanitätsdienst mitgewirkt`;
  const line2 = `(${p.duties || 0} Schichten, ${p.alarms || 0} Notfalleinsätze, ${agCount} AG-Treffen).`;
  doc.text(line1, 20, 66); doc.text(line2, 20, 74);
  doc.setFontSize(9); doc.setTextColor(120);
  doc.text(`Ausgestellt am ${TODAY.toLocaleDateString('de-DE')} · SaniAlarm Schichtplaner`, 20, 180);
  doc.save(`Bescheinigung-${x.first}-${x.last}.pdf`);
  toast('Bescheinigung erstellt');
}


/* ---------- Schicht nachtragen: Person / Team (+ Abweichung) ---------- */
let shiftMode = 'person', shiftDeviation = false, shiftExtras = [];
$$('[data-smode]').forEach(b => b.onclick = () => {
  shiftMode = b.dataset.smode;
  $$('[data-smode]').forEach(x => x.setAttribute('aria-pressed', x === b));
  $('#shiftPersonRow').hidden = shiftMode !== 'person';
  $('#shiftTeamRow').hidden = shiftMode !== 'team';
  $('#shiftExtraBox').hidden = shiftMode !== 'team';
  if (shiftMode !== 'team') { shiftDeviation = false; shiftExtras = []; $('#shiftDeviation').checked = false; $('#shiftExtraPicker').hidden = true; }
  renderShiftExtraPicker();
});
$('#shiftDeviation').onchange = e => {
  shiftDeviation = e.target.checked;
  $('#shiftExtraPicker').hidden = !shiftDeviation;
  renderShiftExtraPicker();
};
function shiftExtraCandidates(teamEntry) {
  const teamIds = new Set(teamEntry ? teamEntry.ids : []);
  return members
    .filter(x => !teamIds.has(x.id) && x.available)
    .sort((a, b) => (b.springer - a.springer) || (b.ausb - a.ausb) || (a.total - b.total))
    .slice(0, 40);
}
function renderShiftExtraPicker() {
  const box = $('#shiftExtraPicker');
  if (!box || shiftMode !== 'team' || !shiftDeviation) { if (box) box.hidden = true; return; }
  const teamId = +$('#shiftTeam').value;
  const t = teamsList().find(x => x.id === teamId);
  const cands = shiftExtraCandidates(t);
  box.hidden = false;
  box.innerHTML = cands.length ? cands.map(x => {
    const on = shiftExtras.includes(x.id);
    return `<button type="button" data-shiftx="${x.id}" aria-pressed="${on}">${av(x)}${esc(fullName(x))}<span class="cls">${esc(x.cls)}${x.ausb ? ' · AUSB' : ''}${x.springer ? ' · SPR' : ''}</span><span class="check ${on ? 'yes' : ''}" style="width:24px;height:24px;margin-left:6px">${on ? '<i data-lucide="check"></i>' : ''}</span></button>`;
  }).join('') : '<div class="muted" style="padding:10px">Keine verfügbaren Personen.</div>';
  $$('#shiftExtraPicker [data-shiftx]').forEach(b => b.onclick = () => {
    const id = +b.dataset.shiftx;
    shiftExtras = shiftExtras.includes(id) ? shiftExtras.filter(v => v !== id) : [...shiftExtras, id];
    b.setAttribute('aria-pressed', shiftExtras.includes(id));
    b.querySelector('.check')?.classList.toggle('yes', shiftExtras.includes(id));
    icons();
  });
  icons();
}
function creditShift(ids, d, isTeam = false, teamId = null) {
  const k = iso(d);
  
  // 1. Planeintrag für diesen Tag erstellen/aktualisieren, damit die Statistik ihn erkennt
  if (!plan[k]) {
    plan[k] = {
      team: [...ids],
      mark: k >= iso(TODAY), // zukünftige manuelle Einträge vor Plan-Neugenerierung schützen
      manualOverride: true, // Issue #178: händischer Nachtrag übersteuert persönliche Sperren
      teamId: isTeam ? teamId : null,
      extra: [],
      status: 'ok',
      tag: 'OK',
      rules: [],
      note: 'Nachträglich eingetragene Schicht'
    };
  } else {
    // Vorhandenen Plan anreichern, falls Personen fehlen
    ids.forEach(id => {
      if (!plan[k].team.includes(id) && !(plan[k].extra || []).includes(id)) {
        plan[k].team.push(id);
      }
    });
    // Händischer Nachtrag schützt den Tag immer vor Überschreibung – auch wenn der
    // Tag vorher vom Algorithmus gesetzt wurde (händisch > Algorithmus).
    if (k >= iso(TODAY)) plan[k].mark = true;
    // Issue #178: Händisch hinzugefügte Personen übersteuern ihre persönliche Sperre
    plan[k].manualOverride = true;
  }

  // 2. Zähler der Personen erhöhen
  ids.forEach(id => {
    const x = m(id); if (!x) return;
    x.total++; 
    if (d.getFullYear() === TODAY.getFullYear()) x.year++;
    if (d.getMonth() === TODAY.getMonth() && d.getFullYear() === TODAY.getFullYear()) x.month++;
  });
}

$('#addShift').onsubmit = e => {
  e.preventDefault();
  const d = parse($('#shiftDate').value); if (isNaN(d)) { toast('Bitte ein Datum wählen', true); return; }
  
  if (shiftMode === 'person') {
    const x = m(+$('#shiftPerson').value); if (!x) { toast('Keine Person gewählt', true); return; }
    creditShift([x.id], d, false, null);
    save(); renderAll(); toast(`Schicht für ${x.first} nachgetragen`);
    return;
  }
  
  // Team-Modus
  const teamId = +$('#shiftTeam').value;
  const t = teamsList().find(x => x.id === teamId);
  if (!t) { toast('Kein Team gewählt', true); return; }
  
  let allIds = [...t.ids];
  let note = `Schicht für Team ${t.id} nachgetragen`;
  
  if (shiftDeviation && shiftExtras.length) {
    const valid = shiftExtras.filter(id => m(id) && !t.ids.includes(id));
    if (valid.length) {
      allIds.push(...valid);
      note += ` (+${valid.length} zusätzliche Person/en)`;
    }
  }
  
  creditShift(allIds, d, true, teamId);
  save(); 
  renderAll(); 
  shiftExtras = []; 
  $('#shiftDeviation').checked = false; 
  $('#shiftExtraPicker').hidden = true; 
  shiftDeviation = false;
  toast(note);
};
$('#addShift').onsubmit = e => {
  e.preventDefault();
  const d = parse($('#shiftDate').value); if (isNaN(d)) { toast('Bitte ein Datum wählen', true); return; }
  if (shiftMode === 'person') {
    const x = m(+$('#shiftPerson').value); if (!x) { toast('Keine Person gewählt', true); return; }
    creditShift([x.id], d);
    save(); renderAll(); toast(`Schicht für ${x.first} nachgetragen`);
    return;
  }
  // Team-Modus
  const teamId = +$('#shiftTeam').value;
  const t = teamsList().find(x => x.id === teamId);
  if (!t) { toast('Kein Team gewählt', true); return; }
  creditShift(t.ids, d);
  let note = `Schicht für Team ${t.id} nachgetragen`;
  if (shiftDeviation && shiftExtras.length) {
    const valid = shiftExtras.filter(id => m(id) && !t.ids.includes(id));
    if (valid.length) { creditShift(valid, d); note += ` (+${valid.length} zusätzliche Person/en)`; }
  }
  save(); renderAll(); shiftExtras = []; $('#shiftDeviation').checked = false; $('#shiftExtraPicker').hidden = true; shiftDeviation = false;
  toast(note);
};
function renderExams() {
  const lim = iso(addDays(TODAY, 62)), list = blocks.filter(b => b.to >= iso(TODAY) && b.from <= lim).sort((a, b) => a.from < b.from ? -1 : 1);
  $('#exams').innerHTML = (list.map(b => { const d = parse(b.from), ids = affected(b.scope);
    return `<div class="exam"><div class="dd"><b>${d.getDate()}</b><span>${MON3[d.getMonth()]}</span></div>
      <div class="inf"><div>${esc(b.type)} · ${esc(b.title)} · ${esc(scopeLabel(b.scope))}</div><div>Betroffen: ${esc(ids.slice(0, 3).map(id => m(id).first).join(', '))}${ids.length > 3 ? ` +${ids.length - 3}` : ''}</div></div>
      <span class="status-pill ${ids.length > 2 ? 'bad' : 'warn'}">${ids.length}</span></div>`; }).join('') || '<p class="muted">Keine Sperrtage in den nächsten 2 Monaten.</p>')
    + `<button class="btn ghost wide" style="margin-top:10px" data-new-block=""><i data-lucide="plus"></i>Sperrtag eintragen</button>`;
}


/* ---------- Info-Tooltips (i) für Statistik-Werte ---------- */
const METRIC_INFO = {
  'Bereitschafts-Fairness': 'Wie gleichmäßig sind die Bereitschaftsdienste verteilt? 100 % = jede Person hatte gleich viele Dienste. Berechnet aus dem Variationskoeffizienten (VK): Score = 100 − VK.',
  'Einsatz-Fairness': 'Wie gleichmäßig verteilen sich die echten Alarm-Teilnahmen? Wer oft Dienst hatte, aber selten Alarm erlebte, unterscheidet sich hier von der Bereitschafts-Fairness.',
  'Gesamtbelastung': 'Kombinierter Score: 60 % Bereitschafts-Fairness + 40 % Einsatz-Fairness. Je höher, desto fairer verteilt.',
  'VK': 'Variationskoeffizient: Standardabweichung ÷ Durchschnitt × 100. Ziel: unter 15 %. Grün = ausgeglichen, Rot = einzelne deutlich überlastet.',
  'Q': 'Einsatzquote während Bereitschaft: (Einsätze während eigenem Dienst ÷ Dienste) × 100. Hoher Wert = bei dir passierte viel. Kein Qualitätsmaß – nur Last-Verteilung!',
  'S': 'Dienstquote: Zugeteilte Dienste ÷ verfügbare mögliche Dienste. 1 = bei jeder Schicht warst du dran. 0.5 = du hattest nur die Hälfte deiner möglichen Dienste.',
  'V': 'Verfügbarkeitsquote: Verfügbare mögliche Dienste ÷ alle möglichen Dienste (Schultage ohne Sperrtag). Niedrig = viel verhindert (Klausuren, Krank …).',
  'T': '30-Tage-Trend: Dienste in den letzten 30 Tagen ÷ Dienste in den 30 Tagen davor. >1 = Belastung steigt, <1 = sinkt.',
  'P': 'Algorithmus-Score P_i = 0.35·Gesamtlast + 0.25·Zeit seit letztem Dienst + 0.20·Klausurdruck + 0.10·Springer-Last + 0.10·Trend. Niedrig = wird beim Generieren bevorzugt.'
};
function attachInfoTips(root = document) {
  $$('.stat .lbl, .kpi-grid span', root).forEach(el => {
    const txt = el.textContent.trim();
    const key = Object.keys(METRIC_INFO).find(k => txt.startsWith(k) || (k.length === 1 && txt === k));
    if (!key || el.dataset.tip) return;
    el.dataset.tip = '1';
    el.insertAdjacentHTML('beforeend', `<button type="button" class="info-tip" data-infokey="${key}" aria-label="Erklärung: ${METRIC_INFO[key].replace(/"/g, '&quot;')}" title="${METRIC_INFO[key].replace(/"/g, '&quot;')}"><i data-lucide="info" aria-hidden="true"></i></button>`);
  });
  // Button-Wrapper bleibt nach dem Ersetzen des Lucide-Icons klickbar und tastaturbedienbar.
  icons();
  $$('.info-tip', root).forEach(button => {
    if (button.dataset.tipClick) return; button.dataset.tipClick = '1';
    button.onclick = () => openModal(`<h3 id="mTitle">Erklärung</h3><p class="lead">${esc(METRIC_INFO[button.dataset.infokey] || '')}</p><div class="modal-actions"><button class="btn primary" data-close>Verstanden</button></div>`);
  });
}
// Info-Tipps nach jedem Statistik-Render anwenden
// (einmalig um die Original-Funktion wickeln, damit kein Self-Wrapper-Loop entsteht)
const _baseRenderBars = renderBars;
renderBars = function () { _baseRenderBars(); attachInfoTips($('#summary')); attachInfoTips($('#bars')); };

// Notfall-Modal um Rangliste erweitern: ersetze Standby-Liste durch Ranking
// (Bugfix: assignment auf die Funktionsdeklaration in settings.js crashte beim Laden,
// wenn stats.js VOR settings.js lief – jetzt Late-Binding ueber window)
const _origOpenPanicModal = () => window.openPanicModal();
window.openPanicModal = function () {
  const em = morningEmergencyCheck(TODAY);
  if (!em) { toast('Heute kein regulärer Schultag', true); return; }
  // Kranke Personen zählen hier genauso wie nicht-verfügbare/gesperrte (Issue #61)
  const absentIds = em.entry.team.filter(id => !m(id).available || blockedMap(TODAY).has(id) || isSickOn(id, TODAY));
  if (absentIds.length) { openSubstituteModal(absentIds, TODAY); return; }
  _origOpenPanicModal();
};
