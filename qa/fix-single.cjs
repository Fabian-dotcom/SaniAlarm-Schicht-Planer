const fs = require('fs');
const p = __dirname + '/../js/ui.js';
let c = fs.readFileSync(p, 'utf8');
const lines = c.split(/\r?\n/);
let fixed = false;
for (let i = 0; i < lines.length; i++) {
    if (lines[i].includes("$('.forEach") && lines[i].includes("data-sd") && !lines[i].includes('$$(data-sd') && lines[i].trim().startsWith("$('[data-sd]')")) {
        lines[i] = lines[i].replace("$('[data-sd]')", "$$('[data-sd]')");
        fixed = true;
    }
}
if (fixed) { fs.writeFileSync(p, lines.join(c.includes('\r\n') ? '\r\n' : '\n')); console.log('fixed'); }
else console.log(lines.some(l => l.includes("$$('[data-sd]')")) ? 'bereits ok' : 'nicht gefunden');
