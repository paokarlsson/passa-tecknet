'use strict';
// M6 (läges-delen): axe-kontroll (wcag2a, wcag2aa, wcag21aa, wcag22aa) av de nyare lägena i
// app/index.html: Svara i tecken, Bokstavera
// och feedbackformuläret i spelet.
// Stilen följer test/m6-axe.test.js. Playwright finns inte i CI (npm ci utan webbläsare), så
// testet hoppar över med ett tydligt skäl där. Kända fel står i KANDA_FEL med regel-id och skäl.

const { test, before, after } = require('node:test');
const assert = require('node:assert');
const { valjSort } = require('./hjalp/sort.js');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { execSync } = require('node:child_process');
const { createRequire } = require('node:module');

const ROT = path.join(__dirname, '..');

/** Kända axe-fel per skärm: { regel, skal }. Rättas i app-filerna, inte här. */
const KANDA_FEL = {
  svara: [],
  bokstavera: [],
  feedback: [],
};

const TAGGAR = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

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
  if (!pw) { skal = 'Playwright saknas, axe körs lokalt'; return; }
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

async function nySida(bredd = 390, hojd = 844) {
  // Service workern stängs av så att varje sida laddas från servern.
  const ctx = await webblasare.newContext({ viewport: { width: bredd, height: hojd }, serviceWorkers: 'block' });
  const sida = await ctx.newPage();
  sida.konsolfel = [];
  sida.on('pageerror', (e) => sida.konsolfel.push(String(e)));
  return sida;
}

async function korAxe(sida, skarm, vy) {
  // Blixten vid rätt och fel tonar bort under 400 ms, och halvgenomskinlig text har ingen rättvis kontrast.
  await sida.waitForFunction(() => { const b = document.getElementById('blixt'); return !b || !b.checkVisibility(); });
  if (!(await sida.evaluate(() => !!window.axe))) await sida.addScriptTag({ path: require.resolve('axe-core') });
  const res = await sida.evaluate((taggar) => window.axe.run(document, { runOnly: { type: 'tag', values: taggar } }), TAGGAR);
  const kanda = new Set((KANDA_FEL[skarm] || []).map((k) => k.regel));
  const nya = res.violations.filter((v) => !kanda.has(v.id));
  const rapport = nya.map((v) => `${v.id} (${v.impact}): ${v.help}\n    mål: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`).join('\n');
  const namn = vy ? `${skarm}, ${vy}` : skarm;
  assert.deepStrictEqual(nya.map((v) => v.id), [], `Nya axe-fel på ${namn}:\n${rapport}`);
  assert.deepStrictEqual(sida.konsolfel, [], `Sidfel på ${namn}`);
}

/** Öppnar startskärmen, fyller i spelarna och väljer sort. */
async function oppnaStart(sida, { namn = ['Anna', 'Bo'], sort } = {}) {
  await sida.goto(bas + '/app/index.html');
  await sida.click('#lage-spel'); // K-0115: formuläret visas först efter tryck på Passa tecknet
  await sida.waitForSelector('#starta');
  await sida.waitForTimeout(300);
  while ((await sida.locator('#namnlista input[type="text"]').count()) < namn.length) await sida.click('#laggTill');
  const falt = sida.locator('#namnlista input[type="text"]');
  for (const [i, n] of namn.entries()) await falt.nth(i).fill(n);
  if (sort) await valjSort(sida, sort);
}

/** Startar matchen och går förbi passa-skärmen till spelvyn (om den visas). */
async function tillSpelvy(sida) {
  await sida.click('#starta');
  await sida.waitForSelector('#redo:visible', { timeout: 5000 });
  await sida.click('#redo');
  await sida.waitForSelector('#spelvy:not([hidden])', { timeout: 5000 });
  await sida.waitForTimeout(400);
}

test('M6: Svara i tecken klarar axe före och efter svar', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await nySida();
  await oppnaStart(sida, { sort: 'svaraitecken' });
  await tillSpelvy(sida);
  assert.ok((await sida.locator('#svar button').count()) >= 2, 'svarsalternativ saknas');
  await korAxe(sida, 'svara', 'frågan');
  await sida.locator('#svar button').first().click();
  await sida.waitForTimeout(300);
  await korAxe(sida, 'svara', 'efter svar');
  await sida.context().close();
});

test('M6: Bokstavera klarar axe före och efter svar', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await nySida();
  await oppnaStart(sida, { sort: 'bokstavera' });
  await tillSpelvy(sida);
  assert.strictEqual(await sida.locator('#svar button').count(), 4, 'Bokstavera har fyra alternativ');
  await korAxe(sida, 'bokstavera', 'frågan');
  await sida.locator('#svar button').first().click();
  await sida.waitForTimeout(300);
  await korAxe(sida, 'bokstavera', 'efter svar');
  await sida.context().close();
});

test('M6: feedbackformuläret i spelet klarar axe när det är öppet', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await nySida();
  await oppnaStart(sida);
  await tillSpelvy(sida);
  await sida.click('#prickar');
  await sida.waitForSelector('#feedbackDialog[open]', { timeout: 3000 });
  await sida.waitForTimeout(300);
  await korAxe(sida, 'feedback', 'öppet formulär');
  await sida.getByRole('checkbox', { name: 'Handform' }).check();
  await sida.fill('#feedback-kommentar', 'Handen ser fel ut');
  await sida.click('#feedback-spara');
  await sida.waitForTimeout(300);
  await korAxe(sida, 'feedback', 'efter Spara');
  await sida.context().close();
});

test('U8: pausrutan och frågan om att ersätta en pausad match klarar axe', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await nySida();
  await oppnaStart(sida);
  await tillSpelvy(sida);
  await sida.click('#paus');
  await sida.waitForSelector('#pausDialog[open]');
  await korAxe(sida, 'paus', 'öppen ruta');
  await sida.click('#paus-avsluta');
  await sida.click('#lage-spel');
  await sida.click('#starta');
  await sida.waitForSelector('#ersattDialog[open]');
  await korAxe(sida, 'paus', 'frågan om pausad match');
  assert.deepStrictEqual(sida.konsolfel, []);
  await sida.context().close();
});
