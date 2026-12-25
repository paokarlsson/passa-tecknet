'use strict';
// L7: i Pluggkort spelas tecknet igen efter ett fel svar, med uppmaningen att göra det själv.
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

const { harSettAlla } = require('./hjalp/plugg.js');

test('L7: efter ett fel spelas tecknet igen med uppmaningen Gör tecknet själv', async (t) => {
  if (skal) return t.skip(skal);
  const ctx = await webblasare.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await harSettAlla(ctx);
  const sida = await ctx.newPage();
  const fel = [];
  sida.on('pageerror', (e) => fel.push(String(e)));
  await sida.goto(bas + '/app/plugg.html');
  await sida.click('#borja:not([disabled])');
  // Går vidare tills kortet visar ett tecken med ordalternativ, och svarar fel.
  for (let i = 0; i < 12; i++) {
    await sida.waitForSelector('#kortvy:not([hidden])');
    if (await sida.locator('#alternativ button[data-tecken]').count() && await sida.isHidden('#plugg-rutnat')) break;
    await sida.locator('#alternativ button').first().click();
    if (await sida.isVisible('#valj')) await sida.click('#valj');
    await sida.click('#nastakort');
  }
  let svarat = false;
  for (let i = 0; i < 12 && !svarat; i++) {
    if (await sida.isHidden('#plugg-rutnat')) {
      await sida.locator('#alternativ button').first().click();
      if (/^Fel/.test(await sida.textContent('#kortinstruktion'))) { svarat = true; break; }
    } else {
      await sida.locator('#alternativ button').first().click();
      if (await sida.isVisible('#valj')) await sida.click('#valj');
    }
    await sida.click('#nastakort');
  }
  assert.ok(svarat, 'något svar blev fel');
  assert.match(await sida.textContent('#kortinstruktion'), /^Fel, rätt svar är .+\. Gör tecknet själv\. Kortet kommer/);
  assert.deepStrictEqual(fel, []);
  await ctx.close();
});

test('L7: Om-sidan säger att appen övar att känna igen tecken', () => {
  const om = fs.readFileSync(path.join(ROT, 'app', 'om.html'), 'utf8');
  assert.match(om, /övar dig i att känna igen tecken/);
});
