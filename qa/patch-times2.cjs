const fs = require('fs');
const p = __dirname + '/../js/ui.js';
let c = fs.readFileSync(p, 'utf8');
const EOL = c.includes('\r\n') ? '\r\n' : '\n';
if (c.includes('data-sd]')) { console.log('bereits'); process.exit(0); }
const anchor = "const agSel = $('#agDaySel'); if (agSel) agSel.onchange = e => { settings.agWeekday = e.target.value === '' ? null : +e.target.value; save(); renderAgDayCard(); };";
if (!c.includes(anchor)) { console.error('agSel-Anker nicht gefunden'); process.exit(1); }
const add = anchor + EOL +
    `  // Schulzeiten-Editor: Zeiten ändern & speichern${EOL}  $$('[data-sd]').forEach(inp => inp.onchange = () => {${EOL}    const key = inp.dataset.sd, i = +inp.dataset.idx, f = inp.dataset.field;${EOL}    if (settings[key] && settings[key][i]) { settings[key][i][f] = inp.value; save(); }${EOL}  });${EOL}  const sdReset = $('#sdReset'); if (sdReset) sdReset.onclick = () => {${EOL}    settings.schoolDay = [{ h: 1, von: '07:55', bis: '08:40' }, { h: 2, von: '08:45', bis: '09:30' }, { h: 3, von: '09:50', bis: '10:35' }, { h: 4, von: '10:40', bis: '11:25' }, { h: 5, von: '11:40', bis: '12:25' }, { h: 6, von: '12:30', bis: '13:15' }, { h: 7, von: '13:30', bis: '14:15' }];${EOL}    settings.schoolDayShort = [{ h: 1, von: '07:55', bis: '08:35' }, { h: 2, von: '08:40', bis: '09:20' }, { h: 3, von: '09:25', bis: '10:05' }, { h: 4, von: '10:15', bis: '10:55' }, { h: 5, von: '11:00', bis: '11:40' }, { h: 6, von: '11:45', bis: '12:25' }];${EOL}    save(); renderSettings(); toast('Standardzeiten wiederhergestellt');${EOL}  };`;
c = c.replace(anchor, add);
fs.writeFileSync(p, c);
console.log('patched handlers');
