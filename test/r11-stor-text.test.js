'use strict';
// R11: med dubbel textstorlek i webbläsaren på en smal mobil (320x568) ryms sidorna på bredden, och rubriken
// ligger inte under knapparna bredvid den. Playwright-delen hoppar över med ett tydligt skäl där webbläsaren saknas.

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
  if (!pw) { skal = 'Playwright saknas, mobilvyn testas inte lokalt'; return; }
  try {
    webblasare = await pw.chromium.launch({ args: ['--blink-settings=defaultFontSize=32', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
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

// [sida, det som ska synas, knappar att trycka på först]
const VYER = [
  ['index.html', '#vinka'], ['index.html', '#starta', '#lage-spel'], ['index.html', '#svar .svarsknapp', '#lage-spel', '#starta', '#redo'],
  ['plugg.html', '#borja:enabled'], ['plugg.html', '#kortvy', '#borja:enabled'],
  ['bokstaver.html', '#lasvy'], ['bokstaver.html', '#alternativ button', '#trana-bokstaver'],
  ['meningar.html', '#startvy'], ['meningar.html', '#alternativ button', '#borja'],
  ['samtal.html', '#samtalslista img'], ['samtal.html', '#prickar', '#samtalslista button'],
  ['personer.html', '.personkort .knapp'], ['personer.html', '#bladdra', '.personkort .knapp'], ['om.html', 'h1'],
];

for (const [fil, syns, ...tryck] of VYER) {
  test(`R11, dubbel textstorlek på 320x568: ${fil} ${tryck.join(' ')}`, async (t) => {
    if (skal) return t.skip(skal);
    const ctx = await webblasare.newContext({ viewport: { width: 320, height: 568 }, serviceWorkers: 'block' });
    t.after(() => ctx.close());
    const sida = await ctx.newPage();
    await sida.goto(`${bas}/app/${fil}`);
    for (const val of tryck) await sida.locator(val).first().click();
    await sida.locator(syns).first().waitFor({ state: 'visible' });
    const m = await sida.evaluate(() => {
      const h1 = [...document.querySelectorAll('h1')].find((e) => e.checkVisibility({ visibilityProperty: true }));
      const krock = [];
      if (h1) {
        const r = document.createRange();
        r.selectNodeContents(h1);
        const rader = [...r.getClientRects()];
        // #vinka är själva figuren och fyller hela scenen bakom rubriken.
        for (const k of document.querySelectorAll('button:not(#vinka),a')) {
          if (!k.checkVisibility({ visibilityProperty: true })) continue;
          const b = k.getBoundingClientRect();
          if (rader.some((a) => a.right > b.left + 1 && a.left < b.right - 1 && a.bottom > b.top + 1 && a.top < b.bottom - 1)) krock.push(k.id || k.textContent.trim());
        }
      }
      return { rot: getComputedStyle(document.documentElement).fontSize, bredd: document.documentElement.scrollWidth, krock };
    });
    assert.deepStrictEqual(m, { rot: '32px', bredd: 320, krock: [] });
  });
}
