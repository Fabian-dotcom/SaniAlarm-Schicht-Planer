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
    </div><div class="modal-actions"><button class="btn primary" data-close>Fertig</button></div>`, { wide: true });
  $('#exCopy').onclick = () => {
    const ta = $('#exText');
    (navigator.clipboard?.writeText(text) || Promise.reject()).then(() => toast('Text kopiert'))
      .catch(() => { ta.select(); try { document.execCommand('copy'); toast('Text kopiert'); } catch (e) { toast('Bitte manuell kopieren', true); } });
  };
  $('#exPdf').onclick = () => makePdf(y, mo);
  $('#exPng').onclick = () => makePng(y, mo);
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
