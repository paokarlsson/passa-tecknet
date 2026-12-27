// L1: PWA (manifest, ikoner, service worker, versionsstämpel).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const ROT = path.join(__dirname, '..');
const APP = path.join(ROT, 'app');
const html = fs.readFileSync(path.join(APP, 'index.html'), 'utf8');
const { VERSION, FILER } = require('../app/sw.js');

const losAp = (f) => (f === './' ? path.join(APP, 'index.html') : path.resolve(APP, f));
const precache = new Set(FILER.map(losAp));

const lokal = (src) => !/^(https?:|data:)?\/\//.test(src) && !src.startsWith('data:');
/** Lokala skript som en sida laddar med <script src>. */
const skriptI = (text) => [...text.matchAll(/<script[^>]*\bsrc="([^"]+)"/g)].map((m) => m[1]).filter(lokal)
  .map((s) => path.resolve(APP, s.split(/[?#]/)[0]));
/** Lokala moduler som text importerar (import … from, export … from, import '…' och import('…')). */
const importer = (text, bas) => [
  ...text.matchAll(/(?:import|export)\s[^'"]*?from\s*['"]([^'"]+)['"]/g),
  ...text.matchAll(/import\s*['"]([^'"]+)['"]/g),
  ...text.matchAll(/import\(\s*['"]([^'"]+)['"]\s*\)/g),
].map((m) => m[1]).filter(lokal).map((s) => path.resolve(bas, s));
/** Källtexten utan kommentarer, så att exempel i kommentarer inte räknas som importer. */
const utanKommentarer = (text) => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
/** Allt en sida laddar: skripten, modulerna den importerar och deras importer i sin tur. */
function laddasAv(sida) {
  const text = fs.readFileSync(path.join(APP, sida), 'utf8');
  const besokta = new Set();
  const folj = (fil) => {
    if (besokta.has(fil)) return;
    besokta.add(fil);
    if (fil.endsWith('.js') && fs.existsSync(fil)) for (const p of importer(utanKommentarer(fs.readFileSync(fil, 'utf8')), path.dirname(fil))) folj(p);
  };
  for (const p of [...skriptI(text), ...importer(text, APP)]) folj(p);
  return [...besokta];
}

test('alla precache-poster pekar på filer som finns', () => {
  assert.strictEqual(VERSION, 'utv');
  for (const f of FILER) assert.ok(fs.existsSync(losAp(f)), `saknas: ${f}`);
});

test('alla skript och importer i appen ligger i precachen', () => {
  assert.ok(skriptI(html).length >= 5);
  const alla = [...laddasAv('index.html'), path.resolve(APP, '../data/tecken.json')];
  // Motorns moduler nås genom importer i flera led: kärnan, ritaren och three.
  for (const f of ['motor/index.js', 'motor/karna/kompilera.js', 'motor/rita/scen.js', 'motor/vendor/three.module.min.js']) {
    assert.ok(alla.includes(path.join(ROT, f)), `index.html laddar ${f}`);
  }
  for (const p of alla) assert.ok(precache.has(p), `inte precachad: ${path.relative(ROT, p)}`);
});

test('datafilerna som spelet hämtar ligger i precachen, så att allt går att spela offline', () => {
  for (const f of ['tecken.json', 'omfang.json', 'meningar.json', 'handalfabet.json', 'granskning.json']) {
    assert.ok(FILER.includes('../data/' + f), `saknas i FILER: ../data/${f}`);
  }
});

test('manifestet är giltigt och ikonerna finns', () => {
  const m = JSON.parse(fs.readFileSync(path.join(APP, 'manifest.webmanifest'), 'utf8'));
  assert.ok(m.name);
  assert.ok(m.start_url);
  // Helskärm, och för telefoner som inte kan det en app utan webbläsarens fält.
  assert.strictEqual(m.display, 'fullscreen');
  assert.deepStrictEqual(m.display_override, ['fullscreen', 'standalone']);
  assert.ok(m.icons.length >= 2);
  for (const i of m.icons) {
    const fil = path.resolve(APP, i.src);
    assert.ok(fs.existsSync(fil), `ikon saknas: ${i.src}`);
    assert.ok(precache.has(fil), `ikonen är inte precachad: ${i.src}`);
    if (i.type === 'image/png') continue; // PNG-storlekarna kontrolleras i ikoner.test.js
    assert.match(fs.readFileSync(fil, 'utf8'), /<svg[\s\S]*viewBox="0 0 512 512"/);
  }
  for (const s of ['192x192', '512x512']) {
    const i = m.icons.find((x) => x.purpose === 'maskable' && x.type === 'image/png' && x.sizes === s);
    assert.ok(i, `maskable PNG ${s} saknas`);
    const png = fs.readFileSync(path.resolve(APP, i.src));
    assert.strictEqual(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`, s);
  }
  // Skärmbilderna i telefonens ruta för att installera, en stående och en liggande sort.
  for (const b of m.screenshots) assert.ok(fs.existsSync(path.resolve(APP, b.src)), `skärmbild saknas: ${b.src}`);
  assert.deepStrictEqual([...new Set(m.screenshots.map((b) => b.form_factor))].sort(), ['narrow', 'wide']);
  for (const g of m.shortcuts) assert.ok(precache.has(path.resolve(APP, g.url.split('#')[0]) === APP ? path.join(APP, 'index.html') : path.resolve(APP, g.url.split('#')[0])), g.url);
  // R9: färgen är loggans gula, och PNG finns i 192 och 512 px.
  assert.strictEqual(m.theme_color, '#ffc21a');
  assert.strictEqual(m.background_color, '#ffc21a');
  for (const s of ['192x192', '512x512']) {
    assert.ok(m.icons.some((i) => i.type === 'image/png' && i.sizes === s && i.purpose === 'any'), `PNG ${s} saknas`);
  }
  assert.match(m.description, /svenskt teckenspråk/i);
  assert.match(m.description, /TAKK/);
  assert.match(m.description, /inte granskade/i);
  assert.match(m.description, /ersätter inte/i);
});

test('bygget stämplar GITHUB_SHA som VERSION i sw.js', () => {
  const ut = fs.mkdtempSync(path.join(os.tmpdir(), 'passa-sajt-'));
  try {
    execFileSync('node', [path.join(ROT, 'verktyg/bygg-sajt.mjs'), ut], {
      cwd: ROT, env: { ...process.env, GITHUB_SHA: 'abcdef1234' }, stdio: 'pipe',
    });
    const sw = fs.readFileSync(path.join(ut, 'sw.js'), 'utf8');
    assert.ok(sw.includes("const VERSION = 'abcdef1';"));
    assert.ok(fs.existsSync(path.join(ut, 'manifest.webmanifest')));
    assert.ok(fs.existsSync(path.join(ut, 'skarmbilder/start.webp')));
    assert.ok(fs.readFileSync(path.join(ut, 'om.html'), 'utf8').includes('<span id="version">abcdef1</span>'));
    // Källfilen ska vara orörd.
    assert.ok(fs.readFileSync(path.join(APP, 'sw.js'), 'utf8').includes("const VERSION = 'utv';"));
  } finally {
    fs.rmSync(ut, { recursive: true, force: true });
  }
});

test('manifestets ikoner, faviconen och teckendatat som ladda.js hämtar ligger i precachen', () => {
  const m = JSON.parse(fs.readFileSync(path.join(APP, 'manifest.webmanifest'), 'utf8'));
  for (const i of m.icons) assert.ok(precache.has(path.resolve(APP, i.src)), `ikon inte precachad: ${i.src}`);
  const ikon = html.match(/<link rel="icon" href="([^"]+)"/);
  assert.ok(ikon && precache.has(path.resolve(APP, ikon[1])), 'faviconen är inte precachad');
  assert.ok(precache.has(path.join(APP, 'manifest.webmanifest')));
  // ladda.js hämtar teckendatat relativt motor/, och sökvägen ska finnas i precachen.
  const ladda = fs.readFileSync(path.join(ROT, 'motor', 'ladda.js'), 'utf8');
  const bas = ladda.match(/new URL\('([^']+)', import\.meta\.url\)/);
  assert.ok(bas, 'hittar inte adressen till data/ i ladda.js');
  assert.ok(precache.has(path.resolve(ROT, 'motor', bas[1], 'tecken.json')));
  // start_url och scope ska ligga inom appmappen där service workern bor.
  for (const u of [m.start_url, m.scope]) assert.ok(path.resolve(APP, u).startsWith(APP), `utanför app/: ${u}`);
});

test('bygget utan GITHUB_SHA ger en annan versionsnyckel än källfilens', () => {
  const ut = fs.mkdtempSync(path.join(os.tmpdir(), 'passa-sajt-'));
  try {
    const env = { ...process.env }; delete env.GITHUB_SHA;
    execFileSync('node', [path.join(ROT, 'verktyg/bygg-sajt.mjs'), ut], { cwd: ROT, env, stdio: 'pipe' });
    const sw = fs.readFileSync(path.join(ut, 'sw.js'), 'utf8');
    const v = sw.match(/const VERSION = '([^']*)';/);
    assert.ok(v && v[1] && v[1] !== 'utv', 'versionen stämplades inte');
  } finally {
    fs.rmSync(ut, { recursive: true, force: true });
  }
});

test('I8: alla skript som plugg.html laddar ligger i precachen', () => {
  const skript = skriptI(fs.readFileSync(path.join(APP, 'plugg.html'), 'utf8'));
  assert.ok(skript.some((p) => p.endsWith('plugg.js')));
  for (const p of skript) assert.ok(precache.has(p), `inte precachad: ${path.relative(ROT, p)}`);
});

test('I2: plugg.html: alla skript och modulimporter ligger i precachen', () => {
  const alla = laddasAv('plugg.html');
  assert.ok(alla.includes(path.join(ROT, 'motor', 'render3d.js')));
  assert.ok(alla.includes(path.join(ROT, 'motor', 'rita', 'rutnat.js')), 'rutnätet nås genom render3d.js');
  assert.ok(alla.some((p) => p.endsWith('three.module.min.js')));
  for (const p of alla) assert.ok(precache.has(p), `inte precachad: ${path.relative(ROT, p)}`);
});

test('alla lokala skript som index.html laddar finns i FILER, även påminnelsen (I5)', () => {
  const lokala = [...html.matchAll(/<script[^>]*\bsrc="([^"]+)"/g)].map((m) => m[1])
    .filter((src) => !/^(https?:)?\/\//.test(src));
  assert.ok(lokala.includes('./paminnelse.js'), 'index.html laddar inte ./paminnelse.js');
  for (const src of lokala) assert.ok(FILER.includes(src), `saknas i FILER: ${src}`);
});

test('L5: varje .html i app/ och alla skript och modulimporter den laddar ligger i precachen', () => {
  const sidor = fs.readdirSync(APP).filter((f) => f.endsWith('.html'));
  assert.ok(sidor.includes('index.html') && sidor.includes('om.html'));
  const alla = new Set();
  for (const sida of sidor) {
    assert.ok(precache.has(path.join(APP, sida)), `sidan är inte precachad: app/${sida}`);
    for (const p of laddasAv(sida)) {
      alla.add(p);
      assert.ok(precache.has(p), `${sida}: inte precachad: ${path.relative(ROT, p)}`);
    }
  }
  assert.ok(alla.has(path.join(APP, 'ritpaus.js')));
  // Omvänt: varje motormodul i precachen används av någon sida (inga döda poster efter en omflyttning).
  for (const p of precache) {
    if (p.startsWith(path.join(ROT, 'motor') + path.sep)) assert.ok(alla.has(p), `precachad men oanvänd: ${path.relative(ROT, p)}`);
  }
});
