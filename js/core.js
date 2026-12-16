/* SaniAlarm Desktop – Core: Daten, Persistenz, CRUD, Regeln (ohne DOM-Rendering) */
'use strict';

const SS = SaniSolver;
const { iso, parse, addDays, isSchool, weekKey } = SS;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const icons = () => window.lucide && lucide.createIcons();

/* ---------- Konstanten & Helfer ---------- */
const TODAY = (() => {
  const q = new URLSearchParams(location.search).get('today');
  if (q && /^\d{4}-\d{2}-\d{2}$/.test(q)) { const [y, m, d] = q.split('-').map(Number); return new Date(y, m - 1, d); }
  const n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate());
})();
const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const MON3 = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const WDL = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
const COLORS = ['#6B4FBB', '#D2588F', '#2F8F6B', '#C8741F', '#3B6FD8', '#8A5A44', '#1F8FA0', '#A146C0'];
const BTYPES = {
  Verhindert: { tag: 'AB', icon: 'user-x' },
  Krank: { tag: 'KR', icon: 'thermometer' },
  Termin: { tag: 'TE', icon: 'calendar-clock' },
  Klassenfahrt: { tag: 'KF', icon: 'bus' },
  Exkursion: { tag: 'EX', icon: 'map' },
  // Wiederkehrend: Person/Team ist regelmäßig an bestimmten Wochentagen nicht da
  Generell: { tag: 'GV', icon: 'repeat', weekly: true },
};
const WD_IDX = { So: 0, Mo: 1, Di: 2, Mi: 3, Do: 4, Fr: 5, Sa: 6 };
const DEFAULT_LOCATION = 'Sanitätsraum B014';
const DEFAULT_SHIFT_TIME = '09:30 – 09:50';
const DEFAULT_SETTINGS = { perShift: 2, fair: true, weekday: true, friMon: true, notify: true, me: 0,
  // Issue #83: Mindestabstand zwischen Diensten desselben Teams (0 = aus, sonst Schultage)
  minDaysBetween: 0,
  // Issue #180: Regelwerk 2.0 – AUSB-Ziel vs. Wochenabstand
  targetAusb: 2,   // Ziel: 2 AUSB pro Dienst (Verstoß = teuer, aber möglich)
  minRestDays: 6,  // Wochenabstand in Tagen (6–7 = Wochenende frei), weich brechbar wenn sonst AUSB leidet
  shiftHour: 3,    // Dienst-Slot (Stunde) für Stundenplan-Abgleich
  // Issue #180 Stufe 2: Doppelbelegung zur AUSB-Absicherung (Opt-in, Schicht wächst bis maxShift)
  preferDoubleBooking: false,
  // Issue #76: Harte Mindestbesetzung pro Dienst (Standard = perShift, also normale Logik)
  minPerShift: 1,
  // Saniraum (optional, additiv): fehlt das Feld, gilt DEFAULT_LOCATION. Alte Exporte bleiben gültig.
  room: { name: 'Sanitätsraum', building: 'B', floor: '0', number: '14' },
  // Fairness-Engine: Gewichte des Multi-Faktor-Scores P_i = wF*F + wR*R + wS*S + wK*K + wT*T
  wF: 0.35, wR: 0.25, wS: 0.20, wK: 0.10, wT: 0.10, vkGoal: 15 };
const QUALI = {
  helfer: { label: 'Helfer', icon: 'hand-heart', short: 'HEL' },
  ausbildung: { label: 'In Ausbildung', icon: 'graduation-cap', short: 'AUS?' },
  ausb: { label: 'Vollständig ausgebildet (AUSB)', icon: 'badge-check', short: 'AUSB' },
};
const DEFAULT_INVENTORY = {
  coolpack: { label: 'Kühlpacks (Sofort-Kälte)', count: 24, warnAt: 5 },
  bandage: { label: 'Mullbinden / Fixierbinden', count: 30, warnAt: 6 },
  plaster: { label: 'Wundpflaster-Strips (Pack)', count: 15, warnAt: 3 },
  triangle: { label: 'Dreieckstücher', count: 12, warnAt: 2 },
  gloves: { label: 'Einmalhandschuhe (Paar)', count: 50, warnAt: 10 },
  compress: { label: 'Sterile Wundkompressen', count: 40, warnAt: 8 },
};
const DAY_MODES = {
  normal: { key: 'normal', label: 'Normaler Schultag', tag: '', badgeCls: 'ok', shiftWindow: '09:30 – 09:50' },
  free: { key: 'free', label: 'Wandertag / Schulfrei', tag: 'FREI', badgeCls: 'off', shiftWindow: 'Kein Dienst' },
  short: { key: 'short', label: 'Verkürzter Unterricht', tag: 'KURZ', badgeCls: 'warn', shiftWindow: '09:15 – 09:30' },
  event: { key: 'event', label: 'Großevent / Sportfest', tag: 'EVENT', badgeCls: 'spr', shiftWindow: '08:00 – 13:00 (Großschicht 4–6 Sanis)' },
};
const SCHOOL_HOURS = [
  { h: 1, label: '1. Stunde (07:55 – 08:40)' },
  { h: 2, label: '2. Stunde (08:45 – 09:30)' },
  { h: 3, label: '3. Stunde (09:50 – 10:35)' },
  { h: 4, label: '4. Stunde (10:40 – 11:25)' },
  { h: 5, label: '5. Stunde (11:40 – 12:25)' },
  { h: 6, label: '6. Stunde (12:30 – 13:15)' },
  { h: 7, label: '7. Stunde (13:30 – 14:15)' },
];
const DB_KEY = 'saniteam.v2';
const LEGACY_DB_KEYS = ['saniteam.v1'];
// Versions-Spiegel: version.js setzt window.APP_VERSION. In Node (Tests) fehlt es → sichere Defaults.
const SS_APP_VERSION = () => (typeof window !== 'undefined' && window.APP_VERSION && window.APP_VERSION.version) || '4.0.0';
const SS_SCHEMA_VERSION = (typeof window !== 'undefined' && window.APP_VERSION && window.APP_VERSION.schemaVersion) || 2;

/* ---------- Raum- & Ortshelfer ---------- */
const SPECIAL_PLACES = ['Sporthalle', 'Schulhof', 'Mensa', 'Sanitätsraum B014', 'Sekretariat / Verwaltung', 'Pausenhalle / Foyer', 'Bibliothek', 'Außengelände / Sportplatz', 'Sonstiges'];

// Aktueller Saniraum als Text: "Sanitätsraum B014" (bzw. konfigurierter Name).
function saniRoomLabel() {
  const r = settings.room;
  if (!r || typeof r !== 'object') return DEFAULT_LOCATION;
  const num = String(r.floor || '').trim() + String(r.number || '').padStart(2, '0');
  const room = String(r.building || '').trim().toUpperCase() + '-' + (num || '???');
  const name = String(r.name || '').trim();
  return name ? `${name} ${room}` : room;
}
const saniRoom = () => settings.room && typeof settings.room === 'object' ? settings.room : null;

function formatRoom(building, roomNum) {
  const b = String(building || '').trim().toUpperCase();
  const r = String(roomNum || '').trim();
  if (!b && !r) return '';
  if (!b) return r;
  if (!r) return `${b}-???`;
  return `${b}-${r}`;
}

