'use strict';
// L12: svarsloggen, självtestet och sammanfattningen utan namn.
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

const L = require('../app/larlogg.js');
const S = require('../app/spel.js');
const DYGN = 24 * 3600e3;
const T0 = new Date(2026, 11, 25, 20).getTime();
function minne(start) {
  const m = new Map(start);
  return { m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
}

test('L12: loggen sparar tid, sort, facit och valt svar, är begränsad och tål trasigt innehåll', () => {
  const l = minne();
  assert.ok(L.lagg(l, { var: 'spel', typ: 'vanlig', id: 'hej', valt: 'tack', ratt: false }, T0));
  assert.deepStrictEqual(L.las(l), [{ tid: T0, var: 'spel', typ: 'vanlig', id: 'hej', valt: 'tack', ratt: false }]);
  assert.strictEqual(L.lagg(l, { var: 'annat', typ: '', id: 'hej', valt: '', ratt: true }, T0), false);
  l.setItem(L.NYCKEL, JSON.stringify(Array.from({ length: L.MAX }, (_, i) => [i, 'plugg', 'x', 'hej', 'hej', 1])));
  L.lagg(l, { var: 'plugg', typ: 'x', id: 'bil', valt: 'bil', ratt: true }, T0);
  assert.strictEqual(L.las(l).length, L.MAX);
  assert.strictEqual(L.las(l).at(-1).id, 'bil');
  for (const trasig of ['{', '{}', '[1,[2],["x"]]']) assert.deepStrictEqual(L.las(minne([[L.NYCKEL, trasig]])), []);
  assert.deepStrictEqual(L.las(null), []);
  assert.strictEqual(L.lagg(null, { var: 'spel', typ: '', id: 'hej', valt: '', ratt: true }, T0), false);
});

test('L12: spelet loggar varje svar, utan spelarens namn', () => {
  const l = minne();
  const recept = Object.fromEntries(['hej', 'tack', 'bil', 'hus', 'sol'].map((id) => [id, { ord: id }]));
  const spel = S.nyttSpel({ recept, spelare: ['Ada', 'Bo'], bomb: false, statistikLagring: l });
  const f = S.nastaFraga(spel);
  const fel = f.alternativ.find((id) => id !== f.tecken);
  S.svara(spel, fel);
  S.passa(spel);
  const g = S.nastaFraga(spel);
  g.vadsager = { mening: 'jag-dricka-kaffe' }; g.sort = 'vadsager';
  S.svara(spel, g.tecken);
  assert.deepStrictEqual(L.las(l).map(({ tid, ...r }) => r), [
    { var: 'spel', typ: 'vanlig', id: f.tecken, valt: fel, ratt: false },
    { var: 'spel', typ: 'vadsager', id: 'jag-dricka-kaffe', valt: g.tecken, ratt: true },
  ]);
  assert.doesNotMatch(l.getItem(L.NYCKEL), /Ada|Bo/);
});

test('L12: självtestets andra omgång öppnar efter en vecka', () => {
  const t = L.nyttTest(Array.from({ length: 30 }, (_, i) => `t${i}`));
  assert.strictEqual(new Set(t.tecken).size, 10);
  assert.strictEqual(L.testLage(null, T0), 'nytt');
  t.omgangar.push({ tid: T0, kunde: t.tecken.slice(0, 2) });
  assert.strictEqual(L.testLage(t, T0 + DYGN), 'vanta');
  assert.strictEqual(L.testLage(t, T0 + 6 * DYGN), 'vanta');
  assert.strictEqual(L.testLage(t, T0 + 7 * DYGN), 'redo');
  const l = minne();
  L.sparaTest(l, t);
  assert.deepStrictEqual(L.lasTest(l), t);
  t.omgangar.push({ tid: T0 + 8 * DYGN, kunde: t.tecken.slice(0, 6) });
  assert.strictEqual(L.testLage(t, T0 + 9 * DYGN), 'klart');
  assert.deepStrictEqual(L.testRader(t), ['Första gången: 2 av 10', 'Efter 8 dagar: 6 av 10']);
  assert.strictEqual(L.lasTest(minne([[L.TESTNYCKEL, '{"tecken":[]}']])), null);
  const logg = [{ tid: T0, var: 'spel', ratt: true }, { tid: T0 + DYGN, var: 'spel', ratt: false }, { tid: T0, var: 'plugg', ratt: true }];
  assert.deepStrictEqual(L.sammanfattning(logg, t), ['Spelet: 2 svar, 50 % rätt, under 2 dagar', 'Pluggkort: 1 svar, 100 % rätt, under 1 dag',
    'Självtest. Första gången: 2 av 10', 'Självtest. Efter 8 dagar: 6 av 10']);
  assert.deepStrictEqual(L.sammanfattning([], null), []);
});

async function sidaMed(url, lagring = {}) {
  const ctx = await webblasare.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const sida = await ctx.newPage();
  sida.konsolfel = [];
  sida.on('pageerror', (e) => sida.konsolfel.push(String(e)));
  await sida.goto(bas + '/app/om.html');
  await sida.evaluate((o) => { for (const k of Object.keys(o)) localStorage.setItem(k, o[k]); }, lagring);
  await sida.goto(bas + url);
  return sida;
}
const slut = async (sida) => { assert.deepStrictEqual(sida.konsolfel, []); await sida.context().close(); };

test('L12: hela självtestet, första gången och en vecka senare', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await sidaMed('/app/sjalvtest.html');
  await sida.waitForSelector('body[data-klar="ja"]');
  if (await sida.isHidden('#borja')) { await slut(sida); return t.skip('WebGL saknas'); }
  const kor = async (antalKunde) => {
    await sida.click('#borja');
    for (let i = 0; i < 10; i++) {
      assert.strictEqual(await sida.textContent('#nummer'), `Tecken ${i + 1} av 10`);
      assert.ok(await sida.isHidden('#ordet'), 'ordet syns inte före svaret');
      await sida.click('#svaret');
      assert.ok((await sida.textContent('#ordet')).length > 0);
      await sida.click(i < antalKunde ? '#kunde' : '#kunde-inte');
    }
  };
  await kor(3);
  assert.strictEqual(await sida.textContent('#rader'), 'Första gången: 3 av 10');
  assert.ok(await sida.isHidden('#borja'), 'andra gången går inte att göra samma dag');
  const fore = await sida.evaluate((k) => {
    const d = JSON.parse(localStorage.getItem(k));
    d.omgangar[0].tid -= 7 * 24 * 3600e3;
    localStorage.setItem(k, JSON.stringify(d));
    return d.tecken;
  }, L.TESTNYCKEL);
  await sida.reload();
  await sida.waitForSelector('body[data-klar="ja"]');
  await kor(7);
  assert.strictEqual(await sida.locator('#rader li').last().textContent(), 'Efter 7 dagar: 7 av 10');
  assert.deepStrictEqual(await sida.evaluate((k) => JSON.parse(localStorage.getItem(k)).tecken, L.TESTNYCKEL), fore, 'samma tio tecken');
  assert.ok(await sida.isVisible('#nytt'));
  await slut(sida);
});

