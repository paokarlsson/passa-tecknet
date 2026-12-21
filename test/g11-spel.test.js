'use strict';
// G11: läget Viskleken är inkopplat i spelet (app/index.html) och app/viskleken.js ligger i precachen.
// Playwright-delen följer test/g4-spel.test.js och hoppar över med ett tydligt skäl där
// webbläsaren saknas (CI). Spelvyn lägger visklekens tillstånd i window.__viskleken.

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
  if (!pw) { skal = 'Playwright saknas, G11-spelet testas lokalt'; return; }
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

test('G11: lägesvalet har Viskleken, och viskleken.js laddas', () => {
  const select = HTML.match(/<select id="lage"[^>]*>([\s\S]*?)<\/select>/);
  assert.ok(select, 'lägesvalet saknas');
  assert.match(select[1], /<option value="viskleken">Viskleken<\/option>/);
  assert.match(select[1], /<option value="passa" selected>Passa tecknet<\/option>/);
  assert.match(HTML, /<script src="\.\/viskleken\.js"><\/script>/);
  assert.match(HTML, /id="lamnaVidare"[^>]*>Lämna mobilen vidare<\/button>/);
  assert.match(HTML, /window\.__viskleken\s*=/);
  // Skriptet laddas efter spel.js och före den inline-kod som använder window.Viskleken.
  const iSkript = HTML.indexOf('<script src="./viskleken.js">');
  assert.ok(iSkript > HTML.indexOf('<script src="./spel.js">'));
  assert.ok(iSkript < HTML.indexOf('window.Viskleken'));
});

test('G11: app/viskleken.js ligger i precachen i app/sw.js', () => {
  const { FILER } = require('../app/sw.js');
  assert.ok(FILER.includes('./viskleken.js'), 'viskleken.js saknas i FILER');
  assert.ok(fs.existsSync(path.join(ROT, 'app', 'viskleken.js')));
});

test('G11: en runda Viskleken går genom kedjan till svarsvalet', async (t) => {
  if (skal) return t.skip(skal);
  const ctx = await webblasare.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const sida = await ctx.newPage();
  const konsolfel = [];
  sida.on('pageerror', (e) => konsolfel.push(String(e)));
  await sida.goto(bas + '/app/index.html');
  await sida.waitForSelector('#starta');
  await sida.waitForTimeout(300);
  await sida.click('#laggTill');
  const falt = sida.locator('#namnlista input[type="text"]');
  await falt.nth(0).fill('Anna');
  await falt.nth(1).fill('Bo');
  await falt.nth(2).fill('Cia');
  await sida.selectOption('#lage', 'viskleken');
  await sida.click('#starta');

  // Anna ser tecknet i mobilen. Svaren är dolda.
  await sida.waitForSelector('#redo:visible', { timeout: 5000 });
  assert.match(await sida.textContent('#passaText'), /Anna/);
  await sida.click('#redo');
  await sida.waitForSelector('#spelvy:not([hidden])', { timeout: 5000 });
  let v = await sida.evaluate(() => window.__viskleken);
  assert.strictEqual(v.fas, 'kedja');
  assert.deepStrictEqual(v.spelare, ['Anna', 'Bo', 'Cia']);
  assert.strictEqual(v.aktuell, 'Anna');
  assert.deepStrictEqual(v.serPa, { typ: 'mobil' });
  assert.strictEqual(await sida.isVisible('#tecknarkort'), true);
  assert.strictEqual(await sida.isVisible('#svar'), false);
  assert.strictEqual(await sida.isVisible('#lamnaVidare'), true);
  assert.strictEqual(await sida.evaluate(() => window.__spel.bomb), null, 'Viskleken spelas utan bomb');

  // Anna lämnar vidare till Bo, som ser Anna men inte tecknet.
  await sida.click('#lamnaVidare');
  await sida.waitForSelector('#passa:not([hidden])');
  assert.match(await sida.textContent('#passaText'), /Bo/);
  await sida.click('#redo');
  await sida.waitForSelector('#spelvy:not([hidden])');
  v = await sida.evaluate(() => window.__viskleken);
  assert.strictEqual(v.fas, 'kedja');
  assert.strictEqual(v.aktuell, 'Bo');
  assert.deepStrictEqual(v.serPa, { typ: 'spelare', namn: 'Anna' });
  assert.strictEqual(await sida.isVisible('#tecknarkort'), false);
  assert.strictEqual(await sida.isVisible('#svar'), false);

  // Bo lämnar vidare till Cia, som är sist och väljer bland alternativen.
  await sida.click('#lamnaVidare');
  await sida.waitForSelector('#passa:not([hidden])');
  assert.match(await sida.textContent('#passaText'), /Cia/);
  await sida.click('#redo');
  await sida.waitForSelector('#spelvy:not([hidden])');
  v = await sida.evaluate(() => window.__viskleken);
  assert.strictEqual(v.fas, 'gissa');
  assert.strictEqual(v.aktuell, 'Cia');
  assert.strictEqual(await sida.isVisible('#tecknarkort'), false);
  assert.strictEqual(await sida.isVisible('#svar'), true);
  assert.strictEqual(await sida.isVisible('#lamnaVidare'), false);
  assert.ok(await sida.locator('#svar button').count() >= 2, 'svarsvalet har alternativ');
  const facit = await sida.evaluate(() => window.__spel.fraga.tecken);
  await sida.click(`#svar button[data-id="${facit}"]`);
  v = await sida.evaluate(() => window.__viskleken);
  assert.strictEqual(v.fas, 'klar');
  assert.strictEqual(v.ratt, true);
  assert.deepStrictEqual(konsolfel, []);
  await ctx.close();
});

test('G11: med läget Passa tecknet finns ingen viskleken', async (t) => {
  if (skal) return t.skip(skal);
  const ctx = await webblasare.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const sida = await ctx.newPage();
  await sida.goto(bas + '/app/index.html');
  await sida.waitForSelector('#starta');
  await sida.waitForTimeout(300);
  await sida.click('#starta');
  await sida.click('#redo');
  await sida.waitForSelector('#spelvy:not([hidden])', { timeout: 5000 });
  assert.strictEqual(await sida.evaluate(() => window.__viskleken), null);
  assert.strictEqual(await sida.isVisible('#lamnaVidare'), false);
  assert.strictEqual(await sida.isVisible('#svar'), true);
  await ctx.close();
});
