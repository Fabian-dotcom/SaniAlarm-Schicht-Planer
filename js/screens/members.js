/* SaniAlarm – Screen-Modul: members
 * Automatisch aus ui.js ausgelagert; gleicher globaler Scope, Reihenfolge siehe index.html.
 */
/* ---------- Kartei ---------- */
let filt = { ausb: false, springer: false, noteam: false, off: false, trainee: false }, sortKey = 'name', sortDir = 1;
const teamText = x => { const t = teamMates(x); return t.length ? t.map(y => y.first).join(', ') : '—'; };
function plannedMap() {
  const c = new Map(), k0 = iso(TODAY);
  Object.entries(plan).forEach(([k, e]) => { if (k >= k0) e.team.forEach(id => c.set(id, (c.get(id) || 0) + 1)); });
  return c;
}
function renderMembers() {
  const memberQuali = x => x.quali || x.ausbildungsStatus || (x.inAusbildung === true || x.trainee === true || x.azubi === true ? 'ausbildung' : (x.ausb ? 'ausb' : 'helfer'));
  const q = $('#q').value.trim().toLowerCase(), st = $('#stufe').value, pm = plannedMap();
  let list = members.filter(x => (!q || `${x.first} ${x.last} ${x.cls}`.toLowerCase().includes(q)) && (!st || x.stufe === +st)
    && (!filt.ausb || memberQuali(x) === 'ausb') && (!filt.springer || x.springer) && (!filt.noteam || !teamMates(x).length) && (!filt.off || !x.available) && (!filt.trainee || memberQuali(x) === 'ausbildung'));
  const keyOf = { name: x => `${x.last} ${x.first}`.toLowerCase(), cls: x => x.stufe * 100 + x.cls.charCodeAt(x.cls.length - 1), total: x => x.total, year: x => x.year, planned: x => pm.get(x.id) || 0 }[sortKey];
  list = [...list].sort((a, b) => { const ka = keyOf(a), kb = keyOf(b); return (ka > kb ? 1 : ka < kb ? -1 : 0) * sortDir; });
  $('#memCount').textContent = `(${members.length})`;
  $('#resultInfo').textContent = `${list.length} Treffer · ${list.filter(x => x.available).length} verfügbar`;
  const badges = x => (memberQuali(x) === 'ausb' ? '<span class="badge">AUSB</span>' : '') + (memberQuali(x) === 'ausbildung' ? '<span class="badge warn">AZUBI</span>' : '') + (x.springer ? '<span class="badge spr">SPR</span>' : '')
    + (x.status === 'pausiert' ? '<span class="badge warn">PAUSE</span>' : '')
    + (x.status === 'ausgetreten' ? '<span class="badge" style="background:var(--red)">AUSGETRETEN</span>' : '')
    + (isSickOn(x.id) ? '<span class="badge warn">KRANK</span>' : '')
    + (teamMates(x).length && !teamHasAusb([x.id, ...teamMates(x).map(y => y.id)]) ? '<span class="badge warn">TEAM!</span>' : '');
  const th = (k, label) => `<th><button data-sort="${k}" aria-label="Sortieren nach ${label}">${label}${sortKey === k ? `<i data-lucide="${sortDir > 0 ? 'arrow-up' : 'arrow-down'}" style="width:13px;height:13px"></i>` : ''}</button></th>`;
  $('#memTable').innerHTML = `<thead><tr>${th('name', 'Name')}${th('cls', 'Klasse')}<th>Rolle</th><th>Team</th>${th('total', 'Gesamt')}${th('year', 'Jahr')}${th('planned', 'Geplant')}<th>Verfügbar</th><th></th></tr></thead><tbody>`
    + (list.length ? list.map(x => `<tr class="${x.available ? '' : 'off'}">
      <td><div class="who" data-profile="${x.id}" role="button" tabindex="0" aria-label="Profil ${esc(x.first)} öffnen">${av(x)}<span class="nm">${esc(fullName(x))}</span></div></td><td>${esc(x.cls)}</td><td><div class="badges">${badges(x) || '<span class="muted-s">—</span>'}</div></td>
      <td>${esc(teamText(x))}</td><td class="num">${x.total}</td><td class="num">${x.year}</td><td class="num">${pm.get(x.id) || 0}</td>
      <td><button class="switch" role="switch" aria-checked="${x.available}" data-toggle="${x.id}" aria-label="${esc(fullName(x))} verfügbar"></button></td>
      <td><div class="acts"><button class="icon-btn" data-open="${x.id}" aria-label="${esc(fullName(x))} bearbeiten"><i data-lucide="pencil"></i></button>
        <button class="icon-btn del" data-del-member="${x.id}" aria-label="${esc(fullName(x))} löschen"><i data-lucide="trash-2"></i></button></div></td></tr>`).join('')
      : `<tr><td colspan="9"><div class="empty-state">Keine Mitglieder gefunden.</div></td></tr>`) + '</tbody>';
  $$('#memTable [data-profile]').forEach(el => el.onclick = () => openMemberProfile(+el.dataset.profile));
  // Issue #101: sanfter Hinweis auf automatisch erkannte inaktive Personen
  const inact = inactiveMembers();
  const panel = $('#teamPanel');
  if (panel && inact.length && !panel.dataset.inactShown) {
    panel.dataset.inactShown = '1';
    panel.insertAdjacentHTML('afterbegin', `<div class="alert info" style="margin-bottom:10px"><i data-lucide="user-clock"></i><span><b>${inact.length} Person(en) ohne aktuellen Dienst</b> (seit >90 Tagen nichts geplant): ${inact.map(x => esc(x.first)).join(', ')}. <button class="btn small ghost" id="inactReview" style="margin-left:6px">Prüfen</button></span></div>`);
    $('#inactReview').onclick = () => openMemberProfile(inact[0].id);
  }
  renderTeams(); icons();
}
function renderTeams() {
  const ts = teamsList(), single = members.filter(x => !teamMates(x).length).length;
  $('#teamCount').textContent = `${ts.length} Teams · ${single} ohne Team`;
  $('#teamPanel').innerHTML = ts.map(t => `<div class="team-card"><div class="th"><span>Team ${t.id}${teamHasAusb(t.ids) ? '' : ' <span class="badge warn">ohne AUSB</span>'}</span>
      <button class="icon-btn del" data-dissolve="${t.id}" aria-label="Team ${t.id} auflösen" title="Team auflösen"><i data-lucide="unlink"></i></button></div>
      ${t.ids.map(id => { const x = m(id); return `<div class="mr">${av(x)}<span>${esc(fullName(x))}</span>${x.ausb ? '<span class="badge">AUSB</span>' : ''}${x.available ? '' : '<span class="muted-s">abwesend</span>'}</div>`; }).join('')}</div>`).join('')
    || '<p class="muted">Noch keine Teams. Partner im Mitglieds-Dialog hinzufügen.</p>';
}
$('#q').oninput = renderMembers; $('#stufe').onchange = renderMembers;
$$('[data-filter]').forEach(b => b.onclick = () => { const f = b.dataset.filter; filt[f] = !filt[f]; b.setAttribute('aria-pressed', filt[f]); renderMembers(); });
$('#addMember').onclick = () => openMember(null);


