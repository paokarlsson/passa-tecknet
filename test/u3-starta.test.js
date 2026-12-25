'use strict';
// U3: Starta är alltid nära på spelarsidan. U5: Dölj utkast syns bara när det finns granskade tecken.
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

async function oppna({ bredd = 390, hojd = 844, granskning = null } = {}) {
  const ctx = await webblasare.newContext({ viewport: { width: bredd, height: hojd }, serviceWorkers: 'block' });
  const sida = await ctx.newPage();
  sida.konsolfel = [];
  sida.on('pageerror', (e) => sida.konsolfel.push(String(e)));
  if (granskning) await sida.route('**/granskning.json*', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(granskning) }));
  await sida.goto(bas + '/app/index.html');
  await sida.click('#lage-spel');
  await sida.waitForSelector('#starta');
  await sida.waitForTimeout(300);
  return sida;
}
const slut = async (sida) => { assert.deepStrictEqual(sida.konsolfel, []); await sida.context().close(); };

test('U3: Starta syns direkt och medan man rullar, och täcker inte det som har fokus', async (t) => {
  if (skal) return t.skip(skal);
  for (const [bredd, hojd] of [[390, 844], [320, 568]]) {
    const sida = await oppna({ bredd, hojd });
    for (const y of [0, 300, 700]) {
      await sida.evaluate((v) => scrollTo(0, v), y);
      const r = await sida.locator('#starta').boundingBox();
      assert.ok(r.y >= 0 && r.y + r.height <= hojd, `${bredd}: vid ${y} ligger Starta på ${r.y}`);
    }
    await sida.evaluate(() => { scrollTo(0, 0); document.querySelector('#namnlista input').focus(); });
    for (let i = 0; i < 25; i++) {
      await sida.keyboard.press('Tab');
      const m = await sida.evaluate(() => {
        const e = document.activeElement, fot = document.getElementById('starta-fot');
        if (!fot.parentElement.contains(e) || fot.contains(e)) return null;
        return { namn: e.id || e.textContent.trim(), ner: e.getBoundingClientRect().bottom, fot: fot.getBoundingClientRect().top };
      });
      if (m) assert.ok(m.ner <= m.fot + 1, `${bredd}: ${m.namn} ligger bakom Starta (${m.ner} > ${m.fot})`);
    }
    await slut(sida);
  }
});

test('U3: på en mycket låg skärm ligger Starta sist i sidan', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await oppna({ bredd: 640, hojd: 360 });
  assert.strictEqual(await sida.evaluate(() => getComputedStyle(document.getElementById('starta-fot')).position), 'static');
  await slut(sida);
});

test('U5: Dölj utkast är gömt tills det finns granskade tecken', async (t) => {
  if (skal) return t.skip(skal);
  let sida = await oppna({ granskning: { tecken: {} } });
  await sida.click('#installningar summary');
  assert.ok(await sida.isHidden('#doljUtkast'));
  await slut(sida);
  sida = await oppna({ granskning: { tecken: { hej: { status: 'godkant' }, tack: { status: 'godkant' } } } });
  await sida.click('#installningar summary');
  assert.ok(await sida.isVisible('#doljUtkast'));
  await slut(sida);
});
