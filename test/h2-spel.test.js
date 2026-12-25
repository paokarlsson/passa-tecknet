'use strict';
// H2: Bara munnen går att välja och spela i spelet (app/index.html, app/sorter.js, app/sw.js).
// Playwright-delen följer test/b11-spel.test.js och hoppar över med ett tydligt skäl där
// webbläsaren saknas (CI). Spelet lägger rundans val i window.__baramunnen.

const { test, before, after } = require('node:test');
const assert = require('node:assert');
const { valjSort, valdSort } = require('./hjalp/sort.js');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { execSync } = require('node:child_process');
const { createRequire } = require('node:module');

const ROT = path.join(__dirname, '..');
const Sorter = require('../app/sorter.js');
const BaraMunnen = require('../app/baramunnen.js');
const RECEPT = require('../data/tecken.json');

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
  if (!pw) { skal = 'Playwright saknas, H2-spelet testas lokalt'; return; }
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

/** L10: sorten kräver granskade munnar. Som standard är alla godkända i testerna. */
const GRANSKNING = { version: 1, tecken: Object.fromEntries(Object.keys(RECEPT).map((id) => [id,
  { status: 'godkant', av: 'test', datum: '2026-01-01', kommentar: '', mun: { ok: true, av: 'test', datum: '2026-01-01', kommentar: '' } }])) };

async function nySida({ granskad = true } = {}) {
  const ctx = await webblasare.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const sida = await ctx.newPage();
  sida.konsolfel = [];
  sida.on('pageerror', (e) => sida.konsolfel.push(String(e)));
  sida.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) sida.konsolfel.push(m.text()); });
  if (granskad) await sida.route('**/data/granskning.json', (r) => r.fulfill({ json: GRANSKNING }));
  return sida;
}

async function startaBaraMunnen() {
  const sida = await nySida();
  await sida.goto(bas + '/app/index.html');
  await sida.click('#lage-spel');
  await sida.waitForSelector('#starta');
  await sida.waitForTimeout(300);
  await valjSort(sida, 'baramunnen');
  await sida.click('#starta');
  if (await sida.isVisible('#redo').catch(() => false)) await sida.click('#redo');
  await sida.waitForSelector('#spelvy:not([hidden])', { timeout: 5000 });
  return sida;
}

const lasRunda = (sida) => sida.evaluate(() => ({
  m: window.__baramunnen,
  fraga: { tecken: window.__spel.fraga.tecken, alternativ: window.__spel.fraga.alternativ.slice() },
  knappar: [...document.querySelectorAll('#svar button')].map((b) => ({ text: b.textContent.trim(), id: b.dataset.id })),
  sortText: document.getElementById('poang-sort').textContent,
  ratt: window.__spel.spelare[window.__spel.fraga.spelare].ratt,
}));

// ---- Utan webbläsare ----

test('H2: Sorter.RUNDSORTER har baramunnen och en runda ger fyra ordalternativ där facit har mun', () => {
  assert.ok(Object.keys(Sorter.RUNDSORTER).includes('baramunnen'));
  assert.strictEqual(Sorter.RUNDSORTER.baramunnen.id, 'baramunnen');
  assert.strictEqual(Sorter.RUNDSORTER.baramunnen.valj, Sorter.baraMunnen);
  assert.strictEqual(Sorter.baraMunnenGarAttSpela(RECEPT), BaraMunnen.garAttSpela(RECEPT));
  assert.ok(BaraMunnen.garAttSpela(RECEPT), 'data/tecken.json ska gå att spela');
  let s = 7;
  const slump = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
  for (let i = 0; i < 20; i++) {
    const r = Sorter.RUNDSORTER.baramunnen.valj(RECEPT, slump);
    assert.ok(r, 'rundan ska gå att göra');
    assert.strictEqual(r.alternativ.length, 4);
    assert.strictEqual(new Set(r.alternativ.map((x) => x.id)).size, 4);
    assert.ok(r.alternativ.some((x) => x.id === r.facit.id));
    assert.ok(RECEPT[r.facit.id].mun && Object.keys(RECEPT[r.facit.id].mun).length > 0, 'facit har mun');
    for (const x of r.alternativ) assert.strictEqual(typeof x.ord, 'string');
  }
});

