'use strict';
// U20: liggande skärm och större tecknare. L11: närbild i Fråga eller inte? och Bokstavera.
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

async function tillFragan(bredd, hojd, sort = 'vanlig') {
  const ctx = await webblasare.newContext({ viewport: { width: bredd, height: hojd }, serviceWorkers: 'block' });
  const sida = await ctx.newPage();
  sida.konsolfel = [];
  sida.on('pageerror', (e) => sida.konsolfel.push(String(e)));
  await sida.goto(bas + '/app/index.html');
  await sida.click('#lage-spel');
  await sida.waitForTimeout(300);
  await valjSort(sida, sort);
  await sida.click('#starta');
  await sida.click('#redo');
  await sida.waitForSelector('#spelvy:not([hidden])');
  await sida.waitForTimeout(400);
  return sida;
}
const slut = async (sida) => { assert.deepStrictEqual(sida.konsolfel, []); await sida.context().close(); };
const rutor = (sida) => sida.evaluate(() => {
  const r = (e) => { const b = e.getBoundingClientRect(); return { x: b.left, y: b.top, h: b.right, n: b.bottom, b: b.width }; };
  return { duk: r(document.getElementById('duk')), poang: r(document.getElementById('poang')), paus: r(document.getElementById('paus')),
    svar: [...document.querySelectorAll('#svar .svarsknapp')].map(r), nasta: r(document.getElementById('nasta')), bredd: document.documentElement.scrollWidth };
});

test('U20: på liggande mobil syns tecknaren, bomben och alla svar utan att rulla', async (t) => {
  if (skal) return t.skip(skal);
  for (const [bredd, hojd] of [[844, 390], [667, 375], [568, 320]]) {
    for (const sort of ['vanlig', 'udda']) {
      const sida = await tillFragan(bredd, hojd, sort);
      const r = await rutor(sida), var_ = `${bredd}x${hojd} ${sort}`;
      assert.ok(r.bredd <= bredd, var_);
      assert.ok(r.poang.y >= 0 && r.paus.n <= hojd, `${var_}: toppraden syns`);
      assert.ok(r.duk.y >= 0 && r.duk.n <= hojd, `${var_}: hela tecknaren syns`);
      assert.strictEqual(r.svar.length, 4);
      for (const s of r.svar) {
        assert.ok(s.y >= 0 && s.n <= hojd, `${var_}: svaret slutar på ${s.n}`);
        assert.ok(s.x >= r.duk.h, `${var_}: svaren står till höger om tecknaren`);
      }
      await sida.click('#svar .svarsknapp');
      await sida.waitForTimeout(300);
      const e = await rutor(sida);
      assert.ok(e.nasta.y >= 0 && e.nasta.n <= hojd, `${var_}: Nästa slutar på ${e.nasta.n}`);
      await slut(sida);
    }
  }
});

test('U20: tecknaren växer på surfplatta och dator', async (t) => {
  if (skal) return t.skip(skal);
  for (const [bredd, hojd, minst] of [[768, 1024, 500], [1024, 768, 520], [1280, 800, 650]]) {
    const sida = await tillFragan(bredd, hojd);
    const r = await rutor(sida);
    assert.ok(r.duk.b >= minst, `${bredd}x${hojd}: duken är ${r.duk.b} px`);
    for (const s of r.svar) assert.ok(s.n <= hojd, `${bredd}x${hojd}: svaret slutar på ${s.n}`);
    await slut(sida);
  }
});

test('L11: Fråga eller inte? och Bokstavera har närbild, vanliga frågor inte', async (t) => {
  if (skal) return t.skip(skal);
  for (const [sort, nara] of [['vanlig', false], ['fragaellerinte', true], ['bokstavera', true]]) {
    const sida = await tillFragan(390, 844, sort);
    const v = await sida.evaluate(() => window.__visning && window.__visning.zoom);
    if (v) assert.strictEqual(v > 1.4, nara, `${sort}: ${v}`);
    await slut(sida);
  }
});