/* ---------- Mitglieds-Dialog (Anlegen/Bearbeiten, Partner, Sperrtage) ---------- */
let mdraft = null, partnerQuery = '', partnerOpen = false;
function partnerCandidates(x) {
  const mine = x.team != null ? members.filter(y => y.team === x.team).length : 1, q = partnerQuery.trim().toLowerCase();
  return members.filter(p => p.id !== x.id && (x.team == null || p.team !== x.team))
    .filter(p => mine + (p.team != null ? members.filter(y => y.team === p.team).length : 1) <= 3)
    .filter(p => !q || `${p.first} ${p.last} ${p.cls}`.toLowerCase().includes(q))
    .sort((a, b) => (a.stufe === x.stufe ? 0 : 1) - (b.stufe === x.stufe ? 0 : 1) || (b.ausb - a.ausb)).slice(0, 30);
}
const pickerHTML = x => { const l = partnerCandidates(x); return l.length ? l.map(p => `<button data-partner="${p.id}">${av(p)}${esc(fullName(p))}<span class="cls">${esc(p.cls)}${p.ausb ? ' · AUSB' : ''}${teamMates(p).length ? ` · mit ${esc(teamMates(p).map(y => y.first).join(', '))}` : ''}</span></button>`).join('') : `<div class="muted" style="padding:12px 14px">Niemand passt (max. 3 pro Team).</div>`; };
function openMember(id) {
  partnerQuery = ''; partnerOpen = false;
  mdraft = id == null ? { first: '', last: '', cls: '', ausb: false, springer: false, available: true }
    : (() => { const x = m(id); if (!x) return null;
        // WICHTIG: ALLE gespeicherten Felder übernehmen (Name, Klasse, Ausbildungs-Status,
        // Datum, Kontakt, Springer, Verfügbarkeit) – sonst stehen beim Bearbeiten nur Leeren.
        return { id: x.id, first: x.first || '', last: x.last || '', cls: x.cls || '',
          ausb: !!x.ausb, springer: !!x.springer, available: x.available !== false,
          status: x.status || 'aktiv', joinDate: x.joinDate || null, leaveDate: x.leaveDate || null, statusLog: Array.isArray(x.statusLog) ? [...x.statusLog] : [],
          quali: x.quali || x.ausbildungsStatus || (x.inAusbildung === true ? 'ausbildung' : (x.ausb ? 'ausb' : 'helfer')),
          ausbildungsStatus: x.ausbildungsStatus || x.quali || (x.inAusbildung === true ? 'ausbildung' : (x.ausb ? 'ausb' : 'helfer')),
          ausbilderTeams: x.ausbilderTeams || [], ausbilderTeamLabels: x.ausbilderTeamLabels || [],
          ausbilderTeamPrefs: x.ausbilderTeamPrefs || [], ausbilderTeamsSpecified: !!x.ausbilderTeamsSpecified,
          wishPartners: Array.isArray(x.wishPartners) ? [...x.wishPartners] : [],
          ausbildungsDatum: x.ausbildungsDatum || null, kontakt: x.kontakt || '' };
      })();
  if (mdraft == null) { toast('Person nicht gefunden', true); return; }
  // Stufe/Klasse aus gespeicherter cls ableiten (z. B. "10-2" → Stufe 10, Klasse 2; "q3" → Q3)
  const splitCls = c => {
    const s = String(c || '').toLowerCase().trim();
    const q = s.match(/^q([1-4])/);
    if (q) return { stufe: 'Q' + q[1], klasse: '' };
    // Formate: "10-2", "10a"/"10b" (Buchstabe = Klasse), "10", "7-1"
    let mm = s.match(/^(1[0-3])(?:-(\d))?$/);
    if (mm) return { stufe: mm[1], klasse: mm[2] || '' };
    mm = s.match(/^(1[0-3])([a-d])(?:.*)?$/);
    if (mm) return { stufe: mm[1], klasse: '1' }; // "10a" → Stufe 10 (Buchstaben-Klassen ohne Ziffer-Parallelklasse: 1)
    mm = s.match(/^(7|8|9)(?:-(\d))?$/);
    if (mm) return { stufe: mm[1], klasse: mm[2] || '' };
    mm = s.match(/^(7|8|9)([a-d])(?:.*)?$/);
    if (mm) return { stufe: mm[1], klasse: '1' };
    return { stufe: '', klasse: '' };
  };
  mdraft.stufeKlasse = splitCls(mdraft.cls);
  const draw = () => {
    const x = id != null ? m(id) : null;
    const mates = x ? teamMates(x) : [], teamIds = x ? [x.id, ...mates.map(y => y.id)] : [];
    const myBlocks = x ? blocks.filter(b => b.to >= iso(TODAY) && affected(b.scope).includes(x.id)).sort((a, b) => a.from < b.from ? -1 : 1) : [];
    const sw = (k, t, s) => `<div class="set-line"><span>${t}<small>${s}</small></span><button class="switch" role="switch" aria-checked="${mdraft[k]}" data-mset="${k}" aria-label="${t}"></button></div>`;
    openModal(`<div class="p-head">${x ? av(x) : ''}<div><h3 id="mTitle">${x ? esc(fullName(x)) : 'Mitglied hinzufügen (Schnelleingabe)'}</h3>${x ? `<p class="muted-s">${x.total} Dienste gesamt · ${x.year} dieses Jahr</p>` : '<p class="lead" style="margin-bottom:8px">Neuen Schulsanitäter direkt erfassen und zur Kartei hinzufügen.</p>'}</div></div>
      <div class="form-row" style="margin-top:12px"><label>Vorname *<input class="inp" id="mFirst" value="${esc(mdraft.first)}" placeholder="z. B. Max" autocomplete="off" autofocus></label>
        <label>Nachname (optional)<input class="inp" id="mLast" value="${esc(mdraft.last)}" placeholder="z. B. Mustermann" autocomplete="off"></label>
        <label>Stufe<span class="select"><label class="sr-only" for="mStufe">Stufe</label><select class="inp" id="mStufe">
            <option value="" disabled ${mdraft.stufeKlasse.stufe ? '' : 'selected'}>Stufe …</option>
            ${['7','8','9','10','Q1','Q2','Q3','Q4'].map(s => `<option value="${s}" ${mdraft.stufeKlasse.stufe === s ? 'selected' : ''}>${s}</option>`).join('')}
          </select><i data-lucide="chevron-down"></i></span></label>
        <label id="mKlasseLabel" ${mdraft.stufeKlasse.klasse === undefined || /^Q/.test(mdraft.stufeKlasse.stufe) ? 'hidden' : ''}>Klasse<span class="select"><label class="sr-only" for="mKlasse">Klasse</label><select class="inp" id="mKlasse">
            <option value="" disabled ${mdraft.stufeKlasse.klasse ? '' : 'selected'}>Klasse …</option>
            ${['1','2','3','4'].map(k => `<option value="${k}" ${mdraft.stufeKlasse.klasse === k ? 'selected' : ''}>${k}</option>`).join('')}
          </select><i data-lucide="chevron-down"></i></span></label></div>
      ${sw('available', 'Verfügbar', 'Aus = krank/abwesend, wird nicht eingeplant')}
      <div class="set-row"><span>Status<small>pausiert/ausgetreten = nicht disponibel (#93)</small></span>
        <div class="select"><select id="mStatus">
          <option value="aktiv" ${(mdraft.status || 'aktiv') === 'aktiv' ? 'selected' : ''}>Aktiv</option>
          <option value="pausiert" ${mdraft.status === 'pausiert' ? 'selected' : ''}>Pausiert</option>
          <option value="ausgetreten" ${mdraft.status === 'ausgetreten' ? 'selected' : ''}>Ausgetreten</option>
        </select><i data-lucide="chevron-down"></i></div></div>
      <div class="set-row"><span>Eintritt am<small>seit wann dabei (#94)</small></span>
        <input class="inp" type="date" id="mJoinDate" style="max-width:170px" value="${mdraft.joinDate || ''}"></div>
      ${mdraft.status === 'ausgetreten' ? `<div class="set-row"><span>Austritt am<small>Abgangsdatum (#94)</small></span>
        <input class="inp" type="date" id="mLeaveDate" style="max-width:170px" value="${mdraft.leaveDate || ''}"></div>` : ''}
      ${sw('ausb', 'Ausgebildet (AUSB)', 'Sanitätsausbildung abgeschlossen – jedes Team braucht mindestens eine Person')}
      ${sw('springer', 'Springer', 'Springt bei Unterbesetzung ein')}
      <div class="set-row"><span>Qualifikation<small>AUSB / In Ausbildung / Helfer</small></span>
        <div class="select"><select id="mQuali">
          <option value="helfer" ${mdraft.quali === 'helfer' || (!mdraft.quali && !mdraft.ausb) ? 'selected' : ''}>Helfer</option>
          <option value="ausbildung" ${mdraft.quali === 'ausbildung' ? 'selected' : ''}>In Ausbildung</option>
          <option value="ausb" ${mdraft.quali === 'ausb' || (!mdraft.quali && mdraft.ausb) ? 'selected' : ''}>Vollständig (AUSB)</option>
        </select><i data-lucide="chevron-down"></i></div></div>
      <div class="set-row"><span>AUSB-Datum<small>seit wann vollständig ausgebildet</small></span>
        <input class="inp" type="date" id="mAusbDatum" style="max-width:170px" value="${mdraft.ausbildungsDatum || ''}"></div>
      <div class="set-row"><span>Kontakt<small>Schüler-E-Mail / Telefon (optional)</small></span>
        <input class="inp" id="mKontakt" style="max-width:220px" value="${esc(mdraft.kontakt || '')}" autocomplete="off"></div>
      ${x ? timetableEditorHtml(x, mdraft) : ''}
      ${x ? `<div class="sub-h" style="margin-top:18px">Team-Partner <small>${mates.length}/2 · Team = ${teamIds.length} Pers.</small></div>
        ${mates.length ? mates.map(p => `<div class="prow">${av(p)}<div class="t"><span>${esc(fullName(p))} ${p.ausb ? '<span class="badge">AUSB</span>' : ''}</span><small>Klasse ${esc(p.cls)}${p.available ? '' : ' · abwesend'}</small></div>
          <button class="icon-btn del" data-unpartner="${p.id}" aria-label="${esc(p.first)} als Partner entfernen"><i data-lucide="user-minus"></i></button></div>`).join('') : '<p class="muted">Noch kein Team – wird nur als Springer/Einzelperson geplant.</p>'}
        ${mates.length && !teamHasAusb(teamIds) ? `<div class="alert"><i data-lucide="octagon-alert"></i><span>Team ohne ausgebildete Person – der Algorithmus plant es nicht ein.</span></div>` : ''}
        ${(mdraft.quali || x?.quali) === 'ausbildung' ? `<div class="sub-h" style="margin-top:18px">Wunschpartner für Schichten <small>lockere Präferenz</small></div>
          <p class="muted-s" style="margin:4px 0 6px">Mit welchen Personen möchtest du gerne gemeinsam in einer Schicht stehen? Das ist eine <b>lockere Regel</b> – anders als feste Teams kann der Planer davon abweichen, wenn es nötig ist.</p>
          <div class="picker" id="wishPicker" style="max-height:220px;overflow:auto">
            ${members.filter(p => p.id !== x?.id).sort((a, b) => fullName(a).localeCompare(fullName(b), 'de')).map(p => {
              const on = (mdraft.wishPartners || []).includes(p.id);
              return `<button data-wish="${p.id}" aria-pressed="on">${av(p)}${esc(fullName(p))}<span class="cls">${esc(p.cls)}${p.ausb ? ' · AUSB' : ''}${p.quali === 'ausbildung' ? ' · AZUBI' : ''}</span><span class="check ${on ? 'yes' : ''}" style="width:24px;height:24px;margin-left:6px">${on ? '<i data-lucide="check"></i>' : ''}</span></button>`;
            }).join('') || '<p class="muted">Noch keine anderen Mitglieder angelegt.</p>'}
          </div>` : ''}
        ${mates.length < 2 ? `<button class="btn ghost wide" id="addPartner" style="margin-top:8px" aria-expanded="${partnerOpen}"><i data-lucide="user-plus"></i>Partner hinzufügen</button>
          ${partnerOpen ? `<div class="search" style="margin:8px 0 0;max-width:none"><i data-lucide="search"></i><label class="sr-only" for="pq">Partner suchen</label><input id="pq" type="search" placeholder="Name oder Klasse" value="${esc(partnerQuery)}" autocomplete="off"></div><div class="picker" id="pPicker">${pickerHTML(x)}</div>` : ''}` : ''}
        <div class="sub-h" style="margin-top:18px">Sperrtage &amp; Verhinderungen <small>${myBlocks.length} anstehend</small></div>
        <div style="margin-top:8px">${myBlocks.map(blockRow).join('') || '<p class="muted">Keine anstehenden Sperrtage.</p>'}</div>
        <button class="btn ghost wide" data-new-block-person="${x.id}"><i data-lucide="calendar-x"></i>Sperrtag eintragen (Person/Team verhindert)</button>`
      : `<p class="muted-s" style="margin-top:14px">Tipp: Nach dem Anlegen kannst du hier Teampartner und individuelle Sperrtage eintragen (an denen die Person oder ihr Team verhindert ist).</p>`}
      <div class="modal-actions">${x ? `<button class="btn danger" id="mDel" style="margin-right:auto"><i data-lucide="trash-2"></i>Löschen</button>` : ''}
        <button class="btn ghost" data-close>Abbrechen</button><button class="btn primary" id="mSave"><i data-lucide="check"></i>${x ? 'Speichern' : 'Hinzufügen'}</button></div>`, { refresh: draw });
    $('#mFirst').oninput = e => mdraft.first = e.target.value; $('#mLast').oninput = e => mdraft.last = e.target.value;
    // Stufe/Klasse-Dropdowns: Q1-Q4 haben keine Klassen
    const syncKlasseVisibility = () => {
      const isQ = /^Q/.test(mdraft.stufeKlasse.stufe);
      const lab = $('#mKlasseLabel');
      if (lab) lab.hidden = isQ;
      if (isQ) mdraft.stufeKlasse.klasse = '';
    };
    $('#mStufe').onchange = e => { mdraft.stufeKlasse.stufe = e.target.value; syncKlasseVisibility(); };
    const mq = $('#mQuali'); if (mq) mq.onchange = e => { mdraft.quali = e.target.value; };
    const ms = $('#mStatus'); if (ms) ms.onchange = e => { mdraft.status = e.target.value; draw(); };
    const mj = $('#mJoinDate'); if (mj) mj.onchange = e => { mdraft.joinDate = e.target.value || null; };
    const ml = $('#mLeaveDate'); if (ml) ml.onchange = e => { mdraft.leaveDate = e.target.value || null; };
    const mad = $('#mAusbDatum'); if (mad) mad.onchange = e => { mdraft.ausbildungsDatum = e.target.value || null; };
    const mk = $('#mKontakt'); if (mk) mk.oninput = e => { mdraft.kontakt = e.target.value; };
    $('#mKlasse').onchange = e => { mdraft.stufeKlasse.klasse = e.target.value; };
    bindTimetableEditor(mdraft);
    $$('[data-mset]').forEach(b => b.onclick = () => { const k = b.dataset.mset; mdraft[k] = !mdraft[k]; b.setAttribute('aria-checked', mdraft[k]); });
    $$('#wishPicker [data-wish]').forEach(b => b.onclick = () => {
      const wid = +b.dataset.wish;
      const list = mdraft.wishPartners || (mdraft.wishPartners = []);
      const idx = list.indexOf(wid);
      if (idx >= 0) list.splice(idx, 1); else list.push(wid);
      const on = list.includes(wid);
      b.setAttribute('aria-pressed', on);
      b.querySelector('.check')?.classList.toggle('yes', on);
      b.querySelector('.check i')?.replaceWith(document.createTextNode(on ? '✓' : ''));
    });
    $$('[data-partner]').forEach(b => b.onclick = () => { const p = m(+b.dataset.partner); if (linkPartner(x, p)) { partnerOpen = false; partnerQuery = ''; save(); renderAll(); draw(); toast(`${x.first} & ${p.first} sind jetzt ein Team`); } });
    $$('[data-unpartner]').forEach(b => b.onclick = () => { const p = m(+b.dataset.unpartner); unlinkPartner(p); save(); renderAll(); draw(); toast(`${p.first} aus dem Team entfernt`); });
    const add = $('#addPartner'); if (add) add.onclick = () => { partnerOpen = !partnerOpen; draw(); $('#pq')?.focus(); };
    const pq = $('#pq'); if (pq) pq.oninput = () => { partnerQuery = pq.value; $('#pPicker').innerHTML = pickerHTML(x); $$('#pPicker [data-partner]').forEach(b => b.onclick = () => { const p = m(+b.dataset.partner); if (linkPartner(x, p)) { partnerOpen = false; partnerQuery = ''; save(); renderAll(); draw(); toast(`${x.first} & ${p.first} sind jetzt ein Team`); } }); icons(); };
    $('#mSave').onclick = () => {
      const first = mdraft.first.trim();
      const last = mdraft.last.trim();
      const stufe = (mdraft.stufeKlasse?.stufe || '').trim();
      const klasse = (mdraft.stufeKlasse?.klasse || '').trim();
      if (!first) { toast('Bitte mindestens einen Vornamen angeben', true); $('#mFirst')?.focus(); return; }
      if (!stufe) { toast('Bitte eine Stufe wählen', true); $('#mStufe')?.focus(); return; }
      const isQ = /^Q/.test(stufe);
      if (!isQ && !klasse) { toast('Bitte eine Klasse (1–4) wählen', true); $('#mKlasse')?.focus(); return; }
      // Klasse im Format "Stufe-Klasse" (z. B. 10-2) bzw. nur Stufe bei Q1-Q4
      const cls = isQ ? stufe.toLowerCase() : `${stufe}-${klasse}`.toLowerCase();
      const qualiVal = $('#mQuali')?.value || mdraft.quali || (mdraft.ausb ? 'ausb' : 'helfer');
      const cleanData = { ...mdraft, first, last: last || '-', cls, quali: qualiVal, ausbildungsStatus: qualiVal, inAusbildung: qualiVal === 'ausbildung', ausb: qualiVal === 'ausb', ausbilderTeams: mdraft.ausbilderTeams || [], ausbilderTeamLabels: mdraft.ausbilderTeamLabels || [], ausbilderTeamPrefs: mdraft.ausbilderTeamPrefs || [], ausbilderTeamsSpecified: !!mdraft.ausbilderTeamsSpecified, ausbildungsDatum: qualiVal === 'ausb' ? ($('#mAusbDatum')?.value || mdraft.ausbildungsDatum || null) : null, kontakt: ($('#mKontakt')?.value ?? mdraft.kontakt ?? ''), wishPartners: Array.isArray(mdraft.wishPartners) ? [...mdraft.wishPartners] : [], status: $('#mStatus')?.value || mdraft.status || 'aktiv', joinDate: $('#mJoinDate')?.value || mdraft.joinDate || null, leaveDate: mdraft.status === 'ausgetreten' ? ($('#mLeaveDate')?.value || mdraft.leaveDate || null) : null };
      const saved = upsertMember(cleanData, id);
      // Issue #179/#184: Stundenplan persistieren (nur wenn Abweichungen existieren);
      // ttMeta vermerkt, welche Slots von Hand gesetzt sind (individual) vs. aus der Klasse.
      const ttSlots = mdraft.ttSlots || {};
      const hasSlots = Object.values(ttSlots).some(d => Object.keys(d).length);
      timetables = (timetables || []).filter(t => !(t.memberId === saved.id && (t.validFrom || '') === (mdraft.ttValidFrom || iso(TODAY))));
      if (hasSlots) timetables.push({ id: Date.now(), memberId: saved.id, validFrom: mdraft.ttValidFrom || iso(TODAY), validTo: null, slots: ttSlots, meta: mdraft.ttMeta || {} });
      save();
      renderAll();
      if (id == null) { toast(`${saved.first} angelegt`); openMember(saved.id); } else { closeModal(); toast('Änderungen gespeichert'); }
    };
    const del = $('#mDel'); if (del) del.onclick = () => askDelete(id);
  };
  draw();
}
function askDelete(id) {
  const x = m(id); if (!x) return;
  confirmBox(`${fullName(x)} löschen?`, 'Die Person wird aus Team, Sperrtagen und kommenden Plantagen entfernt (betroffene Tage werden als Konflikt markiert). Das lässt sich nur über ein Backup rückgängig machen.', 'Endgültig löschen',
    () => { deleteMember(id); renderAll(); toast(`${x.first} gelöscht`); });
}


/* ---------- Krankmeldung-Dialog (Issue #61: über Morgen-Notfall-Modul einrichten) ---------- */
function openSickModal({ date } = {}) {
  const d = date || iso(selected >= TODAY ? selected : TODAY);
  const entry = plan[d];
  const candidates = (entry?.team || []).filter(id => m(id) && !isSickOn(id, d));
  const existing = (entry?.team || []).filter(id => isSickOn(id, d));
  if (!candidates.length && !existing.length) {
    toast(d === iso(TODAY) ? 'Heute ist niemand eingeteilt – keine Person zum Krankmelden.' : 'An diesem Tag ist niemand eingeteilt.', true);
    return;
  }
  openModal(`<h3 id="mTitle" style="color:var(--red)"><i data-lucide="thermometer" style="vertical-align:-3px"></i> Krankmeldung</h3>
    <p class="lead">Person für den ${fmt(parse(d))} als erkrankt melden. Die Person wird aus dem heutigen Dienst genommen und es wird automatisch ein Ersatz gesucht.</p>
    ${existing.length ? `<div class="alert info"><i data-lucide="thermometer"></i><span>Bereits krank gemeldet: <b>${existing.map(id => esc(fullName(m(id)))).join(', ')}</b></span></div>` : ''}
    <div class="sub-h">Wer ist krank?</div>
    <div class="list">${candidates.map(id => {
      const x = m(id);
      return `<div class="prow" style="border-bottom:1px solid var(--line);padding:8px 0">
        ${av(x)}<div class="t"><span><b>${esc(fullName(x))}</b>${x.ausb ? ' <span class="badge">AUSB</span>' : ''}</span><small>Klasse ${esc(x.cls)}</small></div>
        <button class="btn small danger" data-sick-person="${id}" data-sick-day="${d}"><i data-lucide="thermometer"></i>Krank melden</button>
      </div>`;
    }).join('') || '<p class="muted" style="padding:10px 0">Alle eingeteilten Personen sind bereits krank gemeldet.</p>'}
    </div>
    <div class="modal-actions" style="margin-top:16px"><button class="btn ghost" data-close>Schließen</button></div>`);
  $$('[data-sick-person]').forEach(b => b.onclick = () => {
    const id = +b.dataset.sickPerson, day = b.dataset.sickDay;
    const x = m(id);
    addSickLeave(id, day, day, '');
    closeModal();
    // Automatisch Ersatz über das Morgen-Notfall-Modul suchen (bekannte Regeln: AUSB zuerst, wenig Last)
    const after = evaluate(parse(day));
    const stillAbsent = after?.hit || [];
    save(); renderAll();
    toast(`${x.first} als krank gemeldet`);
    if (stillAbsent.length) {
      setTimeout(() => openSubstituteModal(stillAbsent, parse(day)), 300);
    } else {
      setTimeout(() => openSubstituteModal([id], parse(day)), 300);
    }
  });
  icons();
}


/* ---------- Sperrtag-Dialog (Tages- & Stundenblöcke) ---------- */
let draft = null;
const CLASSES = () => [...new Set(members.map(x => x.cls))].sort((a, b) => parseInt(a) - parseInt(b) || a.localeCompare(b));
function openBlockModal({ date, personId } = {}) {
  const d = date || iso(selected >= TODAY ? selected : TODAY), p = personId != null ? m(personId) : null;
  const defaultCls = CLASSES()[0] || '';
  draft = {
    type: 'Verhindert',
    title: '',
    from: d,
    to: d,
    hour: '', // '' = ganztägig, oder 1..7
    kind: p ? 'person' : (defaultCls ? 'class' : 'person'),
    value: p ? [p.id] : (defaultCls ? defaultCls : (members[0] ? [members[0].id] : [])),
    q: '',
    weekly: { days: [new Date().getDay() || 1] }, // für Typ „Generell verhindert"
    returnTo: personId
  };
  openModal(`<h3 id="mTitle">Sperrtag eintragen</h3>
    <p class="lead">Sperrt eine Person oder ihr gesamtes Team an bestimmten Tagen (Verhinderung, Krankheit, Termin). Für regelmäßig wiederkehrende Ausfälle (z. B. „jeden Montag ganztags nicht da") wähle „Generell verhindert". Klausuren &amp; Klassenarbeiten werden separat gepflegt.</p>
    <span class="form-label">Art</span><div class="chips" role="group" aria-label="Art">${Object.keys(BTYPES).map(t => `<button class="fchip" aria-pressed="${t === draft.type}" data-bt="${t}"><i data-lucide="${BTYPES[t].icon}"></i>${t}</button>`).join('')}</div>
    <label><span class="form-label">Bezeichnung</span><input class="inp" id="bTitle" placeholder="z. B. Arzttermin, Krankheit, Klassenfahrt" autocomplete="off"></label>
    <div id="bWeeklyBox" hidden>
      <span class="form-label">Wöchentlich verhindert an diesen Tagen</span>
      <div class="chips" id="bWeeklyDays" role="group" aria-label="Wochentage"></div>
      <p class="muted-s" style="margin-top:6px">Diese Sperre gilt unbefristet – alle ausgewählten Wochentage werden in der Planung automatisch ignoriert, solange die Sperre besteht.</p>
    </div>
    <div class="form-row" id="bDateRow">
      <label><span class="form-label">Von</span><input class="inp" type="date" id="bFrom" value="${draft.from}"></label>
      <label><span class="form-label">Bis</span><input class="inp" type="date" id="bTo" value="${draft.to}"></label>
      <label><span class="form-label">Zeitraum / Schulstunde</span>
        <select class="inp" id="bHour">
          <option value="">Ganztägig gesperrt</option>
          ${SCHOOL_HOURS.map(h => `<option value="${h.h}">${h.label}</option>`).join('')}
        </select>
      </label>
    </div>
    <span class="form-label">Gilt für</span>
    <div class="seg" id="bKind" role="group" aria-label="Gilt für">${[['stufe', 'Stufe'], ['class', 'Klasse'], ['person', 'Personen']].map(([k, l]) => `<button aria-pressed="${k === draft.kind}" data-bk="${k}">${l}</button>`).join('')}</div>
    <div id="bScope" style="margin-top:10px"></div><div class="affect" id="bAffect" aria-live="polite"></div>
    <div class="modal-actions"><button class="btn ghost" id="bCancel">Abbrechen</button><button class="btn primary" id="bSave"><i data-lucide="lock"></i>Sperre speichern</button></div>`);
  $$('[data-bt]').forEach(b => b.onclick = () => {
    draft.type = b.dataset.bt;
    $$('[data-bt]').forEach(x => x.setAttribute('aria-pressed', x === b));
    // „Generell verhindert" zeigt Wochentags-Auswahl statt Datumsbereich
    const weekly = !!BTYPES[draft.type]?.weekly;
    $('#bWeeklyBox').hidden = !weekly;
    $('#bDateRow').hidden = weekly;
    if (weekly) renderWeeklyDays();
    renderAffect();
  });
  $('#bTitle').oninput = e => draft.title = e.target.value;
  $('#bFrom').onchange = e => { draft.from = e.target.value; if (draft.to < draft.from) { draft.to = draft.from; $('#bTo').value = draft.to; } renderAffect(); };
  $('#bTo').onchange = e => { draft.to = e.target.value; renderAffect(); };
  $('#bHour').onchange = e => { draft.hour = e.target.value; renderAffect(); };
  $$('[data-bk]').forEach(b => b.onclick = () => {
    draft.kind = b.dataset.bk; $$('[data-bk]').forEach(x => x.setAttribute('aria-pressed', x === b));
    draft.value = draft.kind === 'stufe' ? 10 : draft.kind === 'class' ? (CLASSES()[0] || '') : (draft.returnTo != null ? [draft.returnTo] : (members[0] ? [members[0].id] : []));
    renderScope();
  });
  $('#bSave').onclick = saveBlock;
  $('#bCancel').onclick = () => { if (draft.returnTo != null) openMember(draft.returnTo); else closeModal(); };
  renderScope();
}
function renderScope() {
  const el = $('#bScope');
  if (draft.kind === 'stufe') el.innerHTML = `<div class="chips">${[[7,'7'],[8,'8'],[9,'9'],[10,'10'],[11,'Q1'],[12,'Q2'],[13,'Q3'],[14,'Q4']].map(([s,l]) => `<button class="fchip" aria-pressed="${+draft.value === s}" data-sv="${s}">Stufe ${l}</button>`).join('')}</div>`;
  else if (draft.kind === 'class') el.innerHTML = `<div class="chips">${CLASSES().map(c => `<button class="fchip" aria-pressed="${draft.value === c}" data-sv="${c}">${esc(c)}</button>`).join('')}</div>`;
  else el.innerHTML = `<div class="search" style="margin-bottom:8px;max-width:none"><i data-lucide="search"></i><label class="sr-only" for="bq">Personen suchen</label><input id="bq" type="search" placeholder="Personen suchen" autocomplete="off" value="${esc(draft.q)}"></div><div class="picker" id="bPeople"></div>`;
  $$('[data-sv]').forEach(b => b.onclick = () => { draft.value = draft.kind === 'stufe' ? +b.dataset.sv : b.dataset.sv; $$('[data-sv]').forEach(x => x.setAttribute('aria-pressed', x === b)); renderAffect(); });
  if (draft.kind === 'person') { $('#bq').oninput = e => { draft.q = e.target.value; renderPeople(); }; renderPeople(); }
  icons(); renderAffect();
}
function renderPeople() {
  const q = draft.q.trim().toLowerCase();
  const list = members.filter(x => !q || `${x.first} ${x.last} ${x.cls}`.toLowerCase().includes(q)).sort((a, b) => (draft.value.includes(b.id) - draft.value.includes(a.id)) || a.stufe - b.stufe);
  $('#bPeople').innerHTML = list.map(x => { const on = draft.value.includes(x.id);
    return `<button data-sp="${x.id}" aria-pressed="${on}">${av(x)}${esc(fullName(x))}<span class="cls">${esc(x.cls)}</span><span class="check ${on ? 'yes' : ''}" style="width:26px;height:26px;margin-left:6px">${on ? '<i data-lucide="check"></i>' : ''}</span></button>`; }).join('');
  $$('[data-sp]').forEach(b => b.onclick = () => { const id = +b.dataset.sp; draft.value = draft.value.includes(id) ? draft.value.filter(v => v !== id) : [...draft.value, id]; renderPeople(); renderAffect(); });
  icons();
}
function renderWeeklyDays() {
  const el = $('#bWeeklyDays');
  if (!el) return;
  const days = ['Mo', 'Di', 'Mi', 'Do', 'Fr']; // Schultage (JS: 1..5)
  el.innerHTML = days.map((d, i) => {
    const dow = i + 1, on = draft.weekly.days.includes(dow);
    return `<button class="fchip" aria-pressed="${on}" data-wd="${dow}">${d}</button>`;
  }).join('');
  $$('[data-wd]').forEach(b => b.onclick = () => {
    const dow = +b.dataset.wd;
    draft.weekly.days = draft.weekly.days.includes(dow)
      ? draft.weekly.days.filter(x => x !== dow)
      : [...draft.weekly.days, dow];
    b.setAttribute('aria-pressed', draft.weekly.days.includes(dow));
    renderAffect();
  });
}
function draftConflicts(ids) {
  // Für wöchentliche Sperren: Konflikte in den nächsten 60 Tagen zählen
  if (BTYPES[draft.type]?.weekly) {
    let n = 0;
    for (let i = 0; i < 60; i++) {
      const d = addDays(TODAY, i);
      if (!isSchool(d) || !draft.weekly.days.includes(d.getDay())) continue;
      const e = plan[iso(d)];
      if (e && e.team.some(id => ids.includes(id))) n++;
    }
    return n;
  }
  let n = 0, d = parse(draft.from); const end = parse(draft.to);
  while (d <= end) { const e = plan[iso(d)]; if (isSchool(d) && e && e.team.some(id => ids.includes(id))) n++; d = addDays(d, 1); }
  return n;
}
function renderAffect() {
  const ids = affected({ kind: draft.kind, value: draft.value }), conf = draftConflicts(ids);
  const names = ids.slice(0, 5).map(id => m(id).first).join(', ') + (ids.length > 5 ? ` +${ids.length - 5}` : '');
  $('#bAffect').innerHTML = `<b>${ids.length} ${ids.length === 1 ? 'Sani' : 'Sanis'} gesperrt</b><span class="names">${esc(names) || 'Noch niemand ausgewählt'}</span>
    ${conf ? `<span class="w">${conf} geplante(r) Dienst(e) kollidieren – danach Plan neu generieren</span>` : ids.length ? `<span class="g">Keine Kollision mit dem aktuellen Plan</span>` : ''}`;
}
function saveBlock() {
  const ids = affected({ kind: draft.kind, value: draft.value });
  const isWeekly = !!BTYPES[draft.type]?.weekly;
  if (!isWeekly && !draft.from) { toast('Bitte ein Datum wählen', true); return; }
  if (isWeekly && !draft.weekly.days.length) { toast('Bitte mindestens einen Wochentag wählen', true); return; }
  if (!ids.length) { toast('Bitte mindestens eine Person wählen', true); return; }
  const b = {
    id: Date.now(),
    type: draft.type,
    title: draft.title.trim() || (isWeekly ? 'Generell verhindert' : draft.type),
    from: isWeekly ? iso(TODAY) : draft.from,
    to: isWeekly ? '9999-12-31' : (draft.to < draft.from ? draft.from : draft.to),
    hour: draft.hour ? +draft.hour : null,
    scope: { kind: draft.kind, value: draft.kind === 'person' ? [...draft.value] : draft.value }
  };
  if (isWeekly) b.weekly = { enabled: true, days: [...draft.weekly.days] };
  const conf = draftConflicts(ids);
  blocks.push(b); save();
  if (!isWeekly) {
    viewMonth = new Date(parse(b.from).getFullYear(), parse(b.from).getMonth(), 1); selected = parse(b.from);
  }
  renderAll();
  if (draft.returnTo != null) openMember(draft.returnTo); else closeModal();
  toast(conf ? `Gespeichert · ${conf} Konflikt(e) im Plan` : 'Sperre gespeichert', !!conf);
}

/* ---------- Issue #179/#183: Stundenplan-Editor pro Person ---------- */
// Slot-Status: 'frei' (nicht da), 'sport' (Sport – nicht alarmierbar), 'nachVereinbarung'
const SLOT_KINDS = {
  anwesend: { label: 'Anwesend', icon: 'user-check', color: 'var(--green)' },
  frei: { label: 'Frei', icon: 'user-x', color: 'var(--red)' },
  sport: { label: 'Sport', icon: 'volleyball', color: 'var(--orange)' },
  nachVereinbarung: { label: 'Nach Vereinbarung', icon: 'handshake', color: 'var(--orange)' },
};
const WD_KEYS = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];

