// Liest das GitHub-Token aus dem Windows Credential Store (git credential fill)
// und prueft/aktualisiert Releases. Nur lokal, Token wird nie ausgegeben.
const { spawn } = require('child_process');
const repo = 'Fabian-dotcom/SaniAlarm-Schicht-Planer';

function getToken() {
  return new Promise((resolve, reject) => {
    const p = spawn('git', ['credential', 'fill'], { stdio: ['pipe', 'pipe', 'pipe'] });
    let out = '';
    p.stdout.on('data', d => out += d);
    p.on('close', () => {
      const m = out.match(/^password=(.+)$/m);
      resolve(m ? m[1].trim() : null);
    });
    p.stdin.write('protocol=https\nhost=github.com\n\n');
    p.stdin.end();
  });
}

(async () => {
  const token = await getToken();
  if (!token) { console.log('KEIN TOKEN gefunden'); process.exit(1); }
  const auth = { 'Authorization': `Bearer ${token}`, 'Accept': 'application/vnd.github+json', 'User-Agent': 'sanialarm-release-tool' };
  const res = await fetch(`https://api.github.com/repos/${repo}/releases`, { headers: auth });
  if (!res.ok) { console.log('Fehler:', res.status, (await res.text()).substring(0, 300)); process.exit(1); }
  const list = await res.json();
  list.forEach(r => {
    console.log(r.tag_name, r.draft ? '(draft)' : '', '| assets:', (r.assets || []).map(a => `${a.name}(${a.size})`).join(', ') || 'KEINE', '| upload_url gesetzt:', !!r.upload_url);
  });
  require('fs').writeFileSync(require('path').join(__dirname, '.gh-token'), token);
  console.log('Token gespeichert in tools/.gh-token (nicht committen!)');
})();