function parseRoom(str) {
  const s = String(str || '').trim();
  const m = s.match(/^([A-Za-z])-?(\d{1,4})$/);
  if (!m) return null;
  const building = m[1].toUpperCase();
  const numStr = m[2];
  let floor = '', number = '';
  if (numStr.length >= 3) {
    floor = numStr.slice(0, numStr.length - 2);
    number = numStr.slice(numStr.length - 2);
  } else if (numStr.length === 2) {
    floor = '0';
    number = numStr;
  } else {
    floor = '0';
    number = numStr.padStart(2, '0');
  }
  return { building, floor, number, fullRoom: `${building}-${numStr}`, numStr };
}
const pad = n => String(n).padStart(2, '0');
const same = (a, b) => iso(a) === iso(b);
const fmt = d => `${WD[d.getDay()]}, ${d.getDate()}. ${MONTHS[d.getMonth()]}`;
const fmtS = d => `${WD[d.getDay()]} ${pad(d.getDate())}.${pad(d.getMonth() + 1)}.`;
const kw = d => { const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); const n = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - n); const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1)); return Math.ceil(((t - y0) / 864e5 + 1) / 7); };
const fairnessOf = SS.fairness;

/* ---------- State ---------- */
let members = [], blocks = [], plan = {}, einsaetze = [], settings = { ...DEFAULT_SETTINGS };
let dayModes = {}, inventory = { ...DEFAULT_INVENTORY };
let holidays = []; // Issue #102: [{ id, title, from, to }] – Ferien-/Feiertagszeiträume
let timetables = []; // Issue #179/#183: [{ id, memberId, validFrom, validTo, slots: { '<tag>': { '<stunde>': 'frei'|'sport'|'nachVereinbarung' } } }]
let agAttendance = {};  // { 'YYYY-MM-DD': [memberIds] } – AG-Treffen-Strichliste
// Krankmeldungen: [{ id, from, to, note }] – kurzfristige Erkrankung einer Person
// Anders als Sperrtage nicht manuell als Block, sondern über das Morgen-Notfall-Modul erfasst.
let sickLeaves = [];
let lastSaved = null, byId = new Map(), prevPlan = null;

const reindex = () => { byId = new Map(members.map(x => [x.id, x])); };
const m = id => byId.get(id);
const ini = x => (x.first[0] || '?') + (x.last[0] || '');
const col = x => COLORS[x.id % COLORS.length];
const av = (x, cls = '') => `<span class="av ${cls}" style="background:${col(x)}" aria-hidden="true">${esc(ini(x))}</span>`;
const fullName = x => `${x.first} ${x.last}`.trim();
const short = x => `${x.first} ${x.last[0] ? x.last[0] + '.' : ''}`.trim();
const nextMemberId = () => members.reduce((a, x) => Math.max(a, x.id), -1) + 1;

/* ---------- Persistenz (.saniteam, .saniplan, .sanilog, .saniblocks) ---------- */
function cleanMember(x) {
  const { id, first = '', last = '', cls = '', springer = false, available = true, total = 0, year = 0, month = 0, team = null,
    quali, ausbildungsStatus, ausbildungsDatum = null, kontakt = '' } = x;
  // Alte Exporte kennen nur ausb; neue Exporte und ältere App-Versionen nutzen teils ausbildungsStatus.
  let qualiLevel = quali || ausbildungsStatus || (x.inAusbildung === true || x.trainee === true || x.azubi === true || x.isTrainee === true ? 'ausbildung' : (x.ausb ? 'ausb' : 'helfer'));
  if (!['ausb', 'ausbildung', 'helfer'].includes(qualiLevel)) qualiLevel = x.ausb ? 'ausb' : 'helfer';
  const q = String(cls).toLowerCase().match(/^q([1-4])$/);
  const grade = q ? 10 + Number(q[1]) : (parseInt(cls, 10) || 0);
  const preferencesRaw = x.ausbilderTeams ?? x.ausbilderTeamIds ?? x.ausbilderPraeferenzen ?? [];
  const preferences = Array.isArray(preferencesRaw) ? preferencesRaw : [];
  const teamLabelsRaw = x.ausbilderTeamLabels ?? x.teamLabels ?? [];
  const teamPrefsRaw = x.ausbilderTeamPrefs ?? x.ausbilderTeams?.map(id => ({ id, name: '' })) ?? [];
  const wishRaw = x.wishPartners ?? x.schichtPartner ?? [];
  return { id, first, last, cls: String(cls).toLowerCase(), ausb: qualiLevel === 'ausb', springer: !!springer, available: !!available, total: Number(total) || 0, year: Number(year) || 0, month: Number(month) || 0, team: team == null ? null : Number(team), stufe: grade,
    quali: qualiLevel, ausbildungsDatum: ausbildungsDatum || null, kontakt: String(kontakt || x.contact || ''),
    wishPartners: Array.isArray(wishRaw) ? wishRaw.map(Number).filter(Number.isFinite) : [],
    ausbilderTeams: preferences.map(Number).filter(Number.isFinite),
    ausbilderTeamLabels: Array.isArray(teamLabelsRaw) ? teamLabelsRaw : [],
    ausbilderTeamPrefs: Array.isArray(teamPrefsRaw) ? teamPrefsRaw : [],
    ausbilderTeamsSpecified: x.ausbilderTeamsSpecified === true || (x.ausbilderTeamsSpecified == null && preferences.length > 0) };
}

function snapshot(kind = 'all') {
  const ts = new Date().toISOString();
  // Versionierung (Issue: Versionierung): Jede Export-Datei traegt die App-Version, damit
  // man spaeter vergleichen kann, mit welchem Stand Daten erzeugt wurden.
  const meta = () => ({ appVersion: SS_APP_VERSION(), schemaVersion: SS_SCHEMA_VERSION });
  if (kind === 'team') {
    return { app: 'SaniAlarm', format: 'saniteam', type: 'team', version: 2, exportedAt: ts, ...meta(),
      members: members.map(({ id, first, last, cls, ausb, springer, available, total, year, month, team, quali, ausbildungsStatus, ausbildungsDatum, kontakt, ausbilderTeams, ausbilderTeamLabels, ausbilderTeamPrefs, ausbilderTeamsSpecified, wishPartners }) => ({ id, first, last, cls, ausb, springer, available, total, year, month, team, quali: quali || ausbildungsStatus || (ausb ? 'ausb' : 'helfer'), ausbildungsStatus: quali || ausbildungsStatus || (ausb ? 'ausb' : 'helfer'), ausbildungsDatum: ausbildungsDatum || null, kontakt: kontakt || '', ausbilderTeams: ausbilderTeams || [], ausbilderTeamLabels: ausbilderTeamLabels || [], ausbilderTeamPrefs: ausbilderTeamPrefs || [], ausbilderTeamsSpecified: !!ausbilderTeamsSpecified, wishPartners: wishPartners || [] })),
      settings };
  }
  if (kind === 'plan') {
    return { app: 'SaniAlarm', format: 'saniplan', type: 'plan', version: 2, exportedAt: ts, ...meta(), plan, dayModes };
  }
  if (kind === 'log') {
    return { app: 'SaniAlarm', format: 'sanilog', type: 'log', version: 2, exportedAt: ts, ...meta(), history: einsaetze, inventory };
  }
  if (kind === 'blocks') {
    return { app: 'SaniAlarm', format: 'saniblocks', type: 'blocks', version: 2, exportedAt: ts, ...meta(), blocks };
  }
  // Standard-Komplett-Backup (.saniteam)
  return { app: 'SaniAlarm', format: 'saniteam', type: 'all', version: 2, exportedAt: ts, ...meta(),
    members: members.map(({ id, first, last, cls, ausb, springer, available, total, year, month, team, quali, ausbildungsStatus, ausbildungsDatum, kontakt, ausbilderTeams, ausbilderTeamLabels, ausbilderTeamPrefs, ausbilderTeamsSpecified, wishPartners }) => ({ id, first, last, cls, ausb, springer, available, total, year, month, team, quali: quali || ausbildungsStatus || (ausb ? 'ausb' : 'helfer'), ausbildungsStatus: quali || ausbildungsStatus || (ausb ? 'ausb' : 'helfer'), ausbildungsDatum: ausbildungsDatum || null, kontakt: kontakt || '', ausbilderTeams: ausbilderTeams || [], ausbilderTeamLabels: ausbilderTeamLabels || [], ausbilderTeamPrefs: ausbilderTeamPrefs || [], ausbilderTeamsSpecified: !!ausbilderTeamsSpecified, wishPartners: wishPartners || [] })),
    blocks, plan, history: einsaetze, settings, dayModes, inventory, agAttendance, sickLeaves, holidays, timetables };
}

