'use strict';
// S4: matchen är delad i rundor. En runda slutar när bomben smäller, och nästa stubin är kortare.
// Playwright-delen följer test/h2-spel.test.js och hoppar över där webbläsaren saknas.

const { test, before, after } = require('node:test');
const assert = require('node:assert');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { execSync } = require('node:child_process');
const { createRequire } = require('node:module');

const ROT = path.join(__dirname, '..');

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

const S = require('../app/spel.js');
const recept = () => Object.fromEntries(['a', 'b', 'c', 'd', 'e'].map((id) => [id, { ord: id, form: id }]));
const nytt = (extra) => S.nyttSpel({ recept: recept(), slump: () => 0.5, rundor: 20, spelare: ['Ada', 'Bo', 'Cy'], ...extra });

test('S4: stubinen blir kortare för varje runda ner till 30 sekunder', () => {
  const f = [1, 2, 3, 4, 5, 6, 7, 20].map(S.rundFaktor);
  assert.strictEqual(f[0], 1);
  for (let i = 1; i < 5; i++) assert.ok(Math.abs(f[i] / f[i - 1] - 0.85) < 1e-9);
  assert.strictEqual(S.lottaStubin(nytt({ slump: () => 0 })), S.STUBIN.min);
  assert.strictEqual(S.lottaStubin(Object.assign(nytt(), { smallar: 40 })), 30000);
  const spel = nytt({ liv: 9 });
  let nu = 0, forra = Infinity;
  for (let r = 1; r <= 5; r++) {
    assert.strictEqual(S.rundNr(spel), r);
    S.nastaFraga(spel);
    const { stubin } = S.startaBomb(spel, nu);
    assert.ok(stubin < forra, `runda ${r}: ${stubin}`);
    forra = stubin; nu += stubin;
    assert.ok(S.tickaBomb(spel, nu).small);
  }
});


test('S4: rundan överlever en paus', () => {
  const spel = nytt();
  S.nastaFraga(spel);
  S.startaBomb(spel, 0);
  S.tickaBomb(spel, spel.bomb.stubin);
  const laddat = S.laddaSpel(JSON.parse(JSON.stringify(S.sparaSpel(spel, 0))), { recept: recept() });
  assert.strictEqual(S.rundNr(laddat), 2);
});

const { utanFrikort, svaraRatt } = require('./hjalp/match.js');
async function spela({ namn = ['Ada', 'Bo', 'Cy'], bredd = 390, hojd = 844, bomb = true } = {}) {
  const ctx = await webblasare.newContext({ viewport: { width: bredd, height: hojd }, serviceWorkers: 'block' });
  const sida = await ctx.newPage();
  sida.konsolfel = [];
  sida.on('pageerror', (e) => sida.konsolfel.push(String(e)));
  await sida.goto(bas + '/app/index.html');
  await sida.click('#lage-spel');
  await sida.waitForSelector('#starta');
  while ((await sida.locator('#namnlista input[type="text"]').count()) < namn.length) await sida.click('#laggTill');
  for (const [i, n] of namn.entries()) await sida.locator('#namnlista input[type="text"]').nth(i).fill(n);
  if (!bomb) await sida.click('#tidsgrans-av');
  await sida.click('#starta');
  await utanFrikort(sida);
  await sida.click('#redo');
  await sida.waitForSelector('#svar .svarsknapp');
  return sida;
}
const slut = async (sida) => { assert.deepStrictEqual(sida.konsolfel, []); await sida.context().close(); };
const small = async (sida) => {
  await sida.evaluate(() => { window.__spel.bomb.kvar = 1; });
  await sida.waitForSelector('#spelvy.smallt');
  await sida.click('#nasta:not([aria-disabled])');
};

test('S4: efter en smäll visas Runda 2, och nästa överlämning är vanlig', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await spela();
  assert.strictEqual(await sida.textContent('#poang-fraga'), 'Runda 1');
  await small(sida);
  assert.strictEqual(await sida.textContent('#rundnr'), 'Runda 2');
  assert.match(await sida.textContent('#rundtext'), /kortare stubin/);
  assert.ok(await sida.isVisible('#rundnytt'));
  await sida.click('#redo');
  assert.strictEqual(await sida.textContent('#poang-fraga'), 'Runda 2');
  await svaraRatt(sida);
  assert.ok(await sida.isVisible('#passa'));
  assert.ok(await sida.isHidden('#rundnytt'));
  await sida.click('#redo:not([aria-disabled])');
  // När två är kvar av tre sägs det.
  await sida.evaluate(() => { const s = window.__spel; s.spelare[s.fraga.spelare].liv = 1; });
  await small(sida);
  assert.match(await sida.textContent('#rundtext'), /^Bara .+ och .+ är kvar!$/);
  await slut(sida);
});

test('S4: utan bomb ropas sista varvet ut, och skärmen ryms på 320x568', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await spela({ namn: ['Alexandra-Marie', 'Bo'], bredd: 320, hojd: 568, bomb: false });
  await sida.evaluate(() => { const s = window.__spel; s.runda = s.totalt - 2; });
  await sida.click('#svar .svarsknapp');
  await sida.click('#nasta');
  assert.strictEqual(await sida.textContent('#rundnr'), 'Sista varvet');
  assert.strictEqual(await sida.textContent('#rundtext'), 'Snart är frågorna slut.');
  const hojd = await sida.evaluate(() => document.documentElement.scrollHeight);
  assert.ok(hojd <= 568, `${hojd} px`);
  await slut(sida);
});

test('S4: utan bomb finns inga rundor', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await spela({ bomb: false });
  assert.strictEqual(await sida.textContent('#poang-fraga'), 'Fråga 1 av 30');
  await sida.click('#svar .svarsknapp');
  await sida.click('#nasta');
  assert.ok(await sida.isHidden('#rundnytt'));
  await slut(sida);
});
