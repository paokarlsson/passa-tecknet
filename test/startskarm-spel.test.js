'use strict';
// K-0115: startskärmen visar bara korten; spelarformuläret syns efter tryck på Passa tecknet.
// Playwright-delen följer test/m6-axe.test.js och hoppar över med ett tydligt skäl där webbläsaren saknas.

const { test, before, after } = require('node:test');
const assert = require('node:assert');
const { harSettAlla } = require('./hjalp/plugg.js');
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
  if (!pw) { skal = 'Playwright saknas, startskärmen testas lokalt'; return; }
  try {
    webblasare = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  } catch (e) { skal = 'Playwright saknas (chromium startar inte: ' + String(e.message).split('\n')[0] + ')'; return; }
  server = http.createServer((req, res) => {
    const url = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/\/$/, '/index.html');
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

async function nySida() {
  const ctx = await webblasare.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const sida = await ctx.newPage();
  sida.konsolfel = [];
  sida.on('pageerror', (e) => sida.konsolfel.push(String(e)));
  return sida;
}

const fokus = (sida) => sida.evaluate(() => document.activeElement && document.activeElement.id);

test('K-0115: vid laddning är formuläret dolt och korten syns', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await nySida();
  await sida.goto(bas + '/app/index.html');
  await sida.waitForSelector('#lage-spel:visible');
  for (const sel of ['#lage-spel', '#om-lank', '#flik-plugga']) assert.ok(await sida.isVisible(sel), `${sel} ska synas`);
  for (const sel of ['#spelare-rubrik', '#sort', '#starta', '#namnlista', '#ingress-bomb']) assert.ok(await sida.isHidden(sel), `${sel} ska vara dolt`);
  assert.strictEqual(await sida.getAttribute('#spelinstallning', 'hidden') !== null, true);
  assert.deepStrictEqual(sida.konsolfel, []);
  await sida.context().close();
});

test('Länken Om Passa tecknet ligger längst ner på startskärmen', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await nySida();
  await sida.goto(bas + '/app/index.html');
  await sida.waitForSelector('#lage-spel:visible');
  const lank = await sida.locator('#om-lank').boundingBox();
  for (const sel of ['#lage-rost', '.sidfot p:first-child']) {
    const ruta = await sida.locator(sel).boundingBox();
    assert.ok(ruta.y + ruta.height <= lank.y, `länken ska ligga under ${sel}`);
  }
  assert.ok(lank.height >= 44, 'länken ska vara lätt att träffa');
  await sida.click('#om-lank');
  await sida.waitForURL('**/om.html');
  await sida.context().close();
});

test('K-0115: Passa tecknet visar formuläret och ger rubriken fokus', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await nySida();
  await sida.goto(bas + '/app/index.html');
  await sida.click('#lage-spel');
  await sida.waitForSelector('#starta:visible');
  for (const sel of ['#spelare-rubrik', '#sort', '#starta', '#tillbaka-start', '#ingress-bomb']) assert.ok(await sida.isVisible(sel), `${sel} ska synas`);
  for (const sel of ['#lage-spel', '#flik-plugga']) assert.ok(await sida.isHidden(sel), `${sel} ska vara dolt`);
  assert.strictEqual(await fokus(sida), 'spelare-rubrik');
  assert.deepStrictEqual(sida.konsolfel, []);
  await sida.context().close();
});

test('K-0115: Tillbaka till startskärmen döljer formuläret och ger Passa tecknet fokus', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await nySida();
  await sida.goto(bas + '/app/index.html');
  await sida.click('#lage-spel');
  await sida.waitForSelector('#starta:visible');
  await sida.getByRole('button', { name: 'Tillbaka till startskärmen' }).click();
  for (const sel of ['#spelare-rubrik', '#sort', '#starta']) assert.ok(await sida.isHidden(sel), `${sel} ska vara dolt`);
  for (const sel of ['#lage-spel', '#om-lank', '#flik-plugga']) assert.ok(await sida.isVisible(sel), `${sel} ska synas`);
  assert.strictEqual(await fokus(sida), 'lage-spel');
  // Och formuläret går att öppna igen.
  await sida.click('#lage-spel');
  assert.ok(await sida.isVisible('#starta'));
  assert.deepStrictEqual(sida.konsolfel, []);
  await sida.context().close();
});

test('Tillbakapilen i spelet ligger uppe till vänster, och från Pluggkort leder fliken Spela till startskärmen', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await nySida();
  for (const bredd of [320, 390]) {
    await sida.setViewportSize({ width: bredd, height: 844 });
    await sida.goto(bas + '/app/index.html');
    await sida.click('#lage-spel');
    const pil = sida.getByLabel('Tillbaka till startskärmen');
    await pil.waitFor({ state: 'visible' });
    const ruta = await pil.boundingBox();
    const rubrik = await sida.locator('h1').boundingBox();
    assert.ok(ruta.x < 32 && ruta.y < 32, `${bredd}: pilen ska ligga i vänstra hörnet (${ruta.x}, ${ruta.y})`);
    assert.ok(ruta.width >= 44 && ruta.height >= 44, `${bredd}: pilen ska vara lätt att träffa`);
    assert.ok(ruta.y + ruta.height <= rubrik.y || ruta.x + ruta.width <= rubrik.x, `${bredd}: pilen ska inte täcka rubriken`);
    await pil.click();
    await sida.waitForSelector('#lage-spel:visible');

    await sida.click('#flik-plugga');
    await sida.waitForURL('**/plugg.html');
    const flik = await sida.locator('#flik-spela').boundingBox();
    assert.ok(flik.width >= 44 && flik.height >= 44, `${bredd}: fliken ska vara lätt att träffa`);
    assert.ok(flik.y + flik.height <= 844, `${bredd}: fliken syns utan att rulla`);
    await sida.click('#flik-spela');
    await sida.waitForSelector('#lage-spel:visible');
  }
  assert.deepStrictEqual(sida.konsolfel, []);
  await sida.context().close();
});

test('Flikarna är dolda under en omgång i Pluggkort', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await nySida();
  await harSettAlla(sida);
  await sida.goto(bas + '/app/plugg.html');
  await sida.waitForSelector('#borja:not([disabled])');
  await sida.click('#borja');
  await sida.waitForSelector('#avbryt:visible');
  assert.ok(await sida.isHidden('.flikar'));
  await sida.click('#avbryt');
  await sida.waitForSelector('.flikar', { state: 'visible' });
  await sida.context().close();
});

test('K-0115: Pausad match står kvar bland korten när en match är sparad', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await nySida();
  await sida.goto(bas + '/app/index.html');
  await sida.click('#lage-spel');
  await sida.waitForSelector('#starta:visible');
  await sida.waitForTimeout(300);
  await sida.click('#starta');
  await sida.waitForSelector('#passa:not([hidden])', { timeout: 5000 });
  await sida.goto(bas + '/app/index.html'); // matchen är sparad i localStorage
  await sida.waitForSelector('#fortsatt-kort:visible', { timeout: 5000 });
  assert.ok(await sida.isVisible('#lage-spel'));
  assert.ok(await sida.isHidden('#starta'));
  await sida.context().close();
});
