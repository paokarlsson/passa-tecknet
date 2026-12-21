'use strict';
// H10: Pussla meningen går att välja och spela i spelet (app/index.html).
// Playwright-delen följer test/h8-spel.test.js och hoppar över med ett tydligt skäl där
// webbläsaren saknas (CI). Spelet lägger rundans pussel i window.__pussla.

const { test, before, after } = require('node:test');
const assert = require('node:assert');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { execSync } = require('node:child_process');
const { createRequire } = require('node:module');

const ROT = path.join(__dirname, '..');
const HTML = fs.readFileSync(path.join(ROT, 'app', 'index.html'), 'utf8');
const Sorter = require('../app/sorter.js');
const Pussla = require('../app/pussla.js');
const MENINGAR = JSON.parse(fs.readFileSync(path.join(ROT, 'data', 'meningar.json'), 'utf8'));

function slumpFran(fro) {
  let a = fro >>> 0;
  return () => { a = (Math.imul(a, 1664525) + 1013904223) >>> 0; return a / 4294967296; };
}

function hamtaPlaywright() {
  try { return require('playwright'); } catch { /* prova global */ }
  try {
    const glob = execSync('npm root -g', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    return createRequire(path.join(glob, 'noop.js'))('playwright');
  } catch { return null; }
}

const TYPER = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.csv': 'text/csv; charset=utf-8',
};

let server; let webblasare; let bas; let skal = null;

