// L7: CI är en testad egenskap. Läser workflow-filen som text (inget YAML-beroende).
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const rot = path.join(__dirname, '..');
const ci = fs.readFileSync(path.join(rot, '.github', 'workflows', 'ci.yml'), 'utf8');

/** Texten för ett jobb: från "  namn:" till nästa jobb på samma indrag. */
function jobb(namn) {
  const m = ci.match(new RegExp(`^  ${namn}:\\n([\\s\\S]*?)(?=^  [\\w-]+:\\n|(?![\\s\\S]))`, 'm'));
  assert.ok(m, `jobbet ${namn} saknas`);
  return m[1];
}

test('CI körs på push till main och claude/**', () => {
  const push = ci.match(/^on:\s*\n[\s\S]*?^\s+push:\s*\n\s+branches:\s*\[([^\]]*)\]/m);
  assert.ok(push, 'push-trigger med branches saknas');
  const grenar = push[1].split(',').map((g) => g.trim().replace(/^['"]|['"]$/g, ''));
  assert.ok(grenar.includes('main'));
  assert.ok(grenar.includes('claude/**'));
});

test('test-jobbet kör npm ci, npm test och bygget av sajten', () => {
  const t = jobb('test');
  assert.match(t, /^\s*-\s*run:\s*npm ci\s*$/m);
  assert.match(t, /^\s*-\s*run:\s*npm test\s*$/m);
  assert.match(t, /^\s*(-\s*)?run:\s*node verktyg\/bygg-sajt\.mjs\b/m);
  assert.ok(t.indexOf('npm ci') < t.indexOf('npm test'));
});

test('befordran kräver test-jobbet (needs: test)', () => {
  assert.match(jobb('befordra'), /^\s+needs:\s*(test|\[\s*test\s*\])\s*$/m);
});

test('npm test kör hela testsviten, med receptvalidering och precachekontroll', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(rot, 'package.json'), 'utf8'));
  assert.match(pkg.scripts.test, /node --test/);
  assert.match(pkg.scripts.test, /test\/\*\*\/\*\.test\.js/);
  for (const f of ['validera.test.js', 'pwa.test.js']) {
    assert.ok(fs.existsSync(path.join(rot, 'test', f)), `test/${f} saknas`);
  }
  assert.match(fs.readFileSync(path.join(rot, 'test', 'pwa.test.js'), 'utf8'), /precache|PRECACHE|sw\.js/i);
});
