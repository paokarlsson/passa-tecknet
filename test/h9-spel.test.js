'use strict';
// H9: Fråga eller inte? går att välja och spela i spelet (app/index.html).
// Playwright-delen följer test/h8-spel.test.js och hoppar över med ett tydligt skäl där
// webbläsaren saknas (CI). Spelet lägger rundans val i window.__fragaellerinte.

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
const FragaEllerInte = require('../app/fragaellerinte.js');
const Mening = require('../motor/mening.js');
const MENINGAR = JSON.parse(fs.readFileSync(path.join(ROT, 'data', 'meningar.json'), 'utf8'));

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
  if (!pw) { skal = 'Playwright saknas, H9-spelet testas lokalt'; return; }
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

/** Slump med fast följd värden (upprepas). */
function foljd(...v) { let i = 0; return () => v[i++ % v.length]; }

async function nySida() {
  const ctx = await webblasare.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const sida = await ctx.newPage();
  sida.konsolfel = [];
  sida.on('pageerror', (e) => sida.konsolfel.push(String(e)));
  return sida;
}

/** Väljer Fråga eller inte? och startar spelet. Med utanMeningar svarar meningar.json 404. */
async function startaFraga({ utanMeningar = false } = {}) {
  const sida = await nySida();
  if (utanMeningar) await sida.route('**/data/meningar.json', (r) => r.fulfill({ status: 404, body: '' }));
  await sida.goto(bas + '/app/index.html');
  await sida.click('#lage-spel');
  await sida.waitForSelector('#starta');
  await sida.waitForTimeout(300);
  await sida.selectOption('#sort', 'fragaellerinte');
  await sida.click('#starta');
  if (await sida.isVisible('#redo').catch(() => false)) await sida.click('#redo');
  await sida.waitForSelector('#spelvy:not([hidden])', { timeout: 5000 });
  return sida;
}

const lasRunda = (sida) => sida.evaluate(() => ({
  fe: window.__fragaellerinte,
  fraga: { tecken: window.__spel.fraga.tecken, alternativ: window.__spel.fraga.alternativ.slice() },
  knappar: [...document.querySelectorAll('#svar button')].map((b) => ({ text: b.textContent.trim(), id: b.dataset.id })),
  sortText: document.getElementById('poang-sort').textContent,
  poang: window.__spel.spelare[window.__spel.fraga.spelare].poang,
}));

test('H9: sorten är registrerad i app/sorter.js och går att välja i app/index.html', () => {
  assert.match(HTML, /<option value="fragaellerinte">Fråga eller inte\?<\/option>/);
  assert.match(HTML, /RUNDSORTER\.fragaellerinte/);
  assert.match(HTML, /<script src="\.\/fragaellerinte\.js"><\/script>[\s\S]*<script src="\.\/sorter\.js">/);
  assert.deepStrictEqual(Object.keys(Sorter.SORTER), ['vanlig', 'spegeln', 'snabbare']);
  assert.ok(Object.keys(Sorter.RUNDSORTER).includes('fragaellerinte'));
  const s = Sorter.RUNDSORTER.fragaellerinte;
  assert.strictEqual(s.id, 'fragaellerinte');
  assert.strictEqual(s.namn, 'Fråga eller inte?');
  assert.match(s.beskrivning, /fråga/);
  assert.strictEqual(s.valj, Sorter.fragaEllerInte);
});

test('H9: app/sw.js precachar app/fragaellerinte.js', () => {
  const { FILER } = require('../app/sw.js');
  assert.ok(FILER.includes('./fragaellerinte.js'), 'fragaellerinte.js saknas i FILER');
  assert.ok(FILER.includes('../data/meningar.json'));
});

test('H9: valj tar en frågemening ur data/meningar.json och tecknar den med eller utan frågeansikte', () => {
  const fragor = MENINGAR.meningar.filter((m) => (m.ansikte || []).some((s) => s.lage === FragaEllerInte.FRAGELAGE));
  assert.ok(fragor.length > 0, 'data/meningar.json har ja/nej-frågor');
  // Första värdet väljer meningen, andra lottar fråga (< 0.5) eller inte.
  const ja = Sorter.fragaEllerInte(MENINGAR, foljd(0, 0.1));
  const nej = Sorter.fragaEllerInte(MENINGAR, foljd(0, 0.9));
  assert.strictEqual(ja.original, fragor[0].id);
  assert.strictEqual(nej.original, fragor[0].id);
  assert.strictEqual(ja.fraga, true);
  assert.strictEqual(nej.fraga, false);
  assert.notStrictEqual(ja.mening.id, nej.mening.id, 'varianterna har egna id');
  assert.deepStrictEqual(ja.mening.tecken, fragor[0].tecken);
  assert.deepStrictEqual(ja.mening.ansikte, fragor[0].ansikte);
  assert.ok(nej.mening.ansikte.every((s) => s.lage === FragaEllerInte.NEUTRALLAGE));
  assert.strictEqual(nej.mening.huvud, undefined);
  // Originalet ändras inte.
  assert.ok(fragor[0].ansikte.some((s) => s.lage === FragaEllerInte.FRAGELAGE));
  // Rättningen följer FragaEllerInte.ratta.
  assert.strictEqual(FragaEllerInte.ratta(ja, 'ja'), true);
  assert.strictEqual(FragaEllerInte.ratta(nej, 'nej'), true);
  assert.strictEqual(FragaEllerInte.ratta(nej, 'ja'), false);
  // Båda varianterna går att spela som tidslinje.
  for (const v of [ja, nej]) {
    const tl = Mening.tidslinje(v.mening);
    assert.strictEqual(tl.mening, v.mening.id);
    assert.ok(tl.total > 0);
  }
  // Fungerar med en lista, och utan frågor ger valj null.
  assert.ok(Sorter.fragaEllerInte(MENINGAR.meningar, Math.random));
  assert.strictEqual(Sorter.fragaEllerInte(null, Math.random), null);
  assert.strictEqual(Sorter.fragaEllerInte({ meningar: [] }, Math.random), null);
  assert.strictEqual(Sorter.fragaEllerInte([{ id: 'a', tecken: ['jag'] }], Math.random), null);
});

