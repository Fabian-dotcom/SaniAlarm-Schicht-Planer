/* SaniAlarm – Screen-Modul: dashboard
 * Automatisch aus ui.js ausgelagert; gleicher globaler Scope, Reihenfolge siehe index.html.
 */
/* ---------- Dashboard ---------- */
const statCard = (icon, color, lbl, val, trend, suffix = '') =>
  `<div class="stat"><i data-lucide="${icon}" style="color:${color}"></i><span class="lbl">${lbl}</span>
   <span class="val">${val}${suffix ? `<small>${suffix}</small>` : ''}${trend ? `<span class="trend ${trend.good ? 'up' : 'down'}"><i data-lucide="${trend.dir === 'up' ? 'arrow-up' : 'arrow-down'}"></i>${trend.n}</span>` : ''}</span></div>`;

function renderHeader() {
  const me = m(settings.me);
  $('#hello').textContent = me ? `Hallo, ${me.first}` : 'Hallo';
  $('#todayLine').textContent = `${WDL[TODAY.getDay()]}, ${TODAY.getDate()}. ${MONTHS[TODAY.getMonth()]} ${TODAY.getFullYear()} · KW ${kw(TODAY)}`;
  $('#meBox').innerHTML = me ? `${av(me)}<span class="mt">${esc(fullName(me))}<small>Klasse ${esc(me.cls)}</small></span>` : `<span class="mt">Kein Profil<small>in Einstellungen wählen</small></span>`;
  $('#dbState').textContent = lastSaved ? `Gespeichert ${pad(lastSaved.getHours())}:${pad(lastSaved.getMinutes())}` : 'Lokal gespeichert';
  const vp = $('#verPill');
  if (vp && window.APP_VERSION) vp.textContent = `v${APP_VERSION.version}`;
  if (window.SaniUndo) window.SaniUndo.updateUndoUi();
}

function renderStats() {
  const y = viewMonth.getFullYear(), mo = viewMonth.getMonth(), key = `${y}-${mo}`;
  const active = members.filter(x => x.available).length;
  const teams = teamsList(), noAusb = teams.filter(t => !teamHasAusb(t.ids)).length;
  const od = openIn(y, mo);
  const hasPlan = monthDays(y, mo).some(d => plan[iso(d)]);
  const counts = [...planCounts(y, mo)].filter(([id]) => m(id).available).map(([, c]) => c);
  const fair = hasPlan && counts.length ? fairnessOf(counts) : null;
  const trend = openMemo && openMemo.key === key && openMemo.n !== od ? { n: Math.abs(openMemo.n - od), dir: od < openMemo.n ? 'down' : 'up', good: od < openMemo.n } : null;
  $('#stats').innerHTML =
    statCard('users', 'var(--pink)', 'Aktive Sanis', active, members.length - active ? { n: members.length - active, dir: 'down', good: false } : null, `/ ${members.length}`)
    + statCard('users-round', 'var(--lav)', 'Teams', teams.length, noAusb ? { n: noAusb, dir: 'down', good: false } : null)
    + statCard('triangle-alert', od ? 'var(--orange)' : 'var(--green)', `Offene Tage · ${MONTHS[mo]}`, od, trend)
    + statCard('scale', 'var(--green)', 'Plan-Fairness', fair == null ? '–' : fair, null, fair == null ? '' : '%');
  renderPanicBanner();
}

function renderPanicBanner() {
  const el = $('#panicBanner');
  if (!el) return;
  const em = morningEmergencyCheck(TODAY);
  if (!em) { el.innerHTML = ''; renderSickBanner(el); return; }

  if (em.isEmergency) {
    const sickNowIds = em.entry.team.filter(id => isSickOn(id, TODAY));
    const reason = !em.hasAusb ? 'Kein ausgebildeter Sani (AUSB) anwesend!' : `${absentOrSickNames(em.absentOrSick)} ausgefallen / krank`;
    const sickHint = sickNowIds.length ? ` · Krank gemeldet: ${sickNowIds.map(id => m(id)?.first || '?').join(', ')}` : '';
    const standbyText = em.standbys.length ? `Verfügbare Springer an der Schule: ${em.standbys.slice(0, 3).map(s => s.first + (s.ausb ? ' (AUSB)' : '')).join(', ')}` : 'Keine Springer sofort verfügbar!';
    el.innerHTML = `
      <div class="panic-banner">
        <div class="panic-left">
          <div class="panic-icon"><i data-lucide="siren"></i></div>
          <div class="panic-info">
            <b>Morgen-Alarm! Heutiger Dienst gefährdet</b>
            <p>${esc(reason)}${esc(sickHint)} · ${esc(standbyText)}</p>
          </div>
        </div>
        <button class="btn danger" id="bannerResolveBtn"><i data-lucide="sparkles"></i>Springer einwechseln</button>
      </div>`;
    $('#bannerResolveBtn').onclick = openPanicModal;
  } else {
    el.innerHTML = '';
    renderSickBanner(el);
  }
  icons();
}