function timetableEditorHtml(x, mdraft) {
  const isOberstufe = /^q/.test(String(x.cls || '').toLowerCase());
  const tt = timetableFor(x.id, TODAY) || { slots: {} };
  mdraft.ttSlots = mdraft.ttSlots || JSON.parse(JSON.stringify(tt.slots || {}));
  mdraft.ttMeta = mdraft.ttMeta || JSON.parse(JSON.stringify(tt.meta || {}));
  mdraft.ttValidFrom = mdraft.ttValidFrom || tt.validFrom || iso(TODAY);
  const hours = (settings.schoolDay && settings.schoolDay.length ? settings.schoolDay : [{ h: 1 }, { h: 2 }, { h: 3 }, { h: 4 }, { h: 5 }, { h: 6 }, { h: 7 }]).map(h => h.h);
  const cells = [1, 2, 3, 4, 5].map(day => {
    const daySlots = mdraft.ttSlots[String(day)] || {};
    const dayMeta = mdraft.ttMeta?.[String(day)] || {};
    const row = hours.map(h => {
      const v = daySlots[String(h)] || 'anwesend';
      const k = SLOT_KINDS[v] || SLOT_KINDS.anwesend;
      const fromClass = dayMeta[String(h)] === 'class';
      return `<button type="button" class="tt-cell ${fromClass ? 'tt-from-class' : ''}" data-tt="${day}:${h}" title="Klicken zum Wechseln: Anwesend → Frei → Sport → Nach Vereinbarung${fromClass ? ' · von Klasse übernommen' : ''}" style="border-color:${k.color};color:${k.color}" aria-label="${WD_KEYS[day]} ${h}. Stunde: ${k.label}${fromClass ? ' (Klasse)' : ''}">${h}${v !== 'anwesend' ? `<small>${k.label}${fromClass ? '*' : ''}</small>` : ''}</button>`;
    }).join('');
    return `<div class="tt-row"><span class="tt-day">${WD_KEYS[day]}</span>${row}</div>`;
  }).join('');
  const oberstufeNote = isOberstufe ? `<div class="alert info" style="margin:8px 0 0"><i data-lucide="info"></i><span>Oberstufe: dein Stundenplan ist individuell – Klassen-Sync gibt es hier nicht.</span></div>` : '';
  const legend = Object.values(SLOT_KINDS).map(k => `<span style="color:${k.color}"><i data-lucide="${k.icon}" style="width:12px;height:12px;vertical-align:-2px"></i> ${k.label}</span>`).join(' · ');
  return `<div class="sub-h" style="margin-top:18px">Stundenplan <small>Abweichungen vom vollen Tag</small></div>${oberstufeNote}
    <p class="muted-s" style="margin:4px 0 6px">Klicke auf eine Zelle, um den Status zu wechseln. <b>Sport</b> = nicht alarmierbar (Spinde/Halle) – an diesen Stunden wird nicht eingeteilt.</p>
    <div class="tt-grid">${cells}</div>
    <div class="muted-s" style="margin-top:4px;font-size:.85em">${legend}</div>
    <div class="form-row" style="margin-top:8px;gap:8px">
      <label>Gültig ab<input class="inp" type="date" id="ttValidFrom" value="${mdraft.ttValidFrom}" style="max-width:150px"></label>
      <button class="btn ghost small" id="ttClear" style="margin-left:auto"><i data-lucide="rotate-ccw"></i>Alle zurücksetzen</button>
    </div>`;
}