before(async () => {
  const pw = hamtaPlaywright();
  if (!pw) { skal = 'Playwright saknas, H10-spelet testas lokalt'; return; }
  try {
    webblasare = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  } catch (e) { skal = 'Playwright saknas (chromium startar inte: ' + String(e.message).split('\n')[0] + ')'; return; }
  server = http.createServer((req, res) => {
    const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const fil = path.normalize(path.join(ROT, url));
    if (!fil.startsWith(ROT)) { res.writeHead(403); res.end(); return; }
    fs.readFile(fil, (fel, data) => {
      if (fel) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { 'content-type': TYPER[path.extname(fil)] || 'application/octet-stream' });
      res.end(data);
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  bas = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (webblasare) await webblasare.close();
  if (server) await new Promise((r) => server.close(r));
});

async function nySida() {
  const ctx = await webblasare.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const sida = await ctx.newPage();
  sida.konsolfel = [];
  sida.on('pageerror', (e) => sida.konsolfel.push(String(e)));
  return sida;
}

async function startaPussla({ utanMeningar = false } = {}) {
  const sida = await nySida();
  if (utanMeningar) await sida.route('**/data/meningar.json', (r) => r.fulfill({ status: 404, body: '' }));
  await sida.goto(bas + '/app/index.html');
  await sida.click('#lage-spel');
  await sida.waitForSelector('#starta');
  await sida.waitForTimeout(300);
  await sida.selectOption('#sort', 'pussla');
  await sida.click('#starta');
  if (await sida.isVisible('#redo').catch(() => false)) await sida.click('#redo');
  await sida.waitForSelector('#spelvy:not([hidden])', { timeout: 5000 });
  return sida;
}

const lasRunda = (sida) => sida.evaluate(() => ({
  p: window.__pussla,
  fraga: { tecken: window.__spel.fraga.tecken, alternativ: window.__spel.fraga.alternativ.slice() },
  sortText: document.getElementById('poang-sort').textContent,
  poang: window.__spel.spelare[window.__spel.fraga.spelare].poang,
}));

/** Index i blandad för rätt ordning (lika tecken tas i tur och ordning). */
function rattIndex(p) {
  const m = MENINGAR.meningar.find((x) => x.id === p.mening);
  const tagna = new Set();
  return m.tecken.map((x) => {
    const i = p.blandad.findIndex((y, j) => !tagna.has(j) && JSON.stringify(y) === JSON.stringify(x));
    tagna.add(i);
    return i;
  });
}

test('H10: sortvalet har Pussla meningen och spelet använder RUNDSORTER.pussla och app/pussla.js', () => {
  assert.match(HTML, /<option value="pussla">Pussla meningen<\/option>/);
  assert.match(HTML, /RUNDSORTER\.pussla/);
  assert.match(HTML, /<script src="\.\/pussla\.js"><\/script>[\s\S]*<script src="\.\/sorter\.js">/);
  assert.match(HTML, /Pussla\.kontrollera\(/);
  assert.deepStrictEqual(Object.keys(Sorter.SORTER), ['vanlig', 'spegeln', 'snabbare']);
  assert.deepStrictEqual(Object.keys(Sorter.RUNDSORTER), ['udda', 'vadsager', 'pussla', 'fragaellerinte', 'svaraitecken', 'bokstavera', 'hurmanga', 'baramunnen']);
  const s = Sorter.RUNDSORTER.pussla;
  assert.strictEqual(s.id, 'pussla');
  assert.strictEqual(s.namn, 'Pussla meningen');
  assert.match(s.beskrivning, /rätt ordning/);
  assert.strictEqual(s.valj, Sorter.pusslaMeningen);
});

test('H10: knapparna är riktiga button-element, så att de går att använda med tangentbord', () => {
  assert.match(HTML, /function visaPussel[\s\S]*createElement\('button'\)[\s\S]*b\.type = 'button'/);
  assert.match(HTML, /pussel-kolla/);
  assert.match(HTML, /pussel-angra/);
  assert.match(HTML, /'aria-live', 'polite'/);
});

test('H10: valj ger en mening och dess tecken blandade, och rätt ordning rättas som rätt', () => {
  const v = Sorter.RUNDSORTER.pussla.valj(MENINGAR, slumpFran(7));
  assert.ok(v, 'data/meningar.json räcker för en runda');
  assert.ok(MENINGAR.meningar.includes(v.mening));
  assert.strictEqual(v.blandad.length, v.mening.tecken.length);
  assert.deepStrictEqual([...v.blandad].map((x) => JSON.stringify(x)).sort(),
    v.mening.tecken.map((x) => JSON.stringify(x)).sort());
  assert.notDeepStrictEqual(v.blandad, v.mening.tecken);
  assert.strictEqual(Pussla.kontrollera(v.mening, v.blandad).ratt, false);
  assert.strictEqual(Pussla.kontrollera(v.mening, v.mening.tecken).ratt, true);
  assert.deepStrictEqual(Sorter.pusslaMeningen(MENINGAR, slumpFran(7)), v);
  // Fungerar även med en lista.
  assert.ok(Sorter.pusslaMeningen(MENINGAR.meningar, slumpFran(3)));
});

test('H10: utan meningar eller med bara entecknade meningar ger valj null', () => {
  assert.strictEqual(Sorter.pusslaMeningen(null, Math.random), null);
  assert.strictEqual(Sorter.pusslaMeningen({ meningar: [] }, Math.random), null);
  assert.strictEqual(Sorter.pusslaMeningen([{ id: 'a', tecken: ['jag'] }, { id: 'b', tecken: ['du', 'du'] }], Math.random), null);
});

test('H10: teckenId tar id ur teckenobjekt', () => {
  assert.strictEqual(Sorter.teckenId('jag'), 'jag');
  assert.strictEqual(Sorter.teckenId({ id: 'ge', plats: 'du' }), 'ge');
});

test('H10: app/pussla.js finns i FILER i app/sw.js', () => {
  const { FILER } = require('../app/sw.js');
  assert.ok(FILER.includes('./pussla.js'), 'pussla.js saknas i FILER');
});

test('H10: en pusselrunda rättas med S.svara och registreras inte i statistiken', () => {
  const S = require('../app/spel.js');
  const lagrat = [];
  const tidigare = globalThis.Statistik;
  globalThis.Statistik = { registrera: (l, id, ratt) => lagrat.push([id, ratt]) };
  try {
    const recept = JSON.parse(fs.readFileSync(path.join(ROT, 'data', 'tecken.json'), 'utf8'));
    const spel = S.nyttSpel({ recept, slump: Math.random, rundor: 2, spelare: ['A'] });
    const f = S.nastaFraga(spel) || spel.fraga;
    f.alternativ = ['pussla-ratt'];
    f.tecken = 'pussla-ratt';
    f.pussla = { mening: 'x', blandad: ['b', 'a'] };
    const res = S.svara(spel, 'pussla-fel');
    assert.strictEqual(res.ratt, false);
    assert.strictEqual(res.poang, 0);
    assert.deepStrictEqual(lagrat, []);
  } finally {
    if (tidigare === undefined) delete globalThis.Statistik; else globalThis.Statistik = tidigare;
  }
});

test('H10: Pussla meningen går att välja och dess beskrivning visas', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await nySida();
  await sida.goto(bas + '/app/index.html');
  await sida.click('#lage-spel');
  await sida.waitForSelector('#starta');
  await sida.selectOption('#sort', 'pussla');
  assert.strictEqual(await sida.inputValue('#sort'), 'pussla');
  assert.match(await sida.textContent('#sort-text'), /rätt ordning/);
  assert.deepStrictEqual(sida.konsolfel, []);
  await sida.context().close();
});

test('H10: rätt ordning med tangentbordet ger poäng', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await startaPussla();
  const r = await lasRunda(sida);
  assert.ok(r.p, 'rundan är en pusselrunda');
  assert.match(r.sortText, /Pussla meningen/);
  assert.ok(await sida.isDisabled('#pussel-kolla'));
  for (const i of rattIndex(r.p)) {
    await sida.focus(`#pussel-bitar button[data-pussla="${i}"]`);
    await sida.keyboard.press('Enter');
  }
  assert.deepStrictEqual((await lasRunda(sida)).p.ordning, rattIndex(r.p));
  await sida.focus('#pussel-kolla');
  await sida.keyboard.press('Enter');
  const efter = await lasRunda(sida);
  assert.strictEqual(efter.poang, r.poang + 2);
  assert.match(await sida.textContent('#aterkoppling'), /Rätt ordning! \+2 p/);
  assert.deepStrictEqual(sida.konsolfel, []);
  await sida.context().close();
});

test('H10: fel ordning ger ingen poäng och visar rätt ordning; Ångra tar bort sista', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await startaPussla();
  const r = await lasRunda(sida);
  await sida.click('#pussel-bitar button[data-pussla="0"]');
  await sida.click('#pussel-angra');
  assert.deepStrictEqual((await lasRunda(sida)).p.ordning, []);
  // Den blandade ordningen är aldrig facit.
  for (let i = 0; i < r.p.blandad.length; i++) await sida.click(`#pussel-bitar button[data-pussla="${i}"]`);
  await sida.click('#pussel-kolla');
  const efter = await lasRunda(sida);
  assert.strictEqual(efter.poang, r.poang);
  assert.match(await sida.textContent('#aterkoppling'), /Fel ordning, rätt är «/);
  assert.deepStrictEqual(sida.konsolfel, []);
  await sida.context().close();
});

test('H10: utan meningar blir rundan vanlig', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await startaPussla({ utanMeningar: true });
  const r = await lasRunda(sida);
  assert.strictEqual(r.p, null);
  assert.strictEqual(r.sortText, '');
  assert.ok(r.fraga.alternativ.includes(r.fraga.tecken));
  assert.deepStrictEqual(sida.konsolfel, []);
  await sida.context().close();
});
