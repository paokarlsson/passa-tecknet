'use strict';
// U7: bomben syns i skärmens kant, känns oavsett ljudet och smäller synligt.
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

async function starta({ reducedMotion = 'no-preference', vibration = true } = {}) {
  const ctx = await webblasare.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', reducedMotion });
  await ctx.addInitScript(() => {
    window.__vibrationer = [];
    Object.defineProperty(navigator, 'vibrate', { value: (ms) => { window.__vibrationer.push(ms); return true; }, configurable: true });
  });
  const sida = await ctx.newPage();
  sida.konsolfel = [];
  sida.on('pageerror', (e) => sida.konsolfel.push(String(e)));
  await sida.goto(bas + '/app/index.html');
  await sida.click('#lage-spel');
  await sida.waitForSelector('#starta');
  await sida.waitForTimeout(300);
  if (!vibration) { await sida.click('#installningar summary'); await sida.uncheck('#vibration'); }
  await sida.click('#starta');
  return sida;
}
const { svaraRatt } = require('./hjalp/match.js');
const slut = async (sida) => { assert.deepStrictEqual(sida.konsolfel, []); await sida.context().close(); };
const kant = (sida) => sida.evaluate(() => Number(getComputedStyle(document.getElementById('bombkant')).opacity));
/**
 * Kantens opacitet vid nästa slag, utan övergången. Slaget varar bara 150 ms, så på en maskin som ritar
 * långsamt (CI) hinner övergången inte alltid fram till en bildruta. Ger -1 om inget slag kommer.
 */
const kantVidSlag = (sida) => sida.evaluate(() => new Promise((klar) => {
  const el = document.getElementById('bombkant');
  const vakt = new MutationObserver(() => {
    if (!document.body.classList.contains('puls')) return;
    el.style.transition = 'none';
    const varde = Number(getComputedStyle(el).opacity);
    el.style.transition = '';
    avsluta(varde);
  });
  const avsluta = (v) => { vakt.disconnect(); clearTimeout(frist); klar(v); };
  const frist = setTimeout(() => avsluta(-1), 30000);
  vakt.observe(document.body, { attributes: true, attributeFilter: ['class'] });
}));
/** Låter bomben ha lite tid kvar av en lång stubin. */
const kort = (sida, kvar) => sida.evaluate((k) => { Object.assign(window.__spel.bomb, { stubin: 30000, kvar: k, startad: performance.now() }); }, kvar);

test('U7: kanten syns när bomben tickar, också när mobilen skickas (S1), men inte före första frågan', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await starta();
  await sida.waitForTimeout(400);
  assert.strictEqual(await kant(sida), 0);
  assert.ok(await sida.isHidden('#passa-bomb'));
  await sida.click('#redo');
  await sida.waitForSelector('body.bomb-aktiv');
  assert.ok(await kantVidSlag(sida) > 0.8, 'kanten syns vid slaget');
  await svaraRatt(sida);
  assert.strictEqual((await sida.textContent('#passa-bomb')).trim(), 'Bomben tickar!');
  assert.ok(await sida.isVisible('#passa-bomb'));
  await sida.waitForTimeout(400);
  assert.ok(await sida.evaluate(() => document.body.classList.contains('bomb-aktiv')));
  assert.ok(await kantVidSlag(sida) > 0.8, 'kanten syns vid slaget');
  assert.ok((await sida.evaluate(() => window.__vibrationer)).includes(40), 'vibrerar fast ljudet är av');
  await slut(sida);
});

test('U7: pulsen blinkar aldrig mer än tre gånger på en sekund (WCAG 2.3.1)', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await starta();
  await sida.click('#redo');
  await sida.evaluate(() => {
    window.__slag = [];
    let forra = false;
    new MutationObserver(() => {
      const nu = document.body.classList.contains('puls');
      if (nu && !forra) window.__slag.push(performance.now());
      forra = nu;
    }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  });
  await kort(sida, 3000);
  await sida.waitForTimeout(2600);
  const slag = await sida.evaluate(() => window.__slag);
  assert.ok(slag.length >= 4, `${slag.length} slag`);
  for (let i = 3; i < slag.length; i++) assert.ok(slag[i] - slag[i - 3] > 1000, 'högst tre slag per sekund');
  await slut(sida);
});

test('U7: smällen visar PANG! och vibrerar', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await starta();
  await sida.click('#redo');
  await kort(sida, 100);
  await sida.waitForSelector('#blixt.small');
  assert.strictEqual(await sida.textContent('#blixt'), 'PANG!');
  await sida.waitForFunction(() => window.__vibrationer.some((v) => Array.isArray(v)));
  await sida.waitForSelector('#nasta:not([hidden])');
  await sida.waitForSelector('#blixt', { state: 'hidden' });
  await slut(sida);
});

test('U7: avstängd vibration sparas och gäller', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await starta({ vibration: false });
  await sida.click('#redo');
  await kort(sida, 1500);
  await sida.waitForSelector('#nasta:not([hidden])');
  assert.deepStrictEqual(await sida.evaluate(() => window.__vibrationer), []);
  assert.strictEqual(await sida.evaluate(() => window.Installningar.las().vibration), false);
  await slut(sida);
});

test('U7: vid minskad rörelse blinkar inget, kanten blir stadigt rödare', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await starta({ reducedMotion: 'reduce' });
  await sida.click('#redo');
  await sida.waitForSelector('body.puls-lugn');
  await kort(sida, 6000);
  await sida.waitForTimeout(2500);
  const a = await kant(sida);
  assert.ok(a > 0.7, `kanten är ${a}`);
  assert.strictEqual(await sida.evaluate(() => document.body.classList.contains('puls')), false);
  await kort(sida, 50);
  await sida.waitForSelector('#nasta:not([hidden])');
  assert.ok(await sida.isHidden('#blixt'));
  await slut(sida);
});
