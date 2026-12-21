'use strict';
// H8: Vad säger tecknaren? går att välja och spela i spelet (app/index.html).
// Playwright-delen följer test/h3-spel.test.js och hoppar över med ett tydligt skäl där
// webbläsaren saknas (CI). Spelet lägger rundans val i window.__vadsager.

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
const VadSager = require('../app/vadsager.js');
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
  if (!pw) { skal = 'Playwright saknas, H8-spelet testas lokalt'; return; }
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

/** Väljer Vad säger tecknaren? och startar spelet. Med utanMeningar svarar meningar.json 404. */
async function startaVadSager({ utanMeningar = false } = {}) {
  const sida = await nySida();
  if (utanMeningar) await sida.route('**/data/meningar.json', (r) => r.fulfill({ status: 404, body: '' }));
  await sida.goto(bas + '/app/index.html');
  await sida.click('#lage-spel');
  await sida.waitForSelector('#starta');
  await sida.waitForTimeout(300);
  await sida.selectOption('#sort', 'vadsager');
  await sida.click('#starta');
  if (await sida.isVisible('#redo').catch(() => false)) await sida.click('#redo');
  await sida.waitForSelector('#spelvy:not([hidden])', { timeout: 5000 });
  return sida;
}

const lasRunda = (sida) => sida.evaluate(() => ({
  vs: window.__vadsager,
  fraga: { tecken: window.__spel.fraga.tecken, alternativ: window.__spel.fraga.alternativ.slice() },
  knappar: [...document.querySelectorAll('#svar button')].map((b) => ({ text: b.textContent.trim(), id: b.dataset.id })),
  sortText: document.getElementById('poang-sort').textContent,
  poang: window.__spel.spelare[window.__spel.fraga.spelare].poang,
}));

test('H8: sortvalet har Vad säger tecknaren? och spelet använder RUNDSORTER.vadsager och motor/mening.js', () => {
  assert.match(HTML, /<option value="vadsager">Vad säger tecknaren\?<\/option>/);
  assert.match(HTML, /RUNDSORTER\.vadsager/);
  assert.match(HTML, /<script src="\.\/vadsager\.js"><\/script>\s*<script src="\.\/sorter\.js">/);
  assert.match(HTML, /<script src="\.\.\/motor\/mening\.js"><\/script>/);
  assert.match(HTML, /Mening\.tidslinje\(/);
  assert.match(HTML, /fetch\('\.\.\/data\/meningar\.json'\)/);
  // SORTER är oförändrad; vadsager ligger bredvid udda i RUNDSORTER.
  assert.deepStrictEqual(Object.keys(Sorter.SORTER), ['vanlig', 'spegeln', 'snabbare']);
  assert.deepStrictEqual(Object.keys(Sorter.RUNDSORTER), ['udda', 'vadsager', 'pussla', 'fragaellerinte', 'svaraitecken', 'bokstavera', 'hurmanga', 'baramunnen']);
  const s = Sorter.RUNDSORTER.vadsager;
  assert.strictEqual(s.id, 'vadsager');
  assert.strictEqual(s.namn, 'Vad säger tecknaren?');
  assert.match(s.beskrivning, /fyra/);
  assert.strictEqual(s.valj, Sorter.vadSagerTecknaren);
});

test('H8: valj ger en mening och fyra översättningar som rättas med VadSager', () => {
  const v = Sorter.RUNDSORTER.vadsager.valj(MENINGAR, VadSager.slumpFranFro(7));
  assert.ok(v, 'data/meningar.json räcker för en runda');
  assert.strictEqual(v.alternativ.length, 4);
  assert.strictEqual(new Set(v.alternativ).size, 4);
  assert.strictEqual(v.alternativ[v.ratt], v.mening.svenska);
  assert.strictEqual(VadSager.ratta(v, v.ratt), true);
  assert.strictEqual(VadSager.ratta(v, (v.ratt + 1) % 4), false);
  // Samma frö ger samma val.
  assert.deepStrictEqual(Sorter.vadSagerTecknaren(MENINGAR, VadSager.slumpFranFro(7)), v);
  // Meningen går att spela upp som en tidslinje.
  const tl = Mening.tidslinje(v.mening);
  assert.strictEqual(tl.mening, v.mening.id);
  assert.ok(tl.total > 0);
});

test('H8: utan meningar eller med för få ger valj null', () => {
  assert.strictEqual(Sorter.vadSagerTecknaren(null, Math.random), null);
  assert.strictEqual(Sorter.vadSagerTecknaren({ meningar: [] }, Math.random), null);
  assert.strictEqual(Sorter.vadSagerTecknaren(MENINGAR.meningar.slice(0, 2), Math.random), null);
});

test('H8: app/vadsager.js, motor/mening.js och data/meningar.json finns i FILER i app/sw.js', () => {
  const { FILER } = require('../app/sw.js');
  assert.ok(FILER.includes('./vadsager.js'), 'vadsager.js saknas i FILER');
  assert.ok(FILER.includes('../motor/mening.js'), 'mening.js saknas i FILER');
  assert.ok(FILER.includes('../data/meningar.json'), 'meningar.json saknas i FILER');
});

test('H8: en meningsrunda registreras inte i statistiken', () => {
  const S = require('../app/spel.js');
  const lagrat = [];
  const tidigare = globalThis.Statistik;
  globalThis.Statistik = { registrera: (l, id, ratt) => lagrat.push([id, ratt]) };
  try {
    const recept = JSON.parse(fs.readFileSync(path.join(ROT, 'data', 'tecken.json'), 'utf8'));
    const spel = S.nyttSpel({ recept, slump: Math.random, rundor: 2, spelare: ['A'] });
    const f = S.nastaFraga(spel) || spel.fraga;
    f.alternativ = ['vadsager-0', 'vadsager-1', 'vadsager-2', 'vadsager-3'];
    f.tecken = 'vadsager-2';
    f.vadsager = { mening: 'x', svenska: ['a', 'b', 'c', 'd'], ratt: 2 };
    const res = S.svara(spel, 'vadsager-2');
    assert.strictEqual(res.ratt, true);
    assert.deepStrictEqual(lagrat, []);
  } finally {
    if (tidigare === undefined) delete globalThis.Statistik; else globalThis.Statistik = tidigare;
  }
});

test('H8: Vad säger tecknaren? går att välja och dess beskrivning visas', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await nySida();
  await sida.goto(bas + '/app/index.html');
  await sida.click('#lage-spel');
  await sida.waitForSelector('#starta');
  await sida.selectOption('#sort', 'vadsager');
  assert.strictEqual(await sida.inputValue('#sort'), 'vadsager');
  assert.match(await sida.textContent('#sort-text'), /Välj rätt översättning/);
  assert.deepStrictEqual(sida.konsolfel, []);
  await sida.context().close();
});