/* Krankheits-Vorwarnung: kranke Personen, die in den nächsten Tagen noch eingeteilt sind */
function renderSickBanner(el) {
  const affected = [];
  for (let i = 1; i <= 14 && affected.length < 3; i++) {
    const d = addDays(TODAY, i);
    if (!isSchool(d)) continue;
    const e = evaluate(d);
    if (!e) continue;
    const sickIds = e.team.filter(id => m(id) && isSickOn(id, d));
    if (sickIds.length) affected.push({ d, sickIds });
  }
  if (!affected.length) return;
  const inner = affected.map(({ d, sickIds }) =>
    `<b>${fmtS(d)}</b>: ${sickIds.map(id => esc(m(id)?.first || '?')).join(', ')}`).join(' · ');
  el.insertAdjacentHTML('beforeend', `
    <div class="alert" style="margin-top:10px">
      <i data-lucide="thermometer"></i>
      <span><b>Krankheits-Warnung:</b> ${inner} – im Plan sind noch Dienste für krank gemeldete Personen eingetragen. Bitte Ersatz einplanen.</span>
      <button class="btn small ghost" id="sickBannerBtn"><i data-lucide="user-cog"></i>Ersatz regeln</button>
    </div>`);
  $('#sickBannerBtn').onclick = () => {
    const first = affected[0];
    openSubstituteModal(first.sickIds, first.d);
  };
}

function absentOrSickNames(ids) {
  if (!ids.length) return 'Niemand';
  return ids.map(id => m(id)?.first || '?').join(', ');
}

function renderNext() {
  const el = $('#nextShift'), me = m(settings.me);
  if (!me) { el.innerHTML = `<div class="eyebrow">Kein Profil gewählt</div><div class="date" style="font-size:18px">Wähle in den Einstellungen, wer du bist.</div>`; el.onclick = null; return; }
  let d = new Date(TODAY), info = null, foundMode = null;
  for (let i = 0; i < 90; i++) {
    const md = getDayMode(d);
    if (md.key !== 'free') {
      const e = isSchool(d) && evaluate(d);
      if (e && e.team.includes(me.id)) { info = e; foundMode = md; break; }
    }
    d = addDays(d, 1);
  }
  if (!info) { el.innerHTML = `<div class="eyebrow">Mein nächster Dienst</div><div class="date" style="font-size:18px">Kein Dienst geplant – generiere einen Plan für die nächsten Wochen.</div>`; el.onclick = null; return; }
  const diff = Math.round((d - TODAY) / 864e5), rel = diff === 0 ? 'Heute' : diff === 1 ? 'Morgen' : `In ${diff} Tagen`;
  const partners = info.team.map(m).filter(Boolean);
  const shiftTime = foundMode?.shiftWindow || DEFAULT_SHIFT_TIME;
  el.innerHTML = `
    <div class="row"><div><div class="eyebrow">Mein nächster Dienst</div><div class="date">${WDL[d.getDay()]}, ${d.getDate()}. ${MON3[d.getMonth()]}</div></div>
      <span class="pill"><i data-lucide="clock"></i>${rel}</span></div>
    <div class="meta"><span><i data-lucide="clock-3"></i>${shiftTime}</span><span><i data-lucide="map-pin"></i>${esc(saniRoomLabel())}</span></div>
    <div class="partners"><span class="stack">${partners.map(x => av(x)).join('')}</span>mit ${esc(partners.filter(x => x.id !== me.id).map(x => x.first).join(', ') || 'niemandem')}</div>`;
  el.setAttribute('aria-label', 'Nächsten Dienst im Kalender anzeigen');
  const dd = new Date(d);
  el.onclick = () => { viewMonth = new Date(dd.getFullYear(), dd.getMonth(), 1); selected = new Date(dd); renderDashboard(); };
}