function detectFormat(data) {
  if (!data || typeof data !== 'object') throw new Error('Ungültiges Datenformat (kein JSON-Objekt)');
  if (data.format === 'saniplan' || (data.plan && !data.members && !data.history)) return 'plan';
  if (data.format === 'sanilog' || (Array.isArray(data.history) && !data.members && !data.plan)) return 'log';
  if (data.format === 'saniblocks' || (Array.isArray(data.blocks) && !data.members && !data.plan && !data.history)) return 'blocks';
  if (data.format === 'saniteam' || Array.isArray(data.members)) {
    if (data.type === 'team' || (!data.plan && !data.history && !data.blocks)) return 'team';
    return 'all';
  }
  throw new Error('Unbekanntes Dateiformat. Unterstützt werden .saniteam, .saniplan, .sanilog und .saniblocks.');
}

function restore(data, options = {}) {
  const mode = options.mode || detectFormat(data);
  let summary = [];

  if (mode === 'all' || mode === 'team') {
    if (!Array.isArray(data.members)) throw new Error('Datei enthält keine Mitglieder-Liste');
    const ids = new Set();
    const list = data.members.map(x => {
      if (typeof x.id !== 'number' || ids.has(x.id)) throw new Error('Datei enthält ungültige oder doppelte Personen-IDs');
      ids.add(x.id);
      return cleanMember(x);
    });
    members = list;
    reindex();
    if (data.settings && typeof data.settings === 'object') {
      settings = { ...DEFAULT_SETTINGS, ...data.settings };
      if (!Array.isArray(settings.schoolDay) || !settings.schoolDay.length) settings.schoolDay = [{ h: 1, von: '07:55', bis: '08:40' }, { h: 2, von: '08:45', bis: '09:30' }, { h: 3, von: '09:50', bis: '10:35' }, { h: 4, von: '10:40', bis: '11:25' }, { h: 5, von: '11:40', bis: '12:25' }, { h: 6, von: '12:30', bis: '13:15' }, { h: 7, von: '13:30', bis: '14:15' }];
      if (!Array.isArray(settings.schoolDayShort) || !settings.schoolDayShort.length) settings.schoolDayShort = [{ h: 1, von: '07:55', bis: '08:35' }, { h: 2, von: '08:40', bis: '09:20' }, { h: 3, von: '09:25', bis: '10:05' }, { h: 4, von: '10:15', bis: '10:55' }, { h: 5, von: '11:00', bis: '11:40' }, { h: 6, von: '11:45', bis: '12:25' }];
    }
    summary.push(`${members.length} Personen`);
  }

  if (mode === 'all' || mode === 'blocks') {
    if (data.blocks != null) {
      if (!Array.isArray(data.blocks)) throw new Error('Sperrtage müssen ein Array sein');
      blocks = data.blocks;
      summary.push(`${blocks.length} Sperrtage`);
    }
  }

  if (mode === 'all' || mode === 'plan') {
    if (data.plan != null) {
      if (typeof data.plan !== 'object' || Array.isArray(data.plan)) throw new Error('Dienstplan ungültig');
      plan = { ...data.plan };
      summary.push(`${Object.keys(plan).length} Diensttage`);
    }
    if (data.dayModes && typeof data.dayModes === 'object') {
      dayModes = { ...data.dayModes };
    }
    // Issue #102: Ferien-/Feiertage (abwärtskompatibel – fehlen sie, bleibt [])
    if (Array.isArray(data.holidays)) holidays = data.holidays;
    // Issue #179: Stundenpläne
    if (Array.isArray(data.timetables)) timetables = data.timetables;
  }

  if (mode === 'all' || mode === 'log') {
    const hist = data.history ?? data.einsaetze ?? data.log;
    if (hist != null) {
      if (!Array.isArray(hist)) throw new Error('Einsatz-Log muss ein Array sein');
      einsaetze = hist;
      summary.push(`${einsaetze.length} Einsätze`);
    }
    if (data.inventory && typeof data.inventory === 'object') {
      inventory = { ...DEFAULT_INVENTORY, ...data.inventory };
    }
    if (data.agAttendance && typeof data.agAttendance === 'object') agAttendance = { ...data.agAttendance };
    if (Array.isArray(data.sickLeaves)) sickLeaves = data.sickLeaves.filter(s => s && Number.isFinite(s.id) && typeof s.from === 'string');
  }
  if (mode === 'all' || mode === 'team') {
    if (data.history != null || data.einsaetze != null || data.log != null) {
      const hist = data.history ?? data.einsaetze ?? data.log;
      if (Array.isArray(hist)) einsaetze = hist;
    }
    if (data.inventory && typeof data.inventory === 'object') inventory = { ...DEFAULT_INVENTORY, ...data.inventory };
    if (data.dayModes && typeof data.dayModes === 'object') dayModes = { ...data.dayModes };
    if (data.agAttendance && typeof data.agAttendance === 'object') agAttendance = { ...data.agAttendance };
    if (Array.isArray(data.sickLeaves)) sickLeaves = data.sickLeaves.filter(s => s && Number.isFinite(s.id) && typeof s.from === 'string');
  }

  return { mode, summary: summary.join(', ') || 'Geladen' };
}

function save() {
  const payload = JSON.stringify(snapshot('all'));
  try {
    localStorage.setItem(DB_KEY, payload);
    LEGACY_DB_KEYS.forEach(key => localStorage.removeItem(key));
    lastSaved = new Date();
    // Issue #181 Phase 1: Store-Spiegelung (IndexedDB), Fire-and-Forget – localStorage
    // bleibt bis zur vollständigen Migration die verlässliche Quelle.
    if (window.SaniStore) {
      window.SaniStore.put('plan', plan).catch(() => {});
      window.SaniStore.put('members', members).catch(() => {});
    }
    return true;
  } catch (e) {
    console.error('SaniAlarm konnte nicht lokal speichern:', e);
    return false;
  }
}

