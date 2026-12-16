/* SaniAlarm – Undo-Stack (Issue: Rueckgaengig ueber mehrere Schritte)
 * Speichert komplette Datenstaende (plan/blocks/members/settings/...) in einer
 * begrenzten Historie. Vor jeder groesseren Mutation wird pushUndo() aufgerufen.
 * Wiederhergestellt wird ueber restoreUndo() (auch Strg+Z / Cmd+Z).
 */
(function () {
  "use strict";
  const MAX = 20;
  const stack = [];

  const STATE_KEYS = [
    "members",
    "blocks",
    "plan",
    "einsaetze",
    "settings",
    "dayModes",
    "inventory",
    "agAttendance",
    "sickLeaves",
  ];

  function clone(v) {
    return v == null ? v : JSON.parse(JSON.stringify(v));
  }

  // Wird von core.js nach Definition des States gesetzt: liefert/ersetzt den State.
  let access = null;
  function bindUndo(getState, setState) {
    access = { getState, setState };
  }

  /** Snapshot des aktuellen Zustands ablegen. label erscheint im Toast/Log. */
  function pushUndo(label) {
    if (!access) return;
    const snap = {};
    const s = access.getState();
    STATE_KEYS.forEach((k) => {
      snap[k] = clone(s[k]);
    });
    stack.push({ label: label || "Änderung", at: Date.now(), snap });
    while (stack.length > MAX) stack.shift();
    updateUndoUi();
  }

  function canUndo() {
    return stack.length > 0;
  }
  function undoLabel() {
    return stack.length ? stack[stack.length - 1].label : null;
  }

  /** Letzten Zustand wiederherstellen. Liefert true, wenn etwas passiert ist. */
  function restoreUndo() {
    if (!access || !stack.length) return null;
    const item = stack.pop();
    const cur = {};
    const s = access.getState();
    STATE_KEYS.forEach((k) => {
      cur[k] = clone(s[k]);
    });
    access.setState(clone(item.snap));
    updateUndoUi();
    return { label: item.label, at: item.at };
  }

  function clearUndo() {
    stack.length = 0;
    updateUndoUi();
  }

  // Sichtbarkeit im UI (Button + Tooltip) – defensiv, falls DOM (noch) fehlt.
  function updateUndoUi() {
    if (typeof document === "undefined") return;
    const btn = document.getElementById("undoBtn");
    if (!btn) return;
    btn.disabled = !stack.length;
    btn.title = stack.length
      ? `Rückgängig: ${undoLabel()} (${stack.length} Schritt(e))`
      : "Nichts rückgängig zu machen";
    const n = document.getElementById("undoCount");
    if (n) {
      n.textContent = stack.length ? String(stack.length) : "";
      n.hidden = !stack.length;
    }
  }

  // Tastatur: Strg+Z / Cmd+Z (nicht in Eingabefeldern, damit Text-Undo funktioniert)
  if (typeof document !== "undefined") {
    document.addEventListener("keydown", (e) => {
      const tag = (e.target && e.target.tagName) || "";
      if (
        /^(INPUT|TEXTAREA|SELECT)$/.test(tag) ||
        (e.target && e.target.isContentEditable)
      )
        return;
      if (
        (e.ctrlKey || e.metaKey) &&
        !e.shiftKey &&
        e.key.toLowerCase() === "z"
      ) {
        if (canUndo()) {
          e.preventDefault();
          window.SaniUndo && window.SaniUndo.trigger();
        }
      }
    });
  }

  const api = {
    pushUndo,
    restoreUndo,
    canUndo,
    undoLabel,
    clearUndo,
    bindUndo,
    updateUndoUi,
    MAX,
  };
  if (typeof module === "object" && module.exports) module.exports = api;
  else window.SaniUndo = api;
})();