function bindTimetableEditor(mdraft) {
  $$('[data-tt]').forEach(b => b.onclick = () => {
    const [day, hour] = b.dataset.tt.split(':');
    const cycle = ['anwesend', 'frei', 'sport', 'nachVereinbarung'];
    const daySlots = mdraft.ttSlots[day] || (mdraft.ttSlots[day] = {});
    const cur = daySlots[hour] || 'anwesend';
    const next = cycle[(cycle.indexOf(cur) + 1) % cycle.length];
    if (next === 'anwesend') delete daySlots[hour]; else daySlots[hour] = next;
    // Slot als Individual-Slot markieren (Issue #184): Klassen-Sync überschreibt
    // nur classSet-Slots, Individual-Abweichungen bleiben.
    const meta = mdraft.ttMeta[day] || (mdraft.ttMeta[day] = {});
    if (next === 'anwesend') delete meta[hour]; else meta[hour] = 'individual';
    // Zelle neu zeichnen
    const k = SLOT_KINDS[next];
    b.style.borderColor = k.color; b.style.color = k.color;
    b.innerHTML = hour + (next !== 'anwesend' ? `<small>${k.label}</small>` : '');
    b.setAttribute('aria-label', `${WD_KEYS[+day]} ${hour}. Stunde: ${k.label}`);
    icons();
  });
  const clr = $('#ttClear'); if (clr) clr.onclick = () => { mdraft.ttSlots = {}; mdraft.ttMeta = {}; openMemberRedraw(); };
  const vf = $('#ttValidFrom'); if (vf) vf.onchange = () => { mdraft.ttValidFrom = vf.value || iso(TODAY); };
}
// Neu zeichnen des offenen Mitglieds-Modals (nach Reset etc.)
function openMemberRedraw() { if (modalRefresh) modalRefresh(); }