test('L12: Tyck till visar sammanfattningen och delar den bara när rutan är ikryssad', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await sidaMed('/app/tycktill.html', {
    [L.NYCKEL]: JSON.stringify([[T0, 'spel', 'vanlig', 'hej', 'hej', 1]]),
    'passa-tecknet-tycktill': JSON.stringify([{ forstaelse: 4, tecknare: 4, svarighet: 'lagom', kommentar: '', tid: '2026-12-25T10:00:00.000Z' }]),
  });
  await sida.evaluate(() => { window.__delat = []; Object.defineProperty(navigator, 'share', { value: async (d) => { window.__delat.push(d.text); }, configurable: true }); });
  assert.match(await sida.textContent('#summeringstext'), /Spelet: 1 svar, 100 % rätt, under 1 dag/);
  await sida.click('#dela');
  await sida.uncheck('#medsummering');
  await sida.click('#dela');
  const [med, utan] = await sida.evaluate(() => window.__delat);
  assert.match(med, /Så har det gått\nSpelet: 1 svar/);
  assert.doesNotMatch(utan, /Så har det gått/);
  await slut(sida);
});

test('L12: spelet och Pluggkort skriver i loggen', async (t) => {
  if (skal) return t.skip(skal);
  const { harSettAlla } = require('./hjalp/plugg.js');
  const ctx = await webblasare.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await harSettAlla(ctx);
  const sida = await ctx.newPage();
  await sida.goto(bas + '/app/index.html');
  await sida.click('#lage-spel');
  await sida.waitForTimeout(300);
  await sida.click('#starta');
  await sida.click('#redo');
  await sida.click('#svar .svarsknapp');
  await sida.goto(bas + '/app/plugg.html');
  await sida.click('#borja:not([disabled])');
  await sida.waitForSelector('#kortvy:not([hidden])');
  await sida.locator('#alternativ button').first().click();
  if (await sida.isVisible('#valj')) await sida.click('#valj');
  const logg = await sida.evaluate(() => window.Larlogg.las());
  assert.deepStrictEqual(logg.map((r) => r.var), ['spel', 'plugg']);
  for (const r of logg) assert.ok(r.id && r.valt && r.typ, JSON.stringify(r));
  await ctx.close();
});
