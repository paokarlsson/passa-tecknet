'use strict';
// R11: den nya designen Scenen bakom ?design=scenen: startskärmen, flikarna och Pluggkort. Utan den är appen som förut.
// Samma mönster som i13-sidor.test.js: egen statisk server, axe-core och överhoppning när Playwright saknas.

const { test, before, after } = require('node:test');
const assert = require('node:assert');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { execSync } = require('node:child_process');
const { createRequire } = require('node:module');

const Design = require('../app/design.js');
const { harSettAlla } = require('./hjalp/plugg.js');

const ROT = path.join(__dirname, '..');
const TAGGAR = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

function hamtaPlaywright() {
  try { return require('playwright'); } catch { /* prova global */ }
  try {
    const glob = execSync('npm root -g', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    return createRequire(path.join(glob, 'noop.js'))('playwright');
  } catch { return null; }
}

function hamtaAxe() {
  try { return require.resolve('axe-core'); } catch { return null; }
}

const TYPER = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.csv': 'text/csv; charset=utf-8',
};

let server; let webblasare; let bas; let skal = null; let axeSokvag = null;

before(async () => {
  const pw = hamtaPlaywright();
  if (!pw) { skal = 'Playwright saknas, axe körs lokalt'; return; }
  axeSokvag = hamtaAxe();
  if (!axeSokvag) { skal = 'axe-core saknas, axe körs lokalt'; return; }
  try {
    webblasare = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  } catch (e) { skal = 'Playwright saknas, axe körs lokalt (chromium startar inte: ' + String(e.message).split('\n')[0] + ')'; return; }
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

async function nySida(val = {}) {
  const ctx = await webblasare.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', ...val });
  const sida = await ctx.newPage();
  sida.konsolfel = [];
  sida.on('pageerror', (e) => sida.konsolfel.push(String(e)));
  return sida;
}

async function korAxe(sida, skarm) {
  await sida.addScriptTag({ path: axeSokvag });
  const res = await sida.evaluate((taggar) => window.axe.run(document, { runOnly: { type: 'tag', values: taggar } }), TAGGAR);
  const rapport = res.violations.map((v) => `${v.id} (${v.impact}): ${v.help}\n    mål: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`).join('\n');
  assert.deepStrictEqual(res.violations.map((v) => v.id), [], `axe-fel på ${skarm}:\n${rapport}`);
  assert.deepStrictEqual(sida.konsolfel, [], `Sidfel på ${skarm}`);
}


const lagring = () => { const m = {}; return { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = v; }, removeItem: (k) => { delete m[k]; } }; };

test('R11: designen är av från början, slås på och av i adressen och följer med mellan sidorna', () => {
  const l = lagring();
  assert.strictEqual(Design.valj('', l), false);
  assert.strictEqual(Design.valj('?design=annat', l), false);
  assert.strictEqual(Design.valj('?design=scenen', l), true);
  assert.strictEqual(Design.valj('', l), true);
  assert.strictEqual(Design.valj('?design=vanlig', l), false);
  assert.strictEqual(Design.valj('', l), false);
  assert.strictEqual(Design.valj('?design=scenen', null), true, 'fungerar utan lagring');
});

test('R11: alla tio personer har en egen ordning av de fyra färgerna, och fyra personer får fyra olika', async () => {
  const { Personer } = await import('../motor/index.js');
  assert.deepStrictEqual(Object.keys(Design.PERSON).sort(), [...Personer.NAMN].sort());
  for (const o of Object.values(Design.PERSON)) assert.deepStrictEqual([...o].sort(), Object.keys(Design.FARGER).sort());
  for (const fyra of [['Alma', 'Lea', 'Kofi', 'Olle'], ['Ravi', 'Mei', 'Nora', 'Samir'], ['Ingrid', 'Olle', 'Kofi', 'Tage']]) {
    assert.strictEqual(new Set(Design.fyra(fyra)).size, 4);
  }
});

test('R11: i en hög duk får hela den kvadratiska bilden plats, och figuren står still när duken krymper', () => {
  const a = Design.plats({ zoom: 0.96 }, 390, 700, 48, 34, 20), b = Design.plats({ zoom: 0.96 }, 390, 600, 48, 34, 20);
  const V = 2 * 3.3 * Math.tan(10.5 * Math.PI / 180) / 1.22;
  // Var figurens mitt (höjden 0,115) hamnar i dukens px, och hur många px en meter är.
  const px = (v, h) => h * v.zoom / V, mitt = (v, h) => h / 2 - (0.115 - v.sikte[1]) * px(v, h);
  assert.ok(Math.abs(px(a, 700) - px(b, 600)) < 1e-6);
  assert.ok(Math.abs(mitt(a, 700) - mitt(b, 600)) < 1e-6);
  assert.ok(Math.abs(mitt(a, 700) - (48 + 20 + 195)) < 1e-6);
});

test('R11: utan strömbrytaren är startskärmen och Pluggkort som förut', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await nySida();
  await sida.goto(bas + '/app/index.html');
  await sida.waitForSelector('.lageskort.plugg');
  assert.strictEqual(await sida.locator('.flikar, .scen').count(), 0);
  await sida.goto(bas + '/app/plugg.html');
  await sida.waitForSelector('.amnesrad .amneskan');
  assert.strictEqual(await sida.locator('.flikar, .amnesrad img').count(), 0);
  assert.match(await sida.textContent('#kan-raknare'), /^Du kan 0 av \d+ tecken$/);
  assert.deepStrictEqual(sida.konsolfel, []);
  await sida.context().close();
});

