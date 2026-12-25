const fs = require('fs');
const vm = require('vm');
const path = require('path');

const BASE = 'D:/workbuddy/Hannah app';
const dirs = [
  'assets/js',
  'assets/js/data',
  'assets/js/modules',
  'finance'
];
let bad = 0;
const files = [];
for (const d of dirs) {
  const abs = path.join(BASE, d);
  for (const f of fs.readdirSync(abs)) {
    if (!f.endsWith('.js')) continue;
    const p = path.join(abs, f);
    files.push(p);
    try {
      new vm.Script(fs.readFileSync(p, 'utf8'), { filename: p });
    } catch (e) {
      bad++;
      console.log('SYNTAX ERROR  ' + p);
      console.log('   ' + e.message);
    }
  }
}
console.log('Checked ' + files.length + ' JS file(s): ' + (bad ? ('FAILED — ' + bad + ' error(s)') : 'ALL OK'));
