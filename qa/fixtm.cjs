const fs = require('fs');
const p = __dirname + '/team-shift-test.cjs';
let t = fs.readFileSync(p, 'utf8');
t = t.replace(/await page\.click\('\[data-smode="team"\]'\);\s*\n(\s*)await page\.waitForTimeout\(200\);/,
    "await page.click('[data-smode=\"team\"]');\n$1await page.waitForTimeout(500);");
fs.writeFileSync(p, t);
console.log('ok');
