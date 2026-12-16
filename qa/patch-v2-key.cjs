const fs = require('fs');
['qa/duo-test.cjs', 'qa/fixes-test.cjs', 'qa/pkg-test.cjs', 'qa/team-shift-test.cjs', 'qa/team2-final.cjs']
  .forEach(f => {
    let s = fs.readFileSync(f, 'utf8');
    const patched = s.split("saniteam.v1").join("saniteam.v2");
    if (patched !== s) { fs.writeFileSync(f, patched); console.log('patched', f); }
  });
