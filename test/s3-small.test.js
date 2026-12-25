'use strict';
// S3: smällen har en egen skärm med namn, liv och facit, och bomben tickar bara medan en fråga väntar på svar.
// Playwright-delen följer test/h2-spel.test.js och hoppar över där webbläsaren saknas.

const { test, before, after } = require('node:test');
const assert = require('node:assert');
const { valjSort } = require('./hjalp/sort.js');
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

const TAGGAR = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

async function starta({ spelare = ['Ada', 'Bo'], bredd = 390, hojd = 844, sort = null, reducedMotion = 'no-preference' } = {}) {
  const ctx = await webblasare.newContext({ viewport: { width: bredd, height: hojd }, serviceWorkers: 'block', reducedMotion });
  const sida = await ctx.newPage();
  sida.konsolfel = [];
  sida.on('pageerror', (e) => sida.konsolfel.push(String(e)));
  await sida.goto(bas + '/app/index.html');
  await sida.click('#lage-spel');
  await sida.waitForSelector('#starta');
  await sida.waitForTimeout(300);
  while (await sida.locator('#namnlista li').count() < spelare.length) await sida.click('#laggTill');
  for (const [i, n] of spelare.entries()) await sida.locator('#namnlista li input').nth(i).fill(n);
  if (sort) await valjSort(sida, sort);
  await sida.click('#starta');
  await sida.click('#redo');
  await sida.waitForSelector('#spelvy:not([hidden])');
  return sida;
}
const slut = async (sida) => { assert.deepStrictEqual(sida.konsolfel, []); await sida.context().close(); };
const bomb = (sida) => sida.evaluate(() => ({ ...window.__spel.bomb }));
const small = async (sida) => {
  await sida.evaluate(() => Object.assign(window.__spel.bomb, { stubin: 30000, kvar: 50, startad: performance.now() }));
  await sida.waitForSelector('#spelvy.smallt');
};
const nasta = async (sida) => { await sida.waitForSelector('#nasta:not([aria-disabled])'); await sida.click('#nasta'); };

test('S3: smällen visar namnet, facit och allas liv, och sedan går mobilen vidare', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await starta({ spelare: ['Ada', 'Bo', 'Cem'] });
  const ord = await sida.evaluate(() => document.querySelector(`#svar button[data-id="${window.__spel.fraga.tecken}"]`).textContent);
  await small(sida);
  assert.ok(await sida.isVisible('#smallhuvud h2'));
  assert.strictEqual(await sida.textContent('#small-vem'), 'Ada tappade ett liv');
  assert.strictEqual(await sida.textContent('#aterkoppling'), `Det var «${ord}»`);
  assert.deepStrictEqual(await sida.$$eval('#small-liv li', (l) => l.map((x) => x.textContent)), ['Ada2 liv', 'Bo3 liv', 'Cem3 liv']);
  assert.strictEqual(await sida.locator('#small-liv .borta').count(), 1);
  for (const id of ['#svar', '#seIgen', '#frikort', '#poang-liv']) assert.ok(await sida.isHidden(id), id);
  assert.ok(await sida.isVisible('#duk'));
  assert.ok(await sida.isVisible('#paus'));
  assert.strictEqual(await sida.evaluate(() => document.activeElement.id), 'nasta');
  assert.strictEqual(await sida.getAttribute('#nasta', 'aria-describedby'), 'small-vem');
  await nasta(sida);
  assert.strictEqual(await sida.textContent('#passaText'), 'Ge mobilen till Bo');
  assert.strictEqual(await sida.textContent('#smallText'), '');
  assert.strictEqual(await sida.evaluate(() => document.body.classList.contains('smallt')), false);
  await sida.click('#redo');
  assert.ok(await sida.isVisible('#svar'));
  assert.ok(await sida.isHidden('#smallhuvud'));
  assert.notStrictEqual((await bomb(sida)).startad, null, 'en ny bomb tickar');
  await slut(sida);
});

