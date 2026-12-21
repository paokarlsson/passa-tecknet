'use strict';
// K7 är struken: spelaren kan inte välja tecknarens utseende i spelet (app/index.html).
// Playwright-delen följer test/g11-spel.test.js och hoppar över med ett tydligt skäl där
// webbläsaren saknas (CI). Spelvyn lägger tecknaren som ritas i window.__tecknare.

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
  if (!pw) { skal = 'Playwright saknas, K7-spelet testas lokalt'; return; }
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

async function oppna(sida, namn) {
  await sida.goto(bas + '/app/index.html');
  await sida.click('#lage-spel');
  await sida.waitForSelector('#starta');
  await sida.waitForTimeout(300);
  const falt = sida.locator('#namnlista input[type="text"]');
  for (const [i, n] of namn.entries()) await falt.nth(i).fill(n);
}

async function startaRunda(sida) {
  await sida.click('#starta');
  await sida.waitForSelector('#redo:visible', { timeout: 5000 });
  await sida.click('#redo');
  await sida.waitForSelector('#spelvy:not([hidden])', { timeout: 5000 });
  await sida.waitForFunction(() => window.__tecknare, null, { timeout: 5000 });
  return sida.evaluate(() => window.__tecknare.id);
}

test('K7: utseendet går inte att välja, och en figur från en äldre version används inte', async (t) => {
  if (skal) return t.skip(skal);
  const ctx = await webblasare.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const sida = await ctx.newPage();
  const konsolfel = [];
  sida.on('pageerror', (e) => konsolfel.push(String(e)));
  sida.on('console', (m) => { if (m.type() === 'error') konsolfel.push(m.text()); });
  await sida.addInitScript(() => {
    const figur = { hud: 4, har: 'afro', harfarg: 'svart', overdelFarg: 'röd', kropp: 'kraftig' };
    localStorage.setItem('passa-tecknet-egentecknare', JSON.stringify({ Anna: figur, Bo: figur }));
  });
  await oppna(sida, ['Anna', 'Bo']);
  assert.strictEqual(await sida.getByRole('button', { name: /figur/i }).count(), 0);
  assert.strictEqual(await sida.getByRole('group', { name: /figur|hudton|hår|tröja|kroppsform/i }).count(), 0);
  assert.strictEqual(await sida.evaluate(() => localStorage.getItem('passa-tecknet-egentecknare')), null, 'den gamla figuren är raderad');
  const tecknare = await startaRunda(sida);
  const personer = await sida.evaluate(() => TeckenPersoner.NAMN);
  assert.ok(personer.includes(tecknare), tecknare);
  assert.strictEqual(await sida.textContent('#personnamn'), tecknare);
  assert.deepStrictEqual(konsolfel, []);
  await ctx.close();
});
