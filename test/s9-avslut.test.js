'use strict';
// U14, S9, U18: slutskärmen säger varför vinnaren vann, revansch, dagens vinster och Pluggkorts sammanfattning.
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

const S = require('../app/spel.js');
const { harSettAlla } = require('./hjalp/plugg.js');
const lista = (...sp) => S.topplista({ spelare: sp });
const sp = (namn, liv, poang, ratt, ute = false) => ({ namn, liv, poang, ratt, ute });

test('U14: vinstskälet följer topplistans ordning', () => {
  assert.strictEqual(S.vinstskal(lista(sp('Ada', 0, 18, 9, true), sp('Bo', 2, 8, 4))), 'Sist kvar i spelet, med 2 liv.');
  assert.strictEqual(S.vinstskal(lista(sp('Ada', 1, 18, 9), sp('Bo', 2, 8, 4))), 'Flest liv kvar: 2.');
  assert.strictEqual(S.vinstskal(lista(sp('Ada', 2, 18, 9), sp('Bo', 2, 8, 4))), 'Lika många liv, men flest poäng: 18.');
  assert.strictEqual(S.vinstskal(lista(sp('Ada', 2, 8, 3), sp('Bo', 2, 8, 4))), 'Lika många poäng, men flest rätt: 4.');
  assert.strictEqual(S.vinstskal(lista(sp('Ada', 2, 8, 4), sp('Bo', 2, 8, 4))), 'Ni fick lika många liv, poäng och rätt.');
  assert.strictEqual(S.vinstskal(lista({ namn: 'Ada', poang: 4, ratt: 2 }, { namn: 'Bo', poang: 2, ratt: 1 })), 'Flest poäng: 4.');
  assert.strictEqual(S.vinstskal(lista(sp('Ada', 2, 8, 4))), '');
});

function minne(start) {
  const m = new Map(start);
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
}

test('S9: dagens vinster räknas upp, börjar om efter tolv timmar och tål trasigt innehåll', () => {
  const l = minne(), t = 1e12, h = 3600e3;
  assert.deepStrictEqual(S.kvallsstallning(l, ['Ada', 'Bo'], ['Bo'], t), [{ namn: 'Bo', vinster: 1 }, { namn: 'Ada', vinster: 0 }]);
  S.kvallsstallning(l, ['Ada', 'Bo'], ['Ada'], t + h);
  assert.deepStrictEqual(S.kvallsstallning(l, ['Ada', 'Bo'], ['Ada'], t + 2 * h), [{ namn: 'Ada', vinster: 2 }, { namn: 'Bo', vinster: 1 }]);
  assert.deepStrictEqual(S.kvallsstallning(l, ['Ada', 'Cia'], ['Cia'], t + 3 * h), [{ namn: 'Ada', vinster: 2 }, { namn: 'Cia', vinster: 1 }], 'bara matchens spelare');
  assert.deepStrictEqual(S.kvallsstallning(l, ['Ada', 'Bo'], ['Bo'], t + 16 * h), [{ namn: 'Bo', vinster: 1 }, { namn: 'Ada', vinster: 0 }]);
  assert.deepStrictEqual(S.kvallsstallning(minne([[S.KVALLNYCKEL, '{trasigt']]), ['Ada'], ['Ada'], t), [{ namn: 'Ada', vinster: 1 }]);
  assert.deepStrictEqual(S.kvallsstallning(null, ['Ada'], ['Ada'], t), [{ namn: 'Ada', vinster: 1 }]);
});

test('S9: i revanschen fortsätter lekarna, så att inga tecken från förra matchen kommer direkt', () => {
  const recept = Object.fromEntries(Array.from({ length: 40 }, (_, i) => [`t${i}`, { ord: `t${i}` }]));
  const nytt = () => S.nyttSpel({ recept, spelare: ['Ada', 'Bo'], nivaPerSpelare: ['Medel', 'Medel'], rundor: 5, bomb: false, statistikLagring: null });
  const kor = (spel) => { const sett = {}; for (;;) { const f = S.nastaFraga(spel); if (!f) return sett; (sett[f.spelare] = sett[f.spelare] || []).push(f.tecken); S.svara(spel, f.tecken); S.passa(spel); } };
  const ett = nytt(), sett1 = kor(ett), tva = nytt();
  S.fortsattLekar(tva, ett);
  const sett2 = kor(tva);
  for (const i of [0, 1]) assert.deepStrictEqual(sett2[i].filter((id) => sett1[i].includes(id)), []);
});

async function spelaKlart(sida) {
  for (let i = 0; i < 300 && !(await sida.isVisible('#slut')); i++) {
    if (await sida.isVisible('#redo')) { await sida.click('#redo'); continue; }
    const knapp = sida.locator('#svar button:not([disabled])').first();
    if (await knapp.count()) { await knapp.click(); continue; }
    if (await sida.isVisible('#nasta')) { await sida.click('#nasta'); continue; }
    await sida.waitForTimeout(50);
  }
}

