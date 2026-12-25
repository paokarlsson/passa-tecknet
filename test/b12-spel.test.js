'use strict';
// B12: Hur många? går att välja och spela i spelet (app/index.html, app/sorter.js).
// Logiken testas i Node med fast slump och påhittade sifferrecept (de riktiga finns inte än).
// Webbläsardelen följer test/b11-spel.test.js och hoppar över med ett tydligt skäl där Playwright saknas.

const { test, before, after } = require('node:test');
const assert = require('node:assert');
const { valjSort } = require('./hjalp/sort.js');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { execSync } = require('node:child_process');
const { createRequire } = require('node:module');

const ROT = path.join(__dirname, '..');
const Sorter = require('../app/sorter.js');
const Tal = require('../motor/tal.js');
const Mening = require('./hjalp/mening.js');
const S = require('../app/spel.js');
const Feedback = require('../app/feedback.js');
const tecken = require('../data/tecken.json');

/** Fast slump (mulberry32): samma frö ger samma följd. */
function slump(fro) {
  let a = fro >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Sifferrecept för alla glosor som talen 0–20 behöver (delarna är bara '0'–'20'). */
function sifferRecept(utan = []) {
  const r = {};
  for (let n = 0; n <= 20; n++) if (!utan.includes(String(n))) r[String(n)] = tecken.hej;
  return r;
}

test('B12: Sorter.RUNDSORTER.hurmanga finns och är kopplad till Sorter.hurManga', () => {
  assert.ok(Object.keys(Sorter.RUNDSORTER).includes('hurmanga'));
  const s = Sorter.RUNDSORTER.hurmanga;
  assert.strictEqual(s.id, 'hurmanga');
  assert.strictEqual(s.namn, 'Hur många?');
  assert.strictEqual(typeof s.beskrivning, 'string');
  assert.strictEqual(s.valj, Sorter.hurManga);
});

test('B12: en runda har fyra olika tal och rättas rätt (fast slump)', () => {
  const recept = sifferRecept();
  for (let fro = 1; fro <= 30; fro++) {
    const r = Sorter.RUNDSORTER.hurmanga.valj(recept, slump(fro));
    assert.ok(r, 'fro ' + fro);
    assert.strictEqual(r.alternativ.length, 4);
    assert.strictEqual(new Set(r.alternativ).size, 4);
    assert.ok(r.alternativ.every(Number.isInteger));
    assert.strictEqual(r.alternativ[r.ratt], r.tal);
    assert.deepStrictEqual(r.delar, Tal.talTillDelar(r.tal));
  }
  // Samma frö ger samma runda.
  assert.deepStrictEqual(Sorter.hurManga(recept, slump(7)), Sorter.hurManga(recept, slump(7)));
});

test('B12: S.svara rättar rundan som index.html bygger den (alternativ och tal som text)', () => {
  const recept = sifferRecept();
  const r = Sorter.hurManga(recept, slump(3));
  const rattKnapp = String(r.tal);
  const alternativ = r.alternativ.map(String);
  for (const [svar, rattSvar] of [[rattKnapp, true], [alternativ.find((a) => a !== rattKnapp), false]]) {
    const spel = S.nyttSpel({ recept: tecken, rundor: 2, spelare: ['A'], slump: slump(1), statistikLagring: { getItem: () => null, setItem() {} } });
    const f = S.nastaFraga(spel);
    f.alternativ = alternativ;
    f.tecken = rattKnapp;
    f.hurmanga = { tal: r.tal, delar: r.delar.slice() };
    const res = S.svara(spel, svar);
    assert.strictEqual(res.ratt, rattSvar);
    assert.strictEqual(res.facit, rattKnapp);
    assert.strictEqual(res.poang, rattSvar ? 2 : 0);
  }
});

test('B12: talets delar går att teckna som en mening med motor/mening.js', () => {
  const recept = sifferRecept();
  const r = Sorter.hurManga(recept, slump(5));
  const tl = Mening.tidslinje({ id: 'hurmanga-' + r.tal, svenska: String(r.tal), tecken: r.delar.slice() }, { recept });
  assert.ok(tl.total > 0);
  assert.strictEqual(tl.mening, 'hurmanga-' + r.tal);
});

test('B12: saknas recept för talets delar blir valet null (rundan blir vanlig)', () => {
  assert.strictEqual(Sorter.RUNDSORTER.hurmanga.valj({}, slump(1)), null);
  assert.strictEqual(Sorter.RUNDSORTER.hurmanga.valj(tecken, slump(1)), null, 'riktiga recept saknar sifferglosor');
  assert.strictEqual(Sorter.RUNDSORTER.hurmanga.valj(null, slump(1)), null);
  assert.strictEqual(Sorter.RUNDSORTER.hurmanga.valj(undefined, slump(1)), null);
  // Alla tal 0–20 har en egen glosa: utan '7' faller en runda tillbaka bara när 7 lottas, och kastar aldrig.
  const utan7 = sifferRecept(['7']);
  let null_ = 0;
  for (let fro = 1; fro <= 100; fro++) {
    const r = Sorter.hurManga(utan7, slump(fro));
    if (r === null) null_++; else assert.notStrictEqual(r.tal, 7);
  }
  assert.ok(null_ > 0 && null_ < 100);
});

test('B12: feedback-knappen visas inte för Hur många?-rundor', () => {
  const vanlig = { fraga: { tecken: 'hej', alternativ: ['hej'] }, ritas: 'hej', recept: tecken.hej, tecknare: null };
  assert.ok(Feedback.spelIndata(vanlig), 'kontroll: en vanlig runda ger feedback');
  const hm = { fraga: { tecken: '24', alternativ: ['24'], hurmanga: { tal: 24, delar: ['20', '4'] } }, ritas: '24', recept: tecken.hej, tecknare: null };
  assert.strictEqual(Feedback.spelIndata(hm), null);
});

// ---- Webbläsaren ----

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
  if (!pw) { skal = 'Playwright saknas, B12-spelet testas lokalt'; return; }
  try {
    webblasare = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  } catch (e) { skal = 'Playwright saknas (chromium startar inte: ' + String(e.message).split('\n')[0] + ')'; return; }
  server = http.createServer((req, res) => {
    const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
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

async function upplagg(medTal) {
  const ctx = await webblasare.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const sida = await ctx.newPage();
  sida.fel = [];
  sida.on('pageerror', (e) => sida.fel.push(String(e)));
  sida.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) sida.fel.push(m.text()); });
  await sida.route('**/data/tecken.json', (r) => {
    const data = JSON.parse(fs.readFileSync(path.join(ROT, 'data', 'tecken.json'), 'utf8'));
    const lista = data.recept || data;
    const mall = lista[Object.keys(lista)[0]];
    for (let n = 0; n <= 20; n++) { if (medTal) lista[n] = mall; else delete lista[n]; }
    return r.fulfill({ contentType: 'application/json', body: JSON.stringify(data) });
  });
  await sida.goto(bas + '/app/index.html');
  await sida.click('#lage-spel');
  await sida.waitForSelector('#starta');
  return sida;
}

