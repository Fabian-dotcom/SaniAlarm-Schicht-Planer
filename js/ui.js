/* SaniAlarm Desktop – UI (Rendering, Events, Dialoge) */
'use strict';

let viewMonth = new Date(TODAY.getFullYear(), TODAY.getMonth(), 1);
let selected = new Date(TODAY);
let tab = 'home';
let openMemo = null;           // {key, n} → Trend "Offene Tage" nach dem Generieren
let modalRefresh = null;

// Hilfsfunktion zum Escapen von HTML-Sonderzeichen
function esc(str) {
  if (str == null) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/* ---------- Screen-Module ----------
 * Die Screens wurden nach js/screens/*.js ausgelagert (Issue: ui.js aufteilen).
 * Sie werden in index.html NACH dieser Datei geladen und teilen den globalen Scope.
 */

/* ---------- Toast & Modal ---------- */
let tt;
function toast(msg, warn) {
  const t = $('#toast'); t.querySelector('span').textContent = msg;
  const s = t.querySelector('svg'); if (s) s.style.color = warn ? 'var(--red)' : 'var(--green)';
  t.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('show'), 2600);
}
const modal = $('#modal');
function openModal(html, { wide = false, refresh = null } = {}) {
  modalRefresh = refresh;
  $('#modalBody').innerHTML = html;
  modal.classList.toggle('wide', wide);
  try {
    if (!modal.open) {
      if (typeof modal.showModal === 'function') modal.showModal();
      else modal.setAttribute('open', '');
    }
  } catch (err) {
    modal.setAttribute('open', '');
  }
  icons();
  $$('#modal [data-close]').forEach(b => b.onclick = closeModal);
}
function closeModal() {
  modalRefresh = null;
  try {
    if (typeof modal.close === 'function' && modal.open) modal.close();
    else modal.removeAttribute('open');
  } catch (err) {
    modal.removeAttribute('open');
  }
}
modal.addEventListener('click', e => { if (e.target === modal) closeModal(); });
modal.addEventListener('close', () => { modalRefresh = null; });
function confirmBox(title, text, okLabel, onOk, details = null) {
  openModal(`<h3 id="mTitle">${esc(title)}</h3><p class="lead">${esc(text)}</p>
    ${details ? `<details class="confirm-details" style="margin:10px 0 0;border:1px solid var(--border,#444);border-radius:8px;padding:8px 12px"><summary style="cursor:pointer;font-weight:600">Warum kommt diese Warnung?</summary><div style="margin-top:8px;font-size:.9em;color:var(--muted,#aaa);white-space:pre-line">${esc(details)}</div></details>` : ''}
    <div class="modal-actions"><button class="btn ghost" data-close>Abbrechen</button><button class="btn danger" id="cfOk"><i data-lucide="trash-2"></i>${esc(okLabel)}</button></div>`);
  $('#cfOk').onclick = () => { closeModal(); onOk(); };
}


/* ---------- Navigation ---------- */
// Issue #66: Zoom-Reset bei Tab-Wechsel. Nach Fokus/Tabwechsel kann eine Zoom-Stufe
// "kleben" (font-boosting/text autosizing). Wir setzen bei jedem Tabwechsel: Fokus lösen,
// Scroll-Reset und ggf. Zoom-Meta auf den Ausgangswert zurücksetzen (nur falls nötig).
function resetMobileZoom() {
  try {
    if (document.activeElement && typeof document.activeElement.blur === 'function') document.activeElement.blur();
    if (window.visualViewport && Math.abs(window.visualViewport.scale - 1) > 0.01) {
      const vp = document.querySelector('meta[name="viewport"]');
      if (vp) {
        const orig = vp.getAttribute('content') || 'width=device-width, initial-scale=1';
        vp.setAttribute('content', orig.replace(/maximum-scale=[\d.]+/, 'maximum-scale=1').replace(/initial-scale=[\d.]+/, 'initial-scale=1'));
      }
    }
  } catch (e) { /* nicht kritisch */ }
}
function go(t) {
  resetMobileZoom();
  if (!$('#s-' + t)) t = 'home';
  tab = t;
  $$('#nav [data-tab]').forEach(x => { if (x.dataset.tab === t) x.setAttribute('aria-current', 'page'); else x.removeAttribute('aria-current'); });
  $$('.screen').forEach(s => s.classList.toggle('active', s.id === 's-' + t));
  try { history_replace(t); } catch (e) { /* ignore */ }
  window.scrollTo(0, 0);
  // Screen-spezifische Nachbearbeitung (z. B. Statistik neu zeichnen), fuer
  // programmatic Aufrufe wie window.go('stats') aus Tests/Hooks.
  try { if (typeof window.onScreenShown === 'function') window.onScreenShown(t); } catch (e) { /* ignore */ }
}
// Oeffentliche API fuer Tests/Skripte: window.go('settings')
window.go = go;
function history_replace(t) { if (window.history && window.history.replaceState) window.history.replaceState(null, '', '#' + t); }
$$('#nav [data-tab]').forEach(b => b.onclick = () => go(b.dataset.tab));
// Undo-Button im Dashboard-Header
const undoBtnEl = $('#undoBtn');
if (undoBtnEl) undoBtnEl.onclick = () => { if (window.SaniUndo) window.SaniUndo.trigger(); };


