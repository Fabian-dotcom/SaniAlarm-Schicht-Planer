#!/usr/bin/env node
/* Laedt die dist-Assets an den Release <tag> hoch (bestehende Assets werden ersetzt).
 * Aufruf: node tools/upload-release-assets.cjs v4.5.0 dist/SaniAlarm-MVP-4.5.0.html dist/SaniAlarm-4.5.0-projekt.zip
 * Token kommt aus tools/.gh-token (siehe tools/gh-auth.cjs).
 */
const fs = require('fs');
const path = require('path');
const repo = 'Fabian-dotcom/SaniAlarm-Schicht-Planer';
const [tag, ...files] = process.argv.slice(2);
if (!tag || !files.length) { console.error('Usage: node upload-release-assets.cjs <tag> <file...>'); process.exit(1); }
const token = fs.readFileSync(path.join(__dirname, '.gh-token'), 'utf8').trim();
const H = { 'Authorization': `Bearer ${token}`, 'Accept': 'application/vnd.github+json', 'User-Agent': 'sanialarm-release-tool' };

(async () => {
  // Release zur Tag finden
  const list = await (await fetch(`https://api.github.com/repos/${repo}/releases`, { headers: H })).json();
  const rel = list.find(r => r.tag_name === tag);
  if (!rel) { console.error('Release nicht gefunden:', tag); process.exit(1); }
  console.log('Release:', rel.tag_name, '| id:', rel.id);

  for (const f of files) {
    const name = path.basename(f);
    const buf = fs.readFileSync(f);
    // Vorhandenes Asset gleichen Namens loeschen
    const old = (rel.assets || []).find(a => a.name === name);
    if (old) {
      const d = await fetch(`https://api.github.com/repos/${repo}/releases/assets/${old.id}`, { method: 'DELETE', headers: H });
      console.log('altes Asset geloescht:', name, d.status);
    }
    const up = await fetch(rel.upload_url.replace('{?name,label}', `?name=${encodeURIComponent(name)}`), {
      method: 'POST',
      headers: { ...H, 'Content-Type': 'application/octet-stream', 'Content-Length': buf.length },
      body: buf,
    });
    if (!up.ok) { console.error('Upload fehlgeschlagen:', name, up.status, (await up.text()).substring(0, 200)); process.exit(1); }
    const j = await up.json();
    console.log('OK hochgeladen:', j.name, `(${Math.round(j.size / 1024)} KB)`, j.browser_download_url);
  }
})();