test('S3: ett tryck i samma ögonblick som smällen hoppar inte förbi skärmen', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await starta();
  await small(sida);
  await sida.evaluate(() => document.getElementById('nasta').click());
  assert.ok(await sida.isVisible('#spelvy.smallt'));
  await nasta(sida);
  assert.ok(await sida.isVisible('#passa'));
  await slut(sida);
});

test('S3: bomben står still under facit och överlämning, och tickar vidare när nästa tecken visas', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await starta();
  await sida.evaluate(() => Object.assign(window.__spel.bomb, { stubin: 30000, kvar: 1500, startad: performance.now() }));
  await sida.click('#svar button');
  const kvar = (await bomb(sida)).kvar;
  assert.ok(kvar > 0 && kvar <= 1500);
  await sida.waitForTimeout(1800);
  assert.ok(await sida.isHidden('#smallhuvud'), 'ingen smäll under facit');
  // Pausrutan och feedbackrutan startar inte bomben under facit.
  await sida.click('#paus'); await sida.click('#paus-fortsatt');
  assert.strictEqual((await bomb(sida)).startad, null);
  await sida.click('#nasta');
  await sida.click('#paus-passa'); await sida.click('#paus-fortsatt');
  await sida.waitForTimeout(1800);
  assert.ok(await sida.isVisible('#passa'), 'ingen smäll under överlämningen');
  assert.deepStrictEqual(await bomb(sida), { stubin: 30000, kvar, startad: null });
  await sida.click('#redo');
  assert.notStrictEqual((await bomb(sida)).startad, null);
  await sida.waitForSelector('#spelvy.smallt');
  assert.strictEqual(await sida.textContent('#small-vem'), 'Bo tappade ett liv');
  await slut(sida);
});

test('S3: smällen som avgör matchen säger att spelaren är ute och leder till resultatet', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await starta();
  await sida.evaluate(() => { window.__spel.spelare[0].liv = 1; });
  await small(sida);
  assert.strictEqual(await sida.textContent('#small-vem'), 'Ada är ute!');
  assert.strictEqual(await sida.textContent('#nasta'), 'Se resultat');
  await nasta(sida);
  assert.strictEqual(await sida.textContent('#slutText'), 'Bo vann!');
  await slut(sida);
});

test('S3: smällskärmen fungerar i varje sort och klarar axe', async (t) => {
  if (skal) return t.skip(skal);
  const forsta = await starta();
  const sorter = await forsta.$$eval('#sort input:not([disabled])', (o) => o.map((x) => x.value));
  await slut(forsta);
  await Promise.all(sorter.map(async (sort) => {
    const sida = await starta({ sort });
    await small(sida);
    assert.ok(await sida.isVisible('#nasta'), sort);
    assert.ok(await sida.isHidden('#svar'), sort);
    if (sort === 'vanlig') {
      await sida.waitForSelector('#blixt', { state: 'hidden' });
      await sida.addScriptTag({ path: require.resolve('axe-core') });
      const fel = await sida.evaluate(async (v) => (await window.axe.run(document, { runOnly: { type: 'tag', values: v } })).violations.map((x) => x.id), TAGGAR);
      assert.deepStrictEqual(fel, []);
    }
    await slut(sida);
  }));
});

test('S3: smällskärmen ryms på 320x568 med fyra spelare, och åtta ryms på 390x844', async (t) => {
  if (skal) return t.skip(skal);
  const namn = ['Ada', 'Bo', 'Alexandra-Marie', 'Cem', 'Disa', 'Elin', 'Farid', 'Gun'];
  for (const [bredd, hojd, antal] of [[320, 568, 4], [390, 844, 8]]) {
    const sida = await starta({ spelare: namn.slice(0, antal), bredd, hojd, reducedMotion: 'reduce' });
    await small(sida);
    const m = await sida.evaluate(() => ({ h: document.documentElement.scrollHeight, b: document.documentElement.scrollWidth }));
    assert.ok(m.h <= hojd && m.b <= bredd, `${bredd}x${hojd}: ${JSON.stringify(m)}`);
    await slut(sida);
  }
});