test('H8: en runda spelar meningen, visar fyra översättningar och rätt val ger poäng', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await startaVadSager();
  const r = await lasRunda(sida);
  assert.ok(r.vs, 'rundan är en meningsrunda');
  assert.strictEqual(r.vs.svenska.length, 4);
  assert.deepStrictEqual(r.knappar.map((k) => k.text), r.vs.svenska);
  assert.strictEqual(r.fraga.tecken, r.fraga.alternativ[r.vs.ratt]);
  const mening = MENINGAR.meningar.find((m) => m.id === r.vs.mening);
  assert.strictEqual(r.vs.svenska[r.vs.ratt], mening.svenska);
  assert.match(r.sortText, /Vad säger tecknaren\?/);
  // Med WebGL spelas hela meningens tidslinje.
  const ritar = await sida.evaluate(() => !!window.__visning);
  if (ritar) {
    const v = await sida.evaluate(() => window.__visning.mening);
    assert.strictEqual(v.id, r.vs.mening);
    assert.ok(Math.abs(v.total - Mening.tidslinje(mening).total) < 1e-6);
  }
  await sida.click(`#svar button:nth-child(${r.vs.ratt + 1})`);
  const efter = await lasRunda(sida);
  assert.strictEqual(efter.poang, r.poang + 2);
  assert.match(await sida.textContent('#aterkoppling'), /Rätt! \+2 p/);
  assert.deepStrictEqual(sida.konsolfel, []);
  await sida.context().close();
});

test('H8: fel översättning ger ingen poäng och visar vad tecknaren sa', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await startaVadSager();
  const r = await lasRunda(sida);
  const fel = (r.vs.ratt + 1) % 4;
  await sida.click(`#svar button:nth-child(${fel + 1})`);
  const efter = await lasRunda(sida);
  assert.strictEqual(efter.poang, r.poang);
  const besked = await sida.textContent('#aterkoppling');
  assert.ok(besked.includes(`Fel, tecknaren sa «${r.vs.svenska[r.vs.ratt]}»`), besked);
  assert.deepStrictEqual(sida.konsolfel, []);
  await sida.context().close();
});

test('H8: utan meningar blir rundan vanlig', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await startaVadSager({ utanMeningar: true });
  const r = await lasRunda(sida);
  assert.strictEqual(r.vs, null);
  assert.strictEqual(r.sortText, '');
  assert.ok(r.fraga.alternativ.includes(r.fraga.tecken));
  await sida.click(`#svar button[data-id="${r.fraga.tecken}"]`);
  const efter = await lasRunda(sida);
  assert.strictEqual(efter.poang, r.poang + 2);
  assert.deepStrictEqual(sida.konsolfel, []);
  await sida.context().close();
});
