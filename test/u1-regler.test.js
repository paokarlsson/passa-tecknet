'use strict';
// U1: reglerna förklaras i upplägget (Så spelar man) och före första frågan (rundstarten).
// Playwright-delen följer test/h2-spel.test.js och hoppar över där webbläsaren saknas.

const { test, before, after } = require('node:test');
const assert = require('node:assert');
const { valjSort } = require('./hjalp/sort.js');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { execSync } = require('node:child_process');
const { createRequire } = require('node:module');

const { svaraRatt } = require('./hjalp/match.js');
const ROT = path.join(__dirname, '..');
const S = require('../app/spel.js');
const HTML = fs.readFileSync(path.join(ROT, 'app', 'index.html'), 'utf8');

function hamtaPlaywright() {
  try { return require('playwright'); } catch { /* prova global */ }
  try {
    const glob = execSync('npm root -g', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    return createRequire(path.join(glob, 'noop.js'))('playwright');
  } catch { return null; }
}

const TYPER = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8' };

let server; let webblasare; let bas; let skal = null;

before(async () => {
  const pw = hamtaPlaywright();
  if (!pw) { skal = 'Playwright saknas'; return; }
  try {
    webblasare = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  } catch (e) { skal = 'chromium startar inte: ' + String(e.message).split('\n')[0]; return; }
  server = http.createServer((req, res) => {
    const fil = path.normalize(path.join(ROT, decodeURIComponent(new URL(req.url, 'http://x').pathname)));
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

async function upplagg({ tidsgrans = 'vanlig', bredd = 390, hojd = 844 } = {}) {
  const ctx = await webblasare.newContext({ viewport: { width: bredd, height: hojd }, serviceWorkers: 'block' });
  await ctx.addInitScript((v) => localStorage.setItem('passa-tecknet-tidsgrans', v), tidsgrans);
  const sida = await ctx.newPage();
  sida.konsolfel = [];
  sida.on('pageerror', (e) => sida.konsolfel.push(String(e)));
  await sida.goto(bas + '/app/index.html');
  await sida.click('#lage-spel');
  await sida.waitForSelector('#starta');
  await sida.waitForTimeout(300);
  return sida;
}
const slut = async (sida) => { assert.deepStrictEqual(sida.konsolfel, []); await sida.context().close(); };

test('U1: talen i Så spelar man stämmer med spelets regler', () => {
  const ruta = HTML.slice(HTML.indexOf('<ol id="regler-bomb"'), HTML.indexOf('</details>', HTML.indexOf('<ol id="regler-bomb"')));
  const recept = Object.fromEntries(['a', 'b', 'c', 'd', 'e'].map((id) => [id, { ord: id }]));
  const nytt = () => S.nyttSpel({ recept, spelare: ['Ada', 'Bo'], statistikLagring: null });
  const spel = nytt();
  assert.match(ruta, new RegExp(`visas i ${S.FEL_MS / 1000} sekunder`));
  assert.match(ruta, new RegExp(`smäller efter ${S.STUBIN.min / 60000}–${S.STUBIN.max / 60000} minuter`));
  assert.match(ruta, new RegExp(`börjar med ${spel.liv} liv`));
  assert.strictEqual(S.FRIKORT_CHANS, 0.1);
  assert.match(ruta, /var tionde fråga är ett frikort/);
  assert.match(ruta, new RegExp(`Alla får ${spel.rundor} frågor var`));
  assert.doesNotMatch(ruta, /poäng/);
  // Sist kvar vinner, oavsett antal rätt.
  const slutspel = nytt();
  Object.assign(slutspel.spelare[0], { liv: 0, ute: true, ratt: 9 });
  Object.assign(slutspel.spelare[1], { liv: 1, ratt: 4 });
  assert.strictEqual(S.topplista(slutspel)[0].namn, 'Bo');
});

test('U1: Så spelar man är hopfälld från början och öppnas med tangentbordet', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await upplagg();
  assert.ok(await sida.isVisible('#regler summary'));
  assert.ok(await sida.isHidden('#regler-bomb'));
  await sida.focus('#regler summary');
  await sida.keyboard.press('Enter');
  assert.ok(await sida.isVisible('#regler-bomb'));
  await slut(sida);
});

test('U1: rundstarten visas bara före första frågan, och bomben tickar inte då', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await upplagg();
  await sida.click('#starta');
  assert.match(await sida.textContent('#rundstart'), /ett av sina 3 liv\. Sist kvar vinner/);
  assert.strictEqual(await sida.getAttribute('#redo', 'aria-describedby'), 'rundstart');
  assert.strictEqual(await sida.evaluate(() => window.__spel.bomb.startad), null);
  await sida.click('#redo');
  await svaraRatt(sida);
  assert.ok(await sida.isVisible('#passa'));
  assert.ok(await sida.isHidden('#rundstart'));
  assert.strictEqual(await sida.getAttribute('#redo', 'aria-describedby'), null);
  await slut(sida);
});

test('U1: utan bomb nämns inga liv, och en vald sort beskrivs', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await upplagg({ tidsgrans: 'av' });
  await valjSort(sida, 'udda');
  await sida.click('#starta');
  const text = await sida.textContent('#rundstart');
  assert.match(text, /Udda fågeln: /);
  assert.match(text, /Ingen bomb/);
  assert.doesNotMatch(text, /liv/);
  await slut(sida);
});

test('U1: rundstarten ryms utan scroll på 320x568, för varje sort', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await upplagg({ bredd: 320, hojd: 568 });
  await sida.locator('#namnlista li input').first().fill('Alexandra-Marie');
  for (const sort of await sida.$$eval('#sort input:not([disabled])', (o) => o.map((x) => x.value))) {
    await valjSort(sida, sort);
    await sida.click('#starta');
    const hojd = await sida.evaluate(() => document.documentElement.scrollHeight);
    assert.ok(hojd <= 568, `${sort}: sidan är ${hojd} px hög`);
    await sida.click('#paus-passa');
    await sida.click('#paus-avsluta');
    await sida.click('#lage-spel');
    await sida.waitForTimeout(200);
  }
  await slut(sida);
});
