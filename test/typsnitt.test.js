// Typsnittet i app/design.css.
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const APP = path.join(__dirname, '..', 'app');

test('Typsnittet och OFL-licensen finns och ligger i precachen, och inga andra typsnitt följer med', () => {
  const { FILER } = require('../app/sw.js');
  for (const f of ['onest-latin.woff2']) {
    const p = path.join(APP, 'typsnitt', f);
    assert.ok(fs.existsSync(p) && fs.statSync(p).size > 1000, `saknas: ${f}`);
    assert.strictEqual(fs.readFileSync(p).subarray(0, 4).toString('latin1'), 'wOF2', `${f} är ingen woff2`);
    assert.ok(FILER.includes('./typsnitt/' + f), `${f} saknas i precachen`);
  }
  assert.deepStrictEqual(fs.readdirSync(path.join(APP, 'typsnitt')).sort(), ['OFL-Onest.txt', 'onest-latin.woff2']);
  for (const f of ['OFL-Onest.txt']) {
    const text = fs.readFileSync(path.join(APP, 'typsnitt', f), 'utf8');
    assert.match(text, /SIL Open Font License, Version 1\.1/);
  }
});