/* ---------- Issue #184: Klassen-Stundenplan (Slots für die ganze Klasse) ---------- */
let classTT = null; // { cls, stufe, slots, meta, validFrom }
function openClassTimetable() {
  // Issue #187: Q1–Q4 haben individuelle Stundenpläne – kein Klassen-Sync
  const clss = [...new Set(members.map(x => x.cls))].filter(c => !/^q/.test(String(c).toLowerCase())).sort();
  if (!clss.length) { toast('Keine Klassen der Unter-/Mittelstufe – in der Oberstufe pflegt jeder seinen Plan selbst', true); return; }
  classTT = { cls: clss[0], slots: {}, meta: {}, validFrom: iso(TODAY) };
  const draw = () => {
    const hours = (settings.schoolDay && settings.schoolDay.length ? settings.schoolDay : [{ h: 1 }, { h: 2 }, { h: 3 }, { h: 4 }, { h: 5 }, { h: 6 }, { h: 7 }]).map(h => h.h);
    const affected = members.filter(x => x.cls === classTT.cls);
    const cells = [1, 2, 3, 4, 5].map(day => {
      const daySlots = classTT.slots[String(day)] || {};
      const row = hours.map(h => {
        const v = daySlots[String(h)] || 'anwesend';
        const k = SLOT_KINDS[v] || SLOT_KINDS.anwesend;
        return `<button type="button" class="tt-cell" data-ctt="${day}:${h}" style="border-color:${k.color};color:${k.color}" aria-label="${WD_KEYS[day]} ${h}. Stunde: ${k.label}">${h}${v !== 'anwesend' ? `<small>${k.label}</small>` : ''}</button>`;
      }).join('');
      return `<div class="tt-row"><span class="tt-day">${WD_KEYS[day]}</span>${row}</div>`;
    }).join('');
    openModal(`<h3 id="mTitle"><i data-lucide="users" style="vertical-align:-3px"></i> Klassen-Stundenplan</h3>
      <p class="lead">Slots, die du hier setzt, gelten für <b>alle ${affected.length} Personen der gewählten Klasse</b>. Individuelle Abweichungen, die jemand im eigenen Stundenplan von Hand gesetzt hat (ohne Klassen-Herkunft), bleiben erhalten.</p>
      <div class="set-row"><span>Klasse<small>${affected.length} Personen betroffen</small></span>
        <div class="select"><select id="cttCls">${clss.map(c => `<option ${c === classTT.cls ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select><i data-lucide="chevron-down"></i></div></div>
      <div class="form-row" style="margin-top:8px"><label>Gültig ab<input class="inp" type="date" id="cttFrom" value="${classTT.validFrom}" style="max-width:150px"></label></div>
      <div class="tt-grid" style="margin-top:8px">${cells}</div>
      <p class="muted-s" style="margin-top:6px">Klick wechselt: Anwesend → Frei → Sport → Nach Vereinbarung.</p>
      <div class="modal-actions"><button class="btn ghost" data-close>Abbrechen</button><button class="btn primary" id="cttSave"><i data-lucide="check"></i>Für Klasse übernehmen</button></div>`, { refresh: draw });
    $('#cttCls').onchange = e => { classTT.cls = e.target.value; classTT.slots = {}; classTT.meta = {}; draw(); };
    $('#cttFrom').onchange = e => { classTT.validFrom = e.target.value || iso(TODAY); };
    $$('[data-ctt]').forEach(b => b.onclick = () => {
      const [day, hour] = b.dataset.ctt.split(':');
      const cycle = ['anwesend', 'frei', 'sport', 'nachVereinbarung'];
      const daySlots = classTT.slots[day] || (classTT.slots[day] = {});
      const dayMeta = classTT.meta[day] || (classTT.meta[day] = {});
      const cur = daySlots[hour] || 'anwesend';
      const next = cycle[(cycle.indexOf(cur) + 1) % cycle.length];
      if (next === 'anwesend') { delete daySlots[hour]; delete dayMeta[hour]; } else { daySlots[hour] = next; dayMeta[hour] = 'class'; }
      const k = SLOT_KINDS[next];
      b.style.borderColor = k.color; b.style.color = k.color;
      b.innerHTML = hour + (next !== 'anwesend' ? `<small>${k.label}</small>` : '');
      icons();
    });
    $('#cttSave').onclick = () => {
      const affected2 = members.filter(x => x.cls === classTT.cls);
      const vf = classTT.validFrom;
      let updated = 0;
      affected2.forEach(p => {
        // Bestehenden wirksamen Stundenplan der Person laden
        const existing = timetableFor(p.id, TODAY);
        const slots = JSON.parse(JSON.stringify(existing?.slots || {}));
        const meta = JSON.parse(JSON.stringify(existing?.meta || {}));
        // Klassen-Sync: nur classSet-Plätze und leere Plätze ändern
        Object.entries(classTT.slots).forEach(([day, hs]) => {
          slots[day] = slots[day] || {};
          meta[day] = meta[day] || {};
          Object.entries(hs).forEach(([hour, v]) => {
            const isIndividual = meta[day]?.[hour] === 'individual';
            if (isIndividual) return; // Individual-Abweichung nicht überschreiben
            if (v === 'anwesend') { delete slots[day][hour]; delete meta[day][hour]; }
            else { slots[day][hour] = v; meta[day][hour] = 'class'; }
          });
        });
        // Alten Eintrag mit gleichem validFrom ersetzen
        timetables = (timetables || []).filter(t => !(t.memberId === p.id && (t.validFrom || '') === vf));
        const hasAny = Object.values(slots).some(d => Object.keys(d).length);
        if (hasAny) timetables.push({ id: Date.now() + p.id, memberId: p.id, validFrom: vf, validTo: existing?.validTo || null, slots, meta });
        updated++;
      });
      save(); renderAll(); closeModal();
      toast(`Stundenplan für ${updated} Person(en) der Klasse ${classTT.cls} aktualisiert`);
    };
    icons();
  };
  draw();
}
$('#classTTBtn')?.addEventListener?.('click', openClassTimetable);