test('H2: sorten ger null när den inte går att spela (för få tecken med mun)', () => {
  const utanMun = { a: { ord: 'a' }, b: { ord: 'b' }, c: { ord: 'c' }, d: { ord: 'd' } };
  assert.strictEqual(Sorter.baraMunnenGarAttSpela(utanMun), false);
  assert.strictEqual(Sorter.RUNDSORTER.baramunnen.valj(utanMun, Math.random), null);
  assert.strictEqual(Sorter.baraMunnen(null), null);
});

// ---- I webbläsaren ----

test('H2: Bara munnen går att välja och dess beskrivning visas', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await nySida();
  await sida.goto(bas + '/app/index.html');
  await sida.click('#lage-spel');
  await sida.waitForSelector('#starta');
  assert.strictEqual(await sida.isDisabled('#sort-baramunnen'), false);
  await valjSort(sida, 'baramunnen');
  assert.strictEqual(await valdSort(sida), 'baramunnen');
  assert.match(await sida.textContent('#sort-text'), /munnen/i);
  assert.deepStrictEqual(sida.konsolfel, []);
  await sida.context().close();
});

test('H2: valet är avstängt när för få tecken har mun', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await nySida();
  await sida.route('**/data/tecken.json', async (r) => {
    const svar = await r.fetch();
    const data = JSON.parse(await svar.text());
    for (const id of Object.keys(data)) delete data[id].mun;
    await r.fulfill({ response: svar, body: JSON.stringify(data) });
  });
  await sida.goto(bas + '/app/index.html');
  await sida.click('#lage-spel');
  await sida.waitForSelector('#starta');
  assert.strictEqual(await sida.isDisabled('#sort-baramunnen'), true);
  assert.strictEqual(await sida.isHidden('#sort-baramunnen'), true);
  await sida.context().close();
});

test('L10: valet är dolt med dagens granskningsdata så länge färre än fyra munnar är godkända', async (t) => {
  if (skal) return t.skip(skal);
  const data = require('../data/granskning.json');
  const gar = BaraMunnen.garAttSpela(BaraMunnen.godkanda(RECEPT, data));
  const sida = await nySida({ granskad: false });
  await sida.goto(bas + '/app/index.html');
  await sida.click('#lage-spel');
  await sida.waitForSelector('#starta');
  assert.strictEqual(await sida.isDisabled('#sort-baramunnen'), !gar);
  assert.strictEqual(await sida.evaluate(() => document.getElementById('sort-baramunnen').hidden), !gar);
  assert.deepStrictEqual(sida.konsolfel, []);
  await sida.context().close();
});

test('H2: ett kort ritas som närbild utan händer och svaret rättas', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await startaBaraMunnen();
  const r = await lasRunda(sida);
  assert.ok(r.m, 'rundan är en Bara munnen-runda');
  assert.strictEqual(r.knappar.length, 4);
  assert.strictEqual(r.fraga.tecken, r.m.facit);
  assert.match(r.sortText, /Bara munnen/);
  const ord = await sida.evaluate((id) => document.querySelector(`#svar button[data-id="${id}"]`).textContent.trim(), r.m.facit);
  assert.strictEqual(ord, r.m.ord);
  const ritar = await sida.evaluate(() => !!window.__visning);
  if (ritar) {
    await sida.waitForFunction(() => window.__visning && window.__visning.baraMunnen);
    const v = await sida.evaluate(() => window.__visning.baraMunnen);
    assert.strictEqual(v.facit, r.m.facit);
    assert.strictEqual(v.ritad, true);
  }
  await sida.click(`#svar button[data-id="${r.m.facit}"]`);
  const efter = await lasRunda(sida);
  assert.strictEqual(efter.ratt, r.ratt + 1);
  assert.match(await sida.textContent('#smallText'), new RegExp(`Rätt! Munnen sa «${r.m.ord}»`));
  assert.ok(await sida.isVisible('#passa'), 'S1: rätt svar skickar mobilen vidare');
  assert.deepStrictEqual(sida.konsolfel, []);
  await sida.context().close();
});

test('H2: fel ord räknas inte som rätt och meddelar ordet', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await startaBaraMunnen();
  const r = await lasRunda(sida);
  const fel = r.knappar.find((k) => k.id !== r.m.facit);
  await sida.click(`#svar button[data-id="${fel.id}"]`);
  const efter = await lasRunda(sida);
  assert.strictEqual(efter.ratt, r.ratt);
  assert.match(await sida.textContent('#aterkoppling'), new RegExp(`Fel, munnen sa «${r.m.ord}»`));
  assert.deepStrictEqual(sida.konsolfel, []);
  await sida.context().close();
});