test('H9: en Fråga eller inte?-runda rättas med S.svara och registreras inte i statistiken', () => {
  const S = require('../app/spel.js');
  const lagrat = [];
  const tidigare = globalThis.Statistik;
  globalThis.Statistik = { registrera: (l, id, ratt) => lagrat.push([id, ratt]) };
  try {
    const recept = JSON.parse(fs.readFileSync(path.join(ROT, 'data', 'tecken.json'), 'utf8'));
    const spel = S.nyttSpel({ recept, slump: Math.random, rundor: 2, spelare: ['A'] });
    const f = S.nastaFraga(spel) || spel.fraga;
    f.alternativ = ['fraga-ja', 'fraga-nej'];
    f.tecken = 'fraga-nej';
    f.fragaellerinte = { mening: { id: 'x' }, original: 'x', fraga: false };
    const res = S.svara(spel, 'fraga-nej');
    assert.strictEqual(res.ratt, true);
    assert.deepStrictEqual(lagrat, []);
  } finally {
    if (tidigare === undefined) delete globalThis.Statistik; else globalThis.Statistik = tidigare;
  }
});

test('H9: Fråga eller inte? går att välja och dess beskrivning visas', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await nySida();
  await sida.goto(bas + '/app/index.html');
  await sida.click('#lage-spel');
  await sida.waitForSelector('#starta');
  await sida.selectOption('#sort', 'fragaellerinte');
  assert.strictEqual(await sida.inputValue('#sort'), 'fragaellerinte');
  assert.match(await sida.textContent('#sort-text'), /Svara ja om det är en fråga/);
  assert.deepStrictEqual(sida.konsolfel, []);
  await sida.context().close();
});

test('H9: en runda visar en mening, ja/nej-knappar och rätt svar ger poäng', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await startaFraga();
  const r = await lasRunda(sida);
  assert.ok(r.fe, 'rundan är en Fråga eller inte?-runda');
  const original = MENINGAR.meningar.find((m) => m.id === r.fe.original);
  assert.ok(original, 'meningen kommer ur data/meningar.json');
  assert.deepStrictEqual(r.knappar.map((k) => k.id), ['fraga-ja', 'fraga-nej']);
  assert.deepStrictEqual(r.knappar.map((k) => k.text), ['Ja, en fråga', 'Nej, inte en fråga']);
  assert.strictEqual(r.fraga.tecken, r.fe.fraga ? 'fraga-ja' : 'fraga-nej');
  assert.match(r.sortText, /Fråga eller inte\?/);
  const lage = r.fe.fraga ? FragaEllerInte.FRAGELAGE : FragaEllerInte.NEUTRALLAGE;
  assert.ok(r.fe.ansikte.every((s) => s.lage === lage));
  // Med WebGL spelas meningens tidslinje.
  const ritar = await sida.evaluate(() => !!(window.__visning && window.__visning.mening));
  if (ritar) {
    const v = await sida.evaluate(() => window.__visning.mening);
    assert.strictEqual(v.id, r.fe.mening);
  }
  await sida.click(`#svar button[data-id="${r.fraga.tecken}"]`);
  const efter = await lasRunda(sida);
  assert.strictEqual(efter.poang, r.poang + 2);
  const besked = await sida.textContent('#aterkoppling');
  assert.match(besked, /Rätt!/);
  assert.match(besked, /\+2 p/);
  assert.ok(besked.includes(original.svenska), besked);
  assert.deepStrictEqual(sida.konsolfel, []);
  await sida.context().close();
});

test('H9: fel svar ger ingen poäng och säger om det var en fråga', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await startaFraga();
  const r = await lasRunda(sida);
  const fel = r.fraga.tecken === 'fraga-ja' ? 'fraga-nej' : 'fraga-ja';
  await sida.click(`#svar button[data-id="${fel}"]`);
  const efter = await lasRunda(sida);
  assert.strictEqual(efter.poang, r.poang);
  const besked = await sida.textContent('#aterkoppling');
  assert.match(besked, r.fe.fraga ? /Fel\. Det var en fråga/ : /Fel\. Det var ingen fråga/);
  assert.deepStrictEqual(sida.konsolfel, []);
  await sida.context().close();
});

test('H9: utan meningar blir rundan vanlig', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await startaFraga({ utanMeningar: true });
  const r = await lasRunda(sida);
  assert.strictEqual(r.fe, null);
  assert.strictEqual(r.sortText, '');
  await sida.click(`#svar button[data-id="${r.fraga.tecken}"]`);
  const efter = await lasRunda(sida);
  assert.strictEqual(efter.poang, r.poang + 2);
  assert.deepStrictEqual(sida.konsolfel, []);
  await sida.context().close();
});
