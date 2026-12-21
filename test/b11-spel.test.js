'use strict';
// B11: Bokstavera går att välja och spela i spelet (app/index.html).
// Playwright-delen följer test/h12-spel.test.js och hoppar över med ett tydligt skäl där
// webbläsaren saknas (CI). Spelet lägger rundans val i window.__bokstavera.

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
  if (!pw) { skal = 'Playwright saknas, B11-spelet testas lokalt'; return; }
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
  sida.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) sida.konsolfel.push(m.text()); });
  return sida;
}

/** Väljer Bokstavera och startar spelet. Med utanAlfabet svarar handalfabet.json 404. */
async function startaBokstavera({ utanAlfabet = false } = {}) {
  const sida = await nySida();
  if (utanAlfabet) await sida.route('**/data/handalfabet.json', (r) => r.fulfill({ status: 404, body: '' }));
  await sida.goto(bas + '/app/index.html');
  await sida.click('#lage-spel');
  await sida.waitForSelector('#starta');
  await sida.waitForTimeout(300);
  await sida.selectOption('#sort', 'bokstavera');
  await sida.click('#starta');
  if (await sida.isVisible('#redo').catch(() => false)) await sida.click('#redo');
  await sida.waitForSelector('#spelvy:not([hidden])', { timeout: 5000 });
  return sida;
}

const lasRunda = (sida) => sida.evaluate(() => ({
  b: window.__bokstavera,
  fraga: { tecken: window.__spel.fraga.tecken, alternativ: window.__spel.fraga.alternativ.slice() },
  knappar: [...document.querySelectorAll('#svar button')].map((b) => ({ text: b.textContent.trim(), id: b.dataset.id })),
  sortText: document.getElementById('poang-sort').textContent,
  poang: window.__spel.spelare[window.__spel.fraga.spelare].poang,
}));

test('B11: sortvalet har Bokstavera och spelet använder RUNDSORTER.bokstavera', () => {
  assert.match(HTML, /<option value="bokstavera">Bokstavera<\/option>/);
  assert.match(HTML, /RUNDSORTER\.bokstavera/);
  assert.match(HTML, /sortId === 'bokstavera'/);
  assert.match(HTML, /<script src="\.\.\/motor\/bokstavera\.js"><\/script>/);
  assert.match(HTML, /<script src="\.\/bokstavera\.js"><\/script>[\s\S]*<script src="\.\/sorter\.js">/);
  assert.match(HTML, /data\/handalfabet\.json/);
  assert.ok(Object.keys(Sorter.RUNDSORTER).includes('bokstavera'));
  assert.strictEqual(Sorter.RUNDSORTER.bokstavera.valj, Sorter.bokstavera);
});

test('B11: app/sw.js cachar de nya filerna', () => {
  const { FILER } = require('../app/sw.js');
  for (const f of ['./bokstavera.js', '../motor/bokstavera.js', '../data/handalfabet.json']) {
    assert.ok(FILER.includes(f), f + ' saknas i FILER');
  }
});

test('B11: Bokstavera går att välja och dess beskrivning visas', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await nySida();
  await sida.goto(bas + '/app/index.html');
  await sida.click('#lage-spel');
  await sida.waitForSelector('#starta');
  await sida.selectOption('#sort', 'bokstavera');
  assert.strictEqual(await sida.inputValue('#sort'), 'bokstavera');
  assert.match(await sida.textContent('#sort-text'), /handalfabetet/);
  assert.deepStrictEqual(sida.konsolfel, []);
  await sida.context().close();
});

test('B11: ett kort spelas till svar utan konsolfel', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await startaBokstavera();
  const r = await lasRunda(sida);
  assert.ok(r.b, 'rundan är en Bokstavera-runda');
  assert.strictEqual(r.knappar.length, 4);
  assert.deepStrictEqual(r.knappar.map((k) => k.text).sort(), r.b.alternativ.slice().sort());
  assert.ok(r.b.alternativ.includes(r.b.ord));
  assert.strictEqual(r.fraga.tecken, r.b.ord);
  assert.match(r.sortText, /Bokstavera/);
  const ritar = await sida.evaluate(() => !!window.__visning);
  if (ritar) {
    await sida.waitForFunction(() => window.__visning && window.__visning.bokstavera);
    const v = await sida.evaluate(() => window.__visning.bokstavera);
    assert.strictEqual(v.ord, r.b.ord);
    assert.ok(v.total > 0);
  }
  await sida.click(`#svar button[data-id="${r.b.ord}"]`);
  const efter = await lasRunda(sida);
  assert.strictEqual(efter.poang, r.poang + 2);
  assert.match(await sida.textContent('#aterkoppling'), new RegExp(`Rätt!.*${r.b.ord}.*\\+2 p`));
  assert.ok(!(await sida.isHidden('#nasta')));
  assert.deepStrictEqual(sida.konsolfel, []);
  await sida.context().close();
});

test('B11: fel ord ger ingen poäng och meddelar ordet', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await startaBokstavera();
  const r = await lasRunda(sida);
  const fel = r.knappar.find((k) => k.id !== r.b.ord);
  await sida.click(`#svar button[data-id="${fel.id}"]`);
  const efter = await lasRunda(sida);
  assert.strictEqual(efter.poang, r.poang);
  assert.match(await sida.textContent('#aterkoppling'), new RegExp(`Fel, det stavades «${r.b.ord}»`));
  assert.deepStrictEqual(sida.konsolfel, []);
  await sida.context().close();
});

test('B11: utan handalfabetet blir rundan vanlig', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await startaBokstavera({ utanAlfabet: true });
  const r = await lasRunda(sida);
  assert.strictEqual(r.b, null);
  assert.strictEqual(r.sortText, '');
  assert.ok(r.fraga.alternativ.includes(r.fraga.tecken));
  assert.deepStrictEqual(sida.konsolfel, []);
  await sida.context().close();
});
