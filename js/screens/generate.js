/* SaniAlarm – Screen-Modul: generate
 * Automatisch aus ui.js ausgelagert; gleicher globaler Scope, Reihenfolge siehe index.html.
 */
/* ---------- Plan generieren (Backtracking-Solver) ---------- */
// Für das Einstellungs-Popup: programmatisch denselben Flow wie Klick auf #generate auslösen
window.regeneratePlan = () => {
  const b = $("#generate");
  if (b && !b.disabled) b.click();
};
$("#generate").onclick = () => {
  const y = viewMonth.getFullYear(),
    mo = viewMonth.getMonth();
  syncGenerateRange();
  const from = $("#generateFrom").value,
    to = $("#generateTo").value;
  if (!from || !to || from > to) {
    toast("Bitte einen gültigen Zeitraum von/bis wählen", true);
    return;
  }
  const mode = $("#generateMode").value;
  const replaceExisting = mode === "replace" || mode === "replaceAll";
  const replaceLocked = mode === "replaceAll";
  const rangeDays = [];
  for (let d = parse(from); iso(d) <= to; d = addDays(d, 1))
    if (
      isSchool(d) &&
      d >= TODAY &&
      d.getMonth() === mo &&
      d.getFullYear() === y
    )
      rangeDays.push(d);
  const existingInRange = rangeDays.filter((d) => plan[iso(d)]);
  if (
    replaceExisting &&
    !replaceLocked &&
    existingInRange.some((d) => plan[iso(d)]?.mark)
  ) {
    const fixedDates = existingInRange
      .filter((d) => plan[iso(d)]?.mark)
      .map(fmtS)
      .join(", ");
    toast(`Manuell fixierte Tage bleiben erhalten: ${fixedDates}`, true);
  }
  // Issue #80 – Reparaturmodus: nur offene/konfliktbehaftete Tage im Zeitraum neu besetzen.
  let repairTargets = null;
  if (mode === "repair") {
    repairTargets = rangeDays
      .filter((d) => !plan[iso(d)] || evaluate(d)?.status === "bad")
      .map(iso);
    if (!repairTargets.length) {
      toast(
        "Im Zeitraum sind keine offenen oder konfliktbehafteten Tage",
        true,
      );
      return;
    }
  }
  const before = {};
  rangeDays.forEach((d) => (before[iso(d)] = evaluate(d)));
  const openBefore = rangeDays.filter(
      (d) => evaluate(d)?.status === "bad",
    ).length,
    btn = $("#generate");
  btn.disabled = true;
  btn.innerHTML = `<i data-lucide="loader-circle" class="spin"></i><span>Prüfe Regeln &amp; Sperrtage …</span>`;
  icons();
  setTimeout(() => {
    if (window.SaniUndo)
      window.SaniUndo.pushUndo(`Plan generieren ${from} – ${to}`);
    prevPlan = JSON.parse(JSON.stringify(plan));
    const r = solve(y, mo, {
      from,
      to,
      replaceExisting,
      replaceLocked,
      repairTargets,
    });
    openMemo = { key: `${y}-${mo}`, n: openBefore };
    const changes = rangeDays
      .map((d) => ({ d, k: iso(d), b: before[iso(d)], a: evaluate(d) }))
      .filter(
        (x) =>
          x.a &&
          (!x.b || x.b.status === "bad" || x.b.team.join() !== x.a.team.join()),
      );
    const warningChanges = changes.filter(
      (x) => x.a.status === "warn" || x.a.status === "bad",
    );
    const warningSummaryDays = warningChanges;
    const reasonGroups = new Map();
    warningChanges.forEach((x) => {
      const reasons = [
        ...new Set(
          x.a.warningDetails?.length ? x.a.warningDetails : [x.a.note],
        ),
      ];
      x.warningReasons = reasons;
      reasons.forEach((reason) => {
        if (!reasonGroups.has(reason)) reasonGroups.set(reason, []);
        reasonGroups.get(reason).push(x);
      });
    });
    const sharedReasonGroups = [...reasonGroups.entries()].filter(
      ([, days]) => days.length > 1,
    );
    const commonReasons =
      warningChanges.length &&
      warningChanges.every(
        (x) =>
          JSON.stringify(x.warningReasons) ===
          JSON.stringify(warningChanges[0].warningReasons),
      )
        ? warningChanges[0].warningReasons
        : [];
    const dayWarningHtml = (x) =>
      x.warningReasons?.length
        ? `<details class="warning-explanation"><summary>Warum diese Warnung?</summary><ul>${x.warningReasons.map((reason) => `<li>${esc(reason)}</li>`).join("")}</ul></details>`
        : "";
    btn.disabled = false;
    btn.innerHTML = originalGenerateBtnHtml;
    save();
    renderAll();
    const open = rangeDays.filter((d) => evaluate(d)?.status === "bad").length;
    openModal(`<h3 id="mTitle">${repairTargets ? "Plan repariert" : "Plan generiert"}</h3>
      <p class="lead">${from} bis ${to} · ${repairTargets ? `Reparatur: ${repairTargets.length} offene Tag(e) neu besetzt` : replaceExisting ? `${existingInRange.length} bestehende Tage werden neu geprüft` : "nur unbelegte Tage"} · ${teamsList().length} Teams · Sperrtage hart, Fairness ${settings.fair ? "aktiv" : "aus"} · ${settings.perShift} Sanis pro Dienst</p>
      ${replaceExisting && !repairTargets && existingInRange.length ? `<div class="alert"><i data-lucide="triangle-alert"></i><span>Du hast „Ausgewählte Tage neu optimieren“ gewählt. ${existingInRange.length} bestehende Einträge in diesem Zeitraum werden ersetzt. Manuell fixierte Tage bleiben erhalten. Prüfe die Vorschau, bevor du übernimmst.</span></div>` : ""}
      ${repairTargets ? `<div class="alert info"><i data-lucide="wrench"></i><span>Reparaturmodus: Nur offene/konfliktbehaftete Tage wurden neu berechnet (${repairTargets.length} Stück). Alle anderen Einträge blieben unverändert.</span></div>` : ""}
      <div class="result-grid">
        ${statCard("calendar-check", "var(--green)", "Dienste", r.days)}
        ${statCard("repeat", "var(--lav)", "Geändert", changes.length)}
        ${statCard("sliders-horizontal", "var(--orange)", "Gelockert", r.relaxed + r.understaffed)}
        ${statCard("triangle-alert", "var(--red)", "Offen", open)}
      </div>
      ${r.relaxed || r.understaffed ? `<div class="alert info"><i data-lucide="sliders-horizontal"></i><span>Smart Relaxation: ${r.relaxed} Tag(e) mit gelockerten Fairness-/Frequenzregeln, ${r.understaffed} unterbesetzt. Sperrtage, Verfügbarkeit und AUSB-Pflicht wurden nie gebrochen.</span></div>` : ""}
      ${commonReasons.length ? `<div class="result-warnings"><b>Erklärung für alle ${warningChanges.length} Warnungstage</b><ul>${commonReasons.map((reason) => `<li>${esc(reason)}</li>`).join("")}</ul><small>Alle Warnungstage im Vorschaufenster haben denselben Grund.</small></div>` : ""}
      ${!commonReasons.length && sharedReasonGroups.length ? `<div class="result-warnings"><b>Gemeinsame Warnungsgründe</b><ul>${sharedReasonGroups.map(([reason, days]) => `<li>${days.length} Tage (${days.map((x) => fmtS(x.d)).join(", ")}): ${esc(reason)}</li>`).join("")}</ul></div>` : ""}
      ${warningChanges.some((x) => !x.a.warningDetails?.length) ? '<div class="result-warnings"><b>Warnung ohne Solver-Erklärung</b><p>Bei mindestens einem Tag stammt die Warnung aus einem bestehenden oder nachgetragenen Eintrag. Prüfe den Tag im Kalender für Details.</p></div>' : ""}
      ${open ? `<div class="alert"><i data-lucide="octagon-alert"></i><span>${open} Tag(e) im angefragten Zeitraum sind weiterhin offen: es gibt kein verfügbares Team mit anwesender AUSB-Person, oder alle passenden Mitglieder sind gesperrt. Die konkreten offenen Tage stehen in der Liste.</span></div>` : ""}
      <p class="muted-s" style="margin:10px 0">Solver: ${r.nodes} Knoten · ${r.ms} ms · Kosten ${r.cost}${r.aborted ? " · Suchbudget erreicht (beste gefundene Lösung)" : ""}</p>
      ${warningSummaryDays
        .slice(0, 8)
        .map(
          (x) =>
            `<div class="set-line"><span>${fmtS(x.d)}<small>${esc(x.a.note)}${x.b && x.b.status !== "bad" ? ` <em class="muted-s">(vorher: ${esc(x.b.note)})</em>` : ""}</small>${dayWarningHtml(x)}</span><span class="status-pill ${x.a.status}">${{ ok: "OK", warn: "Warnung", bad: "Offen" }[x.a.status]}</span></div>`,
        )
        .join("")}
      ${
        warningSummaryDays.length > 8
          ? `<details class="more-changes" style="margin-top:10px"><summary style="cursor:pointer" class="muted">${warningSummaryDays.length - 8} weitere verschiedene Besetzungen / Hinweise anzeigen</summary><div style="margin-top:6px">${warningSummaryDays
              .slice(8)
              .map(
                (x) =>
                  `<div class="set-line"><span>${fmtS(x.d)}<small>${esc(x.a.note)}${x.b && x.b.status !== "bad" ? ` <em class="muted-s">(vorher: ${esc(x.b.note)})</em>` : ""}</small>${dayWarningHtml(x)}</span><span class="status-pill ${x.a.status}">${{ ok: "OK", warn: "Warnung", bad: "Offen" }[x.a.status]}</span></div>`,
              )
              .join("")}</div></details>`
          : ""
      }
      ${
        changes.filter((x) => x.a.status === "ok").length
          ? `<details class="more-changes" style="margin-top:10px"><summary style="cursor:pointer" class="muted">${changes.filter((x) => x.a.status === "ok").length} weitere Tage ohne Warnung anzeigen</summary><div style="margin-top:6px">${changes
              .filter((x) => x.a.status === "ok")
              .map(
                (x) =>
                  `<div class="set-line"><span>${fmtS(x.d)}<small>${esc(x.a.note)}</small></span><span class="status-pill ok">OK</span></div>`,
              )
              .join("")}</div></details>`
          : ""
      }
      ${r.days === 0 ? '<div class="alert info"><i data-lucide="info"></i><span>Im gewählten Zeitraum gab es keine freien Schultage. Bereits eingetragene Tage wurden ausgelassen und nicht verändert.</span></div>' : ""}
      <div class="modal-actions"><button class="btn ghost" id="resUndo"><i data-lucide="undo-2"></i>Rückgängig</button><button class="btn ghost" id="resShare"><i data-lucide="share-2"></i>Teilen</button><button class="btn primary" data-close>Übernehmen</button></div>`);
    $("#resShare").onclick = () => window.openExport();
    $("#resUndo").onclick = () => {
      if (prevPlan) {
        plan = prevPlan;
        prevPlan = null;
        save();
        renderAll();
        closeModal();
        toast("Plan wiederhergestellt");
      }
    };
  }, 60);
};
// Original-Label des Generate-Buttons (fuer Spinner-Ruecksetzung; statisch, da
// der Button vom Icon-Renderer umgeschrieben wird)
const originalGenerateBtnHtml = `<i data-lucide="sparkles"></i><span>Plan generieren</span>`;