/* ---------- Undo-Anbindung (Issue: Rueckgaengig ueber mehrere Schritte) ---------- */
if (typeof window !== 'undefined' && window.SaniUndo) {
  window.SaniUndo.bindUndo(
    () => ({ members, blocks, plan, einsaetze, settings, dayModes, inventory, agAttendance, sickLeaves }),
    s => {
      members = s.members; blocks = s.blocks; plan = s.plan; einsaetze = s.einsaetze;
      settings = s.settings; dayModes = s.dayModes; inventory = s.inventory;
      agAttendance = s.agAttendance; sickLeaves = s.sickLeaves;
      reindex(); save();
      if (typeof window.renderAll === 'function') window.renderAll();
    }
  );
  window.SaniUndo.trigger = () => {
    const r = window.SaniUndo.restoreUndo();
    if (r) { try { toast(`Rückgängig: ${r.label}`); } catch (e) {} }
  };
}

/* ---------- Seed (Demo-Daten, Termine relativ zu heute) ---------- */
const RAW = [
  ['Fabian', 'Keller', '10a', 1, 0, 1, 14], ['Lena', 'Hoffmann', '10b', 1, 1, 1, 11], ['Jonas', 'Becker', '9a', 0, 0, 1, 6], ['Mia', 'Schulz', '10a', 1, 0, 1, 12],
  ['Noah', 'Wagner', '11c', 1, 0, 1, 9], ['Emma', 'Fischer', '8b', 0, 0, 1, 3], ['Paul', 'Weber', '9c', 1, 0, 1, 8], ['Hannah', 'Meyer', '10c', 1, 1, 1, 10],
  ['Leon', 'Schmidt', '12a', 1, 0, 1, 15], ['Sophie', 'Wolf', '8a', 0, 0, 1, 2], ['Elias', 'Neumann', '11a', 1, 0, 1, 7], ['Clara', 'Braun', '9b', 0, 0, 1, 5],
  ['Ben', 'Zimmermann', '10b', 0, 0, 1, 6], ['Lea', 'Krüger', '12b', 1, 0, 1, 13], ['Finn', 'Hartmann', '8c', 0, 0, 0, 4], ['Marie', 'Lange', '11b', 1, 1, 1, 9],
  ['Luis', 'Schäfer', '9a', 0, 0, 0, 5], ['Ida', 'Koch', '10c', 1, 0, 1, 8], ['Felix', 'Richter', '12a', 0, 0, 1, 7], ['Lina', 'Klein', '8b', 0, 0, 1, 3],
  ['Anton', 'Schröder', '11c', 1, 0, 1, 10], ['Greta', 'Vogel', '9c', 0, 0, 1, 4], ['Moritz', 'Frank', '10a', 0, 1, 1, 6], ['Nele', 'Peters', '12b', 1, 0, 1, 11]
];
const TEAMS_INIT = [[0, 3], [1, 12], [4, 20], [6, 2], [7, 17], [8, 18], [10, 15], [13, 23], [5, 19, 9], [11, 21]];

function seed() {
  members = RAW.map((r, i) => ({ id: i, first: r[0], last: r[1], cls: r[2], stufe: parseInt(r[2]), ausb: !!r[3], springer: !!r[4], available: !!r[5],
    total: r[6], year: Math.round(r[6] * .62) + (i % 2), month: Math.max(0, Math.round(r[6] * .14) + (i % 3) - 1), team: null }));
  TEAMS_INIT.forEach((t, i) => t.forEach(id => members[id].team = i + 1));
  reindex();
  settings = { ...DEFAULT_SETTINGS }; plan = {};
  const sd = off => { let d = addDays(TODAY, off); while (!isSchool(d)) d = addDays(d, 1); return iso(d); };
  let bid = 1; blocks = [];
  const add = (off, len, type, title, kind, value) => {
    const from = sd(off); let to = from;
    if (len > 1) { let d = parse(from), n = 1; while (n < len) { d = addDays(d, 1); if (isSchool(d)) n++; } to = iso(d); }
    blocks.push({ id: bid++, type, title, from, to, scope: { kind, value } });
  };
  add(2, 1, 'Termin', 'Termin Stufe 8', 'class', '8b');
  add(2, 1, 'Verhindert', 'Arzttermin', 'person', [1]);
  add(4, 1, 'Termin', 'Termin Stufe 10', 'class', '10a');
  add(9, 1, 'Exkursion', 'Exkursion Stufe 10', 'stufe', 10);
  add(11, 1, 'Verhindert', 'Termin 9b', 'class', '9b');
  add(11, 1, 'Krank', 'Krankmeldung 12a', 'class', '12a');
  add(16, 1, 'Termin', 'Termin Stufe 11', 'class', '11c');
  add(20, 3, 'Klassenfahrt', 'Klassenfahrt Berlin', 'class', '9a');
  add(25, 1, 'Termin', 'Termin Stufe 10', 'class', '10b');
  add(30, 1, 'Krank', 'Krankmeldung 12b', 'class', '12b');
  add(65, 1, 'Verhindert', 'Verhindert 10c', 'class', '10c');
  einsaetze = [
    { d: iso(addDays(TODAY, -2)), time: '10:05', type: 'Kreislauf', place: 'Mensa', ist: 2, soll: 2 },
    { d: iso(addDays(TODAY, -6)), time: '09:40', type: 'Sportunfall', place: 'Sporthalle', ist: 3, soll: 2 },
    { d: iso(addDays(TODAY, -8)), time: '10:20', type: 'Schnittwunde', place: 'Raum B014', ist: 1, soll: 2 },
  ];
  // Alter Plan ohne Sperrtage → zeigt Konflikte, bis neu generiert wird
  const y = TODAY.getFullYear(), mo = TODAY.getMonth();
  solve(y, mo, { ignoreBlocks: true });
  const nx = new Date(y, mo + 1, 1); solve(nx.getFullYear(), nx.getMonth(), { ignoreBlocks: true });
  blocks.slice(0, 4).forEach(b => {
    const person = SS.blockedIds(b, members).map(m).find(x => x.team != null);
    if (!person || b.from < iso(TODAY)) return;
    const team = members.filter(x => x.team === person.team).map(x => x.id).slice(0, settings.perShift);
    plan[b.from] = { team, teamId: person.team, extra: [], status: 'ok', tag: 'OK', rules: [], mark: true, note: `Team ${team.map(id => m(id).first).join(' & ')}` };
  });
}
function emptyDb() {
  members = []; blocks = []; plan = {}; einsaetze = []; settings = { ...DEFAULT_SETTINGS, me: null };
  dayModes = {}; inventory = JSON.parse(JSON.stringify(DEFAULT_INVENTORY));
  reindex();
}

function boot() {
  try {
    const primary = localStorage.getItem(DB_KEY);
    const raw = primary || LEGACY_DB_KEYS.map(key => localStorage.getItem(key)).find(Boolean);
    if (raw) {
      const loaded = JSON.parse(raw);
      restore(loaded);
      // Alte Installation übernehmen, das persistente Schema normalisieren, Migration sichern.
      save();
      return;
    }
  } catch (e) { console.error('SaniAlarm-Daten konnten nicht geladen werden:', e); }
  // Wenn keine Daten vorhanden sind: Starte mit sauberer, leerer Datenbank statt Fake-Seed
  emptyDb();
  save();
}

