'use strict';
// S7: sorterna är brickor, flera kan blandas fråga för fråga, och bomben väntar i de långa sorterna.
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

const Sorter = require('../app/sorter.js');
const S = require('../app/spel.js');
const { valjSort, valdSort } = require('./hjalp/sort.js');

test('S7: nastaSort ger alla valda lika ofta och aldrig samma två gånger i rad', () => {
  const valda = ['vanlig', 'udda', 'bokstavera'];
  const slump = S.skapaSlump(3);
  let pase = [], forra = null;
  const antal = {};
  for (let i = 0; i < 300; i++) {
    const n = Sorter.nastaSort(valda, pase, forra, slump);
    // Bara när påsens sista sort är densamma som förra går det inte att undvika.
    if (n.id === forra) assert.deepStrictEqual(n.pase, []);
    antal[n.id] = (antal[n.id] || 0) + 1;
    pase = n.pase; forra = n.id;
  }
  assert.deepStrictEqual(antal, { vanlig: 100, udda: 100, bokstavera: 100 });
  assert.deepStrictEqual(Sorter.nastaSort(['vanlig'], [], 'vanlig', slump), { id: 'vanlig', pase: [] });
});

test('S7: varje sort har ett namn, en kort rad och en plats bland brickorna', () => {
  const alla = { ...Sorter.SORTER, ...Sorter.RUNDSORTER };
  assert.deepStrictEqual([...Sorter.ORDNING].sort(), Object.keys(alla).sort());
  for (const s of Object.values(alla)) assert.ok(s.kort && s.kort.length <= 36, `${s.id}: ${s.kort}`);
});

async function upplagg({ bredd = 390, hojd = 844, lagring = {} } = {}) {
  const ctx = await webblasare.newContext({ viewport: { width: bredd, height: hojd }, serviceWorkers: 'block' });
  const sida = await ctx.newPage();
  sida.konsolfel = [];
  sida.on('pageerror', (e) => sida.konsolfel.push(String(e)));
  await sida.addInitScript((l) => { for (const [k, v] of Object.entries(l)) if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, lagring);
  await sida.goto(bas + '/app/index.html');
  await sida.click('#lage-spel');
  await sida.waitForSelector('#starta');
  await sida.waitForTimeout(300);
  return sida;
}
const slut = async (sida) => { assert.deepStrictEqual(sida.konsolfel, []); await sida.context().close(); };

test('S7: brickorna syns utan rullista, är minst 44 px höga och ryms på bredden', async (t) => {
  if (skal) return t.skip(skal);
  for (const [bredd, hojd] of [[390, 844], [320, 568]]) {
    const sida = await upplagg({ bredd, hojd });
    const m = await sida.$$eval('.sortbricka:not([hidden])', (l) => l.map((x) => { const r = x.getBoundingClientRect(); return { h: r.height, v: r.left, o: r.right, text: x.textContent }; }));
    assert.ok(m.length >= 8, `${m.length} brickor`);
    for (const b of m) assert.ok(b.h >= 44 && b.v >= 0 && b.o <= bredd, JSON.stringify(b));
    assert.strictEqual(await sida.evaluate(() => document.documentElement.scrollWidth), bredd);
    await slut(sida);
  }
});

test('S7: med två sorter blandas de fråga för fråga', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await upplagg();
  await sida.click('#namnlista'); // bort från namnfältet
  await sida.check('#sort-bokstavera');
  assert.strictEqual(await valdSort(sida), 'vanlig,bokstavera');
  await sida.click('#tidsgrans-av');
  await sida.click('#starta');
  assert.match(await sida.textContent('#rundstart'), /Ni blandar 2 sorter/);
  const sett = [];
  for (let i = 0; i < 6; i++) {
    await sida.click('#redo');
    sett.push(await sida.evaluate(() => (window.__spel.fraga.bokstavera ? 'b' : 'v')));
    await sida.click('#svar button');
    await sida.click('#nasta');
  }
  for (let i = 0; i < 6; i += 2) assert.notStrictEqual(sett[i], sett[i + 1], sett.join(''));
  // En pausad match behåller båda sorterna.
  await sida.click('#paus-passa');
  await sida.click('#paus-avsluta');
  await valjSort(sida, 'vanlig');
  await sida.click('#fortsatt');
  assert.strictEqual(await valdSort(sida), 'vanlig,bokstavera');
  await slut(sida);
});

test('S7, U6: valda sorter finns kvar nästa gång', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await upplagg();
  await sida.check('#sort-udda');
  await sida.uncheck('#sort-vanlig');
  await sida.reload();
  await sida.click('#lage-spel');
  assert.strictEqual(await valdSort(sida), 'udda');
  await slut(sida);
  // En sort som inte går att spela väljs inte, fast den är sparad.
  const annan = await upplagg({ lagring: { 'passa-tecknet-sorter': '["pussla","finnsinte"]' } });
  assert.strictEqual(await valdSort(annan), 'vanlig');
  await slut(annan);
});

test('S7: i Udda fågeln börjar bomben ticka först när alla fyra tecken har visats', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await upplagg();
  await valjSort(sida, 'udda');
  await sida.click('#starta');
  await sida.click('#redo');
  await sida.waitForTimeout(700);
  if (!(await sida.evaluate(() => !!window.__visning))) { await slut(sida); return t.skip('WebGL saknas, figuren ritas inte'); }
  assert.strictEqual(await sida.evaluate(() => window.__spel.bomb.startad), null);
  await sida.waitForFunction(() => window.__spel.bomb.startad !== null, null, { timeout: 60000 });
  assert.strictEqual(await sida.evaluate(() => window.__visning.udda.visar), 3);
  await slut(sida);
  const vanlig = await upplagg();
  await vanlig.click('#starta');
  await vanlig.click('#redo');
  assert.notStrictEqual(await vanlig.evaluate(() => window.__spel.bomb.startad), null, 'i Vanlig tickar den direkt');
  await slut(vanlig);
});

test('S7: Bokstavera och Fråga eller inte? upprepar sig inte och stavar sällan namn', async (t) => {
  if (skal) return t.skip(skal);
  const NAMN = ['ALMA', 'KOFI', 'TAGE', 'NORA', 'INGRID', 'NILS'];
  for (const [sort, nyckel] of [['bokstavera', (f) => f.bokstavera.ord], ['fragaellerinte', (f) => f.fragaellerinte.original]]) {
    const sida = await upplagg();
    await valjSort(sida, sort);
    await sida.click('#tidsgrans-av');
    await sida.click('#starta');
    const sett = [];
    for (let i = 0; i < 10; i++) {
      await sida.click('#redo');
      sett.push(nyckel(await sida.evaluate(() => JSON.parse(JSON.stringify(window.__spel.fraga)))));
      await sida.click('#svar button');
      await sida.click('#nasta');
    }
    assert.ok(new Set(sett).size >= 9, `${sort}: ${sett.join(', ')}`);
    if (sort === 'bokstavera') assert.ok(sett.filter((o) => NAMN.includes(o)).length <= 6, sett.join(', '));
    await slut(sida);
  }
});
