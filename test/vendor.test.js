// L2: three.js ligger lokalt i motor/vendor så att motorn fungerar offline.
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const MOTOR = path.join(__dirname, '..', 'motor');
const VENDOR = path.join(MOTOR, 'vendor', 'three.module.min.js');

test('vendor-filen och licensen finns', () => {
  assert.ok(fs.existsSync(VENDOR), 'motor/vendor/three.module.min.js saknas');
  const lic = fs.readFileSync(path.join(MOTOR, 'vendor', 'three.LICENSE'), 'utf8');
  assert.match(lic, /MIT License/);
});

test('vendor-filens version stämmer med package.json', () => {
  const pkg = require('../package.json');
  const onskad = (pkg.dependencies && pkg.dependencies.three) || (pkg.devDependencies && pkg.devDependencies.three);
  assert.ok(onskad, 'three saknas i package.json');
  const minor = onskad.replace(/^[^0-9]*/, '').split('.')[1];
  // I den minifierade filen heter konstanten något kort och exporteras «as REVISION».
  const kod = fs.readFileSync(VENDOR, 'utf8');
  const namn = kod.match(/(\w+) as REVISION\b/);
  assert.ok(namn, 'REVISION exporteras inte från vendor-filen');
  const m = kod.match(new RegExp('\\b' + namn[1] + '="(\\d+)"'));
  assert.ok(m, 'REVISION hittades inte i vendor-filen');
  assert.strictEqual(m[1], minor);
  assert.strictEqual(m[1], '170');
});

test('render3d.js importerar den lokala filen', () => {
  const src = fs.readFileSync(path.join(MOTOR, 'render3d.js'), 'utf8');
  assert.match(src, /import \* as THREE from '\.\/vendor\/three\.module\.min\.js';/);
});

test('ingen fil i motor/ refererar till cdn.jsdelivr.net eller importerar över https', () => {
  for (const f of fs.readdirSync(MOTOR)) {
    if (!/\.(js|html)$/.test(f)) continue;
    const src = fs.readFileSync(path.join(MOTOR, f), 'utf8');
    assert.ok(!src.includes('cdn.jsdelivr.net'), f + ' refererar till cdn.jsdelivr.net');
    assert.ok(!/import[^;]*from\s*['"]https?:\/\//.test(src), f + ' importerar över nätet');
  }
});
