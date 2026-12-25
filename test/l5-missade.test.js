'use strict';
// L5: tecken som missas kommer tillbaka i matchen, visas på slutskärmen och kommer först i Pluggkort.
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
const Statistik = require('../app/statistik.js');
const P = require('../app/plugg.js');
const K = require('../app/kort.js');

const RECEPT = Object.fromEntries('abcdefghijklmnopqrstuvwxyz'.split('').map((id) => [id, { ord: id }]));
const minne = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) }; };
const nytt = (mer = {}) => S.nyttSpel({ recept: RECEPT, slump: S.skapaSlump(5), spelare: ['Ada', 'Bo'], nivaPerSpelare: ['Medel', 'Medel'], statistikLagring: null, ...mer });
const fel = (f) => f.alternativ.find((id) => id !== f.tecken);

test('L5: ett missat tecken kommer tillbaka till samma spelare två egna frågor senare', () => {
  const spel = nytt();
  const { tecken: missat, spelare: vem } = S.nastaFraga(spel);
  S.svara(spel, fel(spel.fraga));
  const adas = [];
  while (adas.length < 4) {
    const f = S.nastaFraga(spel);
    if (f.spelare === vem) adas.push(f.tecken);
    S.svara(spel, f.tecken);
  }
  assert.deepStrictEqual(adas.map((id) => id === missat), [false, false, true, false]);
  assert.deepStrictEqual(spel.missade, [missat]);
});

test('L5: en smäll räknas också som missat, och nära slutet kommer tecknet tidigare', () => {
  const spel = nytt();
  const id = S.nastaFraga(spel).tecken;
  S.startaBomb(spel, 0);
  S.tickaBomb(spel, spel.bomb.stubin);
  assert.deepStrictEqual(spel.missade, [id]);
  // Utan bomb är antalet frågor känt. Då kommer tecknet i spelarens sista fråga.
  const utan = nytt({ rundor: 2, bomb: false });
  const missat = {};
  for (let i = 0; i < 2; i++) { const f = S.nastaFraga(utan); missat[f.spelare] = f.tecken; S.svara(utan, fel(f)); }
  for (let i = 0; i < 2; i++) { const f = S.nastaFraga(utan); assert.strictEqual(f.tecken, missat[f.spelare]); S.svara(utan, f.tecken); }
});

test('L5: samma tecken kommer tillbaka högst två gånger, och ett rätt svar ger ingen ny gång', () => {
  const spel = nytt({ rundor: 26, spelare: ['Ada'], nivaPerSpelare: ['Medel'], bomb: false });
  const id = S.nastaFraga(spel).tecken;
  let antal = 1;
  S.svara(spel, fel(spel.fraga));
  for (let i = 0; i < 20; i++) {
    const f = S.nastaFraga(spel);
    if (f.tecken === id) { antal += 1; S.svara(spel, fel(f)); } else S.svara(spel, f.tecken);
  }
  assert.strictEqual(antal, 3);
  assert.deepStrictEqual(spel.missade, [id]);
});

test('L5: frågor som inte prövar ett enskilt tecken räknas inte', () => {
  const spel = nytt();
  const f = S.nastaFraga(spel);
  f.udda = true;
  S.svara(spel, fel(f));
  assert.strictEqual(spel.missade, undefined);
});

test('L5: missade tecken följer med en sparad match', () => {
  const spel = nytt();
  const id = S.nastaFraga(spel).tecken;
  S.svara(spel, fel(spel.fraga));
  const laddat = S.laddaSpel(JSON.parse(JSON.stringify(S.sparaSpel(spel, 0))), { recept: RECEPT });
  assert.deepStrictEqual(laddat.missade, [id]);
  assert.strictEqual(laddat.spelare[spel.fraga.spelare].lek[2], id);
});

test('L5: Statistik håller listan över missade, senaste först, utan dubbletter och med tak', () => {
  const l = minne();
  for (const id of ['a', 'b', 'a']) Statistik.missa(l, id);
  assert.deepStrictEqual(Statistik.missade(l), ['a', 'b']);
  Statistik.taBortMissad(l, 'a');
  assert.deepStrictEqual(Statistik.missade(l), ['b']);
  for (let i = 0; i < 50; i++) Statistik.missa(l, 't' + i);
  assert.strictEqual(Statistik.missade(l).length, Statistik.MISSADE_MAX);
  l.setItem(Statistik.MISSNYCKEL, '{trasigt');
  assert.deepStrictEqual(Statistik.missade(l), []);
});

