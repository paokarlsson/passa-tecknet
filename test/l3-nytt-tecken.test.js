'use strict';
// L3: Pluggkort visar ett nytt tecken med ordet innan det förhörs.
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

const P = require('../app/plugg.js');
const { harSettAlla } = require('./hjalp/plugg.js');

const NU = Date.UTC(2026, 0, 10, 12);
const TECKEN = 'abcdefghij'.split('').map((id) => ({ id, kategori: 'x' }));

/** Kör passet med rätt svar och ger stegen, till exempel 'visa a' och 'fråga a'. */
function steg(antal) {
  let lador = [];
  const pass = P.nyttPass();
  const ut = [];
  for (let i = 0; i < antal; i++) {
    const kort = P.nastaKort(P.kortForTecken(TECKEN, lador, NU), NU, ['x'], pass);
    ut.push(`${kort.ny ? 'visa' : 'fråga'} ${kort.id}`);
    lador = P.uppdateraLador(lador, kort.ny ? P.visaIPass(pass, kort, NU) : P.svaraIPass(pass, kort, 'tecken-ord', true, NU));
  }
  return { ut, pass };
}

test('L3: varje tecken visas innan det blir en fråga, med minst två andra kort emellan', () => {
  const { ut } = steg(24);
  assert.deepStrictEqual(ut.slice(0, 4), ['visa a', 'visa b', 'visa c', 'fråga a']);
  for (const id of 'abcdef') {
    const visad = ut.indexOf(`visa ${id}`), fraga = ut.indexOf(`fråga ${id}`);
    assert.ok(visad >= 0 && fraga - visad >= 3, `${id}: ${visad}, ${fraga}`);
    assert.strictEqual(ut.filter((x) => x === `visa ${id}`).length, 1, 'visas en gång');
  }
});

test('L3: ett visat tecken är under inlärning men räknas inte som svar', () => {
  const { pass } = steg(3);
  assert.strictEqual(pass.svarade, 0);
  assert.strictEqual(pass.steg, 3);
  assert.deepStrictEqual(P.visaIPass(P.nyttPass(), { id: 'a' }, NU), { id: 'a', lada: 0, nasta: NU });
});

test('L3: finns bara ett nytt tecken förhörs det direkt efteråt', () => {
  const pass = P.nyttPass();
  const lador = [P.visaIPass(pass, { id: 'a' }, NU)];
  assert.strictEqual(P.nastaKort(P.kortForTecken(TECKEN.slice(0, 1), lador, NU), NU, ['x'], pass).id, 'a');
});

async function oppna({ reducedMotion = 'no-preference', bredd = 390, hojd = 844, sett = false } = {}) {
  const ctx = await webblasare.newContext({ viewport: { width: bredd, height: hojd }, serviceWorkers: 'block', reducedMotion });
  const sida = await ctx.newPage();
  sida.konsolfel = [];
  sida.on('pageerror', (e) => sida.konsolfel.push(String(e)));
  if (sett) await harSettAlla(sida);
  await sida.goto(bas + '/app/plugg.html');
  await sida.click('#borja:not([disabled])');
  await sida.waitForSelector('#kortvy:not([hidden])');
  return sida;
}
const slut = async (sida) => { assert.deepStrictEqual(sida.konsolfel, []); await sida.context().close(); };

test('L3: första kortet visar tecknet och ordet, utan svarsknappar, och kommer sedan som fråga', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await oppna();
  const ord = [];
  for (let i = 0; i < 3; i++) {
    const fraga = await sida.textContent('#kortfraga');
    assert.match(fraga, /^Nytt tecken: ./);
    ord.push(fraga.slice('Nytt tecken: '.length));
    assert.match(await sida.textContent('#kortinstruktion'), /Snart kommer/);
    assert.ok(await sida.isHidden('#alternativ'));
    assert.ok(await sida.isVisible('#nastakort'));
    await sida.click('#nastakort');
  }
  assert.ok(await sida.isVisible('#alternativ'));
  const facit = await sida.textContent('#kortord');
  assert.strictEqual(facit, ord[0], 'det första tecknet kommer som fråga');
  assert.match(await sida.textContent('#kortnr'), /^Kort.1 · 0.rätt/, 'visade tecken räknas inte');
  const lador = await sida.evaluate(() => JSON.parse(localStorage.getItem('pluggkort-v1')).lador);
  assert.strictEqual(lador.length, 3);
  assert.ok(lador.every((k) => k.lada === 0));
  await slut(sida);
});

