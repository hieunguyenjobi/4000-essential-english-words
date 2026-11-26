// Chạy toàn bộ bài test:  node tests/run.js   (hoặc: npm test)
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const files = fs.readdirSync(__dirname).filter((f) => f.endsWith('.test.js')).sort();
let failed = 0, totalChecks = 0;
files.forEach((f) => {
  const r = spawnSync(process.execPath, [path.join(__dirname, f)], { encoding: 'utf8' });
  const out = (r.stdout || '') + (r.stderr && /FAIL|Error/.test(r.stderr) && !/\[storage\]|\[storage\] write/.test(r.stderr) ? '\n' + r.stderr : '');
  const pass = (out.match(/^PASS /gm) || []).length, fail = (out.match(/^FAIL /gm) || []).length;
  const good = r.status === 0 && /ALL PASS/.test(out) && fail === 0;
  totalChecks += pass + fail;
  console.log((good ? '✓ ' : '✗ ') + f.padEnd(34) + pass + ' passed' + (fail ? ', ' + fail + ' FAILED' : ''));
  if (!good) { failed++; console.log(out.split('\n').filter((l) => /^FAIL|Error|missing|Không tìm/i.test(l)).map((l) => '    ' + l).join('\n')); }
});
console.log('\n' + (failed ? failed + ' file(s) failed' : 'All ' + files.length + ' test files passed') + ' (' + totalChecks + ' checks)');
process.exitCode = failed ? 1 : 0;
