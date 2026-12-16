/* SaniAlarm – Screen-Modul: export
 * Automatisch aus ui.js ausgelagert; gleicher globaler Scope, Reihenfolge siehe index.html.
 */
/* ---------- Export ---------- */
function deliver(blob, filename) {
  try {
    // Download über versteckten <a download> – zuverlässig in Chrome/Edge/Brave
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename; a.rel = 'noopener';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { a.remove(); URL.revokeObjectURL(url); }, 4000);
    toast(`${filename} erstellt`);
  } catch (err) {
    // Fallback: Web Share API, falls verfügbar
    try {
      const file = typeof File !== 'undefined' ? new File([blob], filename, { type: blob.type }) : null;
      if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
        navigator.share({ files: [file], title: filename }).catch(() => {});
        return;
      }
    } catch (e) { /* ignorieren */ }
    toast('Export fehlgeschlagen: ' + (err?.message || 'unbekannt'), true);
  }
}
window.openExport = openExport; // Late-binding fuer bulk.js/export-Schaltflaechen (Ladereihenfolge)
function openExport() {
  const y = viewMonth.getFullYear(), mo = viewMonth.getMonth(), rows = planRows(y, mo).filter(r => r.e);
  if (!rows.length) { toast(`Noch kein Plan für ${MONTHS[mo]}`, true); return; }
  const text = planText(y, mo), open = rows.filter(r => r.e.status === 'bad').length;
  openModal(`<h3 id="mTitle">Plan teilen</h3><p class="lead">${MONTHS[mo]} ${y} · ${rows.length} Dienste · ${open} offen</p>
    <label class="sr-only" for="exText">Vorschau</label><textarea class="export-pre" id="exText" readonly>${esc(text)}</textarea>
    ${open ? `<div class="alert"><i data-lucide="triangle-alert"></i><span>${open} Tag(e) haben noch Konflikte – vor dem Teilen neu generieren?</span></div>` : ''}
    <div class="export-grid">
      <a class="ex-btn wa" href="https://wa.me/?text=${encodeURIComponent(text)}" target="_blank" rel="noopener noreferrer"><span class="ei"><i data-lucide="message-circle"></i></span><span>WhatsApp<small>An die AG-Gruppe</small></span></a>
      <button class="ex-btn" id="exCopy"><span class="ei"><i data-lucide="copy"></i></span><span>Text kopieren<small>Für jede App</small></span></button>
      <button class="ex-btn" id="exPdf"><span class="ei"><i data-lucide="file-text"></i></span><span>PDF<small>A4 zum Aushang</small></span></button>
      <button class="ex-btn" id="exPng"><span class="ei"><i data-lucide="image"></i></span><span>Bild<small>PNG für Gruppe/Status</small></span></button>
      <button class="ex-btn" id="exCsv"><span class="ei"><i data-lucide="table"></i></span><span>CSV<small>Excel / Tabellenkalkulation (#146)</small></span></button>
      <button class="ex-btn" id="exReport"><span class="ei"><i data-lucide="clipboard-list"></i></span><span>Monatsbericht<small>Statistik + Konflikte (#139)</small></span></button>
      <button class="ex-btn" id="exPrint"><span class="ei"><i data-lucide="printer"></i></span><span>Drucken<small>Druckoptimierte Ansicht (#148)</small></span></button>
    </div><div class="modal-actions"><button class="btn primary" data-close>Fertig</button></div>`, { wide: true });
  $('#exCopy').onclick = () => {
    const ta = $('#exText');
    (navigator.clipboard?.writeText(text) || Promise.reject()).then(() => toast('Text kopiert'))
      .catch(() => { ta.select(); try { document.execCommand('copy'); toast('Text kopiert'); } catch (e) { toast('Bitte manuell kopieren', true); } });
  };
  $('#exPdf').onclick = () => makePdf(y, mo);
  $('#exPng').onclick = () => makePng(y, mo);
  $('#exCsv').onclick = () => downloadCsv(y, mo);
  $('#exReport').onclick = () => monthlyReport(y, mo);
  $('#exPrint').onclick = () => printPlan(y, mo, text);
}
function makePdf(y, mo) {
  const jsPDF = window.jspdf?.jsPDF;
  if (!jsPDF) { toast('PDF-Modul lädt noch …', true); return; }
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const header = () => {
    doc.setFillColor(39, 39, 39); doc.rect(0, 0, 210, 30, 'F');
    doc.setTextColor(255); doc.setFont('helvetica', 'bold'); doc.setFontSize(19); doc.text(`Dienstplan ${MONTHS[mo]} ${y}`, 16, 16);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); doc.setTextColor(200, 168, 246); doc.text(`Schulsanitätsdienst · ${saniRoomLabel()} · 1. große Pause`, 16, 23);
  };
  header();
  let yy = 42;
  doc.setFontSize(8.5); doc.setTextColor(111, 110, 104); doc.text('DATUM', 16, yy); doc.text('TEAM', 50, yy); doc.text('STATUS', 180, yy, { align: 'center' }); yy += 3;
  planRows(y, mo).forEach(({ d, e }, i) => {
    if (yy > 272) { doc.addPage(); header(); yy = 40; }
    if (i % 2 === 0) { doc.setFillColor(249, 248, 242); doc.rect(12, yy, 186, 9, 'F'); }
    doc.setFontSize(10.5); doc.setTextColor(21, 21, 21); doc.text(fmtS(d), 16, yy + 6);
    doc.text(e ? (e.team.map(id => fullName(m(id))).join(', ') || 'Offen') : '–', 50, yy + 6, { maxWidth: 112 });
    const st = !e ? ['–', [210, 208, 200], 60] : e.status === 'ok' ? ['OK', [52, 199, 89], 255] : e.status === 'warn' ? [e.tag, [255, 193, 7], 40] : ['Konflikt', [220, 53, 69], 255];
    doc.setFillColor(...st[1]); doc.roundedRect(168, yy + 1.8, 24, 5.4, 2.7, 2.7, 'F');
    doc.setFontSize(8); doc.setTextColor(st[2]); doc.text(String(st[0]), 180, yy + 5.6, { align: 'center' });
    yy += 9;
  });
  doc.setFontSize(8); doc.setTextColor(150); doc.text(`Erstellt am ${TODAY.toLocaleDateString('de-DE')} mit SaniAlarm · Sperrtage & Verhinderungen berücksichtigt`, 16, 288);
  deliver(doc.output('blob'), `Dienstplan-${MONTHS[mo]}-${y}.pdf`);
}
async function makePng(y, mo) {
  const rows = planRows(y, mo), W = 1080, rowH = 66, top = 230, H = top + rows.length * rowH + 110;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'); if (!g) { toast('Canvas nicht verfügbar', true); return; }
  try { await document.fonts.ready; } catch (e) { /* ignore */ }
  const rr = (x, y0, w, h, r) => { g.beginPath(); g.roundRect(x, y0, w, h, r); g.fill(); };
  g.fillStyle = '#F9F8F2'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#272727'; rr(40, 40, W - 80, 150, 36);
  g.fillStyle = '#C8A8F6'; g.font = '500 26px Outfit, sans-serif'; g.fillText('SANIALARM · DIENSTPLAN', 84, 100);
  g.fillStyle = '#FFFFFF'; g.font = '300 58px Outfit, sans-serif'; g.fillText(`${MONTHS[mo]} ${y}`, 84, 162);
  rows.forEach(({ d, e }, i) => {
    const y0 = top + i * rowH;
    if (i % 2 === 0) { g.fillStyle = '#FFFFFF'; rr(40, y0, W - 80, rowH - 8, 18); }
    g.fillStyle = '#6F6E68'; g.font = '500 26px Outfit, sans-serif'; g.fillText(fmtS(d), 72, y0 + 39);
    g.fillStyle = '#151515'; g.font = '400 28px Outfit, sans-serif';
    g.fillText(e ? (e.team.map(id => short(m(id))).join('  &  ') || 'Offen') : '–', 260, y0 + 39);
    g.fillStyle = !e ? '#D3D1C6' : { ok: '#34C759', warn: '#FFC107', bad: '#DC3545' }[e.status];
    g.beginPath(); g.arc(W - 84, y0 + 29, 11, 0, Math.PI * 2); g.fill();
  });
  g.fillStyle = '#6F6E68'; g.font = '400 22px Outfit, sans-serif'; g.fillText(`${saniRoomLabel()} · 1. große Pause · Tausch nur nach Absprache`, 72, H - 48);
  c.toBlob(b => deliver(b, `Dienstplan-${MONTHS[mo]}-${y}.png`), 'image/png');
}


