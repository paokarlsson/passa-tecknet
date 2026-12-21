'use strict';
// H12: Svara i tecken går att välja och spela i spelet (app/index.html).
// Playwright-delen följer test/h8-spel.test.js och hoppar över med ett tydligt skäl där
// webbläsaren saknas (CI). Spelet lägger rundans val i window.__svaraitecken.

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
const SvaraITecken = require('../app/svaraitecken.js');
const Mening = require('../motor/mening.js');
const MENINGAR = JSON.parse(fs.readFileSync(path.join(ROT, 'data', 'meningar.json'), 'utf8'));

function hamtaPlaywright() {
  try { return require('playwright'); } catch { /* prova global */ }
  try {
    const glob = execSync('npm root -g', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    return createRequire(path.join(glob, 'noop.js'))('playwright');
  } catch { return null; }
}

function slumpFranFro(fro) {
  let s = fro >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

const TYPER = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.csv': 'text/csv; charset=utf-8',
};

let server; let webblasare; let bas; let skal = null;

before(async () => {
  const pw = hamtaPlaywright();
  if (!pw) { skal = 'Playwright saknas, H12-spelet testas lokalt'; return; }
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

/** Väljer Svara i tecken och startar spelet. Med utanMeningar svarar meningar.json 404. */
async function startaSvara({ utanMeningar = false } = {}) {
  const sida = await nySida();
  if (utanMeningar) await sida.route('**/data/meningar.json', (r) => r.fulfill({ status: 404, body: '' }));
  await sida.goto(bas + '/app/index.html');
  await sida.click('#lage-spel');
  await sida.waitForSelector('#starta');
  await sida.waitForTimeout(300);
  await sida.selectOption('#sort', 'svaraitecken');
  await sida.click('#starta');
  if (await sida.isVisible('#redo').catch(() => false)) await sida.click('#redo');
  await sida.waitForSelector('#spelvy:not([hidden])', { timeout: 5000 });
  return sida;
}

const lasRunda = (sida) => sida.evaluate(() => ({
  sv: window.__svaraitecken,
  fraga: { tecken: window.__spel.fraga.tecken, alternativ: window.__spel.fraga.alternativ.slice() },
  knappar: [...document.querySelectorAll('#svar button')].map((b) => ({ text: b.textContent.trim(), id: b.dataset.id })),
  sortText: document.getElementById('poang-sort').textContent,
  poang: window.__spel.spelare[window.__spel.fraga.spelare].poang,
  klart: !!window.__spel.klart,
}));

test('H12: sortvalet har Svara i tecken och spelet använder RUNDSORTER.svaraitecken', () => {
  assert.match(HTML, /<option value="svaraitecken">Svara i tecken<\/option>/);
  assert.match(HTML, /RUNDSORTER\.svaraitecken/);
  assert.match(HTML, /<script src="\.\/svaraitecken\.js"><\/script>[\s\S]*<script src="\.\/sorter\.js">/);
  assert.match(HTML, /sortId === 'svaraitecken'/);
  // Utfallet meddelas i den befintliga live-regionen.
  assert.match(HTML, /<p id="aterkoppling" role="status" aria-live="polite"/);
  assert.deepStrictEqual(Object.keys(Sorter.SORTER), ['vanlig', 'spegeln', 'snabbare']);
  assert.ok(Object.keys(Sorter.RUNDSORTER).includes('svaraitecken'));
  const s = Sorter.RUNDSORTER.svaraitecken;
  assert.strictEqual(s.id, 'svaraitecken');
  assert.strictEqual(s.namn, 'Svara i tecken');
  assert.match(s.beskrivning, /ja\/nej-fråga/);
  assert.match(s.beskrivning, /dömer/);
  assert.strictEqual(s.valj, Sorter.svaraITecken);
});

test('H12: valj ger en ja/nej-fråga ur meningarna som går att spela upp', () => {
  const fragor = SvaraITecken.fragor(MENINGAR);
  assert.ok(fragor.length > 0, 'data/meningar.json har ja/nej-frågor');
  const v = Sorter.RUNDSORTER.svaraitecken.valj(MENINGAR, slumpFranFro(3));
  assert.ok(v && v.mening);
  assert.ok(fragor.some((m) => m.id === v.mening.id));
  assert.match(v.mening.svenska, /\?\s*$/);
  // Samma frö ger samma val.
  assert.deepStrictEqual(Sorter.svaraITecken(MENINGAR, slumpFranFro(3)), v);
  // Förra frågan väljs inte igen när det finns fler.
  if (fragor.length > 1) {
    for (let i = 0; i < 20; i++) {
      assert.notStrictEqual(Sorter.svaraITecken(MENINGAR, slumpFranFro(i), v.mening.id).mening.id, v.mening.id);
    }
  }
  const tl = Mening.tidslinje(v.mening);
  assert.strictEqual(tl.mening, v.mening.id);
  assert.ok(tl.total > 0);
});

test('H12: utan meningar eller frågor ger valj null', () => {
  assert.strictEqual(Sorter.svaraITecken(null, Math.random), null);
  assert.strictEqual(Sorter.svaraITecken({ meningar: [] }, Math.random), null);
  const utanFragor = MENINGAR.meningar.filter((m) => !SvaraITecken.fragor([m]).length);
  assert.strictEqual(Sorter.svaraITecken(utanFragor, Math.random), null);
});

test('H12: app/svaraitecken.js finns i FILER i app/sw.js', () => {
  const { FILER } = require('../app/sw.js');
  assert.ok(FILER.includes('./svaraitecken.js'), 'svaraitecken.js saknas i FILER');
  assert.ok(FILER.includes('../motor/mening.js'), 'mening.js saknas i FILER');
  assert.ok(FILER.includes('../data/meningar.json'), 'meningar.json saknas i FILER');
});

test('H12: domarens Rätt ger svararen poäng och rundan registreras inte i statistiken', () => {
  const S = require('../app/spel.js');
  const lagrat = [];
  const tidigare = globalThis.Statistik;
  globalThis.Statistik = { registrera: (l, id, ratt) => lagrat.push([id, ratt]) };
  try {
    const recept = JSON.parse(fs.readFileSync(path.join(ROT, 'data', 'tecken.json'), 'utf8'));
    const spel = S.nyttSpel({ recept, slump: Math.random, rundor: 2, spelare: ['A', 'B'] });
    const f = S.nastaFraga(spel) || spel.fraga;
    f.alternativ = ['svara-ratt', 'svara-fel'];
    f.tecken = 'svara-ratt';
    f.svaraitecken = { mening: 'x', svenska: 'Kommer du?', svarare: 'A', domare: 'B' };
    const res = S.svara(spel, 'svara-ratt');
    assert.strictEqual(res.ratt, true);
    assert.strictEqual(res.poang, 2);
    assert.deepStrictEqual(lagrat, []);
    const f2 = S.nastaFraga(spel) || spel.fraga;
    f2.alternativ = ['svara-ratt', 'svara-fel'];
    f2.tecken = 'svara-ratt';
    f2.svaraitecken = { mening: 'x', svenska: 'Kommer du?', svarare: 'B', domare: 'A' };
    const res2 = S.svara(spel, 'svara-fel');
    assert.strictEqual(res2.ratt, false);
    assert.strictEqual(res2.poang, 0);
    assert.deepStrictEqual(lagrat, []);
  } finally {
    if (tidigare === undefined) delete globalThis.Statistik; else globalThis.Statistik = tidigare;
  }
});

test('H12: Svara i tecken går att välja och dess beskrivning visas', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await nySida();
  await sida.goto(bas + '/app/index.html');
  await sida.click('#lage-spel');
  await sida.waitForSelector('#starta');
  await sida.selectOption('#sort', 'svaraitecken');
  assert.strictEqual(await sida.inputValue('#sort'), 'svaraitecken');
  assert.match(await sida.textContent('#sort-text'), /Nästa spelare dömer/);
  assert.deepStrictEqual(sida.konsolfel, []);
  await sida.context().close();
});

test('H12: en runda visar frågan och domarknapparna, Rätt ger poäng och meddelas', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await startaSvara();
  const r = await lasRunda(sida);
  assert.ok(r.sv, 'rundan är en Svara i tecken-runda');
  assert.deepStrictEqual(r.knappar.map((k) => k.text), ['Rätt', 'Fel']);
  assert.match(r.sortText, /Svara i tecken/);
  const mening = MENINGAR.meningar.find((m) => m.id === r.sv.mening);
  assert.ok(SvaraITecken.fragor([mening]).length === 1, 'frågan är en ja/nej-fråga');
  assert.match(await sida.textContent('#svara-instruktion'), /nicka/);
  const ritar = await sida.evaluate(() => !!window.__visning);
  if (ritar) {
    const v = await sida.evaluate(() => window.__visning.mening);
    assert.strictEqual(v.id, r.sv.mening);
  }
  await sida.click('#svar button[data-id="svara-ratt"]');
  const efter = await lasRunda(sida);
  assert.strictEqual(efter.poang, r.poang + 2);
  assert.match(await sida.textContent('#aterkoppling'), /Rätt!.*\+2 p/);
  assert.ok(!(await sida.isHidden('#nasta')));
  assert.deepStrictEqual(sida.konsolfel, []);
  await sida.context().close();
});

test('H12: Fel ger ingen poäng och en hel match går att spela till slut', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await startaSvara();
  const r = await lasRunda(sida);
  await sida.click('#svar button[data-id="svara-fel"]');
  const efter = await lasRunda(sida);
  assert.strictEqual(efter.poang, r.poang);
  assert.match(await sida.textContent('#aterkoppling'), /Fel\./);
  // Spela resten av rundorna med domarknapparna tills resultatet visas.
  for (let i = 0; i < 60; i++) {
    if (await sida.isVisible('#slut')) break;
    if (await sida.isVisible('#redo').catch(() => false)) { await sida.click('#redo'); continue; }
    if (await sida.isVisible('#nasta')) { await sida.click('#nasta'); continue; }
    await sida.click('#svar button[data-id="svara-ratt"]');
  }
  await sida.waitForSelector('#slut:not([hidden])', { timeout: 5000 });
  assert.deepStrictEqual(sida.konsolfel, []);
  await sida.context().close();
});

test('H12: utan meningar blir rundan vanlig', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await startaSvara({ utanMeningar: true });
  const r = await lasRunda(sida);
  assert.strictEqual(r.sv, null);
  assert.strictEqual(r.sortText, '');
  assert.ok(r.fraga.alternativ.includes(r.fraga.tecken));
  assert.deepStrictEqual(sida.konsolfel, []);
  await sida.context().close();
});