test('L3: tecknet går i slinga utan knapp, och med minskad rörelse spelas det en gång', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await oppna();
  if (!(await sida.isVisible('#prickar'))) { await slut(sida); return t.skip('WebGL saknas, figuren visas inte'); }
  assert.ok(await sida.isHidden('#seigen'), 'ingen knapp när tecknet går i slinga');
  await slut(sida);
  const lugn = await oppna({ reducedMotion: 'reduce' });
  assert.ok(await lugn.isVisible('#seigen'));
  assert.strictEqual(await lugn.getAttribute('#seigen', 'aria-label'), 'Visa tecknet igen');
  await slut(lugn);
});

test('L3: den som redan har sett tecknen får en fråga direkt', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await oppna({ sett: true });
  assert.ok(await sida.isVisible('#alternativ'));
  assert.doesNotMatch(await sida.textContent('#kortfraga'), /Nytt tecken/);
  await slut(sida);
});

test('L3: kortet med ett nytt tecken klarar axe och ryms på 320x568', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await oppna({ bredd: 320, hojd: 568 });
  const m = await sida.evaluate(() => ({ h: document.getElementById('nastakort').getBoundingClientRect().bottom, b: document.documentElement.scrollWidth }));
  assert.ok(m.h <= 568 && m.b <= 320, JSON.stringify(m));
  await sida.addScriptTag({ path: require.resolve('axe-core') });
  const fel = await sida.evaluate(async () => (await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } })).violations.map((x) => x.id));
  assert.deepStrictEqual(fel, []);
  await slut(sida);
});

test('Storskärm: ett tryck på figuren öppnar den, och bara där går figuren att snurra', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await oppna({ reducedMotion: 'reduce' }); // figuren står still efter ett varv, så bilderna går att jämföra
  if (!(await sida.isVisible('#prickar'))) { await slut(sida); return t.skip('WebGL saknas, figuren visas inte'); }
  const bild = async () => (await sida.locator('#plugg-duk').screenshot()).toString('base64');
  const stilla = async () => {
    let forra = '';
    for (let i = 0; i < 100; i++) { const ny = await bild(); if (ny === forra) return ny; forra = ny; await sida.waitForTimeout(300); }
    throw new Error('figuren stod aldrig still');
  };
  const dra = async () => {
    const r = await sida.locator('#plugg-duk').boundingBox();
    const x = r.x + r.width / 2, y = r.y + r.height / 2;
    await sida.mouse.move(x, y); await sida.mouse.down(); await sida.mouse.move(x + 100, y, { steps: 5 }); await sida.mouse.up();
  };
  assert.ok(await sida.isHidden('#snurra'), 'inget reglage på kortet');
  await sida.click('#oppna-stor');
  const r = await sida.locator('#plugg-duk').boundingBox();
  assert.ok(r.width === 390 && r.height > 700, JSON.stringify(r));
  const fram = await stilla();
  await dra();
  assert.strictEqual(await sida.inputValue('#snurra'), '60', 'dra 100 px åt höger vrider 60 grader');
  assert.notStrictEqual(await stilla(), fram, 'figuren har vridits');
  await sida.focus('#snurra'); await sida.keyboard.press('ArrowRight');
  assert.strictEqual(await sida.inputValue('#snurra'), '65', 'piltangenterna vrider också');
  await sida.addScriptTag({ path: require.resolve('axe-core') });
  const fel = await sida.evaluate(async () => (await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } })).violations.map((x) => x.id));
  assert.deepStrictEqual(fel, []);
  await sida.keyboard.press('Escape');
  assert.ok(await sida.isHidden('#storskarm'));
  assert.ok(await sida.locator('#tecknarram > #plugg-duk').count(), 'figuren är tillbaka på kortet');
  assert.strictEqual(await sida.inputValue('#snurra'), '0', 'och vänd framåt igen');
  await slut(sida);
});