test('R11: startskärmen, fliken Titta och vägen in i spelet', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await nySida();
  await sida.goto(bas + '/app/index.html?design=scenen');
  await sida.waitForSelector('#vinka');
  assert.strictEqual(await sida.getAttribute('#flik-spela', 'aria-current'), 'page');
  const vem = await sida.textContent('.scennamn');
  await sida.click('#vinka');
  assert.notStrictEqual(await sida.textContent('.scennamn'), vem, 'ett tryck byter person');
  await korAxe(sida, 'startskärmen');
  await sida.click('#flik-titta');
  assert.ok(await sida.isVisible('#blad-titta a[href="./personer.html"]'));
  assert.ok(await sida.isHidden('#lage-spel'));
  await korAxe(sida, 'Titta');
  await sida.goBack();
  assert.ok(await sida.isVisible('#lage-spel'));
  await sida.click('#lage-spel');
  assert.ok(await sida.isVisible('#spelinstallning'));
  assert.ok(await sida.isHidden('.flikar'));
  await sida.click('#tillbaka-start');
  assert.strictEqual(await sida.evaluate(() => document.activeElement.id), 'lage-spel');
  assert.ok(await sida.isVisible('.flikar'));
  await sida.context().close();
});

test('R11: Pluggkort med ämnesbilder, en fråga utan att rulla och svaret i båda riktningarna', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await nySida();
  await harSettAlla(sida.context());
  await sida.goto(bas + '/app/plugg.html?design=scenen');
  await sida.waitForSelector('#borja:enabled');
  await sida.locator('.amnesrad').last().scrollIntoViewIfNeeded();
  const saknas = await sida.evaluate(() => Promise.all([...document.images].map((b) => { b.loading = 'eager'; return b.decode().then(() => '', () => b.src); })).then((x) => x.filter(Boolean)));
  assert.deepStrictEqual(saknas, [], 'alla bilder finns');
  await korAxe(sida, 'ämnena');
  await sida.click('#borja'); // startknappen följer med när man rullar
  const sedda = new Set();
  for (let i = 0; i < 6 && sedda.size < 2; i++) {
    const rutnat = await sida.isVisible('#plugg-rutnat');
    const forsta = !sedda.has(rutnat); sedda.add(rutnat);
    const { hojd, botten, scen, blad } = await sida.evaluate((r) => {
      const ruta = (x) => document.querySelector(x).getBoundingClientRect();
      return { hojd: innerHeight, botten: ruta('#svarsblad').bottom, scen: ruta(r ? '#rutnat-duk' : '#plugg-duk').height, blad: ruta('#svarsblad').height };
    }, rutnat);
    assert.ok(botten <= hojd + 1, `svaren syns utan att rulla (${botten} av ${hojd})`);
    assert.ok(scen > blad, 'figuren har mer plats än svaren');
    if (forsta) await korAxe(sida, rutnat ? 'fyra tecknare' : 'en fråga');
    await sida.locator('#alternativ button').first().click({ position: { x: 60, y: rutnat ? 90 : 20 } });
    await sida.waitForSelector('#nastakort', { state: 'visible' });
    if (forsta) await korAxe(sida, rutnat ? 'fyra tecknare, svaret' : 'svaret');
    await sida.click('#nastakort');
  }
  assert.strictEqual(sedda.size, 2, 'båda riktningarna');
  await sida.click('#avbryt');
  await sida.waitForSelector('.flikar', { state: 'visible' });
  await sida.context().close();
});

test('R11: ingen vågrät rullning i 320 px', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await nySida({ viewport: { width: 320, height: 568 } });
  for (const [fil, vanta] of [['index.html', '#vinka'], ['plugg.html', '#borja:enabled']]) {
    await sida.goto(`${bas}/app/${fil}?design=scenen`);
    await sida.waitForSelector(vanta);
    assert.ok(await sida.evaluate(() => document.documentElement.scrollWidth <= innerWidth), fil);
  }
  await sida.context().close();
});