/* ---------- Onboarding / Leerzustand (Issue: Onboarding fuer neue Nutzer) ----------
 * Statt 18 "offener Tage" beim Erststart zeigt das Dashboard eine kurze, klickbare
 * Checkliste. Der Zustand wird in localStorage gemerkt (bewusst NICHT im Backup,
 * weil es Geraete-/Nutzer-Zustand ist, kein Vereinsdatum). */
const ONBOARD_KEY = 'sanialarm.onboarding.v1';

function onboardingState() {
  try {
    const raw = localStorage.getItem(ONBOARD_KEY);
    const s = raw ? JSON.parse(raw) : null;
    return { dismissed: false, step: 0, ...(s || {}) };
  } catch (e) { return { dismissed: false, step: 0 }; }
}
function saveOnboarding(patch) {
  const s = { ...onboardingState(), ...patch };
  try { localStorage.setItem(ONBOARD_KEY, JSON.stringify(s)); } catch (e) { /* ignore */ }
  return s;
}

function onboardingSteps() {
  const hasTeams = teamsList().length > 0;
  const hasMe = !!m(settings.me);
  const hasPlan = Object.keys(plan).some(k => k >= iso(TODAY));
  return [
    { key: 'me', done: hasMe, title: 'Ich bin … festlegen', hint: 'Wähle unter „Einstellungen“ aus, wer du bist – dann zeigt das Dashboard deine eigenen Dienste.', action: 'settings' },
    { key: 'members', done: members.length > 0, title: 'Personen anlegen', hint: 'In der Kartei Mitglieder mit Klasse und Qualifikation (Helfer / in Ausbildung / AUSB) anlegen.', action: 'members' },
    { key: 'teams', done: hasTeams, title: 'Teams bilden', hint: 'Mindestens zwei Personen pro Team; jedes Team sollte eine ausgebildete Person (AUSB) enthalten.', action: 'members' },
    { key: 'plan', done: hasPlan, title: 'Ersten Dienstplan erzeugen', hint: 'Auf dem Dashboard „Plan generieren“ klicken – Sperrtage und Ferien vorher eintragen.', action: 'generate' },
    { key: 'room', done: !!(saniRoom() && saniRoom().number), title: 'Saniraum prüfen', hint: 'Gebäude/Etage/Raum unter „Einstellungen“ anpassen, damit Exporte und QR-Infos stimmen.', action: 'settings' }
  ];
}

function renderOnboarding() {
  const host = $('#onboardingCard');
  if (!host) return;
  const st = onboardingState();
  const steps = onboardingSteps();
  const pending = steps.filter(s => !s.done);
  // Fertig oder absichtlich geschlossen -> Karte ausblenden
  if (st.dismissed || !pending.length) { host.innerHTML = ''; host.hidden = true; return; }
  host.hidden = false;
  const doneCount = steps.length - pending.length;
  host.innerHTML = `<div class="card onboard">
    <div class="card-head"><h2>Erste Schritte</h2><span class="muted-s">${doneCount}/${steps.length} erledigt</span></div>
    <div class="onboard-progress"><span style="width:${Math.round(doneCount / steps.length * 100)}%"></span></div>
    <div class="onboard-list">
      ${steps.map((s, i) => `<button class="onboard-step ${s.done ? 'done' : ''}" data-onboard="${s.action}">
        <span class="ob-num">${s.done ? '<i data-lucide="check"></i>' : i + 1}</span>
        <span class="ob-t"><b>${esc(s.title)}</b><small>${esc(s.hint)}</small></span>
        <i data-lucide="${s.done ? 'check-circle-2' : 'chevron-right'}"></i>
      </button>`).join('')}
    </div>
    <div class="onboard-foot">
      <button class="btn small ghost" id="onboardSeed"><i data-lucide="sparkles"></i>Beispieldaten laden</button>
      <button class="btn small ghost" id="onboardSkip"><i data-lucide="x"></i>Ausblenden</button>
    </div>
  </div>`;
  $$('#onboardingCard [data-onboard]').forEach(b => b.onclick = () => {
    const a = b.dataset.onboard;
    if (a === 'generate') { go('home'); const g = $('#generate'); if (g) g.click(); return; }
    go(a);
    // Zum passenden Editor scrollen
    const el = a === 'members' ? $('#memTable') : a === 'settings' ? $('#rulesCard') : $('#days');
    if (el && el.scrollIntoView) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
  $('#onboardSeed').onclick = () => confirmBox('Beispieldaten laden?', 'Es werden Beispielpersonen, Teams und Sperrtage angelegt, damit du die App ausprobieren kannst. Deine echten Daten werden dabei ersetzt.', 'Beispieldaten laden', () => {
    seed(); saveOnboarding({ dismissed: true }); save(); loadLog(); renderAll(); toast('Beispieldaten geladen');
  });
  $('#onboardSkip').onclick = () => { saveOnboarding({ dismissed: true }); renderOnboarding(); toast('Erste-Schritte-Hinweis ausgeblendet'); };
  icons();
}
