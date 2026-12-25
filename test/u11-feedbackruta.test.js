'use strict';
// U11: rutan Tecknet ser fel ut får inte låsa spelet. Bomben står still medan den är öppen.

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

async function starta(viewport = { width: 390, height: 844 }) {
  const ctx = await webblasare.newContext({ viewport, serviceWorkers: 'block' });
  const sida = await ctx.newPage();
  sida.konsolfel = [];
  sida.on('pageerror', (e) => sida.konsolfel.push(String(e)));
  await sida.goto(bas + '/app/index.html');
  await sida.click('#lage-spel');
  await sida.click('#starta');
  await sida.click('#redo');
  await sida.waitForSelector('#svar .svarsknapp');
  return sida;
}
const bomb = (sida) => sida.evaluate(() => ({ ...window.__spel.bomb }));

test('U11: bomben smäller inte medan rutan är öppen, och tickar vidare när den stängs', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await starta();
  await sida.evaluate(() => Object.assign(window.__spel.bomb, { stubin: 30000, kvar: 1500, startad: performance.now() }));
  await sida.click('#prickar');
  const fore = await bomb(sida);
  assert.strictEqual(fore.startad, null);
  assert.ok(fore.kvar > 0);
  await sida.waitForTimeout(2000);
  assert.ok(await sida.isVisible('#feedbackDialog'));
  assert.ok(await sida.isHidden('#nasta'), 'ingen smäll bakom rutan');
  assert.strictEqual((await bomb(sida)).kvar, fore.kvar);
  // Att byta flik och komma tillbaka startar inte bomben bakom rutan.
  await sida.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  assert.strictEqual((await bomb(sida)).startad, null);
  await sida.keyboard.press('Escape');
  assert.ok(await sida.isHidden('#feedbackDialog'));
  assert.notStrictEqual((await bomb(sida)).startad, null);
  await sida.waitForSelector('#nasta:not([hidden])', { timeout: 5000 });
  await sida.click('#nasta');
  assert.ok(await sida.isVisible('#passa'));
  assert.deepStrictEqual(sida.konsolfel, []);
  await sida.context().close();
});

test('U11: efter en smäll startar inte bomben när rutan stängs', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await starta();
  await sida.evaluate(() => Object.assign(window.__spel.bomb, { stubin: 30000, kvar: 50, startad: performance.now() }));
  await sida.waitForSelector('#nasta:not([hidden])');
  if (await sida.isEnabled('#prickar')) {
    await sida.click('#prickar');
    await sida.click('#feedback-stang');
  }
  assert.strictEqual((await bomb(sida)).startad, null);
  assert.deepStrictEqual(sida.konsolfel, []);
  await sida.context().close();
});

test('U11: Stäng går att nå och träffa på en liten skärm', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await starta({ width: 320, height: 568 });
  await sida.click('#prickar');
  await sida.locator('#feedback-stang').scrollIntoViewIfNeeded();
  for (const id of ['feedback-spara', 'feedback-dela', 'feedback-stang']) {
    const b = await sida.locator('#' + id).boundingBox();
    assert.ok(b.height >= 44 && b.x >= 0 && b.x + b.width <= 320, `${id}: ${JSON.stringify(b)}`);
  }
  await sida.click('#feedback-stang');
  assert.ok(await sida.isHidden('#feedbackDialog'));
  await sida.context().close();
});
