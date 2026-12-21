'use strict';
// G10: läget Hemligt uppdrag är inkopplat i spelet (app/index.html) och app/hemligt.js ligger i precachen.
// Playwright-delen följer test/g4-spel.test.js och hoppar över med ett tydligt skäl där
// webbläsaren saknas (CI). Spelvyn lägger tillståndet i window.__hemligt.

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
  if (!pw) { skal = 'Playwright saknas, G10-spelet testas lokalt'; return; }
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

test('G10: lägesvalet har Hemligt uppdrag och hemligt.js laddas', () => {
  assert.match(HTML, /<select id="lage"[^>]*>/);
  assert.match(HTML, /<option value="passa" selected>Passa tecknet<\/option>/);
  assert.match(HTML, /<option value="hemligt">Hemligt uppdrag<\/option>/);
  assert.match(HTML, /<script src="\.\/hemligt\.js"><\/script>/);
});

test('G10: hemligt.js laddas före skriptet som använder det', () => {
  const laddas = HTML.indexOf('<script src="./hemligt.js"></script>');
  const anvands = HTML.indexOf('window.Hemligt');
  assert.ok(laddas > 0 && anvands > 0 && laddas < anvands, 'hemligt.js ska laddas före koden som läser window.Hemligt');
});

test('G10: uppdraget ligger dolt i HTML och knapparna finns', () => {
  assert.match(HTML, /<p id="hemligt-uppdrag"[^>]*\bhidden\b[^>]*><\/p>/, 'uppdragstexten ska vara dold från början');
  assert.match(HTML, /id="hemligtVisa"[^>]*aria-pressed="false"[^>]*>Visa uppdraget<\/button>/);
  assert.match(HTML, /id="hemligtLaggNer"[^>]*>Lägg ner mobilen<\/button>/);
  assert.match(HTML, /id="hemligtLyckades"[^>]*>Lyckades<\/button>/);
  assert.match(HTML, /id="hemligtAvslojat"[^>]*>Avslöjat<\/button>/);
  assert.match(HTML, /id="hemligt-stallning"/);
  assert.match(HTML, /const VYER = \[[^\]]*'hemligt'[^\]]*\]/);
  assert.match(HTML, /window\.__hemligt = /);
});

test('G10: app/hemligt.js ligger i precachen i app/sw.js', () => {
  const { FILER } = require('../app/sw.js');
  assert.ok(FILER.includes('./hemligt.js'), 'hemligt.js saknas i FILER');
  assert.ok(fs.existsSync(path.join(ROT, 'app', 'hemligt.js')));
});

async function startaHemligt(sida) {
  await sida.goto(bas + '/app/index.html');
  await sida.waitForSelector('#starta');
  await sida.waitForTimeout(300);
  const falt = sida.locator('#namnlista input[type="text"]');
  await falt.nth(0).fill('Anna');
  await falt.nth(1).fill('Bo');
  await sida.selectOption('#lage', 'hemligt');
  await sida.click('#starta');
}

test('G10: en runda går från uppdrag till ställning, och uppdraget syns bara efter ett tryck', async (t) => {
  if (skal) return t.skip(skal);
  const ctx = await webblasare.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const sida = await ctx.newPage();
  const fel = [];
  sida.on('pageerror', (e) => fel.push(String(e)));
  await startaHemligt(sida);

  // Passa-skärmen: Anna har turen och inget uppdrag är draget eller synligt.
  await sida.waitForSelector('#redo:visible', { timeout: 5000 });
  assert.match(await sida.textContent('#passaText'), /Anna/);
  let h = await sida.evaluate(() => window.__hemligt);
  assert.strictEqual(h.fas, 'dra');
  assert.strictEqual(h.uppdrag, null);
  await sida.click('#redo');
  await sida.waitForSelector('#hemligt:not([hidden])');
  h = await sida.evaluate(() => window.__hemligt);
  assert.strictEqual(h.fas, 'uppdrag');
  assert.strictEqual(h.agent, 'Anna');
  assert.ok(h.uppdrag);

  // Uppdraget syns inte i sidan förrän spelaren trycker på Visa uppdraget.
  assert.strictEqual(await sida.isVisible('#hemligt-uppdrag'), false);
  assert.ok(!(await sida.textContent('#hemligt')).includes(h.uppdrag), 'uppdragstexten får inte ligga i sidan');
  await sida.click('#hemligtVisa');
  assert.strictEqual(await sida.isVisible('#hemligt-uppdrag'), true);
  assert.strictEqual((await sida.textContent('#hemligt-uppdrag')).trim(), h.uppdrag);
  assert.strictEqual(await sida.getAttribute('#hemligtVisa', 'aria-pressed'), 'true');
  await sida.click('#hemligtVisa');
  assert.strictEqual(await sida.isVisible('#hemligt-uppdrag'), false);
  assert.ok(!(await sida.textContent('#hemligt')).includes(h.uppdrag), 'uppdraget ska döljas igen');

  // Visa och lägg ner: uppdraget döljs och utfallsknapparna visas.
  await sida.click('#hemligtVisa');
  await sida.click('#hemligtLaggNer');
  assert.strictEqual(await sida.isVisible('#hemligt-uppdrag'), false);
  assert.strictEqual(await sida.isVisible('#hemligtVisa'), false);
  assert.strictEqual(await sida.isVisible('#hemligtLyckades'), true);
  assert.strictEqual((await sida.evaluate(() => window.__hemligt)).fas, 'spelar');

  // Lyckades: Anna får ett poäng och ställningen visas.
  await sida.click('#hemligtLyckades');
  h = await sida.evaluate(() => window.__hemligt);
  assert.strictEqual(h.fas, 'stallning');
  assert.deepStrictEqual(h.poang, { Anna: 1, Bo: 0 });
  assert.strictEqual(await sida.isVisible('#hemligt-stallning'), true);
  assert.match(await sida.textContent('#hemligt-lista'), /Anna.*1 p.*Bo.*0 p/s);

  // Nästa: Bo har turen, avslöjas uppdraget går poängen till Anna.
  await sida.click('#hemligtNasta');
  await sida.waitForSelector('#passa:not([hidden])');
  assert.match(await sida.textContent('#passaText'), /Bo/);
  await sida.click('#redo');
  await sida.waitForSelector('#hemligt:not([hidden])');
  await sida.click('#hemligtLaggNer');
  await sida.click('#hemligtAvslojat');
  h = await sida.evaluate(() => window.__hemligt);
  assert.strictEqual(h.fas, 'stallning');
  assert.deepStrictEqual(h.poang, { Anna: 2, Bo: 0 });
  assert.deepStrictEqual(fel, []);
  await ctx.close();
});

test('G10: med läget Passa tecknet finns inget hemligt uppdrag', async (t) => {
  if (skal) return t.skip(skal);
  const ctx = await webblasare.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const sida = await ctx.newPage();
  await sida.goto(bas + '/app/index.html');
  await sida.waitForSelector('#starta');
  await sida.waitForTimeout(300);
  await sida.click('#starta');
  await sida.click('#redo');
  await sida.waitForSelector('#spelvy:not([hidden])', { timeout: 5000 });
  assert.strictEqual(await sida.evaluate(() => window.__hemligt || null), null);
  assert.strictEqual(await sida.isVisible('#hemligt'), false);
  await ctx.close();
});
