'use strict';
// Knappen för ljust och mörkt läge (app/tema.js): följer mobilen tills man väljer, valet sparas
// och gäller på alla sidor, och samma läge som mobilen tar bort valet.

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

const TYPER = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.csv': 'text/csv; charset=utf-8',
};

let server; let webblasare; let bas; let skal = null;

before(async () => {
  const pw = hamtaPlaywright();
  if (!pw) { skal = 'Playwright saknas, temaknappen testas lokalt'; return; }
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

const T = require('../app/tema.js');

test('läget följer mobilen tills man väljer, och valet nollas när det är samma som mobilens', () => {
  assert.strictEqual(T.gallande(null, true), 'morkt');
  assert.strictEqual(T.gallande('skräp', false), 'ljust');
  assert.strictEqual(T.gallande('ljust', true), 'ljust');
  assert.strictEqual(T.nastaVal(null, false), 'morkt');
  assert.strictEqual(T.nastaVal('morkt', false), null);
  assert.strictEqual(T.nastaVal(null, true), 'ljust');
  assert.strictEqual(T.nastaVal('ljust', true), null);
});

for (const mobil of ['light', 'dark']) {
  test(`knappen byter läge, valet sparas och gäller på andra sidor (mobilen: ${mobil})`, async (t) => {
    if (skal) return t.skip(skal);
    const ctx = await webblasare.newContext({ colorScheme: mobil, serviceWorkers: 'block' });
    const sida = await ctx.newPage();
    const FARG = { light: 'rgb(122, 211, 255)', dark: 'rgb(15, 42, 61)' };
    const annat = mobil === 'light' ? 'dark' : 'light';
    const botten = () => sida.evaluate(() => getComputedStyle(document.body).backgroundColor);
    const tryckt = () => sida.getAttribute('.temaknapp', 'aria-pressed');
    await sida.goto(bas + '/app/index.html');
    assert.strictEqual(await botten(), FARG[mobil]);
    await sida.click('.temaknapp');
    assert.strictEqual(await botten(), FARG[annat]);
    assert.strictEqual(await tryckt(), String(annat === 'dark'));
    for (const fil of ['plugg', 'om', 'personer', 'klassrum', 'svarast', 'tycktill', 'granska']) {
      await sida.goto(`${bas}/app/${fil}.html`);
      assert.strictEqual(await botten(), FARG[annat], fil);
      assert.strictEqual(await sida.locator('.temaknapp').count(), 1, fil);
    }
    await sida.click('.temaknapp');
    assert.strictEqual(await botten(), FARG[mobil]);
    assert.strictEqual(await sida.evaluate((n) => localStorage.getItem(n), T.NYCKEL), null);
    await ctx.close();
  });
}