/* ---------- Solver-Wrapper ---------- */
/* Issue #63: Bereits geplante Tage derselben Kalenderwoche (außerhalb des Lösungsraums)
   müssen als Randbedingung wirken – sonst wird ein Team in einer Woche doppelt gepackt.
   Gilt automatisch für ALLE Generierungen (auch wenn nur ein Teil der Woche gefüllt wird). */
function sameWeekContextKeys(from, to) {
  const fromD = parse(from), toD = parse(to);
  const ws = weekKey(addDays(fromD, -4)), we = weekKey(addDays(toD, 4));
  const out = [];
  Object.keys(plan).forEach(k => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(k)) return;
    if (k >= from && k <= to) return;
    if (!plan[k]?.team?.length) return;
    const w = weekKey(parse(k));
    if (w >= ws && w <= we) out.push(k);
  });
  return out;
}
function solve(y, mo, opts = {}) {
  // Händisch fixierte Tage bleiben immer gesperrt – außer bei „Alles neu planen":
  // Dann dürfen auch markierte Einträge innerhalb des Zeitraums überschrieben werden.
  const lockedEntries = {};
  Object.entries(plan).forEach(([k, e]) => {
    if (!e?.mark) return;
    if (opts.replaceLocked && opts.from && opts.to && k >= opts.from && k <= opts.to) return; // im Zeitraum freigeben
    lockedEntries[k] = e;
  });
  const from = opts.from || `${y}-${String(mo + 1).padStart(2, '0')}-01`;
  const to = opts.to || SS.iso(new Date(y, mo + 1, 0));
  // Issue #80 Reparaturmodus: Nur die genannten Tage duerfen (neu) besetzt werden;
  // alle anderen bestehenden Einträge im Zeitraum werden wie fixiert behandelt.
  const repairSet = Array.isArray(opts.repairTargets) ? new Set(opts.repairTargets) : null;
  if (repairSet) {
    Object.entries(plan).forEach(([k, e]) => {
      if (!e || repairSet.has(k)) return;
      if (k < from || k > to) return;
      lockedEntries[k] = lockedEntries[k] || { ...e, mark: true };
    });
  }
  // Wochenkontext immer automatisch ergänzen (explizite contextKeys haben Vorrang)
  const contextKeys = Array.isArray(opts.contextKeys)
    ? [...new Set([...opts.contextKeys, ...sameWeekContextKeys(from, to)])]
    : sameWeekContextKeys(from, to);
  const r = SS.solveMonth({ year: y, month: mo, members, blocks, plan, settings: opts.settingsOverride ? { ...settings, ...opts.settingsOverride } : settings, today: TODAY, dayModes, sickLeaves, timetables,
    locked: lockedEntries, ...opts, from, to, contextKeys });
  Object.entries(r.plan).forEach(([k, entry]) => {
    if (repairSet && !repairSet.has(k)) return; // Reparatur: nur Ziel-Tage schreiben
    if (k >= from && k <= to && (!plan[k] || opts.replaceExisting || repairSet?.has(k)) && !lockedEntries[k]) plan[k] = entry;
  });
  return r.stats;
}

/* ---------- Sperrtage ---------- */
const affected = scope => SS.blockedIds({ scope }, members);
function scopeLabel(s) {
  if (s.kind === 'stufe') return `Stufe ${s.value}`;
  if (s.kind === 'class') return `Klasse ${s.value}`;
  const ids = (s.value || []).filter(m);
  return ids.length <= 2 ? ids.map(id => short(m(id))).join(', ') : `${ids.length} Personen`;
}
const covers = (b, d) => { const k = iso(d); return b.from <= k && k <= b.to; };
const blocksOn = d => blocks.filter(b => covers(b, d));
const blockedMap = d => SS.blockedMap(d, blocks, members);
const rangeLabel = b => {
  // Wiederkehrende Sperre: Wochentage anzeigen statt Datumsbereich
  if (b.weekly?.enabled && Array.isArray(b.weekly.days)) {
    const names = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
    const sorted = [...b.weekly.days].sort((a, z) => a - z);
    const label = sorted.map(d => names[d]).join(', ') || '–';
    return `jeden ${label} (unbefristet)`;
  }
  const base = b.from === b.to ? fmtS(parse(b.from)) : `${fmtS(parse(b.from))} – ${fmtS(parse(b.to))}`;
  if (b.hour) {
    const hr = SCHOOL_HOURS.find(h => h.h === +b.hour);
    return `${base} (${hr ? hr.h + '. Std.' : b.hour + '. Std.'})`;
  }
  return base;
};

/* ---------- Notfall-Wechsel (Issue #68) ----------
 * Zentrale, testbare Logik fuer den Morgen-Notfall. Frueher steckte sie im UI und hatte zwei
 * Fehler: Guards liefen NACH der Mutation, und Krankmeldungen wurden nicht als Ausfall gewertet. */
// Ist eine Person an einem Tag tatsaechlich einsatzfaehig?
function personOutOn(id, d = TODAY) {
  const x = m(id);
  if (!x) return true;
  return !x.available || blockedMap(d).has(id) || isSickOn(id, d);
}
// Alle ausgefallenen Personen eines Team-Eintrags (abwesend, gesperrt ODER krank).
function absentMembersIn(entry, d = TODAY) {
  return (entry?.team || []).filter(id => personOutOn(id, d));
}
/**
 * Wechselt eine Person in den Dienst ein – transaktional: bei ungueltigem Ersatz wird
 * der Eintrag NICHT veraendert.
 * @returns {{ok:boolean, reason?:string, entry?:object, replaced?:number[]}}
 */
function swapIntoShift(dayKey, newId) {
  const d = parse(dayKey);
  const entry = plan[dayKey];
  const x = m(newId);
  if (!entry) return { ok: false, reason: 'Für diesen Tag gibt es keinen Planeintrag.' };
  if (!x) return { ok: false, reason: 'Person nicht gefunden.' };
  // --- Guards VOR jeder Mutation ---
  if (personOutOn(newId, d)) return { ok: false, reason: `${x.first} ist an diesem Tag selbst abwesend oder krank.` };
  const absent = absentMembersIn(entry, d);
  const team = [...(entry.team || [])];
  const alreadyInTeam = team.includes(newId) && !absent.includes(newId);
  if (alreadyInTeam) return { ok: false, reason: `${x.first} ist bereits im Team.` };
  const sickIdx = team.findIndex(id => absent.includes(id));
  const replaced = sickIdx >= 0 ? [team[sickIdx]] : [];
  const nextTeam = [...team];
  if (sickIdx >= 0) nextTeam[sickIdx] = newId; else nextTeam.push(newId);
  const nextExtra = [...(entry.extra || [])];
  if (!nextExtra.includes(newId)) nextExtra.push(newId);
  // --- Mutation erst jetzt ---
  entry.team = nextTeam;
  entry.extra = nextExtra;
  entry.status = 'warn';
  entry.tag = 'SPR';
  entry.mark = true; // haendische Aenderung schuetzt den Tag vor Neu-Generierung
  const replacedNames = replaced.map(id => m(id)?.first || '?').join(', ') || 'Unterbesetzung';
  entry.note = `Notfall-Wechsel: ${x.first} für ${replacedNames} eingewechselt`;
  return { ok: true, entry, replaced };
}