/* ---------- Issue #146: CSV-Export (Excel/Tabellenkalkulation) ---------- */
function downloadCsv(y, mo) {
  const esc2 = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lines = ['Datum;Wochentag;Team;Status;Tag;Hinweis'];
  planRows(y, mo).forEach(({ d, e }) => {
    lines.push([iso(d), WDL[d.getDay()], e ? (e.team || []).map(id => fullName(m(id))).join(', ') : '', e ? e.status : '', e ? (e.tag || '') : '', e ? (e.note || '').replace(/\r?\n/g, ' ') : ''].map(esc2).join(';'));
  });
  // Summenblock pro Person
  lines.push('');
  lines.push('Person;Dienste diesen Monat');
  planCounts(y, mo).forEach((c, id) => { const x = m(id); if (x && c > 0) lines.push([esc2(fullName(x)), c].join(';')); });
  const blob = new Blob(["\ufeff" + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
  deliver(blob, `Dienstplan-${MONTHS[mo]}-${y}.csv`);
  toast('CSV exportiert (Excel-kompatibel, UTF-8 mit BOM)');
}

/* ---------- Issue #139: Automatischer Monatsbericht ---------- */
function monthlyReport(y, mo) {
  const rows = planRows(y, mo).filter(r => r.e);
  if (!rows.length) { toast(`Noch kein Plan für ${MONTHS[mo]}`, true); return; }
  const counts = planCounts(y, mo);
  const sorted = [...counts.entries()].filter(([, c]) => c > 0).sort((a, b) => b[1] - a[1]);
  const max = sorted[0]?.[1] || 0, min = sorted.length ? sorted[sorted.length - 1][1] : 0;
  const conflicts = rows.filter(({ e }) => e.status === 'bad');
  const warns = rows.filter(({ e }) => e.status === 'warn');
  const free = rows.filter(({ d }) => getDayMode(d)?.key === 'free').length;
  const teamNames = sorted.map(([id, c]) => `${fullName(m(id))}: ${c}`).join('\n  ');
  const L = [];
  L.push(`MONATSBERICHT SCHULSANITÄTSDIENST – ${MONTHS[mo]} ${y}`);
  L.push(`Erstellt: ${fmtS(TODAY)} · Raum: ${saniRoomLabel()}`);
  L.push('');
  L.push('1. KENNZAHLEN');
  L.push(`  Dienste geplant: ${rows.length}`);
  L.push(`  Offene Konflikte: ${conflicts.length}`);
  L.push(`  Warnungen: ${warns.length}`);
  L.push(`  Sonder-Tage (frei/Event/Kurz): ${free}`);
  L.push(`  Verteilung (max/min): ${max}/${min} Dienste`);
  L.push(`  Spreizung: ${max - min} ${max - min <= 1 ? '(fair)' : max - min <= 2 ? '(akzeptabel)' : '(Ausgleich empfohlen)'}`);
  L.push('');
  L.push('2. DIENSTE PRO PERSON');
  L.push('  ' + teamNames);
  if (conflicts.length) {
    L.push('');
    L.push('3. OFFENE PUNKTE');
    conflicts.forEach(({ d, e }) => L.push(`  ${fmtS(d)}: ${e.team.map(id => fullName(m(id))).join(', ') || 'unbesetzt'} – ${e.note || ''}`));
  }
  if (warns.length) {
    L.push('');
    L.push('4. WARNUNGEN (zur Kenntnis)');
    warns.slice(0, 10).forEach(({ d, e }) => L.push(`  ${fmtS(d)} [${e.tag}]: ${e.note || ''}`));
  }
  const text = L.join('\n');
  navigator.clipboard?.writeText(text).then(() => toast('Monatsbericht in die Zwischenablage kopiert')).catch(() => {});
  openModal(`<h3 id="mTitle"><i data-lucide="clipboard-list" style="vertical-align:-3px"></i> Monatsbericht ${MONTHS[mo]} ${y}</h3>
    <div class="result-grid">
      ${statCard('calendar-check', 'var(--green)', 'Dienste', rows.length)}
      ${statCard('triangle-alert', conflicts.length ? 'var(--red)' : 'var(--green)', 'Konflikte', conflicts.length)}
      ${statCard('sliders-horizontal', 'var(--orange)', 'Warnungen', warns.length)}
      ${statCard('scale', max - min <= 2 ? 'var(--green)' : 'var(--orange)', 'Spreizung', max - min)}
    </div>
    <label class="sr-only" for="repText">Bericht</label><textarea class="export-pre" id="repText" readonly>${esc(text)}</textarea>
    <div class="modal-actions"><button class="btn ghost" id="repCopy">Kopieren</button><button class="btn primary" data-close>Fertig</button></div>`, { wide: true });
  $('#repCopy').onclick = () => navigator.clipboard?.writeText(text).then(() => toast('Kopiert'));
}

/* ---------- Issue #148: Druckoptimierte Ansicht ---------- */
function printPlan(y, mo, text) {
  const win = window.open('', '_blank', 'width=900,height=700');
  if (!win) { toast('Pop-up blockiert – bitte erlauben', true); return; }
  const rows = planRows(y, mo).filter(r => r.e);
  win.document.write(`<!doctype html><html lang="de"><head><meta charset="utf-8"><title>Dienstplan ${MONTHS[mo]} ${y}</title>
    <style>
      body{font-family:Segoe UI,Arial,sans-serif;margin:24px;color:#111}
      h1{font-size:20px;margin:0 0 2px} .sub{color:#666;font-size:12px;margin-bottom:18px}
      table{width:100%;border-collapse:collapse;font-size:13px}
      th,td{border:1px solid #ccc;padding:6px 8px;text-align:left;vertical-align:top}
      th{background:#272727;color:#fff;font-size:11px;text-transform:uppercase;letter-spacing:.5px}
      tr:nth-child(even) td{background:#f7f6f2}
      .ok{color:#1E8E3E;font-weight:600}.warn{color:#B08000;font-weight:600}.bad{color:#DC3545;font-weight:600}
      footer{margin-top:16px;font-size:11px;color:#666}
      @media print{ .noprint{display:none} }
    </style></head><body>
    <h1>Dienstplan ${MONTHS[mo]} ${y}</h1>
    <div class="sub">Schulsanitätsdienst · ${saniRoomLabel()} · Erstellt ${fmtS(TODAY)} · ${rows.length} Dienste</div>
    <table><thead><tr><th>Datum</th><th>Tag</th><th>Team</th><th>Status</th></tr></thead><tbody>
    ${rows.map(({ d, e }) => `<tr><td>${fmtS(d)}</td><td>${WDL[d.getDay()]}</td><td>${e.team.map(id => fullName(m(id))).join(', ') || '–'}</td>
      <td class="${e.status}">${e.status === 'ok' ? 'OK' : esc(e.tag || e.status)}${e.note ? '<br><small>' + esc(e.note) + '</small>' : ''}</td></tr>`).join('')}
    </tbody></table>
    <footer>Erstellt mit SaniAlarm v${(window.APP_VERSION?.version) || '?'} · Dienstbeginn 1. große Pause</footer>
    <p class="noprint"><button onclick="print()" style="padding:8px 16px">Jetzt drucken</button></p>
    </body></html>`);
  win.document.close();
  setTimeout(() => { try { win.focus(); win.print(); } catch (e) { /* Nutzer druckt manuell */ } }, 400);
}
