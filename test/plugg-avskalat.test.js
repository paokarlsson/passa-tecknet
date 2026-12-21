'use strict';
// Pluggkortets vy under en omgång är avskalad: frågan står en gång ovanför figuren, ett kryss uppe till
// höger slutar plugga, och räknaren och lexikonlänken visas inte. Playwright-delen hoppar över med ett
// tydligt skäl där webbläsaren saknas, som test/i11-mobil.test.js.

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

test('Pluggkort (390x844): övningskortet är avskalat och krysset uppe till höger slutar plugga', async (t) => {
  if (skal) return t.skip(skal);
  const ctx = await webblasare.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const sida = await ctx.newPage();
  try {
    await sida.goto(bas + '/app/plugg.html');
    await sida.waitForSelector('#borja:not([disabled])', { timeout: 15000 });
    assert.ok(await sida.isVisible('#sitter-raknare'), 'räknaren finns kvar i ämneslistan');
    await sida.click('#borja');
    await sida.waitForSelector('#kortvy:not([hidden])', { timeout: 5000 });
    if (!(await sida.isVisible('#prickar'))) return t.skip('WebGL saknas, figuren visas inte');

    const sett = new Set();
    for (let kort = 0; kort < 4 && sett.size < 2; kort++) {
      const rutnat = await sida.isVisible('#plugg-rutnat');
      sett.add(rutnat ? 'ord-tecken' : 'tecken-ord');
      assert.ok(await sida.isHidden('#sitter-raknare'), 'räknaren visas inte under en omgång');
      assert.ok(await sida.isVisible('#kortfraga'), 'frågan står ovanför figuren');
      assert.strictEqual(await sida.textContent('#kortinstruktion'), '', 'ingen andra fråga under figuren');
      assert.strictEqual(await sida.locator('#kortvy a').count(), 0, 'ingen lexikonlänk i kortet');
      const x = await sida.locator('#avbryt').boundingBox();
      const vy = await sida.locator('#kortvy').boundingBox();
      const fraga = await sida.locator('#kortfraga').boundingBox();
      assert.ok(x.width >= 44 && x.height >= 44, 'krysset är minst 44x44');
      assert.ok(x.x > vy.x + vy.width - 80 && x.y + x.height <= fraga.y + 1, 'krysset ligger uppe till höger, ovanför frågan');

      await sida.click('#alternativ button');
      if (rutnat) await sida.click('#valj');
      assert.match(await sida.textContent('#kortinstruktion'), /^(Rätt!|Fel, rätt svar är .+\.)$/, 'svaret visas på raden');
      await sida.click('#nastakort');
    }
    assert.strictEqual(sett.size, 2, 'båda riktningarna provades');

    await sida.getByRole('button', { name: 'Sluta plugga' }).click();
    assert.ok(await sida.isHidden('#kortvy'), 'kortet stängs');
    assert.ok(await sida.isVisible('#borja'), 'ämneslistan visas igen');
  } finally {
    await ctx.close();
  }
});
