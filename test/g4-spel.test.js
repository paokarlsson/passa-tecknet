'use strict';
// G4: läget Stafett är inkopplat i spelet (app/index.html) och app/stafett.js ligger i precachen.
// Playwright-delen följer test/h4-spel.test.js och hoppar över med ett tydligt skäl där
// webbläsaren saknas (CI). Spelvyn lägger stafettens tillstånd i window.__stafett.

const { test, before, after } = require('node:test');
const assert = require('node:assert');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { execSync } = require('node:child_process');
const { createRequire } = require('node:module');

const ROT = path.join(__dirname, '..');
const HTML = fs.readFileSync(path.join(ROT, 'app', 'index.html'), 'utf8');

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
  if (!pw) { skal = 'Playwright saknas, G4-spelet testas lokalt'; return; }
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

test('G4: startskärmen har ett lägesval med Stafett, och stafett.js laddas', () => {
  assert.match(HTML, /<label for="lage">Läge<\/label>/);
  assert.match(HTML, /<select id="lage"[^>]*>/);
  assert.match(HTML, /<option value="passa" selected>Passa tecknet<\/option>/);
  assert.match(HTML, /<option value="stafett">Stafett<\/option>/);
  assert.match(HTML, /<script src="\.\/stafett\.js"><\/script>/);
  assert.match(HTML, /id="laggNer"[^>]*>Lägg ner mobilen<\/button>/);
  assert.match(HTML, /Jag svarar/);
});

test('G4: app/stafett.js ligger i precachen i app/sw.js', () => {
  const { FILER } = require('../app/sw.js');
  assert.ok(FILER.includes('./stafett.js'), 'stafett.js saknas i FILER');
  assert.ok(fs.existsSync(path.join(ROT, 'app', 'stafett.js')));
});

test('G4: en runda Stafett går igenom visa, lägg ner och svara, och sedan byts spelare', async (t) => {
  if (skal) return t.skip(skal);
  const ctx = await webblasare.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const sida = await ctx.newPage();
  const konsolfel = [];
  sida.on('pageerror', (e) => konsolfel.push(String(e)));
  await sida.goto(bas + '/app/index.html');
  await sida.waitForSelector('#starta');
  await sida.waitForTimeout(300);
  const falt = sida.locator('#namnlista input[type="text"]');
  await falt.nth(0).fill('Anna');
  await falt.nth(1).fill('Bo');
  await sida.selectOption('#lage', 'stafett');
  await sida.click('#starta');

  // Anna får mobilen och ser tecknet (fas visa). Svaren är dolda.
  await sida.waitForSelector('#redo:visible', { timeout: 5000 });
  assert.match(await sida.textContent('#passaText'), /Anna/);
  await sida.click('#redo');
  await sida.waitForSelector('#spelvy:not([hidden])', { timeout: 5000 });
  let s = await sida.evaluate(() => window.__stafett);
  assert.strictEqual(s.fas, 'visa');
  assert.strictEqual(s.tecknare, 'Anna');
  assert.strictEqual(s.svarare, 'Bo');
  assert.strictEqual(await sida.isVisible('#laggNer'), true);
  assert.strictEqual(await sida.isVisible('#tecknarkort'), true);
  assert.strictEqual(await sida.isVisible('#svar'), false);
  assert.strictEqual(await sida.evaluate(() => window.__spel.bomb), null, 'Stafett spelas utan bomb');

  // Lägg ner mobilen: skärmen säger att Anna tecknar för Bo.
  await sida.click('#laggNer');
  await sida.waitForSelector('#passa:not([hidden])');
  s = await sida.evaluate(() => window.__stafett);
  assert.strictEqual(s.fas, 'lagg-ner');
  assert.match(await sida.textContent('#passaText'), /Teckna tecknet för Bo/);
  assert.strictEqual((await sida.textContent('#redo')).trim(), 'Jag svarar');

  // Bo svarar: svaren syns men inte tecknet.
  await sida.click('#redo');
  await sida.waitForSelector('#spelvy:not([hidden])');
  s = await sida.evaluate(() => window.__stafett);
  assert.strictEqual(s.fas, 'svara');
  assert.strictEqual(await sida.isVisible('#tecknarkort'), false);
  assert.strictEqual(await sida.isVisible('#svar'), true);
  assert.strictEqual(await sida.isVisible('#laggNer'), false);
  const facit = await sida.evaluate(() => window.__spel.fraga.tecken);
  await sida.click(`#svar button[data-id="${facit}"]`);
  s = await sida.evaluate(() => window.__stafett);
  assert.strictEqual(s.fas, 'resultat');
  assert.deepStrictEqual(s.poang, { Anna: 1, Bo: 1 });
  assert.match(await sida.textContent('#aterkoppling'), /Rätt!.*Anna och Bo/);

  // Nästa: Bo tecknar för Anna.
  await sida.click('#nasta');
  await sida.waitForSelector('#passa:not([hidden])');
  assert.match(await sida.textContent('#passaText'), /Bo/);
  await sida.click('#redo');
  await sida.waitForSelector('#spelvy:not([hidden])');
  s = await sida.evaluate(() => window.__stafett);
  assert.strictEqual(s.fas, 'visa');
  assert.strictEqual(s.tecknare, 'Bo');
  assert.strictEqual(s.svarare, 'Anna');
  assert.strictEqual(s.tur, 1);
  assert.deepStrictEqual(konsolfel, []);
  await ctx.close();
});

test('G4: med läget Passa tecknet visas ingen stafett', async (t) => {
  if (skal) return t.skip(skal);
  const ctx = await webblasare.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const sida = await ctx.newPage();
  await sida.goto(bas + '/app/index.html');
  await sida.waitForSelector('#starta');
  await sida.waitForTimeout(300);
  await sida.click('#starta');
  await sida.click('#redo');
  await sida.waitForSelector('#spelvy:not([hidden])', { timeout: 5000 });
  assert.strictEqual(await sida.evaluate(() => window.__stafett), null);
  assert.strictEqual(await sida.isVisible('#laggNer'), false);
  assert.strictEqual(await sida.isVisible('#svar'), true);
  await ctx.close();
});
