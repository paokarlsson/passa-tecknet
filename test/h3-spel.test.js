'use strict';
// H3: Udda fågeln går att välja och spela i spelet (app/index.html).
// Playwright-delen följer test/h4-spel.test.js och hoppar över med ett tydligt skäl där
// webbläsaren saknas (CI). Spelet lägger rundans udda-val i window.__udda.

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
const RECEPT = JSON.parse(fs.readFileSync(path.join(ROT, 'data', 'tecken.json'), 'utf8'));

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
  if (!pw) { skal = 'Playwright saknas, H3-spelet testas lokalt'; return; }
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

/**
 * Recept där inga fyra tecken passar Udda fågeln: alla har samma handform och samma startläge.
 * Värdena tas ur befintliga recept så att recepten fortfarande är giltiga.
 */
function receptUtanUdda() {
  const ids = Object.keys(RECEPT);
  const form = ids.map((id) => Sorter.receptForm(RECEPT[id])).find(Boolean);
  const medLage = ids.find((id) => RECEPT[id].start && typeof RECEPT[id].start.lage === 'string');
  const ut = {};
  for (const id of ids) {
    const r = JSON.parse(JSON.stringify(RECEPT[id]));
    if (Sorter.receptForm(r)) r.form = form;
    if (r.start && typeof r.start === 'object' && !Array.isArray(r.start) && Sorter.receptLage(r)) {
      r.start.lage = RECEPT[medLage].start.lage;
    }
    ut[id] = r;
  }
  return ut;
}

/** Väljer Udda fågeln och startar spelet. Med utanUdda serveras recept där udda inte går. */
async function startaUdda({ utanUdda = false } = {}) {
  const sida = await nySida();
  if (utanUdda) {
    const kropp = JSON.stringify(receptUtanUdda());
    await sida.route('**/data/tecken.json', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: kropp }));
  }
  await sida.goto(bas + '/app/index.html');
  await sida.click('#lage-spel');
  await sida.waitForSelector('#starta');
  await sida.waitForTimeout(300);
  await sida.selectOption('#sort', 'udda');
  await sida.click('#starta');
  if (await sida.isVisible('#redo').catch(() => false)) await sida.click('#redo');
  await sida.waitForSelector('#spelvy:not([hidden])', { timeout: 5000 });
  return sida;
}

const lasRunda = (sida) => sida.evaluate(() => ({
  udda: window.__udda,
  fraga: { tecken: window.__spel.fraga.tecken, alternativ: window.__spel.fraga.alternativ.slice() },
  knappar: [...document.querySelectorAll('#svar button')].map((b) => ({ text: b.textContent.trim(), id: b.dataset.id, namn: b.getAttribute('aria-label') })),
  uddaRadDold: document.getElementById('udda-rad').hidden,
  sortText: document.getElementById('poang-sort').textContent,
  poang: window.__spel.spelare[window.__spel.fraga.spelare].poang,
}));

test('H3: sortvalet har Udda fågeln och spelet använder RUNDSORTER.udda', () => {
  assert.match(HTML, /<option value="udda">Udda fågeln<\/option>/);
  assert.match(HTML, /RUNDSORTER\.udda/);
  assert.match(HTML, /id="aterkoppling" role="status" aria-live="polite"/);
  // SORTER är oförändrad (test/sorter.test.js) och udda ligger i RUNDSORTER.
  assert.deepStrictEqual(Object.keys(Sorter.SORTER), ['vanlig', 'spegeln', 'snabbare']);
  assert.strictEqual(Sorter.RUNDSORTER.udda.namn, 'Udda fågeln');
});

test('H3: de riktiga recepten räcker för en udda-runda och utan lämpliga tecken ger uddaFageln null', () => {
  assert.ok(Sorter.uddaFageln(RECEPT, Math.random), 'data/tecken.json ger fyra tecken');
  assert.strictEqual(Sorter.uddaFageln(receptUtanUdda(), Math.random), null);
});

