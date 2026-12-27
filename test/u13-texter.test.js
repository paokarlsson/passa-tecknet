'use strict';
// U9, U13, U15, L13: texterna säger vad man ska göra, vad som sparas och vart man går för att lära sig mer.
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
const { valjSort } = require('./hjalp/sort.js');
const las = (f) => fs.readFileSync(path.join(ROT, 'app', f), 'utf8');

const { utanFrikort, svaraRatt, svaraFel, taMobilen } = require('./hjalp/match.js');

async function starta({ sorter = ['vanlig'], bredd = 390, hojd = 844, bomb = true } = {}) {
  const ctx = await webblasare.newContext({ viewport: { width: bredd, height: hojd }, serviceWorkers: 'block' });
  const sida = await ctx.newPage();
  sida.konsolfel = [];
  sida.on('pageerror', (e) => sida.konsolfel.push(String(e)));
  await sida.goto(bas + '/app/index.html');
  await sida.click('#lage-spel');
  await sida.waitForSelector('#starta');
  await sida.waitForTimeout(300);
  await valjSort(sida, sorter[0]);
  for (const s of sorter.slice(1)) await sida.check(`#sort-${s}`);
  if (!bomb) await sida.click('#tidsgrans-av');
  await sida.click('#starta');
  await utanFrikort(sida);
  return sida;
}
const slut = async (sida) => { assert.deepStrictEqual(sida.konsolfel, []); await sida.context().close(); };

test('U13: överlämningsknappen och uppgiften följer sorten', async (t) => {
  if (skal) return t.skip(skal);
  for (const [sort, visa, uppgift] of [['vanlig', 'tecknet', 'Vilket ord är tecknet?'], ['vadsager', 'meningen', 'Vad betyder meningen?'], ['bokstavera', 'ordet', 'Vilket ord stavas?'],
    ['fragaellerinte', 'meningen', 'Är det en fråga? Titta på ansiktet.'], ['svaraitecken', 'frågan', null]]) {
    const sida = await starta({ sorter: [sort], bomb: false });
    assert.match(await sida.textContent('#redo'), new RegExp(`visa ${visa}$`));
    assert.ok(await sida.isHidden('#passa-sort'));
    await sida.click('#redo');
    if (uppgift) assert.strictEqual(await sida.textContent('#uppgift'), uppgift);
    assert.strictEqual(await sida.isVisible('#uppgift'), !!uppgift, sort);
    await slut(sida);
  }
});

test('U13: med flera sorter står det på överlämningen vilken som kommer', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await starta({ sorter: ['vanlig', 'bokstavera'] });
  for (let i = 0; i < 4; i++) {
    const text = await sida.textContent('#passa-sort');
    await taMobilen(sida);
    const bokstavera = await sida.evaluate(() => !!window.__spel.fraga.bokstavera);
    assert.match(text, bokstavera ? /^Bokstavera: / : /^Vanlig: /);
    await svaraRatt(sida);
    assert.ok(await sida.isVisible('#passa'));
  }
  await slut(sida);
});

test('U13: Udda fågeln säger vad som avviker, och alla svar ryms på 320x568', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await starta({ sorter: ['udda'], bredd: 320, hojd: 568 });
  await sida.click('#redo');
  await sida.waitForTimeout(300);
  assert.match(await sida.textContent('#udda-fraga'), /^Vilket tecken har (en annan handform|ett annat läge)\?$/);
  const sista = await sida.locator('#svar .svarsknapp').last().boundingBox();
  assert.ok(sista.y + sista.height <= 568, `slutar vid ${sista.y + sista.height}`);
  await slut(sida);
});

test('U9: toppraden visar nivån med ord, och svaret visar ämnet utan siffra', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await starta();
  await sida.click('#redo');
  assert.strictEqual(await sida.textContent('#poang-niva'), 'Nivå Medel');
  await svaraFel(sida);
  assert.match(await sida.textContent('#niva-rad'), /^Ämne: \D+$/);
  await slut(sida);
});

test('U13: varje sort har en uppgift eller en egen instruktion, och säger vad som visas', () => {
  for (const s of Object.values({ ...Sorter.SORTER, ...Sorter.RUNDSORTER })) {
    assert.ok(s.visa, s.id);
    if (!['pussla', 'svaraitecken'].includes(s.id)) assert.ok(s.uppgift, s.id);
  }
});

test('U15: Om-sidan nämner allt som sparas och lovar ingen topplista', () => {
  const om = las('om.html');
  const data = om.slice(om.indexOf('id="din-data"'), om.indexOf('redogorelse-rubrik'));
  for (const ord of ['namn', 'pågående match', 'rätt och fel', 'lådor', 'Tecknet ser fel ut', 'Tyck till', 'granskningssidan', 'Topplistan sparas inte']) assert.ok(data.includes(ord), ord);
  assert.doesNotMatch(data, /på startskärmen/);
  // Telefonens egen startskärm får nämnas i stegen för att installera, men inte appens.
  assert.doesNotMatch(om.replace('Lägg till på startskärmen', ''), /på startskärmen/);
});

test('L13: startsidan och slutskärmen leder till hur man hittar en kurs', () => {
  const spel = las('index.html');
  assert.ok((spel.match(/om\.html#kurs/g) || []).length >= 2);
  assert.match(spel.slice(spel.indexOf('<footer class="sidfot"')), /\(STS\), inte TAKK/);
  assert.match(las('om.html'), /id="kurs"/);
});
