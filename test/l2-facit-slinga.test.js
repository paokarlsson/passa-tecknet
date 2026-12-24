'use strict';
// L2: tecknet spelas i slinga under facit, också efter frikort och smäll (app/index.html).
// Playwright-delen följer test/h2-spel.test.js och hoppar över där webbläsaren saknas.

const { test, before, after } = require('node:test');
const assert = require('node:assert');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { execSync } = require('node:child_process');
const { createRequire } = require('node:module');

const ROT = path.join(__dirname, '..');
const VANTA = 90000; // figuren ritas i mjukvara i CI, se test/h4-spel.test.js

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

async function starta({ reducedMotion = 'no-preference', tidsgrans = 'av' } = {}) {
  const ctx = await webblasare.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', reducedMotion });
  await ctx.addInitScript((v) => localStorage.setItem('passa-tecknet-tidsgrans', v), tidsgrans);
  const sida = await ctx.newPage();
  sida.konsolfel = [];
  sida.on('pageerror', (e) => sida.konsolfel.push(String(e)));
  await sida.goto(bas + '/app/index.html');
  await sida.click('#lage-spel');
  await sida.waitForSelector('#starta');
  await sida.waitForTimeout(300);
  await sida.click('#starta');
  await sida.click('#redo');
  await sida.waitForSelector('#spelvy:not([hidden])');
  return sida;
}

const ritar = (sida) => sida.evaluate(() => !!window.__visning);
const slut = async (sida) => {
  assert.deepStrictEqual(sida.konsolfel, []);
  await sida.context().close();
};

test('L2: efter svaret spelas tecknet i slinga, går att pausa och slutar vid Nästa', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await starta();
  await sida.click('#svar button');
  if (await ritar(sida)) {
    await sida.waitForFunction(() => window.__visning.facit && window.__visning.facitVarv >= 1, null, { timeout: VANTA });
    const v = await sida.evaluate(() => window.__visning);
    assert.strictEqual(v.vy, 0, 'facit visas rakt framifrån');
    assert.strictEqual(v.fart, 0.75 * v.installningsFart);
    await sida.click('#facitPaus');
    assert.strictEqual(await sida.textContent('#facitPaus'), 'Spela');
    await sida.waitForTimeout(400);
    const a = await sida.evaluate(() => window.__visning.t);
    await sida.waitForTimeout(400);
    assert.strictEqual(await sida.evaluate(() => window.__visning.t), a, 'pausad figur står still');
  }
  await sida.click('#nasta');
  await sida.click('#redo');
  assert.ok(await sida.isHidden('#facitPaus'));
  if (await ritar(sida)) await sida.waitForFunction(() => window.__visning.facit === false, null, { timeout: VANTA });
  await slut(sida);
});

test('L2: vid minskad rörelse spelas facit en gång utan slinga', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await starta({ reducedMotion: 'reduce' });
  await sida.click('#svar button');
  assert.ok(await sida.isHidden('#facitPaus'));
  if (await ritar(sida)) {
    await sida.waitForFunction(() => window.__visning.facit && window.__visning.t >= window.__visning.slut, null, { timeout: VANTA });
    await sida.waitForTimeout(1200);
    assert.strictEqual(await sida.evaluate(() => window.__visning.facitVarv), 0);
  }
  await slut(sida);
});

test('L2: frikort visar facit innan mobilen går vidare', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await starta();
  const ord = await sida.evaluate(() => document.querySelector(`#svar button[data-id="${window.__spel.fraga.tecken}"]`).textContent);
  await sida.click('#frikort');
  assert.ok(await sida.isVisible('#spelvy'));
  assert.strictEqual(await sida.textContent('#aterkoppling'), `Frikort! Det var «${ord}»`);
  assert.strictEqual(await sida.evaluate(() => window.__spel.haller), 0, 'bomben är kvar hos spelaren');
  await sida.click('#nasta');
  assert.strictEqual(await sida.textContent('#smallText'), 'Frikort! Mobilen går vidare');
  assert.strictEqual(await sida.evaluate(() => window.__spel.haller), 1);
  await slut(sida);
});

test('L2: smäller bomben på en öppen fråga visas facit, sedan passa-skärmen', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await starta({ tidsgrans: 'vanlig' });
  await sida.evaluate(() => { window.__spel.bomb.kvar = 0; window.__spel.bomb.stubin = 1; window.__spel.bomb.startad = 0; });
  await sida.waitForSelector('#nasta:not([hidden])');
  assert.match(await sida.textContent('#aterkoppling'), /^Bomben smällde! Det var «/);
  await sida.click('#nasta');
  assert.match(await sida.textContent('#smallText'), /Bomben smällde/);
  await slut(sida);
});

test('L2: smäller bomben under facit står facit kvar', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await starta({ tidsgrans: 'vanlig' });
  await sida.click('#svar button');
  const besked = await sida.textContent('#aterkoppling');
  await sida.evaluate(() => { window.__spel.bomb.kvar = 0; window.__spel.bomb.stubin = 1; window.__spel.bomb.startad = 0; });
  await sida.waitForFunction(() => /smällde/.test(document.getElementById('aterkoppling').textContent));
  assert.ok(await sida.isVisible('#spelvy'));
  assert.strictEqual(await sida.textContent('#aterkoppling'), `${besked} Bomben smällde!`);
  await sida.click('#nasta');
  assert.match(await sida.textContent('#smallText'), /Bomben smällde/);
  await slut(sida);
});
