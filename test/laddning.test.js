'use strict';
// Väntan (app/laddning.js): rutan med bollarna syns medan motorn och tecknen hämtas, försvinner när sidan
// är klar och byts mot ett felmeddelande när en modul inte går att hämta.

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


const SIDOR = [
  { url: '/app/index.html', klar: '#lage-spel' },
  { url: '/app/plugg.html', klar: '#borja:not([disabled])' },
  { url: '/app/personer.html', klar: '#personlista li' },
  { url: '/app/meningar.html', klar: '#borja' },
  { url: '/app/bokstaver.html', klar: '#bokstavslista button' },
  { url: '/app/samtal.html', klar: '#samtalslista button' },
  { url: '/app/sjalvtest.html', klar: '#start' },
  { url: '/app/klassrum.html', klar: '#inga-granskade' },
];
const MOTOR = '**/three.module.min.js';

async function nySida(t) {
  if (skal) { t.skip(skal); return null; }
  const ctx = await webblasare.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  t.after(() => ctx.close());
  return ctx.newPage();
}

for (const { url, klar } of SIDOR) {
  test(`${url}: väntan syns tills sidan är klar`, async (t) => {
    const sida = await nySida(t);
    if (!sida) return;
    let slapp;
    const grind = new Promise((r) => { slapp = r; });
    await sida.route(MOTOR, async (route) => { await grind; await route.continue(); });
    await sida.goto(bas + url, { waitUntil: 'commit' });
    await sida.waitForSelector('#laddar', { state: 'visible' });
    assert.match(await sida.textContent('#laddar'), /Hämtar/);
    assert.ok(await sida.isHidden('#laddfel'));
    slapp();
    await sida.waitForSelector(klar, { state: 'visible' });
    assert.ok(await sida.isHidden('#laddar'));
    assert.ok(await sida.isHidden('#laddfel'));
  });

  test(`${url}: går motorn inte att hämta visas felet i stället för väntan`, async (t) => {
    const sida = await nySida(t);
    if (!sida) return;
    await sida.route(MOTOR, (route) => route.abort());
    await sida.goto(bas + url, { waitUntil: 'commit' });
    await sida.waitForSelector('#laddfel', { state: 'visible' });
    assert.ok(await sida.isHidden('#laddar'));
  });
}

for (const fil of ['**/three.module.min.js', '**/plugg.js', '**/data/omfang.json']) {
  test(`Pluggkort: när ${fil.slice(3)} fastnar kommer ett besked, och Försök igen laddar om sidan`, async (t) => {
    const sida = await nySida(t);
    if (!sida) return;
    await sida.clock.install();
    let fastnat, hanger = true;
    const natt = new Promise((r) => { fastnat = r; });
    // Varken svar eller fel, som på ett svagt mobilnät.
    await sida.route(fil, (route) => { if (hanger) fastnat(); else route.continue(); });
    await sida.goto(bas + '/app/plugg.html', { waitUntil: 'commit' });
    await sida.waitForSelector('#laddar', { state: 'visible' });
    await natt;
    await sida.waitForFunction(() => window.Laddning);
    await sida.clock.runFor(7000);
    assert.strictEqual(await sida.locator('.laddsegt').count(), 0, 'inget besked under en vanlig väntan');
    await sida.clock.runFor(1500);
    assert.match(await sida.textContent('.laddsegt'), /långsamt/);
    hanger = false;
    await sida.clock.resume();
    await sida.click('.laddsegt button');
    await sida.waitForSelector('#borja:not([disabled])');
    assert.ok(await sida.isHidden('#laddar'));
  });
}

test('Pluggkort: kommer det som var segt fram till slut försvinner beskedet', async (t) => {
  const sida = await nySida(t);
  if (!sida) return;
  await sida.clock.install();
  let slapp, fastnat;
  const grind = new Promise((r) => { slapp = r; }), natt = new Promise((r) => { fastnat = r; });
  await sida.route(MOTOR, async (route) => { fastnat(); await grind; await route.continue(); });
  await sida.goto(bas + '/app/plugg.html', { waitUntil: 'commit' });
  await natt;
  await sida.waitForFunction(() => window.Laddning);
  await sida.clock.runFor(9000);
  await sida.waitForSelector('.laddsegt', { state: 'visible' });
  await sida.clock.resume();
  slapp();
  await sida.waitForSelector('#borja:not([disabled])');
  assert.ok(await sida.isHidden('#laddar'));
});

test('Pluggkort: kraschar ett skript under väntan kommer beskedet direkt', async (t) => {
  const sida = await nySida(t);
  if (!sida) return;
  // En modul från en annan version saknar något som sidan importerar: då körs ingen av sidans egen kod.
  await sida.route('**/motor/index.js', (route) => route.fulfill({ contentType: 'text/javascript', body: 'export const Tecken = {};' }));
  await sida.goto(bas + '/app/plugg.html', { waitUntil: 'commit' });
  await sida.waitForSelector('.laddsegt', { state: 'visible', timeout: 6000 });
  assert.match(await sida.textContent('.laddsegt'), /Något gick fel/);
});

test('spelet: Ladda om fungerar även när motorn inte gick att hämta', async (t) => {
  const sida = await nySida(t);
  if (!sida) return;
  await sida.route(MOTOR, (route) => route.abort());
  await sida.goto(bas + '/app/index.html', { waitUntil: 'commit' });
  await sida.waitForSelector('#laddfel', { state: 'visible' });
  await sida.unroute(MOTOR);
  await sida.click('#laddaOm');
  await sida.waitForSelector('#lage-spel', { state: 'visible' });
});

test('Pluggkort: knappen snurrar medan ett nyvalt ämne hämtas', async (t) => {
  const sida = await nySida(t);
  if (!sida) return;
  await sida.addInitScript(() => localStorage.setItem('pluggkort-v1', JSON.stringify({ valda: ['djur'], lador: [] })));
  let slapp;
  const grind = new Promise((r) => { slapp = r; });
  await sida.route('**/kategorier/farger.json', async (route) => { await grind; await route.continue(); });
  await sida.goto(bas + '/app/plugg.html');
  await sida.waitForSelector('#borja:not([disabled])');
  await sida.check('#amne-farger');
  await sida.waitForSelector('#borja[aria-busy="true"]');
  assert.match(await sida.textContent('#borja-hint'), /Hämtar/);
  slapp();
  await sida.waitForSelector('#borja:not([aria-busy])');
  assert.doesNotMatch(await sida.textContent('#borja-hint'), /Hämtar/);
});

test('Svåraste tecknen: säger inte att statistik saknas medan listan hämtas', async (t) => {
  const sida = await nySida(t);
  if (!sida) return;
  await sida.addInitScript(() => localStorage.setItem('passa-tecknet:statistik', JSON.stringify({ hej: { ratt: 1, totalt: 4 } })));
  let slapp;
  const grind = new Promise((r) => { slapp = r; });
  await sida.route('**/data/tecken.json', async (route) => { await grind; await route.continue(); });
  await sida.goto(bas + '/app/svarast.html');
  await sida.waitForSelector('#hamtar', { state: 'visible' });
  assert.ok(await sida.isHidden('#tom'));
  slapp();
  await sida.waitForSelector('#lista li');
  assert.ok(await sida.isHidden('#hamtar'));
});
