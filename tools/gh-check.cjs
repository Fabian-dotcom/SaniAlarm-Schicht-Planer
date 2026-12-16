// Hilfsskript: GitHub-Releases pruefen (Tags + Assets), alternativer Endpunkt /releases
const repo = 'Fabian-dotcom/SaniAlarm-Schicht-Planer';
(async () => {
  // Rate-Limit / Fehler diagnostizieren
  const rate = await fetch('https://api.github.com/rate_limit');
  const rj = await rate.json();
  console.log('rate-limit core:', rj.resources?.core?.remaining, '/', rj.resources?.core?.limit);
  const res = await fetch(`https://api.github.com/repos/${repo}/releases`);
  console.log('status:', res.status);
  const text = await res.text();
  if (!res.ok) { console.log(text.substring(0, 300)); return; }
  const list = JSON.parse(text);
  if (!Array.isArray(list)) { console.log('Antwort:', JSON.stringify(list).substring(0, 200)); return; }
  list.forEach(r => {
    console.log(r.tag_name, r.prerelease ? '(pre)' : '', '| assets:', (r.assets || []).map(a => `${a.name}(${a.size})`).join(', ') || 'KEINE');
  });
})();
