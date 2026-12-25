'use strict';
// Storskärmen i spelet: ett tryck på figuren öppnar den, figuren går att snurra bara där, och smällen stänger den.
// Pluggkortens storskärm testas i test/l3-nytt-tecken.test.js.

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

const { utanFrikort, svaraRatt, svaraFel, haller } = require('./hjalp/match.js');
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
  await utanFrikort(sida);
  await sida.click('#redo');
  await sida.waitForSelector('#spelvy:not([hidden])');
  return sida;
}
const slut = async (sida) => { assert.deepStrictEqual(sida.konsolfel, []); await sida.context().close(); };
const small = async (sida) => {
  await sida.evaluate(() => Object.assign(window.__spel.bomb, { stubin: 30000, kvar: 50, startad: performance.now() }));
  await sida.waitForSelector('#spelvy.smallt');
};

const Stor = require('../app/storskarm.js');

test('Storskärm: vridningen läggs på sidans egen vinkel, och en stående bild zoomas ut', () => {
  assert.deepStrictEqual(Stor.medVridning({ zoom: 0.96, vy: 20, spegel: true }, 30, 800, 400), { zoom: 0.96, vy: -10, spegel: true });
  assert.strictEqual(Stor.medVridning({ zoom: 1 }, 0, 390, 780).zoom, 0.5);
  assert.strictEqual(Stor.inomVarv(190), -170);
  assert.strictEqual(Stor.inomVarv(-190), 170);
  assert.strictEqual(Stor.inomVarv(180), 180);
});

test('Storskärm i spelet: öppnas med ett tryck på figuren, snurrar, klarar axe och stängs med Escape', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await starta();
  await sida.evaluate(() => Object.assign(window.__spel.bomb, { stubin: 600000, kvar: 600000, startad: performance.now() }));
  const tecken = await sida.evaluate(() => window.__spel.fraga.tecken);
  const knapp = await sida.locator('#oppna-stor').boundingBox();
  assert.ok(knapp.width >= 44 && knapp.height >= 44, 'knappen är minst 44x44');
  await sida.click('#duk', { position: { x: 100, y: 100 } });
  const r = await sida.locator('#duk').boundingBox();
  assert.ok(r.width === 390 && r.height > 700, JSON.stringify(r));
  await sida.mouse.move(150, 400); await sida.mouse.down(); await sida.mouse.move(250, 400, { steps: 5 }); await sida.mouse.up();
  assert.strictEqual(await sida.inputValue('#snurra'), '60');
  assert.ok(await sida.isVisible('#storskarm'), 'att släppa fingret stänger inget');
  await sida.addScriptTag({ path: require.resolve('axe-core') });
  const fel = await sida.evaluate(async (taggar) => (await window.axe.run(document, { runOnly: { type: 'tag', values: taggar } })).violations.map((x) => x.id), TAGGAR);
  assert.deepStrictEqual(fel, []);
  await sida.keyboard.press('Escape');
  await sida.waitForSelector('#tecknarkort > #duk + #oppna-stor');
  assert.ok(await sida.isHidden('#storskarm'));
  assert.strictEqual(await sida.inputValue('#snurra'), '0', 'figuren är vänd framåt igen');
  assert.strictEqual(await sida.evaluate(() => window.__spel.fraga.tecken), tecken, 'samma fråga är kvar');
  await slut(sida);
});

test('Storskärm i spelet: bomben tickar vidare och smällen stänger den', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await starta({ spelare: ['Ada', 'Bo', 'Cem'] });
  await sida.click('#oppna-stor');
  assert.ok(await sida.locator('#storskarm > #bombkant').count(), 'pulsen följer med in');
  await small(sida);
  assert.ok(await sida.isHidden('#storskarm'));
  assert.ok(await sida.isVisible('#tecknarkort > #duk'));
  assert.ok(await sida.locator('body > #bombkant').count());
  assert.strictEqual(await sida.evaluate(() => document.activeElement.id), 'nasta', 'fokus ligger på Nästa, som vanligt');
  await slut(sida);
});

test('Storskärm i spelet: bakåt stänger den utan att lämna eller pausa matchen', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await starta();
  await sida.click('#oppna-stor');
  await sida.evaluate(() => history.back());
  await sida.waitForSelector('#storskarm', { state: 'hidden' });
  assert.ok(await sida.isVisible('#tecknarkort > #duk'));
  assert.ok(await sida.isHidden('#pausDialog'));
  await sida.evaluate(() => history.back());
  await sida.waitForSelector('#pausDialog[open]');
  await slut(sida);
});