/* ---------- Tages-Modi Helfer ---------- */
function getDayMode(d) {
  const k = iso(d);
  // Issue #102: Ferien-/Feiertagszeiträume überschreiben den Tages-Modus automatisch
  const hol = (typeof holidays !== 'undefined') && holidays.find(h => h.from <= k && k <= (h.to || h.from));
  if (hol) return DAY_MODES.free;
  const m = dayModes[k] || 'normal';
  return DAY_MODES[m] || DAY_MODES.normal;
}
// Aktive Ferien-/Feiertagszeiträume als Liste (für die UI)
function holidayOn(d) {
  const k = iso(d);
  return (typeof holidays !== 'undefined') && holidays.find(h => h.from <= k && k <= (h.to || h.from)) || null;
}

/* ---------- Issue #179/#183: Stundenpläne (stundengenaue Verfügbarkeit) ---------- */
// Wirksamster Stundenplan einer Person an einem Datum (validFrom/validTo);
// fehlend = Person ist anwesend (Standard).
function timetableFor(id, d) {
  const k = iso(d);
  const all = (timetables || []).filter(t => t.memberId === id && (t.validFrom || '0000-01-01') <= k && k <= (t.validTo || '9999-12-31'));
  return all.sort((a, b) => (b.validFrom || '') < (a.validFrom || '') ? -1 : 1)[0] || null;
}
// Slot-Status an Tag/Stunde: undefined/'anwesend' = anwesend, sonst 'frei'|'sport'|'nachVereinbarung'
function timetableSlot(id, d, hour) {
  const t = timetableFor(id, d); if (!t || !t.slots) return null;
  const day = t.slots[String(d.getDay())] || {};
  return day[String(hour)] || null;
}
// Ist die Person im Dienstzeitraum (1. große Pause = settings.shiftSlot) verfügbar?
// Der Dienst liegt standardmäßig in Stunde settings.shiftHour (Standard 3 = nach der 2. Stunde).
function personAvailableInSlot(id, d, hour = (settings.shiftHour || 3)) {
  const x = m(id); if (!x) return false;
  if (!isDeployable(x)) return false;                 // pausiert/ausgetreten/abwesend
  const slot = timetableSlot(id, d, hour);
  return slot !== 'frei' && slot !== 'sport';         // sport = nicht alarmierbar (#183)
}
// Alle Sport-/Frei-Slots einer Person an einem Tag (für Warnungen)
function timetableConflicts(id, d) {
  const t = timetableFor(id, d); if (!t) return [];
  const day = t.slots?.[String(d.getDay())] || {};
  return Object.entries(day).filter(([, v]) => v === 'frei' || v === 'sport').map(([h, v]) => ({ hour: +h, kind: v }));
}
function setDayMode(d, modeKey) {
  const k = iso(d);
  if (!modeKey || modeKey === 'normal') {
    delete dayModes[k];
  } else {
    dayModes[k] = modeKey;
  }
  save();
}

/* ---------- Morgen-Alarm / Panic Mode Helfer ---------- */
function morningEmergencyCheck(d = TODAY) {
  const k = iso(d);
  const mode = getDayMode(d);
  if (mode.key === 'free') return null;
  const entry = evaluate(d);
  if (!entry) return null;
  const currentTeam = entry.team.filter(id => m(id));
  // Issue #178: Manuell übersteuerte Sperren gelten nicht als Notfall – die Person
  // wurde bewusst händisch eingetragen und der Eintrag bleibt bestehen.
  const absentOrSick = entry.manualOverride ? [] : currentTeam.filter(id => personOutOn(id, d));
  const activeMembers = currentTeam.filter(id => !absentOrSick.includes(id));
  const hasAusb = activeMembers.some(id => m(id).ausb);
  const neededPer = mode.key === 'event' ? 4 : settings.perShift;
  const isEmergency = absentOrSick.length > 0 || !hasAusb || activeMembers.length < neededPer;

  const bm = blockedMap(d);
  const standbys = members.filter(x => x.available && !bm.has(x.id) && !isSickOn(x.id, d) && !activeMembers.includes(x.id) && personAvailableInSlot(x.id, d))
    .sort((a, b) => (b.ausb - a.ausb) || (b.springer - a.springer) || (a.total - b.total));

  return {
    date: d,
    dateIso: k,
    entry,
    activeMembers,
    absentOrSick,
    hasAusb,
    neededPer,
    isEmergency,
    standbys,
    mode
  };
}

/* ---------- Krankmeldungen (kurzfristige Erkrankung, über Morgen-Notfall-Modul erfasst) ---------- */
// Ist eine Person an einem Tag explizit als krank gemeldet? (als function hoisted, damit
// personOutOn/absentMembersIn weiter oben sie nutzen können – vorher TDZ-Fehler)
function isSickOn(id, d = TODAY) { return !!sickLeaveOn(id, d); }
// Liefert alle aktiven Krankmeldungen einer Person an einem Tag
function sickLeaveOn(id, d = TODAY) {
  const k = iso(d);
  return sickLeaves.find(s => s.id === id && s.from <= k && k <= (s.to || s.from)) || null;
}

// Nächste zukünftige Krankmeldungen einer Person (für Warnungen "in den nächsten Tagen eingeteilt")
function upcomingSickDays(id, d = TODAY) {
  const k = iso(d);
  return sickLeaves.filter(s => s.id === id && (s.to || s.from) >= k)
    .map(s => ({ from: s.from, to: s.to || s.from, note: s.note || '',
      days: monthDays(d.getFullYear(), d.getMonth())
        .concat(monthDays(...nextMonthArgs(d)))
        .filter(x => { const xk = iso(x); return xk >= Math.max(s.from, k) && xk <= (s.to || s.from) && isSchool(x) && evaluate(x)?.team.includes(id); })
    }));
}
function nextMonthArgs(d) { const n = new Date(d.getFullYear(), d.getMonth() + 1, 1); return [n.getFullYear(), n.getMonth()]; }

// Krankmeldung anlegen (from = heute, to = optional; standardmäßig 1 Tag)
function addSickLeave(id, from, to, note = '') {
  const f = typeof from === 'string' ? from : iso(from);
  const t = to ? (typeof to === 'string' ? to : iso(to)) : f;
  const existing = sickLeaves.find(s => s.id === id && s.from === f && (s.to || s.from) === t);
  if (existing) { existing.note = note || existing.note; save(); return existing; }
  const leave = { id, from: f, to: t, note };
  sickLeaves.push(leave);
  save();
  return leave;
}
// Krankmeldung aufheben (Genesung)
function removeSickLeave(id, fromIso) {
  const before = sickLeaves.length;
  sickLeaves = fromIso == null
    ? sickLeaves.filter(s => s.id !== id)
    : sickLeaves.filter(s => !(s.id === id && s.from === fromIso));
  if (sickLeaves.length !== before) save();
  return before - sickLeaves.length;
}

