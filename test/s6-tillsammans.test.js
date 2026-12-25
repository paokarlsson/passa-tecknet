'use strict';
// S6, L7: alla gör tecknet tillsammans under facit, och den som förlorar en runda väljer nästa sort.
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

const { valjSort } = require('./hjalp/sort.js');
const { utanFrikort, svaraRatt, taMobilen } = require('./hjalp/match.js');

async function spela({ sorter = [], bredd = 390, hojd = 844, bomb = true } = {}) {
  const ctx = await webblasare.newContext({ viewport: { width: bredd, height: hojd }, serviceWorkers: 'block' });
  const sida = await ctx.newPage();
  sida.konsolfel = [];
  sida.on('pageerror', (e) => sida.konsolfel.push(String(e)));
  await sida.goto(bas + '/app/index.html');
  await sida.click('#lage-spel');
  await sida.waitForSelector('#starta');
  await sida.waitForTimeout(300);
  if (sorter.length) await valjSort(sida, sorter[0]);
  for (const s of sorter.slice(1)) await sida.check(`#sort-${s}`);
  if (!bomb) await sida.click('#tidsgrans-av');
  await sida.click('#starta');
  await utanFrikort(sida);
  if (await sida.isVisible('#redo')) await sida.click('#redo');
  await sida.waitForSelector('#spelvy:not([hidden])');
  return sida;
}
const slut = async (sida) => { assert.deepStrictEqual(sida.konsolfel, []); await sida.context().close(); };
const small = async (sida) => {
  // De långa sorterna tänder bomben först när allt har visats, så testet tänder den.
  await sida.evaluate(() => { const b = window.__spel.bomb; if (b.stubin === null) b.stubin = 1000; b.kvar = 1; if (b.startad === null) b.startad = performance.now(); });
  await sida.waitForSelector('#spelvy.smallt');
};
const harFigur = (sida) => sida.evaluate(() => !!window.__visning);

test('S6: Gör tecknet tillsammans syns under facit, men inte under frågan', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await spela({ bomb: false });
  await sida.waitForTimeout(400);
  if (!(await harFigur(sida))) { await slut(sida); return t.skip('WebGL saknas'); }
  assert.ok(await sida.isHidden('#tillsammans'));
  await sida.click('#svar .svarsknapp');
  assert.strictEqual(await sida.textContent('#tillsammans'), 'Gör tecknet tillsammans!');
  assert.ok(await sida.isVisible('#tillsammans'));
  const liten = await spela({ bredd: 320, hojd: 568, bomb: false });
  await liten.click('#svar .svarsknapp');
  const n = await liten.locator('#nasta').boundingBox();
  assert.ok(n.y + n.height <= 568, `Nästa slutar vid ${n.y + n.height}`);
  await slut(liten);
  await sida.click('#nasta');
  await sida.click('#redo');
  assert.ok(await sida.isHidden('#tillsammans'));
  await slut(sida);
});

test('S6: med flera sorter väljer den som förlorade vad hela nästa runda blir', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await spela({ sorter: ['vanlig', 'bokstavera'] });
  await small(sida);
  assert.match(await sida.textContent('#valjsort-rubrik'), /väljer nästa runda$/);
  assert.ok(await sida.getByRole('radio', { name: 'Blandat' }).isChecked());
  await sida.getByRole('radio', { name: 'Bokstavera' }).check();
  await sida.click('#nasta:not([aria-disabled])');
  assert.match(await sida.textContent('#rundtext'), /Hela rundan: Bokstavera\./);
  for (let i = 0; i < 4; i++) {
    await taMobilen(sida);
    assert.ok(await sida.evaluate(() => !!window.__spel.fraga.bokstavera), `fråga ${i}`);
    await svaraRatt(sida);
    assert.ok(await sida.isVisible('#passa'));
  }
  // Valet följer med när matchen pausas.
  assert.strictEqual(await sida.evaluate(() => JSON.parse(localStorage.getItem('passa-tecknet-match') || '{}').rundSort || null), 'bokstavera');
  await taMobilen(sida);
  await small(sida);
  await sida.click('#nasta:not([aria-disabled])');
  assert.doesNotMatch(await sida.textContent('#rundtext'), /Hela rundan/, 'nästa runda är blandad igen');
  await slut(sida);
});

test('S6: med en sort finns inget val, och skärmen med val ryms på 390x844', async (t) => {
  if (skal) return t.skip(skal);
  const en = await spela();
  await small(en);
  assert.ok(await en.isHidden('#valjsort'));
  await slut(en);
  const sida = await spela({ sorter: ['vanlig', 'udda', 'fragaellerinte', 'svaraitecken'] });
  await small(sida);
  assert.strictEqual(await sida.locator('#valjsort input').count(), 4);
  assert.ok((await sida.evaluate(() => document.documentElement.scrollHeight)) <= 844);
  for (const r of await sida.locator('#valjsort label').all()) assert.ok((await r.boundingBox()).height >= 44);
  await slut(sida);
});