test('U14, S9: slutskärmen visar skälet och vinsterna, och förlorarens sort gäller i revanschen', async (t) => {
  if (skal) return t.skip(skal);
  const ctx = await webblasare.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const sida = await ctx.newPage();
  const fel = [];
  sida.on('pageerror', (e) => fel.push(String(e)));
  await sida.addInitScript(() => localStorage.setItem('passa-tecknet-tidsgrans', 'av'));
  await sida.goto(bas + '/app/index.html');
  await sida.click('#lage-spel');
  await sida.waitForTimeout(300);
  await sida.locator('#namnlista input').nth(0).fill('Ada');
  await sida.locator('#namnlista input').nth(1).fill('Bo');
  await sida.click('#starta');
  await spelaKlart(sida);
  assert.match(await sida.textContent('#slutSkal'), /^(Flest poäng: \d+|Lika många poäng, men flest rätt: \d+|Ni fick lika många poäng och rätt)\.$/);
  assert.match(await sida.textContent('#kvallen'), /^Vinster i dag: (Ada|Bo) 1 – (Ada|Bo) [01]$/);
  const slutText = await sida.textContent('#slutText');
  if (/vann/.test(slutText)) assert.match(await sida.textContent('#revansch-rubrik'), slutText.startsWith('Ada') ? /^Bo väljer/ : /^Ada väljer/);
  // Alla knappar syns utan att rulla.
  for (const id of ['#igen', '#nyaSpelare']) { const r = await sida.locator(id).boundingBox(); assert.ok(r.y >= 0 && r.y + r.height <= 844, id); }
  assert.strictEqual(await sida.textContent('#igen'), 'Revansch');
  const val = sida.locator('#revansch-val input').nth(1);
  const sort = await val.getAttribute('value');
  await val.check();
  await sida.click('#igen');
  await sida.waitForSelector('#passa:not([hidden])');
  const sparat = await sida.evaluate(() => { document.getElementById('redo').click(); return JSON.parse(localStorage.getItem('passa-tecknet-match') || localStorage.getItem('passa-tecknet-spel') || 'null'); });
  if (sparat) assert.deepStrictEqual(sparat.sorter, [sort]);
  assert.strictEqual(await sida.evaluate(() => window.__spel.runda), 1);
  assert.deepStrictEqual(fel, []);
  await ctx.close();
});

test('U18: Pluggkort sammanfattar rätt, fel och vilka ord som blev fel', async (t) => {
  if (skal) return t.skip(skal);
  const ctx = await webblasare.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await harSettAlla(ctx);
  const sida = await ctx.newPage();
  const fel = [];
  sida.on('pageerror', (e) => fel.push(String(e)));
  await sida.goto(bas + '/app/plugg.html');
  await sida.click('#borja:not([disabled])');
  for (let i = 0; i < 80 && !(await sida.isVisible('#pausruta')); i++) {
    await sida.waitForSelector('#kortvy:not([hidden])');
    if (await sida.locator('#alternativ button:not([disabled])').count()) await sida.locator('#alternativ button').first().click();
    if (await sida.isVisible('#valj')) await sida.click('#valj');
    await sida.click('#nastakort');
  }
  const text = await sida.textContent('#paustext');
  const m = /^(\d+) rätt och (\d+) fel\. Du kan \d+ av \d+ tecken\.$/.exec(text);
  assert.ok(m, text);
  assert.ok(Number(m[1]) + Number(m[2]) > 0);
  assert.strictEqual(await sida.isVisible('#pausfel'), Number(m[2]) > 0);
  if (Number(m[2]) > 0) assert.match(await sida.textContent('#pausfel'), /^Det här blev fel: .+\.$/);
  assert.strictEqual(await sida.evaluate(() => document.activeElement.id), 'paus-rubrik');
  assert.deepStrictEqual(fel, []);
  await ctx.close();
});

test('U18: när korten är slut visas samma sammanfattning med Klar', async (t) => {
  if (skal) return t.skip(skal);
  const ctx = await webblasare.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await harSettAlla(ctx);
  const sida = await ctx.newPage();
  const fel = [];
  sida.on('pageerror', (e) => fel.push(String(e)));
  await sida.goto(bas + '/app/plugg.html');
  await sida.click('#borja:not([disabled])');
  await sida.waitForSelector('#kortvy:not([hidden])');
  await sida.evaluate(() => { window.PluggSkarm.nastaKort = () => null; }); // kön är tom
  await sida.locator('#alternativ button').first().click();
  if (await sida.isVisible('#valj')) await sida.click('#valj');
  await sida.click('#nastakort');
  assert.strictEqual(await sida.textContent('#paus-rubrik'), 'Bra jobbat!');
  assert.match(await sida.textContent('#paustext'), /^(1 rätt och 0 fel|0 rätt och 1 fel)\. /);
  assert.ok(await sida.isHidden('#fortsatt'));
  await sida.click('#sluta');
  assert.ok(await sida.isVisible('#startvy'));
  assert.deepStrictEqual(fel, []);
  await ctx.close();
});