test('L5: i Pluggkort kommer missade tecken före allt annat, och rätt svar flyttar inte upp ett kort i förtid', () => {
  const nu = Date.UTC(2026, 0, 10, 12);
  const tecken = ['a', 'b', 'c', 'd'].map((id) => ({ id, kategori: id === 'd' ? 'annat' : 'k' }));
  const lador = [{ id: 'a', lada: 2, nasta: nu - 1 }, { id: 'b', lada: 4, nasta: nu + 5 * K.DAG_MS }];
  const kort = P.kortForTecken(tecken, lador, nu, ['b', 'c', 'd']);
  const pass = P.nyttPass();
  const forst = P.nastaKort(kort, nu, ['k'], pass);
  assert.strictEqual(forst.id, 'b');
  assert.deepStrictEqual(P.svaraIPass(pass, forst, 'tecken-ord', true, nu), lador[1], 'inte på tur: oförändrat');
  assert.strictEqual(P.nastaKort(P.kortForTecken(tecken, lador, nu, ['c', 'd']), nu, ['k'], pass).id, 'c');
  // d ligger i ett ämne som inte är valt: bara med i Plugga de här.
  assert.strictEqual(P.nastaKort(P.kortForTecken(tecken, lador, nu, ['d']), nu, ['k'], P.nyttPass()).id, 'a');
  assert.strictEqual(P.nastaKort(P.kortForTecken(tecken, lador, nu, ['d']), nu, ['k'], P.nyttPass(['d'])).id, 'd');
});

test('L5: texten vid startknappen säger att de missade kommer först', () => {
  assert.strictEqual(P.omgangText({ rep: 0, nya: 9, missade: 5 }), 'Först 5 tecken som missades i spelet, sedan nya tecken.');
  assert.strictEqual(P.omgangText({ rep: 3, nya: 9, missade: 1 }), 'Först 1 tecken som missades i spelet, sedan 3 kort att repetera.');
  assert.strictEqual(P.omgangText({ missade: 2 }), 'Först 2 tecken som missades i spelet.');
});

test('L5: slutskärmen visar tecknen att öva, och Plugga de här går rakt till dem', async (t) => {
  if (skal) return t.skip(skal);
  const ctx = await webblasare.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const sida = await ctx.newPage();
  const konsolfel = [];
  sida.on('pageerror', (e) => konsolfel.push(String(e)));
  await sida.addInitScript(() => localStorage.setItem('passa-tecknet-tidsgrans', 'av'));
  await sida.addInitScript(() => { if (!localStorage.getItem('pluggkort-v1')) localStorage.setItem('pluggkort-v1', JSON.stringify({ valda: ['djur'], lador: [] })); });
  await sida.goto(bas + '/app/index.html');
  await sida.click('#lage-spel');
  await sida.waitForTimeout(300);
  await sida.click('#starta');
  await sida.click('#redo');
  const ratt = await sida.evaluate(() => window.__spel.fraga.tecken);
  const ord = await sida.textContent(`#svar button[data-id="${ratt}"]`);
  await sida.click(`#svar button:not([data-id="${ratt}"])`);
  await sida.evaluate(() => { window.__spel.klart = true; });
  await sida.click('#nasta');
  assert.strictEqual(await sida.textContent('#attova-ord'), ord);
  await sida.click('#attova-plugga');
  await sida.waitForSelector('#kortvy:not([hidden])');
  assert.strictEqual(await sida.textContent('#kortfraga'), `Nytt tecken: ${ord}`); // L3: visas innan det förhörs
  await sida.click('#nastakort');
  await sida.waitForFunction((id) => !!document.querySelector(`#alternativ button[data-tecken="${id}"]`) || document.getElementById('kortvy').classList.contains('nytt'), ratt);
  while (await sida.evaluate(() => document.getElementById('kortvy').classList.contains('nytt'))) await sida.click('#nastakort');
  await sida.click(`#alternativ button[data-tecken="${ratt}"]`);
  await sida.waitForSelector('#nastakort:not([hidden])');
  assert.deepStrictEqual(await sida.evaluate(() => window.Statistik.missade()), []);
  assert.strictEqual(new URL(sida.url()).hash, '');
  assert.deepStrictEqual(konsolfel, []);
  await ctx.close();
});

test('L5: utan missade tecken visas ingen lista', async (t) => {
  if (skal) return t.skip(skal);
  const ctx = await webblasare.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const sida = await ctx.newPage();
  await sida.addInitScript(() => localStorage.setItem('passa-tecknet-tidsgrans', 'av'));
  await sida.goto(bas + '/app/index.html');
  await sida.click('#lage-spel');
  await sida.waitForTimeout(300);
  await sida.click('#starta');
  await sida.click('#redo');
  await sida.click(`#svar button[data-id="${await sida.evaluate(() => window.__spel.fraga.tecken)}"]`);
  await sida.evaluate(() => { window.__spel.klart = true; });
  await sida.click('#nasta');
  assert.ok(await sida.isVisible('#slut'));
  assert.ok(await sida.isHidden('#attova'));
  await ctx.close();
});
