/* SaniAlarm – Scheduling-Solver (Branch-and-Bound-Backtracking)
 *
 * Reine Logik ohne DOM → läuft im Browser (window.SaniSolver) und in Node (require).
 *
 * Ablauf:
 *  - Jeder Schultag ist eine Variable, die Domäne sind alle Teams (+ Springer-Auffüllung,
 *    + reine Springer-Besetzung, + "unbesetzt").
 *  - HARTE Regeln (nie gebrochen, nie relaxiert):
 *      · Sperrtage / Klausuren / Klassenfahrten / Abwesenheit
 *      · Verfügbarkeit (krank gemeldet)
 *      · mindestens eine ausgebildete Person (AUSB) pro Dienst
 *  - WEICHE Regeln (werden bei engem Plan mit Strafkosten gelockert → Warn-Badge):
 *      · max. 1 Dienst pro Woche pro Team / Springer
 *      · kein Wochentag doppelt pro Team und Monat
 *      · kein Freitag→Montag-Doppeldienst
 *      · volle Besetzung (perShift) / festes Team statt reiner Springer-Besetzung
 *  - Suche: Tiefensuche mit Backtracking, "most constrained day first", Lower-Bound-Pruning
 *    (Summe der minimalen Resttageskosten) und Node-/Zeitbudget.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SaniSolver = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const pad = n => String(n).padStart(2, '0');
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (d, n) => { const t = new Date(d); t.setDate(t.getDate() + n); return t; };
  const isSchool = d => d.getDay() > 0 && d.getDay() < 6;
  const weekKey = d => iso(addDays(d, -((d.getDay() + 6) % 7)));
  const stufeOf = m => m.stufe != null ? +m.stufe : parseInt(m.cls, 10);
  // Rollen: ausgebildet (AUSB) vs in Ausbildung (trainee); alte Backups haben nur Flag-Felder.
  const isTrainee = m => m.quali === 'ausbildung' || m.ausbildungsStatus === 'ausbildung'
    || m.inAusbildung === true || m.trainee === true || m.azubi === true || m.isTrainee === true;
  const isAusb = m => !isTrainee(m) && (m.quali === 'ausb' || m.ausbildungsStatus === 'ausb'
    || (m.ausb && m.quali !== 'helfer'));
  // Issue #93: pausiert/ausgetreten = nicht disponibel (auch wenn available zufällig true ist)
  const deployable = m => !!m && m.status !== 'pausiert' && m.status !== 'ausgetreten' && m.available !== false;
  // Issue #179/#183: Stundenplan-Abgleich (timetables kommen als o.timetables herein);
  // shiftHour wird in solveMonth gesetzt (TT + TT_HOUR). Ohne Stundenpläne: immer verfügbar.
  let TT = null, TT_HOUR = 3;
  const personAvailableInSlotById = (id, d) => {
    if (!TT || !TT.size) return true;
    const t = TT.get(id); if (!t || !t.slots) return true;
    const k = iso(d);
    if ((t.validFrom || '0000-01-01') > k || k > (t.validTo || '9999-12-31')) return true;
    const day = t.slots[String(d.getDay())] || {};
    const slot = day[String(TT_HOUR)];
    return slot !== 'frei' && slot !== 'sport';
  };

  /* Strafkosten: Sperrtage haben keine Kosten, weil sie gar nicht erst in der Domäne vorkommen */
  const PEN = { wd: 20, week: 60, weekHard: 400, fm: 80, sprWeek: 30, sprOnly: 40, missing: 150, none: 1000, extra: 2, overMax: 500, rest: 45, ausbBelowTarget: 120, ausbBelowMin: 900 };
  const LABEL = {
    wd: 'Wochentag-Regel gelockert',
    week: 'Wochen-Limit gelockert',
    fm: 'Fr–Mo-Regel gelockert',
    pause: 'Pausenregel gelockert (Dienste zu dicht beieinander)',
    rest: 'Wochenabstand verkürzt',
    doubleBooked: 'Doppelbelegung zur AUSB-Absicherung',
    sprWeek: 'Springer mehrfach in der Woche',
    sprOnly: 'ohne festes Team (nur Springer)'
  };
  const RULE_DETAILS = {
    week: 'Das Team wurde bereits an einem anderen Tag derselben Kalenderwoche eingesetzt. Es wurde trotzdem gewählt, weil es die beste verfügbare Besetzung für diesen Tag war.',
    wd: 'Das Team hatte diesen Wochentag bereits in diesem Monat. Die Wochentag-Regel wurde gelockert, weil sonst keine bessere gültige Besetzung gefunden wurde.',
    fm: 'Das Team ist bereits am Freitag oder am folgenden Montag eingeteilt. Die Fr–Mo-Pause wurde gelockert, damit dieser Dienst besetzt werden kann.',
    pause: 'Das Team hatte innerhalb der eingestellten Mindestpausen-Zeit bereits einen Dienst. Die Pausenregel wurde gelockert, weil sonst keine gültige Besetzung gefunden wurde.',
    rest: 'Diese Person/Team hatte kürzlich erst einen Dienst – der gewünschte Wochenabstand (6–7 Tage) wurde verkürzt, weil sonst die AUSB-Absicherung oder Mindestbesetzung an diesem Tag nicht gewährleistet war (Priorisierung nach Regelwerk 2.0). Liegt zwischen den Diensten ein Wochenende (z. B. Montag → Freitag), gilt der Abstand als erfüllt.',
    doubleBooked: 'Zur Absicherung des AUSB-Ziels wurden zusätzliche ausgebildete Personen ergänzt (Schicht größer als Soll). Das ist die bevorzugte Alternative, bevor die AUSB-Zahl sinkt.',
    ausbTarget: 'Weniger ausgebildete Personen als angestrebt (Ziel 2): Die AUSB-Zahl konnte an diesem Tag nicht vollständig erreicht werden, ohne andere harte Regeln (Sperrtage, Stundenplan) zu brechen.',
    sprWeek: 'Mindestens ein Springer wurde diese Kalenderwoche schon eingesetzt und wird hier erneut als Ergänzung gebraucht.',
    sprOnly: 'Es gab kein einsetzbares festes Team mit anwesender ausgebildeter Person. Deshalb wurde auf ein reines Springer-Team zurückgegriffen.',
    sprOnlyDisabled: 'Ein reines Springer-Team wäre nötig gewesen, aber der dafür benötigte ausgebildete Springer ist nicht verfügbar.',
    trainee: 'Eine oder mehrere Personen in Ausbildung wurden zur Soll-Besetzung ergänzt. Der Dienst ist als Warnung markiert, weil Azubis zusätzlich zu einem erfahrenen Team eingesetzt werden.',
    springerAdded: 'Die Soll-Besetzung wurde durch Springer ergänzt; die regulären Teammitglieder allein haben nicht alle Plätze gefüllt.',
    pref: 'Eine verfügbare Azubi-Gruppe hatte andere Ausbilder-Teams als Präferenz. Diese Teams konnten an diesem Tag nicht passend besetzt werden, daher wurde die Präferenz übergangen.',
    wishPartner: 'Ein oder mehrere Auszubildende haben Wunschpartner für Schichten angegeben. Diese konnten in dieser Schicht nicht (vollständig) dabei sein – die lockere Wunschpartner-Regel wurde übergangen.',
    teamOnly: 'Nicht alle Mitglieder des festen Teams sind anwesend oder verfügbar. Das verfügbare Teammitglied wird durch geeignete Personen ergänzt.',
    soleMember: 'Das feste Team besteht nur aus einer Person. Sie wurde durch geeignete Personen ergänzt, damit ein sicher besetzter Dienst entsteht.',
    missing: 'Das Team konnte nicht auf die eingestellte Soll-Größe ergänzt werden. Es fehlen verfügbare, nicht gesperrte und für diesen Dienst zulässige Personen.',
    none: 'Es gab keine verfügbare Besetzung, die unveränderlichen Anforderungen (AUSB, Verfügbarkeit und Sperrtage) erfüllt.'
  };

  function blockedIds(block, members) {
    const s = block.scope;
    if (s.kind === 'stufe') return members.filter(m => stufeOf(m) === +s.value).map(m => m.id);
    if (s.kind === 'class') return members.filter(m => m.cls === s.value).map(m => m.id);
    return [...(s.value || [])];
  }
  function blockedMap(date, blocks, members) {
    const k = iso(date), map = new Map();
    blocks.forEach(b => {
      // Wiederkehrende Sperre ("Generell verhindert"): gilt immer an bestimmten Wochentagen,
      // unabhängig vom Datumsbereich (weeks = true → unbefristet).
      if (b.weekly && b.weekly.enabled && Array.isArray(b.weekly.days)) {
        if (!b.weekly.days.includes(date.getDay())) return;
        blockedIds(b, members).forEach(id => { if (!map.has(id)) map.set(id, b); });
        return;
      }
      if (b.from <= k && k <= b.to) blockedIds(b, members).forEach(id => { if (!map.has(id)) map.set(id, b); });
    });
    return map;
  }
  // Krankmeldungen (Issue #61): { id, from, to } werden solverseitig wie Sperrtage behandelt.
  // o.sickLeaves kommt optional als Option in solveMonth; sonst leer.
  function sickSet(date, sickLeaves) {
    const k = iso(date), set = new Set();
    (sickLeaves || []).forEach(s => { if (s && s.from <= k && k <= (s.to || s.from)) set.add(s.id); });
    return set;
  }
  function buildTeams(members) {
    const g = new Map();
    members.forEach(m => { if (m.team != null) { if (!g.has(m.team)) g.set(m.team, []); g.get(m.team).push(m.id); } });
    return [...g].filter(([, ids]) => ids.length > 1).map(([id, ids]) => ({ id: +id, ids }));
  }
  function fairness(vals) {
    if (!vals.length) return 100;
    const avg = vals.reduce((a, b) => a + b, 0) / vals.length || 1;
    const sd = Math.sqrt(vals.reduce((a, v) => a + (v - avg) ** 2, 0) / vals.length);
    return Math.max(0, Math.round(100 - sd / avg * 100));
  }

  function toEntry(o, per, byId) {
    const first = id => (byId.get(id) || { first: '?' }).first;
    if (!o.team.length) {
      return { team: [], teamId: null, extra: [], status: 'bad', tag: `0/${per}`, rules: ['none'],
        note: RULE_DETAILS.none, warningDetails: [RULE_DETAILS.none] };
    }
    const names = o.team.map(first).join(' & ');
    const labels = o.viol.map(v => LABEL[v]).filter(Boolean);
    const warningDetails = o.warningDetails?.length ? [...o.warningDetails] : o.viol.map(v => RULE_DETAILS[v]).filter(Boolean);
    if (o.missing > 0 && !warningDetails.includes(RULE_DETAILS.missing)) warningDetails.push(RULE_DETAILS.missing);
    const extraTrainees = o.extra.some(id => isTrainee(byId.get(id) || {}));
    const extraOthers = o.extra.some(id => !isTrainee(byId.get(id) || {}));
    if (extraTrainees && !warningDetails.includes(RULE_DETAILS.trainee)) warningDetails.push(RULE_DETAILS.trainee);
    if (extraOthers && !warningDetails.includes(RULE_DETAILS.springerAdded)) warningDetails.push(RULE_DETAILS.springerAdded);
    const base = { team: o.team, teamId: o.teamId, extra: o.extra, rules: o.viol, warningDetails };
    const sprNames = o.extra.map(first).join(', ');
    let note, status = 'warn', tag;
    if (o.missing > 0) {
      tag = `${o.team.length}/${per}`;
      note = `Unterbesetzt · ${names}`;
    } else if (o.sprOnly) {
      tag = 'SPR'; note = `${names} · nur Springer`;
    } else if (o.extra.length) {
      tag = 'SPR'; note = `${names} · Springer ${sprNames} ergänzt`;
    } else if (o.viol.length) {
      tag = 'REG'; note = `${names}`;
    } else {
      status = 'ok'; tag = 'OK'; note = `Team ${names}`;
    }
    const extraLabels = labels.filter(l => !(o.sprOnly && l === LABEL.sprOnly));
    if (status === 'warn' && extraLabels.length) note += ` · ${extraLabels.join(', ')}`;
    if (o.sprOnly && o.viol.includes('pref')) note += ' · Ausbilder-Präferenz nicht verfügbar';
    return { ...base, status, tag, note };
  }

  /**
   * @param {object} o {year, month(0-11), members, blocks, plan, settings, today, ignoreBlocks?, budget?, timeMs?, contextKeys?}
   *   contextKeys: zusätzliche bestehende Tage (z. B. angrenzende Tage außerhalb des
   *   Lösungsraums), die als harte Randbedingung in die Wochen-/Wochentags-Statistik einfließen.
   */
  function solveMonth(o) {
    const t0 = Date.now();
    const { year, month, members, blocks, settings, today } = o;
    const einsaetzeRef = o.einsaetze || [];
    const plan = o.plan || {};
    const dayModes = o.dayModes || {};
    const defaultPer = Math.max(1, settings.perShift | 0);
    const budget = o.budget || 20000, timeMs = o.timeMs || 1200;
    const byId = new Map(members.map(m => [m.id, m]));
    // Issue #179: Stundenpläne als schnelle Map
    TT = new Map((o.timetables || []).map(t => [t.memberId, t]));
    TT_HOUR = (settings && settings.shiftHour) || 3;
    const teams = buildTeams(members);
    const todayK = iso(today);
    const fromK = o.from || `${year}-${pad(month + 1)}-01`;
    const toK = o.to || iso(new Date(year, month + 1, 0));
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fromK) || !/^\d{4}-\d{2}-\d{2}$/.test(toK) || fromK > toK) {
      throw new Error('Ungültiger Planungszeitraum');
    }

    /* --- Variablen: nur leere Tage im ausgewählten Zeitraum; bestehende Pläne bleiben fix --- */
    const days = [], solveKeys = new Set();
    const lockedMap = o.locked || {};   // { key: entry } – händisch gesetzte Tage (immer Vorrang)
    const rangeStart = parse(fromK), rangeEnd = parse(toK);
    const boundedStart = rangeStart < today ? new Date(today) : rangeStart;
    for (let d = boundedStart; d <= rangeEnd; d = addDays(d, 1)) {
      if (!isSchool(d)) continue;
      const k = iso(d);
      if (k < todayK) continue;
      const isLocked = !!(lockedMap[k] || (o.replaceExisting && plan[k] && plan[k].mark));
      if (isLocked) continue;          // händisch fixierte Tage haben immer Vorrang
      if (!o.replaceExisting && plan[k]) continue;
      const modeKey = dayModes[k] || 'normal';
      const per = modeKey === 'event' ? Math.max(defaultPer, 4) : defaultPer;
      const ym = `${d.getFullYear()}-${d.getMonth()}`;
      days.push({ d, k, wk: weekKey(d), wd: d.getDay(), ym,
        fri: iso(addDays(d, -3)), mon: iso(addDays(d, 3)), modeKey, per });
      solveKeys.add(k);
    }

    const loadOf = ids => ids.reduce((a, id) => a + byId.get(id).total, 0) / ids.length;
    const minLoad = teams.length ? Math.min(...teams.map(t => loadOf(t.ids))) : 0;

    days.forEach(day => {
      if (day.modeKey === 'free') {
        day.cands = [];
        day.springers = [];
        day.blocked = new Map();
        return;
      }
      day.blocked = o.ignoreBlocks ? new Map() : blockedMap(day.d, blocks, members);
      // Krank gemeldete Personen gelten im Solver genauso wie gesperrte Personen
      day.sick = sickSet(day.d, o.sickLeaves);
      const isOut = id => day.blocked.has(id) || day.sick.has(id);
      day.cands = teams.map(t => ({
        t, usable: t.ids.filter(id => { const m = byId.get(id); return m.available && !isOut(id) && deployable(m); })
      }))
      // Issue #180 Stufe 1: minAusb ist hart – Teams ohne ausreichend AUSB kommen
      // gar nicht erst in die Domäne (Standard minAusb = 1).
      .filter(c => {
        const minAusb = settings.minAusb || 1;
        return c.usable.filter(id => byId.get(id).ausb).length >= minAusb;
      })
      // Stundenplan (#179/#183): Personen mit 'frei'/'sport' im Dienst-Slot sind raus
      .map(c => {
        c.usable = c.usable.filter(id => personAvailableInSlotById(id, day.d));
        return c;
      })
      .filter(c => c.usable.length && c.usable.some(id => byId.get(id).ausb)).map(c => {
        if (c.usable.length > day.per) {            // Team größer als Soll-Besetzung: AUSB + wenig belastete zuerst
          c.usable = [...c.usable].sort((a, b) => (byId.get(b).ausb - byId.get(a).ausb) || byId.get(a).total - byId.get(b).total).slice(0, day.per);
        }
        return c;
      });
      day.springers = members.filter(m => m.springer && m.available && !isOut(m.id) && deployable(m));
      // Ausgebildete ohne festes Team helfen als Ausb-Springer zwischen Präferenz-Teams
      day.ausbSpringers = members.filter(m => isAusb(m) && !isTrainee(m) && m.team == null && m.available && !isOut(m.id) && !m.springer && deployable(m));
      // Trainee-Pool: Auszubildende ohne festes Team, für Mentoring-Dienste
      day.traineePool = members.filter(m => isTrainee(m) && m.available && !isOut(m.id) && deployable(m));
      day.maxShift = Math.max(day.per, (settings.maxShift || day.per + 2));
    });

    /* --- Nutzungszähler (mit Undo) --- */
    const U = { week: new Map(), wd: new Map(), day: new Map(), spr: new Map(), cnt: new Map(), trainee: new Map() };
    const get = (m, k) => m.get(k) || 0;
    const inc = (m, k, v) => { const n = get(m, k) + v; if (n) m.set(k, n); else m.delete(k); };
    const meta = d => ({ wk: weekKey(d), wd: d.getDay(), ym: `${d.getFullYear()}-${d.getMonth()}`, k: iso(d) });
    function apply(e, m, s) {
      if (e.teamId != null) {
        inc(U.week, e.teamId + '|' + m.wk, s);
        inc(U.wd, e.teamId + '|' + m.ym + '|' + m.wd, s);
        inc(U.day, e.teamId + '|' + m.k, s);
        inc(U.cnt, e.teamId, s);
      }
      (e.extra || []).forEach(id => {
        inc(U.spr, id + '|' + m.wk, s);
        if (isTrainee(byId.get(id) || {})) inc(U.trainee, id, s);
      });
    }
    // Bestehende Einträge außerhalb des Lösungsraums wirken als Randbedingung;
    // explizit zur Neuoptimierung ausgewählte Tage werden dagegen aus der Statistik entfernt.
    Object.entries(plan).forEach(([k, e]) => { if (!solveKeys.has(k)) apply(e, meta(parse(k)), 1); });
    // Zusätzliche Randbedingungen (z. B. angrenzende Tage der Auswahl): kommen als
    // virtuelle Einträge hinzu, ohne dass sie im Ergebnisplan landen.
    if (Array.isArray(o.contextKeys) && o.contextKeys.length) {
      const ctxEntries = {};
      o.contextKeys.forEach(k => { if (plan[k] && !ctxEntries[k]) ctxEntries[k] = plan[k]; });
      Object.entries(ctxEntries).forEach(([k, e]) => { if (!solveKeys.has(k)) apply(e, meta(parse(k)), 1); });
    }

    /* --- Wochenvorziehung: spätere Sperren bevorzugen passende frühe Tage --- */
    const pressBonus = new Map();
    if (!o.ignoreBlocks) members.forEach(mm => {
      let late = 0, early = 0;
      days.forEach(day => {
        if (day.wd < 1 || day.wd > 5) return;
        if (blockedMap(day.d, blocks, members).has(mm.id)) { if (day.wd >= 4) late++; else early++; }
      });
      pressBonus.set(mm.id, late - early);
    });

    /* --- Multi-Faktor-Score P_i = wF*F + wR*R + wS*S + wK*K + wT*T (Gewichte aus Settings) --- */
    const W = { f: settings.wF ?? 0.35, r: settings.wR ?? 0.25, s: settings.wS ?? 0.20, k: settings.wK ?? 0.10, t: settings.wT ?? 0.10 };
    // pressBonus wird aus den konkreten Tagen dieses Generierungszeitraums berechnet.
    const todayTs = +today;
    // Historische Daten pro Person: letzte Dienst-Tage + Springer-Einsätze + Sperrtage (Klausurdruck)
    const lastDuty = new Map(), sprCount = new Map();
    members.forEach(mm => { lastDuty.set(mm.id, null); sprCount.set(mm.id, 0); });
    Object.entries(plan).forEach(([k, e]) => {
      if (k >= todayK) return;
      const d = parse(k);
      (e.team || []).forEach(id => { const cur = lastDuty.get(id); if (!cur || k > cur) lastDuty.set(id, k); });
    });
    (einsaetzeRef || []).forEach(ev => { (ev.extra || []).forEach(id => sprCount.set(id, (sprCount.get(id) || 0) + 1)); });
    const maxTotal = Math.max(1, ...members.map(mm => mm.total || 0));
    // Klausurdruck pro Person vorberechnen (nächste 14 Tage)
    const examAhead = new Map();
    if (!o.ignoreBlocks) members.forEach(mm => {
      let n = 0;
      for (let i = 0; i <= 14; i++) {
        const d = addDays(today, i);
        if (!isSchool(d)) continue;
        if (blockedMap(d, blocks, members).has(mm.id)) n++;
      }
      examAhead.set(mm.id, n);
    });
    function piScore(id) {
      const mm = byId.get(id) || {};
      const F = (mm.total || 0) / maxTotal;
      const ld = lastDuty.get(id);
      const R = ld ? Math.min(1, (todayTs - +parse(ld)) / (14 * 864e5)) : 1;
      // Klausurdruck: Sperrtage in den nächsten 14 Tagen (vorberechnet pro Person)
      const S = Math.min(1, (examAhead.get(id) || 0) / 5);
      const K = Math.min(1, (sprCount.get(id) || 0) / 5);
      const base = mm.total || 0;
      const prev30 = members.reduce((a, x) => a + (x.total || 0), 0) / (members.length || 1);
      const T = prev30 ? Math.min(2, base / prev30) / 2 : 1;
      return W.f * F + W.r * R + W.s * S + W.k * K + W.t * T;
    }
    let piCache = new Map();
    const pi = id => { if (!piCache.has(id)) piCache.set(id, piScore(id)); return piCache.get(id); };
    const piRefresh = () => { piCache = new Map(); };

    /* --- Domäne eines Tages unter dem aktuellen Zustand --- */
    function options(day) {
      if (day.modeKey === 'free') {
        return [{ team: [], teamId: null, extra: [], viol: [], missing: 0, cost: 0, sprOnly: false, isFree: true }];
      }
      const out = [];
      const curPer = day.per;
      for (const c of day.cands) {
        const t = c.t, viol = []; let cost = 0;
        const sameWeek = get(U.week, t.id + '|' + day.wk) > 0;
        // Issue #63: Zweiter Einsatz desselben Teams in derselben KW ist deutlich teurer als ein
        // einmaliger Regelbruch – verhindert, dass Teams doppelt gepackt werden, während ein
        // anderes Team in der Woche frei bleibt. Bleibt weich (Planbarkeit vor Perfektion).
        if (sameWeek) { viol.push('week'); cost += PEN.week + PEN.weekHard * (get(U.week, t.id + '|' + day.wk) - 1); }
        if (!sameWeek && settings.weekday && get(U.wd, t.id + '|' + day.ym + '|' + day.wd) > 0) { viol.push('wd'); cost += PEN.wd; }
        if (!sameWeek && settings.friMon) {
          const other = day.wd === 1 ? day.fri : day.wd === 5 ? day.mon : null;
          if (other && get(U.day, t.id + '|' + other) > 0) { viol.push('fm'); cost += PEN.fm; }
        }
        // Issue #83 – Pausenregel: Mindestabstand zwischen Diensten desselben Teams.
        // minDaysBetween (Einstellung, Standard 0 = aus) als weiche Regel: Dienste, die
        // weniger als N Schultage auseinander liegen, kosten Strafpunkte.
        if (settings.minDaysBetween > 0) {
          for (let off = 1; off <= settings.minDaysBetween; off++) {
            [-1, 1].forEach(sign => {
              const nb = addDays(day.d, sign * off);
              if (isSchool(nb) && get(U.day, t.id + '|' + iso(nb)) > 0) {
                if (!viol.includes('pause')) viol.push('pause');
                cost += PEN.fm;
              }
            });
          }
        }
        // Issue #180 Stufe 3 + Nutzer-Feedback: Wochenabstand (minRestDays, Standard 6) –
        // weich; ABER: Liegt zwischen den Diensten ein Wochenende (Fr→Mo oder größerer
        // Abstand über Sa/So), gilt die Regel als erfüllt – "Mo- then Fr" ist also OK.
        if (settings.minRestDays > 0) {
          for (let off = 1; off <= 10; off++) {
            const nb = addDays(day.d, -off);
            const nk = iso(nb);
            const prevEntry = plan[nk];
            const prevUsed = (prevEntry && ((prevEntry.team || []).includes(t.id) || (prevEntry.extra || []).includes(t.id))) || get(U.day, t.id + '|' + nk) > 0;
            if (!prevUsed) continue;
            // Wochenend-Brücke? Die Spanne [nb .. day.d] enthält Sa und/oder So:
            let hasWeekend = false;
            for (let i = 0; i <= off; i++) {
              const wd = addDays(nb, i).getDay();
              if (wd === 0 || wd === 6) { hasWeekend = true; break; }
            }
            if (hasWeekend && off >= 4) break;   // Fr→Mo (=4 Tage) übers Wochenende ist OK
            if (off <= settings.minRestDays) {
              if (!viol.includes('rest')) viol.push('rest');
              cost += PEN.rest;
            }
            break; // nur der nächstgelegene frühere Dienst zählt
          }
        }
        const team = [...c.usable], extra = [];
        let missing = 0, prefSkipped = false;
        const reasonCodes = new Set();
        // Ausb-Springer (ausgebildet, ohne Team) zuerst als Ergänzung – sie sammeln Rotation
        const auxPool = [
          ...day.springers.filter(s => !team.includes(s.id) && isAusb(s)).map(s => ({ s, kind: 'spr' })),
          ...day.ausbSpringers.filter(s => !team.includes(s.id)).map(s => ({ s, kind: 'aux' })),
          ...day.traineePool.filter(s => !team.includes(s.id)).map(s => ({ s, kind: 'trainee' })),
          ...day.springers.filter(s => !team.includes(s.id) && !isAusb(s) && !isTrainee(s)).map(s => ({ s, kind: 'spr' })),
        ];
        const maxShift = Math.max(day.per, (settings.maxShift || day.per + 2));
        const need = Math.max(0, curPer - team.length);
        const avgLoad = members.reduce((a, x) => a + (x.total || 0), 0) / (members.length || 1);
        // Issue #180 Stufe 2 – Doppelbelegung: Personen, deren Stundenplan den Dienst-Slot
        // blockiert, sind raus. Personen mit Abweichungen in ANDEREN Stunden bleiben –
        // ihr Team wird dort ggf. größer (Doppelbelegung), das ist erlaubt und erwünscht.
        // PreferDoubleBooking: Wenn eine AUSB-Lücke sonst nicht füllbar wäre, darf die
        // Schicht über Soll-Besetzung hinaus wachsen (bis maxShift), bevor Regeln brechen.
        const allowDouble = settings.preferDoubleBooking !== false;
        const fillUp = (limit, allowTraineeBonus) => {
          const usedWeek = id => get(U.spr, id + '|' + day.wk) > 0;
          // Trainee-Duos (2 Trainees mit gleicher team-ID) haben „Lieblingspartner":
          // wenn beide verfügbar sind, kommen sie gemeinsam (Partner-Bonus) in die Schicht;
          // ist nur ein Platz frei, gewinnt der Trainee mit dem größten Bedarf
          // (wenigste Dienste = am längsten nicht dran = höchste Fairness-Priorität).
          const maxTrainees = Math.max(0, settings.traineesPerShift ?? 2);
          const traineeCount = () => team.filter(id => isTrainee(byId.get(id) || {})).length;
          const eligibleForTeam = auxPool.filter(a => !team.includes(a.s.id));
          // Ausbilder-Teams-Präferenz ist jetzt WEICH: abweichende Teams sind erlaubt,
          // erzeugen aber Strafkosten statt die Trainee-Option komplett auszuschließen.
          if (eligibleForTeam.some(a => a.kind === 'trainee' && a.s.ausbilderTeamsSpecified && !a.s.ausbilderTeams.includes(t.id))) { prefSkipped = true; reasonCodes.add('pref'); }
          // Wunschpartner (Lieblingspersonen) sind eine lockere Regel: Bonus, wenn
          // ein Wunschpartner bereits im Dienst steht oder mitkommt.
          const wishPartnerBonus = id => {
            const wishes = (byId.get(id)?.wishPartners || []).filter(w => byId.get(w));
            if (!wishes.length) return 0;
            if (wishes.some(w => team.includes(w))) return 6;   // Wunschpartner schon dabei
            return 0;
          };
          const wishMateBonus = (id, takenIds) => {
            const wishes = (byId.get(id)?.wishPartners || []).filter(w => byId.get(w));
            return wishes.some(w => takenIds.includes(w)) ? -7 : 0; // Wunschpartner kommt mit
          };
          const ranked = eligibleForTeam
            .filter(a => a.kind !== 'trainee' || traineeCount() < maxTrainees)
            .map(a => ({ ...a, used: usedWeek(a.s.id), prefOut: a.kind === 'trainee' && a.s.ausbilderTeamsSpecified && !a.s.ausbilderTeams.includes(t.id) }))
            .sort((a, b) => {
              const rank = k => k === 'aux' ? 0 : k === 'spr' ? 1 : 2;
              const due = (x, y) => x.kind === 'trainee' && y.kind === 'trainee'
                ? (get(U.trainee, x.s.id) - get(U.trainee, y.s.id)) || (x.s.total - y.s.total)
                : 0;
              // Präferenz-Abweichung ist nur ein kleiner Sortier-Nachteil (weiche Regel),
              // nicht mehr ein harter Ausschluss.
              const prefPen = (x, y) => (x.prefOut - y.prefOut) * 3;
              return (a.used - b.used) || prefPen(a, b) || (rank(a.kind) - rank(b.kind)) || due(a, b) || (a.s.total - b.s.total);
            });
          // Trainee-Duos nur gemeinsam einplanen, wenn sowohl maxShift als auch
          // traineesPerShift die gesamte Gruppe aufnehmen können.
          const maxAdd = Math.max(0, day.maxShift - team.length);
          const traineePartners = new Map();
          members.forEach(mm => { if (isTrainee(mm) && mm.team != null) {
            const duo = members.filter(x => x.team === mm.team && isTrainee(x) && x.id !== mm.id
                && x.available && !day.blocked.has(x.id) && !day.sick.has(x.id));
            if (duo.length) traineePartners.set(mm.id, duo.map(x => x.id));
          }});
          // Ganze Azubi-Gruppe (Duo) nur nehmen, wenn sie ins Limit passt UND sie als
          // Gruppe explizit als Team verknüpft ist (feste Team-Regel). Ohne feste Gruppe
          // werden Azubis nach Fairness-Statistik individuell gemischt.
          const duoFits = (p) => {
            if (p.kind !== 'trainee') return false;
            // Nur wenn der Trainee tatsächlich ein festes Trainee-Duo-Team hat,
            // gilt die Gruppen-Zuordnung. wishPartners sind KEIN festes Duo.
            if (p.s.team == null) return false;
            const partners = (traineePartners.get(p.s.id) || []).filter(pid => !team.includes(pid) && !day.blocked.has(pid) && !day.sick.has(pid) && byId.get(pid)?.available
              && (!byId.get(pid).ausbilderTeamsSpecified || byId.get(pid).ausbilderTeams.includes(t.id)));
            return partners.length > 0 && traineeCount() + 1 + partners.length <= maxTrainees
              && (1 + partners.length) <= (day.maxShift - team.length - taken);
          };
          let taken = 0;
          for (let i = 0; i < ranked.length && taken < limit; i++) {
            const p = ranked[i];
            if (!p || team.includes(p.s.id)) continue;
            if (p.kind === 'trainee' && traineeCount() >= maxTrainees) continue;
            team.push(p.s.id); extra.push(p.s.id); taken++;
            if (p.kind === 'trainee' && allowTraineeBonus) {
              cost -= 4 + wishPartnerBonus(p.s.id);
              if (p.s.ausbilderTeamsSpecified && p.s.ausbilderTeams.includes(t.id)) cost -= 8;
              if (p.prefOut) cost += 10;   // weiche Pref-Abweichung kostet etwas, bleibt erlaubt
              cost += get(U.trainee, p.s.id) * 8;
            } // Mentoring, Präferenz und Rotation
            else cost += PEN.extra;
            if (p.used) { if (!viol.includes('sprWeek')) viol.push('sprWeek'); cost += PEN.sprWeek; reasonCodes.add('sprWeek'); }
            // Wunschpartner, die bereits im Dienst stehen, verstärken die Wahl zusätzlich
            if (p.kind === 'trainee' && allowTraineeBonus) cost += wishMateBonus(p.s.id, team);
            // Lieblingspartner (fester Trainee-Duo-Teampartner) mitnehmen, wenn noch Platz ist
            if (p.kind === 'trainee' && duoFits(p)) {
              const partners = (traineePartners.get(p.s.id) || [])
                .filter(pid => !team.includes(pid) && !day.blocked.has(pid))
                .map(pid => ({ pid, mm: byId.get(pid) }))
                .filter(x => x.mm && x.mm.available)
                .sort((a, b) => (a.mm.total || 0) - (b.mm.total || 0));
              if (partners.length) {
                team.push(partners[0].pid); extra.push(partners[0].pid); taken++;
                cost -= 2; // Duo-Bonus: Lieblingspartner zusammen
              }
            }
          }
          // Nach dem Füllen: Wunschkoppel-Check für bereits gesetzte Trainees –
          // hat ein gesetzter Trainee Wunschpartner, die verfügbar aber nicht im
          // Dienst sind, kostet das leicht (lockere Regel, Steuerung über Kosten).
          if (allowTraineeBonus) {
            team.forEach(id => {
              const mm = byId.get(id);
              if (!mm || !isTrainee(mm)) return;
              const wishes = (mm.wishPartners || []).filter(w => byId.get(w) && byId.get(w).available && !day.blocked.has(w));
              if (wishes.length && !wishes.some(w => team.includes(w))) {
                cost += 3;
                if (!reasonCodes.has('wishPartner')) reasonCodes.add('wishPartner');
              }
            });
          }
          return taken;
        };
        let filled = 0;
        // Issue #77: maxShift ist eine Harte Grenze (inkl. Springer & Azubis)
        const roomFor = Math.max(0, day.maxShift - team.length);
        if (need > 0) filled = fillUp(Math.min(need, roomFor), true);
        else if (day.traineePool.length) filled = fillUp(Math.min(2, roomFor), true);
        else if (day.ausbSpringers.length) filled = fillUp(Math.min(1, roomFor), false);
        // Issue #180 Stufe 2 – Doppelbelegung zur AUSB-Absicherung:
        // Nur wenn die Schicht sonst AUSB-technisch unter dem Ziel läge und noch Platz
        // bis maxShift ist, dürfen weitere AUSB-Personen ergänzt werden.
        // Wichtig: nur wenn der Regelfüllung alles fehlt (need==0 && filled==0-Zweig),
        // damit normale Fälle unverändert bleiben.
        if (allowDouble && settings.preferDoubleBooking === true) {
          const curAusb = [...team, ...extra].filter(id => byId.get(id)?.ausb).length;
          const targetAusb = settings.targetAusb || 2;
          if (curAusb < targetAusb && team.length + extra.length < day.maxShift) {
            const pool = [...day.ausbSpringers, ...day.springers.filter(s => isAusb(s))]
              .filter(s => !team.includes(s.id) && !extra.includes(s.id) && personAvailableInSlotById(s.id, day.d));
            pool.sort((a, b) => (a.total || 0) - (b.total || 0));
            for (const s of pool) {
              if (curAusb >= targetAusb || team.length + extra.length >= day.maxShift) break;
              team.push(s.id); extra.push(s.id); curAusb++;
              if (!viol.includes('doubleBooked')) viol.push('doubleBooked');
              cost += PEN.overMax; // teuer! Nur wählen, wenn sonst AUSB < Ziel (über Trainee-Platz)
            }
          }
        }
        if (need > 0 && filled < need) missing = need - filled;
        // Issue #76: minPerShift als harte Untergrenze – weniger als minPerShift Personen
        // machen den Tag deutlich teurer als nur unter der Soll-Besetzung zu bleiben.
        const minPer = Math.min(settings.minPerShift || 1, curPer);
        if (team.length + filled < minPer) missing += (minPer - (team.length + filled)) * 2;
        cost += missing * PEN.missing;
        // Issue #77: Überschreiten von maxShift wird stark bestraft (Fallback, sollte durch roomFor nicht passieren)
        if (team.length + filled > day.maxShift) cost += (team.length + filled - day.maxShift) * PEN.overMax;
        // Fairness: durchschnittlicher P_i-Score des Teams (dezent skaliert, Regelkosten dominieren)
        if (prefSkipped && !viol.includes('pref')) { viol.push('pref'); cost += PEN.extra; reasonCodes.add('pref'); }
        for (const code of viol) if (!reasonCodes.has(code)) reasonCodes.add(code);
        const warningDetails = [...reasonCodes].map(v => RULE_DETAILS[v]).filter(Boolean);
        if (c.usable.length < t.ids.length) warningDetails.push(t.ids.length === 1 ? RULE_DETAILS.soleMember : RULE_DETAILS.teamOnly);
        if (viol.includes('week') && !warningDetails.includes(RULE_DETAILS.week)) warningDetails.push(RULE_DETAILS.week);
        if (viol.includes('wd') && !warningDetails.includes(RULE_DETAILS.wd)) warningDetails.push(RULE_DETAILS.wd);
        if (viol.includes('fm') && !warningDetails.includes(RULE_DETAILS.fm)) warningDetails.push(RULE_DETAILS.fm);
        if (reasonCodes.has('wishPartner') && !warningDetails.includes(RULE_DETAILS.wishPartner)) warningDetails.push(RULE_DETAILS.wishPartner);
        if (missing > 0) warningDetails.push(RULE_DETAILS.missing);
        if (extra.some(id => isTrainee(byId.get(id) || {}))) warningDetails.push(RULE_DETAILS.trainee);
        if (extra.some(id => !isTrainee(byId.get(id) || {}))) warningDetails.push(RULE_DETAILS.springerAdded);
        let teamCost = t.ids.reduce((a, id) => a + pi(id), 0) / Math.max(1, t.ids.length) * 8;
        teamCost += get(U.cnt, t.id) * 5; // Einsatz-Rotation über alle neu berechneten Tage
        // Issue #180 Stufe 1: AUSB-Abdeckung priorisieren.
        //   >= targetAusb: kein Zusatzkostensatz
        //   < targetAusb : pro fehlender AUSB-Person PEN.ausbBelowTarget (120)
        //   < minAusb    : kommt gar nicht vor (Domänen-Filter)
        const targetAusb = settings.targetAusb || 2;
        const ausbCount = [...team, ...extra].filter(id => byId.get(id) && byId.get(id).ausb).length;
        if (ausbCount < targetAusb) {
          teamCost += (targetAusb - ausbCount) * PEN.ausbBelowTarget;
          if (!viol.includes('ausbTarget')) viol.push('ausbTarget');
        }
        const prefTrainees = members.filter(mm => isTrainee(mm) && mm.available
          && mm.ausbilderTeamsSpecified && mm.ausbilderTeams.includes(t.id));
        if (prefTrainees.length) teamCost -= Math.max(0, 3 - prefTrainees.reduce((n, mm) => n + get(U.trainee, mm.id), 0)) * 40;
        // Pressung: Teams mit Do/Fr-blockierten Mitgliedern früher priorisieren (Wochenvorziehung)
        teamCost -= t.ids.reduce((a, id) => a + (pressBonus.get(id) || 0), 0) / Math.max(1, t.ids.length) * 1.5;
        cost += teamCost;
        cost += ((t.id * 7 + day.d.getDate()) % 11) * 0.001;               // deterministischer Tie-Break
        out.push({ team, teamId: t.id, extra, viol, missing, cost, sprOnly: false, warningDetails });
      }
      if (!day.cands.length && day.springers.some(s => s.ausb)) {         // Notlösung: nur Springer
        const pool = day.springers.map(s => ({ s, used: get(U.spr, s.id + '|' + day.wk) > 0 }));
        const byUse = (a, b) => (a.used - b.used) || a.s.total - b.s.total;
        const first = pool.filter(p => p.s.ausb).sort(byUse)[0];
        const chosen = [first, ...pool.filter(p => p !== first).sort(byUse)].slice(0, curPer);
        const viol = ['sprOnly']; let cost = PEN.sprOnly;
        chosen.forEach(p => { if (p.used) { if (!viol.includes('sprWeek')) viol.push('sprWeek'); cost += PEN.sprWeek; } });
        const missing = curPer - chosen.length; cost += missing * PEN.missing;
        const ids = chosen.map(p => p.s.id);
        const warningDetails = viol.map(v => RULE_DETAILS[v]).filter(Boolean);
        if (members.some(mm => isTrainee(mm) && mm.available && mm.ausbilderTeamsSpecified && mm.ausbilderTeams.length)) warningDetails.push(RULE_DETAILS.pref);
        if (missing > 0) warningDetails.push(RULE_DETAILS.missing);
        out.push({ team: ids, teamId: null, extra: ids, viol, missing, cost, sprOnly: true, warningDetails });
      }
      const noTeam = { team: [], teamId: null, extra: [], viol: ['none'], missing: curPer, cost: PEN.none, sprOnly: false };
      const unavailableLead = members.some(mm => isTrainee(mm) && mm.available && mm.ausbilderTeamsSpecified && mm.ausbilderTeams.length)
        && !members.some(mm => mm.available && !day.blocked.has(mm.id) && mm.springer && isAusb(mm));
      noTeam.warningDetails = [RULE_DETAILS.none, ...(unavailableLead ? [RULE_DETAILS.sprOnlyDisabled, RULE_DETAILS.pref] : [])];
      out.push(noTeam);
      return out;
    }

    /* --- Branch-and-Bound-Backtracking --- */
    const cmp = (a, b) => a.cost - b.cost;
    const sel = new Array(days.length);
    let best = { cost: Infinity, sel: null }, nodes = 0, aborted = false;

    function dfs(cost, remaining) {
      if (!remaining.length) { if (cost < best.cost) { best = { cost, sel: sel.slice() }; piRefresh(); } return; }
      nodes++;
      if (best.sel && (nodes > budget || Date.now() - t0 > timeMs)) { aborted = true; return; }
      let lb = 0, pick = -1, pickOpts = null, pickScore = Infinity, pickMin = 0;
      for (const di of remaining) {
        const opts = options(days[di]).sort(cmp);
        lb += opts[0].cost;                                               // zulässige untere Schranke
        let score = 0;
        for (const x of opts) if (!x.viol.length && !x.missing && !x.sprOnly && x.team.length) score++;
        if (score < pickScore) { pickScore = score; pick = di; pickOpts = opts; pickMin = opts[0].cost; }
      }
      if (cost + lb >= best.cost) return;
      const rest = remaining.filter(x => x !== pick), lbRest = lb - pickMin;
      for (const x of pickOpts) {
        if (cost + x.cost + lbRest >= best.cost) break;
        sel[pick] = x; apply(x, days[pick], 1);
        dfs(cost + x.cost, rest);
        apply(x, days[pick], -1);
        if (aborted) return;
      }
    }
    if (days.length) dfs(0, days.map((_, i) => i));

    /* --- Ergebnis --- */
    const out = {}; let relaxed = 0, understaffed = 0, open = 0;
    days.forEach((day, i) => {
      const selItem = best.sel[i];
      if (day.modeKey === 'free' || selItem.isFree) {
        out[day.k] = { team: [], teamId: null, extra: [], status: 'ok', tag: 'FREI', rules: [],
          note: 'Wandertag / Schulfrei – regulärer Dienst entfällt' };
        return;
      }
      const e = toEntry(selItem, day.per, byId);
      if (day.modeKey === 'event') {
        e.note = `[Großevent] ${e.note}`;
      } else if (day.modeKey === 'short') {
        e.note = `[Verkürzt] ${e.note}`;
      }
      out[day.k] = e;
      if (e.status === 'bad') open++;
      else if (e.tag === 'REG' || (e.rules && e.rules.length)) relaxed++;
      if (/^\d\//.test(e.tag) && e.status === 'warn') understaffed++;
    });
    // Bestehende und händisch fixierte Tage außerhalb des Lösungsraums erhalten.
    Object.entries(plan).forEach(([k, e]) => { if (!solveKeys.has(k)) out[k] = e; });
    Object.entries(lockedMap).forEach(([k, e]) => { out[k] = e; });
    return { plan: out, stats: { days: days.length, relaxed, understaffed, open,
      cost: best.cost === Infinity ? 0 : Math.round(best.cost * 100) / 100, nodes, aborted, ms: Date.now() - t0 } };
  }
  /* Mit jeder Neuberechnung frisch bewertet: die Tages-Statistik (lastDuty/pi-Score) wird
     zu Beginn von solveMonth aus dem Ist-Zustand neu aufgebaut – kein veralteter Zwischenstand. */

  return { solveMonth, blockedIds, blockedMap, buildTeams, fairness, iso, parse, addDays, isSchool, weekKey, stufeOf, PEN, LABEL, RULE_DETAILS };
});