test('H3: Udda fågeln går att välja och dess beskrivning visas', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await nySida();
  await sida.goto(bas + '/app/index.html');
  await sida.click('#lage-spel');
  await sida.waitForSelector('#starta');
  await sida.selectOption('#sort', 'udda');
  assert.strictEqual(await sida.inputValue('#sort'), 'udda');
  assert.match(await sida.textContent('#sort-text'), /Hitta det udda tecknet/);
  assert.deepStrictEqual(sida.konsolfel, []);
  await sida.context().close();
});

test('H3: en udda-runda visar A–D, spelar tecknen i följd och rätt val ger poäng', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await startaUdda();
  const r = await lasRunda(sida);
  assert.ok(r.udda, 'rundan är en udda-runda');
  assert.strictEqual(r.udda.tecken.length, 4);
  assert.deepStrictEqual(r.fraga.alternativ, r.udda.tecken);
  assert.strictEqual(r.fraga.tecken, r.udda.udda);
  assert.deepStrictEqual(r.knappar.map((k) => k.text), ['A', 'B', 'C', 'D']);
  assert.deepStrictEqual(r.knappar.map((k) => k.namn), ['Tecken A', 'Tecken B', 'Tecken C', 'Tecken D']);
  assert.deepStrictEqual(r.knappar.map((k) => k.id), r.udda.tecken);
  assert.strictEqual(r.uddaRadDold, false);
  assert.match(r.sortText, /Udda fågeln/);
  assert.match(await sida.textContent('#udda-visar'), /Nu visas A/);
  // Med WebGL ritas A först och sedan B med samma figur.
  const ritar = await sida.evaluate(() => !!window.__visning);
  if (ritar) {
    const a = await sida.evaluate(() => window.__visning.udda);
    assert.strictEqual(a.tecken, r.udda.tecken[a.visar]);
    await sida.waitForFunction(() => window.__visning && window.__visning.udda && window.__visning.udda.visar >= 1, null, { timeout: 15000 });
    const b = await sida.evaluate(() => window.__visning.udda);
    assert.strictEqual(b.tecken, r.udda.tecken[b.visar]);
  }
  const index = r.udda.tecken.indexOf(r.udda.udda);
  await sida.click(`#svar button:nth-child(${index + 1})`);
  const efter = await lasRunda(sida);
  assert.strictEqual(efter.poang, r.poang + 2, 'rätt svar ger poäng som en vanlig runda');
  const besked = await sida.textContent('#aterkoppling');
  assert.match(besked, new RegExp(`Rätt! ${'ABCD'[index]} har annan`));
  assert.match(besked, /\+2 p/);
  assert.deepStrictEqual(sida.konsolfel, []);
  await sida.context().close();
});

test('H3: fel val i Udda fågeln säger vilken bokstav som var udda och ger ingen poäng', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await startaUdda();
  const r = await lasRunda(sida);
  const index = r.udda.tecken.indexOf(r.udda.udda);
  const fel = (index + 1) % 4;
  await sida.click(`#svar button:nth-child(${fel + 1})`);
  const efter = await lasRunda(sida);
  assert.strictEqual(efter.poang, r.poang);
  assert.match(await sida.textContent('#aterkoppling'), new RegExp(`Fel, det udda var ${'ABCD'[index]}`));
  assert.deepStrictEqual(sida.konsolfel, []);
  await sida.context().close();
});

test('H3: utan fyra lämpliga tecken blir rundan vanlig', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await startaUdda({ utanUdda: true });
  const r = await lasRunda(sida);
  assert.strictEqual(r.udda, null);
  assert.strictEqual(r.uddaRadDold, true);
  assert.strictEqual(r.sortText, '');
  assert.ok(r.knappar.every((k) => !/^[ABCD]$/.test(k.text)), 'knapparna visar orden som vanligt');
  assert.ok(r.fraga.alternativ.includes(r.fraga.tecken));
  await sida.click(`#svar button[data-id="${r.fraga.tecken}"]`);
  const efter = await lasRunda(sida);
  assert.strictEqual(efter.poang, r.poang + 2);
  assert.match(await sida.textContent('#aterkoppling'), /Rätt! \+2 p/);
  assert.deepStrictEqual(sida.konsolfel, []);
  await sida.context().close();
});
