// R1 (sprint 17): sajtens rot är spelet, och den gamla adressen app/ skickar vidare.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { execFileSync } = require('node:child_process');

const ROT = path.join(__dirname, '..');
const bygg = () => import('../verktyg/bygg-sajt.mjs');

let UT;
test.before(() => {
  UT = fs.mkdtempSync(path.join(os.tmpdir(), 'passa-rot-'));
  execFileSync('node', [path.join(ROT, 'verktyg/bygg-sajt.mjs'), UT], {
    cwd: ROT, env: { ...process.env, GITHUB_SHA: '1234567abc' }, stdio: 'pipe',
  });
});
test.after(() => fs.rmSync(UT, { recursive: true, force: true }));

test('tillRot skriver om ../motor/, ../data/, ../planering/ och ../docs/ till ./', async () => {
  const { tillRot } = await bygg();
  assert.strictEqual(tillRot('<script src="../motor/engine.js">'), '<script src="./motor/engine.js">');
  assert.strictEqual(tillRot("fetch('../data/omfang.json')"), "fetch('./data/omfang.json')");
  assert.strictEqual(tillRot('../planering/ ../docs/x.md'), './planering/ ./docs/x.md');
  // Annat lämnas orört.
  for (const t of ['../', '../app/', './spel.js', '../motorn/x', 'a/../data']) {
    assert.strictEqual(tillRot(t), t);
  }
  assert.strictEqual(tillRot('../motorn/x'), '../motorn/x');
});

test('roten innehåller spelet och laddar motorn med ./', () => {
  for (const f of ['index.html', 'spel.js', 'design.css', 'sw.js', 'manifest.webmanifest', 'ikoner/ikon.svg', 'ikoner/ikon-maskable.svg', '.nojekyll']) {
    assert.ok(fs.existsSync(path.join(UT, f)), `saknas i roten: ${f}`);
  }
  const html = fs.readFileSync(path.join(UT, 'index.html'), 'utf8');
  assert.ok(html.includes('id="start"'));
  assert.ok(html.includes('src="./motor/engine.js"'));
  assert.ok(html.includes("from './motor/render3d.js'"));
  assert.ok(!/\.\.\/(motor|data|planering|docs)\//.test(html), 'kvar ../ i rotens index.html');
  assert.ok(html.includes('href="./motor/"') && html.includes('href="./planering/"'));
  assert.ok(html.includes('<span id="version">1234567</span>'));
  assert.ok(!html.includes('Startsidan'), 'den gamla länksidan finns kvar');
});

test('rotens sw.js är stämplad och alla FILER finns på disk', () => {
  const kod = fs.readFileSync(path.join(UT, 'sw.js'), 'utf8');
  assert.ok(kod.includes("const VERSION = '1234567';"));
  const mod = { exports: {} };
  vm.runInNewContext(kod, { module: mod });
  const { FILER } = mod.exports;
  assert.ok(FILER.includes('./design.css'));
  assert.ok(FILER.some((f) => f.startsWith('./motor/')) && FILER.some((f) => f.startsWith('./data/')));
  for (const f of FILER) {
    assert.ok(!f.startsWith('../'), `utanför roten: ${f}`);
    const fil = f === './' ? path.join(UT, 'index.html') : path.resolve(UT, f);
    assert.ok(fs.existsSync(fil), `saknas: ${f}`);
  }
});

test('app/index.html skickar vidare till ../', () => {
  const html = fs.readFileSync(path.join(UT, 'app/index.html'), 'utf8');
  assert.match(html, /<meta http-equiv="refresh" content="0; url=\.\.\/">/);
  assert.ok(html.includes("location.replace('../')"));
  assert.match(html, /<a href="\.\.\/">/);
  assert.ok(!html.includes('motor/'), 'omdirigeringen ska inte ladda spelet');
});

test('app/sw.js tömmer cacharna, avregistrerar sig och skickar klienterna till ../', async () => {
  const kod = fs.readFileSync(path.join(UT, 'app/sw.js'), 'utf8');
  const lyssnare = {};
  const raderade = [];
  const navigerade = [];
  let avregistrerad = false, hoppade = false;
  const self = {
    location: { href: 'https://exempel.se/passa/app/sw.js' },
    addEventListener: (typ, fn) => { lyssnare[typ] = fn; },
    skipWaiting: () => { hoppade = true; },
    registration: { unregister: async () => { avregistrerad = true; return true; } },
    clients: { matchAll: async () => [{ navigate: async (u) => navigerade.push(u) }] },
  };
  const caches = {
    keys: async () => ['passa-tecknet-abc', 'passa-tecknet-utv', 'passa-tecknet-rot-def1234', 'annan-cache'],
    delete: async (k) => { raderade.push(k); return true; },
  };
  vm.runInNewContext(kod, { self, caches, URL, Promise });
  lyssnare.install({});
  assert.ok(hoppade);
  let vanta;
  lyssnare.activate({ waitUntil: (p) => { vanta = p; } });
  await vanta;
  // Rotens cache (passa-tecknet-rot-*) får inte raderas, annars slutar spelet fungera offline.
  assert.deepStrictEqual(raderade, ['passa-tecknet-abc', 'passa-tecknet-utv']);
  assert.ok(avregistrerad);
  assert.deepStrictEqual(navigerade, ['https://exempel.se/passa/']);
});

test('källan i app/ är orörd av bygget', () => {
  assert.ok(fs.readFileSync(path.join(ROT, 'app/sw.js'), 'utf8').includes("const VERSION = 'utv';"));
  assert.ok(fs.readFileSync(path.join(ROT, 'app/index.html'), 'utf8').includes('src="../motor/engine.js"'));
});

test('rotens service worker använder egen cache-prefix och rensar gamla app/-cacher', () => {
  const kod = fs.readFileSync(path.join(ROT, 'app/sw.js'), 'utf8');
  assert.match(kod, /const CACHE = 'passa-tecknet-rot-' \+ VERSION;/);
  // activate ska radera alla passa-tecknet-* utom den egna, så även gamla app/-cacher.
  assert.match(kod, /k\.startsWith\('passa-tecknet-'\) && k !== CACHE/);
});

test('ingen publicerad sida länkar kvar till den gamla app/-adressen', () => {
  for (const f of ['planering/index.html', 'motor/index.html', 'app/index.html']) {
    const p = path.join(ROT, f);
    if (!fs.existsSync(p)) continue;
    const html = fs.readFileSync(p, 'utf8');
    assert.ok(!/href="(\.\.\/)?app\//.test(html), `${f} länkar till app/`);
  }
});

test('B22: LICENSE och README.md ligger i sajtens rot', () => {
  for (const f of ['LICENSE', 'README.md']) {
    const fil = path.join(UT, f);
    assert.ok(fs.existsSync(fil), `saknas i roten: ${f}`);
    assert.strictEqual(fs.readFileSync(fil, 'utf8'), fs.readFileSync(path.join(ROT, f), 'utf8'), `${f} skiljer sig från källan`);
  }
  assert.ok(fs.readFileSync(path.join(UT, 'LICENSE'), 'utf8').includes('MIT License'));
  assert.ok(fs.existsSync(path.join(UT, 'data/LICENS.md')), 'data/LICENS.md följer inte med');
});