/* ---------- Teams ---------- */
function teamsList() {
  const g = {};
  members.forEach(x => { if (x.team != null) (g[x.team] ||= []).push(x.id); });
  return Object.entries(g).filter(([, ids]) => ids.length > 1).map(([id, ids]) => ({ id: +id, ids }));
}
const teamMates = x => x.team == null ? [] : members.filter(y => y.team === x.team && y.id !== x.id);
const teamHasAusb = ids => ids.some(id => m(id) && m(id).ausb);
function linkPartner(a, b) {
  const ga = a.team != null ? members.filter(x => x.team === a.team) : [a];
  const gb = b.team != null ? members.filter(x => x.team === b.team) : [b];
  const merged = new Set([...ga, ...gb]);
  if (merged.size > 3) { toast('Ein Team hat maximal 3 Personen', true); return false; }
  const tid = a.team ?? b.team ?? (Math.max(0, ...members.map(x => x.team ?? 0)) + 1);
  merged.forEach(x => x.team = tid);
  return true;
}
function unlinkPartner(p) {
  const t = p.team; p.team = null;
  const rest = members.filter(x => x.team === t);
  if (rest.length === 1) rest[0].team = null;
}
function dissolveTeam(tid) { members.forEach(x => { if (x.team === tid) x.team = null; }); }

/* ---------- Mitglieder-CRUD ---------- */
function upsertMember(data, id) {
  const previous = id != null ? m(id) : null;
  const incomingQuali = data.quali || data.ausbildungsStatus || (data.inAusbildung === true || data.trainee === true || data.azubi === true ? 'ausbildung' : null);
  const legacyAusb = typeof data.ausb === 'boolean' ? data.ausb : (typeof data.isAusb === 'boolean' ? data.isAusb : undefined);
  let quali = incomingQuali || previous?.quali || (legacyAusb === true ? 'ausb' : legacyAusb === false ? 'helfer' : null);
  if (!['ausb', 'ausbildung', 'helfer'].includes(quali)) quali = legacyAusb === true ? 'ausb' : 'helfer';
  const clean = { first: data.first.trim(), last: data.last.trim(), cls: data.cls.trim().toLowerCase(),
    ausb: quali === 'ausb', springer: !!data.springer, available: data.available !== false,
    // Issue #93/#94: Personen-Status (aktiv/pausiert/ausgetreten) + Ein-/Austrittsdatum.
    // pausiert/ausgetreten = nicht disponibel (wie available=false, aber mit Grund + Verlauf)
    status: ['aktiv', 'pausiert', 'ausgetreten'].includes(data.status) ? data.status
      : (['aktiv', 'pausiert', 'ausgetreten'].includes(previous?.status) ? previous.status : 'aktiv'),
    joinDate: data.joinDate ?? previous?.joinDate ?? null,
    leaveDate: data.status === 'ausgetreten' ? (data.leaveDate ?? previous?.leaveDate ?? iso(TODAY)) : null,
    quali, ausbildungsStatus: quali, inAusbildung: quali === 'ausbildung',
    ausbildungsDatum: data.ausbildungsDatum ?? previous?.ausbildungsDatum ?? null,
    kontakt: String(data.kontakt ?? previous?.kontakt ?? ''),
    ausbilderTeams: Array.isArray(data.ausbilderTeams) ? data.ausbilderTeams.map(Number).filter(Number.isFinite) : (previous?.ausbilderTeams || []),
    ausbilderTeamLabels: Array.isArray(data.ausbilderTeamLabels) ? data.ausbilderTeamLabels : (previous?.ausbilderTeamLabels || []),
    ausbilderTeamPrefs: Array.isArray(data.ausbilderTeamPrefs) ? data.ausbilderTeamPrefs : (previous?.ausbilderTeamPrefs || []),
    ausbilderTeamsSpecified: data.ausbilderTeamsSpecified ?? previous?.ausbilderTeamsSpecified ?? false,
    wishPartners: Array.isArray(data.wishPartners) ? data.wishPartners.map(Number).filter(Number.isFinite) : (previous?.wishPartners || []) };
  clean.stufe = parseInt(clean.cls) || 0; // "10-2" → 10; "q1" → 0 (Oberstufe)
  // Oberstufen-Stufe (Q1-Q4) als 11-14 abbilden, damit Stufen-Sperren und Sortierung greifen
  const q = clean.cls.match(/^q([1-4])$/);
  if (q) clean.stufe = 10 + parseInt(q[1]);
  if (id == null) {
    const x = { id: nextMemberId(), total: 0, year: 0, month: 0, team: null, ...clean };
    if (!x.joinDate) x.joinDate = iso(TODAY); // Issue #94: Eintritt ab Anlegedatum
    members.push(x); reindex(); save(); return x;
  }
  Object.assign(m(id), clean); reindex(); save(); return m(id);
}

/* ---------- Issue #93/#94/#101: Personen-Status & Verlauf ---------- */
// Ist eine Person disponibel (aktiv + verfügbar + nicht ausgetreten)?
function isDeployable(x) { return !!x && x.status !== 'pausiert' && x.status !== 'ausgetreten' && x.available !== false; }
// Issue #101: Automatische Erkennung inaktiver Personen (90 Tage kein Dienst + kein Planeintrag in Zukunft)
function inactiveMembers(days = 90) {
  const cutoff = iso(addDays(TODAY, -days));
  return members.filter(x => isDeployable(x) && (x.total || 0) > 0).filter(x => {
    const last = Object.entries(plan)
      .filter(([k, e]) => k <= iso(TODAY) && ((e.team || []).includes(x.id) || (e.extra || []).includes(x.id)))
      .map(([k]) => k).sort().pop();
    const upcoming = Object.entries(plan).some(([k, e]) => k > iso(TODAY) && ((e.team || []).includes(x.id) || (e.extra || []).includes(x.id)));
    return (!last || last < cutoff) && !upcoming;
  });
}
// Status-Wechsel protokollieren (Verlauf für das Profil, #88)
function setStatus(id, status, note = '') {
  const x = m(id); if (!x) return;
  const from = x.status || 'aktiv';
  if (from === status) return;
  x.status = status;
  if (status === 'ausgetreten') x.leaveDate = iso(TODAY);
  if (status === 'aktiv') x.leaveDate = null;
  x.statusLog = Array.isArray(x.statusLog) ? x.statusLog : [];
  x.statusLog.push({ from, to: status, date: iso(TODAY), note });
  // Ausgetretene/pausierte aus laufenden Zukunftsdiensten nehmen? Nein – bewusst lassen,
  // der Planer wertet sie über isDeployable() als nicht disponibel und der Nutzer decides.
  save();
}

// Debug-/Regression-API für lokale Tests, ohne die UI zu verändern.
window.SaniPlanerData = Object.freeze({
  get members() { return members.map(x => ({ ...x })); },
  get plan() { return JSON.parse(JSON.stringify(plan)); },
  get settings() { return { ...settings }; },
  upsertMember,
  snapshot,
  restore,
  generate: (from, to, options = {}) => {
    const a = SS.parse(from), b = SS.parse(to);
    if (Number.isNaN(+a) || Number.isNaN(+b) || from > to) throw new Error('Ungültiger Planungszeitraum');
    const stats = solve(a.getFullYear(), a.getMonth(), { from, to, ...options });
    save();
    return { stats, plan: JSON.parse(JSON.stringify(plan)) };
  }
});
function deleteMember(id) {
  const x = m(id); if (!x) return;
  const t = x.team;
  members = members.filter(y => y.id !== id); reindex();
  if (t != null) { const rest = members.filter(y => y.team === t); if (rest.length === 1) rest[0].team = null; }
  blocks = blocks.map(b => b.scope.kind === 'person' ? { ...b, scope: { ...b.scope, value: b.scope.value.filter(v => v !== id) } } : b)
    .filter(b => b.scope.kind !== 'person' || b.scope.value.length);
  Object.entries(plan).forEach(([k, e]) => {
    if (!e.team.includes(id) && !(e.extra || []).includes(id)) return;
    e.team = e.team.filter(v => v !== id); e.extra = (e.extra || []).filter(v => v !== id);
    if (k >= iso(TODAY)) { e.status = 'bad'; e.tag = 'DEL'; e.note = 'Person entfernt – Plan neu generieren'; }
  });
  if (settings.me === id) settings.me = members[0]?.id ?? null;
  save();
}

