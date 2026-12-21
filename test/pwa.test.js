// L1 + O3: PWA (manifest, ikoner, service worker, versionsstämpel) och STS-informationen.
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

test('alla precache-poster pekar på filer som finns', () => {
  assert.strictEqual(VERSION, 'utv');
  for (const f of FILER) assert.ok(fs.existsSync(losAp(f)), `saknas: ${f}`);
});

test('alla skript och importer i appen ligger i precachen', () => {
  const skript = [...html.matchAll(/<script[^>]*\bsrc="([^"]+)"/g)].map((m) => path.resolve(APP, m[1]));
  assert.ok(skript.length >= 5);
  const importer = (text, bas) => [...text.matchAll(/import\s[^'"]*?from\s*['"]([^'"]+)['"]/g)]
    .map((m) => path.resolve(bas, m[1]));
  const r3d = path.join(ROT, 'motor', 'render3d.js');
  const alla = [
    ...skript,
    ...importer(html, APP),
    ...importer(fs.readFileSync(r3d, 'utf8'), path.dirname(r3d)),
    path.resolve(APP, '../data/tecken.json'),
  ];
  assert.ok(alla.some((p) => p.endsWith('three.module.min.js')));
  for (const p of alla) assert.ok(precache.has(p), `inte precachad: ${path.relative(ROT, p)}`);
});

test('manifestet är giltigt och ikonerna finns', () => {
  const m = JSON.parse(fs.readFileSync(path.join(APP, 'manifest.webmanifest'), 'utf8'));
  assert.ok(m.name);
  assert.ok(m.start_url);
  assert.strictEqual(m.display, 'standalone');
  assert.ok(m.icons.length >= 2);
  for (const i of m.icons) {
    const fil = path.resolve(APP, i.src);
    assert.ok(fs.existsSync(fil), `ikon saknas: ${i.src}`);
    assert.ok(precache.has(fil), `ikonen är inte precachad: ${i.src}`);
    if (i.type === 'image/png') continue; // PNG-storlekarna kontrolleras i ikoner.test.js
    assert.match(fs.readFileSync(fil, 'utf8'), /<svg[\s\S]*viewBox="0 0 512 512"/);
  }
  assert.ok(m.icons.some((i) => i.purpose === 'maskable'));
  // R9: färgerna följer paletten (--yta), och PNG finns i 192 och 512 px.
  assert.strictEqual(m.theme_color, '#7ad3ff');
  assert.strictEqual(m.background_color, '#7ad3ff');
  for (const s of ['192x192', '512x512']) {
    assert.ok(m.icons.some((i) => i.type === 'image/png' && i.sizes === s && i.purpose === 'any'), `PNG ${s} saknas`);
  }
  assert.match(m.description, /svenskt teckenspråk/i);
  assert.match(m.description, /TAKK/);
  assert.match(m.description, /inte granskade/i);
  assert.match(m.description, /ersätter inte/i);
});

test('index.html länkar manifestet och registrerar service workern', () => {
  assert.ok(html.includes('rel="manifest"'));
  assert.ok(html.includes('serviceWorker'));
  assert.ok(html.includes("register('./sw.js')"));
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
    assert.ok(fs.readFileSync(path.join(ut, 'index.html'), 'utf8').includes('<span id="version">abcdef1</span>'));
    // Källfilen ska vara orörd.
    assert.ok(fs.readFileSync(path.join(APP, 'sw.js'), 'utf8').includes("const VERSION = 'utv';"));
  } finally {
    fs.rmSync(ut, { recursive: true, force: true });
  }
});

test('O3: startvyn och sidfoten säger STS, inte TAKK, ogranskat och ersätter inte kurs', () => {
  const start = html.slice(html.indexOf('<div id="start"'), html.indexOf('<div id="passa"'));
  const fot = html.slice(html.indexOf('<footer'), html.indexOf('</footer>'));
  // R4: texten om STS, TAKK och ogranskade tecken finns bara i sidfoten, inte i en ruta överst.
  const t = fot.toLowerCase();
  for (const s of ['svenskt teckenspråk', 'takk', 'inte granskade', 'ersätter inte']) {
    assert.ok(t.includes(s), `sidfoten saknar "${s}"`);
  }
  assert.ok(!html.includes('id="om-sts"'), 'rutan #om-sts överst ska vara borta');
  assert.ok(!/takk/i.test(start), 'STS/TAKK-texten ska inte ligga på startkortet');
});

test('manifestets ikoner, faviconen och teckendatat som signs.js hämtar ligger i precachen', () => {
  const m = JSON.parse(fs.readFileSync(path.join(APP, 'manifest.webmanifest'), 'utf8'));
  for (const i of m.icons) assert.ok(precache.has(path.resolve(APP, i.src)), `ikon inte precachad: ${i.src}`);
  const ikon = html.match(/<link rel="icon" href="([^"]+)"/);
  assert.ok(ikon && precache.has(path.resolve(APP, ikon[1])), 'faviconen är inte precachad');
  assert.ok(precache.has(path.join(APP, 'manifest.webmanifest')));
  // signs.js hämtar teckendatat relativt motor/, och sökvägen ska finnas i precachen.
  const signs = fs.readFileSync(path.join(ROT, 'motor', 'signs.js'), 'utf8');
  const url = signs.match(/new URL\('([^']+tecken\.json)'/);
  assert.ok(url, 'hittar inte hämtningen av tecken.json i signs.js');
  assert.ok(precache.has(path.resolve(ROT, 'motor', url[1])));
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

test('I8: alla skript som plugg.html laddar (även pluggniva.js) ligger i precachen', () => {
  const plugg = fs.readFileSync(path.join(APP, 'plugg.html'), 'utf8');
  const skript = [...plugg.matchAll(/<script[^>]*\bsrc="([^"]+)"/g)].map((m) => path.resolve(APP, m[1]));
  assert.ok(skript.some((p) => p.endsWith('pluggniva.js')));
  for (const p of skript) assert.ok(precache.has(p), `inte precachad: ${path.relative(ROT, p)}`);
});

test('I2: plugg.html visar 3D-figuren, och alla skript och modulimporter ligger i precachen', () => {
  const plugg = fs.readFileSync(path.join(APP, 'plugg.html'), 'utf8');
  // Figuren: render3d.js importeras som modul och ritas i en canvas med en reservtext utan WebGL.
  assert.match(plugg, /import\s*\{\s*TeckenScen\s*\}\s*from\s*'\.\.\/motor\/render3d\.js'/);
  assert.match(plugg, /<script type="module">/);
  assert.match(plugg, /<canvas id="plugg-duk" role="img" aria-label="[^"]+"><\/canvas>/);
  assert.match(plugg, /<p id="plugg-webgl" hidden>[^<]*WebGL/);
  assert.match(plugg, /new TeckenScen\(/);
  assert.match(plugg, /scen\.visa\(/);
  // Motorns klassiska skript laddas före modulen (Tecken.kompilera behövs för tidslinjerna).
  // L6: signs.js laddas inte här, eftersom den hämtar hela data/tecken.json vid laddning (P.starta hämtar per ämne).
  for (const f of ['engine.js', 'validera.js', 'utseende.js', 'kontroll.js']) {
    const i = plugg.indexOf(`src="../motor/${f}"`);
    assert.ok(i > 0 && i < plugg.indexOf('<script type="module">'), f);
  }
  assert.ok(!plugg.includes('motor/signs.js'));
  const skript = [...plugg.matchAll(/<script[^>]*\bsrc="([^"]+)"/g)].map((m) => path.resolve(APP, m[1]));
  const importer = (text, bas) => [...text.matchAll(/import\s[^'"]*?from\s*['"]([^'"]+)['"]/g)]
    .map((m) => path.resolve(bas, m[1]));
  const r3d = path.join(ROT, 'motor', 'render3d.js');
  const alla = [...skript, ...importer(plugg, APP), ...importer(fs.readFileSync(r3d, 'utf8'), path.dirname(r3d))];
  assert.ok(alla.includes(r3d));
  assert.ok(alla.some((p) => p.endsWith('three.module.min.js')));
  for (const p of alla) assert.ok(precache.has(p), `inte precachad: ${path.relative(ROT, p)}`);
});

test('I2: ord-tecken-knapparna heter Tecken A–D och avslöjar inte ordet', () => {
  const plugg = fs.readFileSync(path.join(APP, 'plugg.html'), 'utf8');
  assert.ok(plugg.includes("'Tecken ' + 'ABCD'[i]"), 'etiketterna ska vara Tecken A–D');
  assert.doesNotMatch(plugg, /b\.textContent\s*=\s*\(?\s*recept\[id\]/, 'etiketten får inte vara tecknets ord');
  assert.match(plugg, /b\.dataset\.tecken = id/);
  assert.match(plugg, /aria-pressed/);
  assert.match(plugg, /<button type="button"[^>]*id="valj"[^>]*>Välj<\/button>/);
  assert.match(plugg, /svara\(vald === aktuellt\.id\)/);
  assert.match(plugg, /R\.fyraAlternativ\(aktuellt\.id, Object\.keys\(recept\), Math\.random, (recept|receptKat)\)/);
  // Tecken-ord: ordet är dolt tills man har svarat.
  assert.match(plugg, /ordEl\.hidden = (teckna \? !syn\.ord : )?!ordTecken/);
  assert.match(plugg, /<button type="button"[^>]*id="visaord"[^>]*>Visa ordet<\/button>/);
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
  const lokal = (src) => !/^(https?:|data:)?\/\//.test(src) && !src.startsWith('data:');
  const importer = (text, bas) => [
    ...text.matchAll(/import\s[^'"]*?from\s*['"]([^'"]+)['"]/g),
    ...text.matchAll(/import\s*['"]([^'"]+)['"]/g),
    ...text.matchAll(/import\(\s*['"]([^'"]+)['"]\s*\)/g),
  ].map((m) => m[1]).filter(lokal).map((s) => path.resolve(bas, s));
  const besokta = new Set();
  const folj = (fil) => { // modulimporter följs rekursivt
    if (besokta.has(fil) || !fil.endsWith('.js') || !fs.existsSync(fil)) return;
    besokta.add(fil);
    for (const p of importer(fs.readFileSync(fil, 'utf8'), path.dirname(fil))) folj(p);
  };
  for (const sida of sidor) {
    const fil = path.join(APP, sida);
    assert.ok(precache.has(fil), `sidan är inte precachad: app/${sida}`);
    const text = fs.readFileSync(fil, 'utf8');
    const skript = [...text.matchAll(/<script[^>]*\bsrc="([^"]+)"/g)].map((m) => m[1]).filter(lokal)
      .map((s) => path.resolve(APP, s.split(/[?#]/)[0]));
    const alla = [...skript, ...importer(text, APP)];
    for (const p of alla) folj(p);
    for (const p of [...alla, ...besokta]) {
      assert.ok(precache.has(p), `${sida}: inte precachad: ${path.relative(ROT, p)}`);
    }
  }
  assert.ok(besokta.has(path.join(APP, 'ritpaus.js')));
});

test('F8: plugg.html har tre prickar vid tecknaren och dialogen Tecknet ser fel ut', () => {
  const plugg = fs.readFileSync(path.join(APP, 'plugg.html'), 'utf8');
  // Knappen ligger vid tecknarens canvas.
  const duk = plugg.indexOf('id="plugg-duk"');
  const prickar = plugg.indexOf('id="prickar"');
  assert.ok(duk > 0 && prickar > duk && prickar - duk < 400, 'prickarna ska ligga vid tecknaren');
  assert.match(plugg, /<button[^>]*id="prickar"[^>]*aria-label="Mer"[^>]*><\/button>/);
  assert.match(plugg, /\$\('prickar'\)\.innerHTML = window\.Ikoner\.svg\('meny'\)/);
  assert.match(plugg, /<dialog id="feedbackDialog"/);
  const dialog = plugg.slice(plugg.indexOf('<dialog id="feedbackDialog"'), plugg.indexOf('</dialog>'));
  assert.match(dialog, /Tecknet ser fel ut/);
  assert.match(dialog, /<textarea/);
  for (const t of ['Spara', 'Dela feedback', 'Stäng']) assert.match(dialog, new RegExp(`<button[^>]*>${t}</button>`), t);
  // feedback.js laddas före plugg.js och ligger i precachen.
  const fb = plugg.indexOf('src="./feedback.js"');
  assert.ok(fb > 0 && fb < plugg.indexOf('src="./plugg.js"'), 'feedback.js ska laddas före plugg.js');
  assert.ok(precache.has(path.join(APP, 'feedback.js')), 'feedback.js ska vara precachad');
  // Spara och Dela går via feedbackmodulen, utan server.
  assert.match(plugg, /sparaTeckenFeedback\(FB, localStorage/);
  assert.match(plugg, /FB\.delaFil\(/);
  assert.match(plugg, /Tack, sparat/);
  assert.doesNotMatch(dialog, /action="http/);
});
