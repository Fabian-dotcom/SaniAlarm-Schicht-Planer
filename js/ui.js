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
}
function history_replace(t) { if (window.history && window.history.replaceState) window.history.replaceState(null, '', '#' + t); }
$$('#nav [data-tab]').forEach(b => b.onclick = () => go(b.dataset.tab));
// Undo-Button im Dashboard-Header
const undoBtnEl = $('#undoBtn');
if (undoBtnEl) undoBtnEl.onclick = () => { if (window.SaniUndo) window.SaniUndo.trigger(); };