/* ---------- Bewertung des Plans (hart gegen aktuelle Sperrtage/Verfügbarkeit) ---------- */
function evaluate(d) {
  const mode = getDayMode(d);
  const k = iso(d);
  if (mode.key === 'free') {
    return { team: [], teamId: null, extra: [], status: 'ok', tag: 'FREI', hit: [], note: 'Wandertag / Schulfrei – regulärer Dienst entfällt' };
  }
  const e = plan[k]; if (!e) return null;
  const bm = blockedMap(d);
  const sickNow = id => isSickOn(id, d);
  // Issue #178: Manuelle Nachtraege (händisch > Algorithmus) übersteuern persönliche
  // Tagessperren: Die Person bleibt eingetragen und wird NICHT durchgestrichen –
  // aber die Warnung (Badge + Hinweistext) bleibt sichtbar. Gänzlich unbekannte
  // Personen (gelöscht) bleiben weiterhin ein Konflikt.
  const manualOverride = !!e.manualOverride;
  const rawHit = e.team.filter(id => !m(id) || bm.has(id) || !m(id).available || sickNow(id));
  const overrideIds = manualOverride ? rawHit.filter(id => m(id)) : [];
  const hit = rawHit.filter(id => !overrideIds.includes(id));
  if (overrideIds.length) {
    const warned = e.team.filter(id => overrideIds.includes(id));
    const activeOv = e.team.filter(id => !rawHit.includes(id));
    const hasAusbOv = (activeOv.length ? activeOv : warned).some(id => m(id) && m(id).ausb);
    const warnNote = `Warnung: ${warned.map(id => m(id)?.first || '?').join(', ')} ${warned.length === 1 ? 'ist' : 'sind'} an diesem Tag eigentlich verhindert (manueller Nachtrag übersteuert die Sperre).`;
    const tag = e.tag && e.tag !== 'OK' ? e.tag : 'MAN';
    if (!hasAusbOv) {
      return { ...e, overrideIds, manualOverride: true, status: 'warn', tag, note: warnNote + ' Kein anwesendes Teammitglied hat AUSB.', warningDetails: [warnNote, 'Mindestens eine anwesende Person muss AUSB haben – bitte im Morgen-Notfall prüfen.'] };
    }
    return { ...e, overrideIds, manualOverride: true, status: 'warn', tag, note: warnNote, warningDetails: [warnNote, 'Der händische Eintrag bleibt bestehen (händisch > Algorithmus).'] };
  }
  const active = e.team.filter(id => !hit.includes(id));
  const hasAusb = active.some(id => m(id) && m(id).ausb);
  if (!hit.length) {
    if (!hasAusb && active.length > 0) {
      return { ...e, hit, status: 'bad', tag: 'AUSB!', note: 'Konflikt: Kein anwesendes Teammitglied hat Sanitätsausbildung (AUSB)', warningDetails: ['Der eingeteilte Tag erfüllt die feste AUSB-Regel nicht: Mindestens eine anwesende Person im Dienst muss vollständig ausgebildet sein.'] };
    }
    return { ...e, hit };
  }
  const b = hit.map(id => bm.get(id)).find(Boolean);
  const sickHits = hit.filter(id => !bm.get(id) && sickNow(id));
  let note = sickHits.length && !b
    ? `Krank gemeldet: ${sickHits.map(id => m(id)?.first || '?').join(', ')}.`
    : `Konflikt: ${hit.map(id => m(id)?.first || '?').join(', ')} – ${b ? b.title : 'krank gemeldet'}.`;
  if (!hasAusb) note += ' (Keine AUSB mehr vor Ort)';
  const sickNames = sickHits.map(id => `${m(id) ? fullName(m(id)) : 'Unbekannte Person'} (krank gemeldet${sickLeaveOn(id, d)?.note ? `: ${sickLeaveOn(id, d).note}` : ''})`);
  const warningDetails = [
    `Der eingeteilte Dienst kollidiert mit ${hit.map(id => { const member = m(id); const block = bm.get(id); const sick = sickNow(id) && !block; return `${member ? fullName(member) : 'Unbekannte Person'}${sick ? ': krank gemeldet' : block ? `: ${block.title}` : ': nicht verfügbar'}`; }).join('; ')}.`,
    ...(hasAusb ? [] : ['Nach Abzug der abwesenden Personen bleibt keine ausgebildete Person im Team.']),
    ...(sickNames.length ? ['Kurzfristige Krankmeldung: Bitte im Morgen-Notfall-Modul einen Ersatz einwechseln.'] : []),
    'Dieser Tag wurde nicht automatisch neu besetzt, da vorhandene Planeinträge geschützt bleiben.'
  ];
  return { ...e, hit, status: 'bad', tag: b ? BTYPES[b.type].tag : 'KR', note: `${note} Ersatz im Morgen-Notfall-Modul einwechseln.`, warningDetails, sickHits: sickHits.slice() };
}
function monthDays(y, mo) { const out = [], len = new Date(y, mo + 1, 0).getDate(); for (let i = 1; i <= len; i++) { const d = new Date(y, mo, i); if (isSchool(d)) out.push(d); } return out; }
const openIn = (y, mo) => monthDays(y, mo).filter(d => d >= TODAY).filter(d => evaluate(d)?.status === 'bad').length;
function planCounts(y, mo) {
  const c = new Map(); members.forEach(x => { if (x.team != null || x.springer) c.set(x.id, 0); });
  monthDays(y, mo).forEach(d => { const e = evaluate(d); if (e) e.team.forEach(id => { if (c.has(id)) c.set(id, c.get(id) + 1); }); });
  return c;
}

/* ---------- Export-Text ---------- */
const planRows = (y, mo) => monthDays(y, mo).map(d => ({ d, e: evaluate(d) }));
function planText(y, mo) {
  const lines = [`*SaniAlarm · Dienstplan ${MONTHS[mo]} ${y}*`, `${saniRoomLabel()} · 1. große Pause`, ''];
  let wk = null;
  planRows(y, mo).forEach(({ d, e }) => {
    if (weekKey(d) !== wk) { if (wk) lines.push(''); lines.push(`_KW ${kw(d)}_`); wk = weekKey(d); }
    const team = e ? (e.team.length ? e.team.map(id => short(m(id))).join(' & ') : 'OFFEN – bitte melden') : '–';
    lines.push(`${fmtS(d)}  ${team}${e && e.status === 'bad' ? '  (!)' : ''}`);
  });
  lines.push('', 'Tausch nur nach Absprache mit der AG-Leitung.');
  return lines.join('\n');
}