test('U4: Hur många? är dold tills alla tal 0–20 har recept', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await upplagg(false);
  assert.ok(await sida.isDisabled('#sort-hurmanga'));
  assert.ok(await sida.evaluate(() => document.getElementById('sort-hurmanga').hidden));
  assert.deepStrictEqual(sida.fel, []);
  await sida.context().close();
});

test('B12: med sifferrecept öppnas Hur många? och rundan frågar efter ett tal', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await upplagg(true);
  await valjSort(sida, 'hurmanga');
  assert.match(await sida.textContent('#sort-text'), /tal/);
  await sida.click('#starta');
  await sida.click('#redo');
  await sida.waitForSelector('#spelvy:not([hidden])', { timeout: 5000 });
  assert.ok(await sida.evaluate(() => !!window.__hurmanga));
  const svar = await sida.$$eval('#svar button', (b) => b.map((x) => x.textContent.trim()));
  assert.strictEqual(svar.length, 4);
  for (const s of svar) assert.match(s, /^\d+$/);
  assert.deepStrictEqual(sida.fel, []);
  await sida.context().close();
});

test('U4: hurMangaGarAttSpela kräver att inget tal saknas', () => {
  const alla = Object.fromEntries(Array.from({ length: 21 }, (_, n) => [n, {}]));
  assert.strictEqual(Sorter.hurMangaGarAttSpela(alla), true);
  for (let n = 0; n <= 20; n++) {
    const utan = { ...alla }; delete utan[n];
    assert.strictEqual(Sorter.hurMangaGarAttSpela(utan), false, `utan ${n}`);
  }
  assert.strictEqual(Sorter.hurMangaGarAttSpela(null), false);
});
