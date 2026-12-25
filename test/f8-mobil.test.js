'use strict';
// F8: feedback från början till slut på 390x844, i Pluggkort (app/plugg.html) och i QA-arket
// (motor/qa.html). Öppna menyn med tre prickar, kryssa två kategorier, skriv en kommentar, spara och läs
// tillbaka posten ur localStorage (tecken-id, receptets version eller hash, appversion, vinkel, fart, tid).
// Dela feedback utan navigator.share ska ge kopierad eller nedladdad i statusraden. Dessutom (M6):
// #plugg-duk och #rutnat-duk har role="img" och aria-label utan det visade kortets ord.
// Playwright-delen hoppar över med ett tydligt skäl där webbläsaren saknas (som m6-tangentbord-plugg).

const { test, before, after } = require('node:test');
const assert = require('node:assert');
const { harSettAlla } = require('./hjalp/plugg.js');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { execSync } = require('node:child_process');
const { createRequire } = require('node:module');

const ROT = path.join(__dirname, '..');
const NYCKEL = 'passa-tecknet-feedback';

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
  if (!pw) { skal = 'Playwright saknas, mobiltestet av feedbacken körs inte lokalt'; return; }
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

async function nyttSida() {
  const ctx = await webblasare.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  // Ingen delning och ingen urklippsfunktion: då ska reserven (kopierad eller nedladdad) användas.
  await ctx.addInitScript(() => {
    try { Object.defineProperty(Navigator.prototype, 'share', { value: undefined, configurable: true }); } catch (e) { /* ok */ }
    try { Object.defineProperty(Navigator.prototype, 'canShare', { value: undefined, configurable: true }); } catch (e) { /* ok */ }
  });
  const sida = await ctx.newPage();
  const fel = [];
  sida.on('pageerror', (e) => fel.push(String(e)));
  return { ctx, sida, fel };
}

/** Kryssar två kategorier, skriver en kommentar och sparar. Läser sedan tillbaka posten ur localStorage. */
async function sparaOchLas(sida, kommentar) {
  await sida.check('input[name="fel"][value="handform"]');
  await sida.check('input[name="fel"][value="rorelse"]');
  await sida.fill('#feedback-kommentar', kommentar);
  await sida.click('#feedback-spara');
  assert.strictEqual(await sida.textContent('#feedback-status'), 'Tack, sparat');
  const lista = await sida.evaluate((n) => JSON.parse(localStorage.getItem(n)), NYCKEL);
  assert.ok(Array.isArray(lista) && lista.length === 1, 'exakt en post sparad');
  return lista[0];
}

function kontrolleraPost(post, id, kommentar) {
  assert.strictEqual(post.tecken, id, 'tecken-id');
  assert.ok(post.receptHash || post.appversion, 'receptets hash eller version finns');
  assert.match(String(post.receptHash), /^[0-9a-f]{8}$/, 'receptets hash');
  assert.strictEqual(typeof post.vinkel, 'number', 'vinkel är ett tal');
  assert.strictEqual(typeof post.fart, 'number', 'fart är ett tal');
  assert.ok(post.fart > 0, 'fart är positiv');
  assert.deepStrictEqual(post.kategorier, ['handform', 'rorelse']);
  assert.strictEqual(post.kommentar, kommentar);
  assert.ok(!Number.isNaN(Date.parse(post.tid)), 'tid är en tidsstämpel');
}

/** Dela feedback utan navigator.share: statusraden säger kopierad eller nedladdad. */
async function delaUtanShare(sida) {
  assert.strictEqual(await sida.evaluate(() => typeof navigator.share), 'undefined', 'testet kör utan navigator.share');
  await sida.click('#feedback-dela');
  await sida.waitForFunction(() => /kopierad|laddades ner/.test(document.getElementById('feedback-status').textContent), null, { timeout: 5000 });
  const text = await sida.textContent('#feedback-status');
  assert.match(text, /^(Texten är kopierad\.|Filen feedback-\d{4}-\d{2}-\d{2}\.json laddades ner \(\d+ poster\)\.)$/, `statusraden: ${text}`);
}

test('F8 Pluggkort (390x844): tre prickar, två kategorier, kommentar, spara, läs tillbaka och dela utan navigator.share', async (t) => {
  if (skal) return t.skip(skal);
  const { ctx, sida, fel } = await nyttSida();
  try {
    await harSettAlla(sida);
    await sida.goto(bas + '/app/plugg.html');
    await sida.waitForSelector('#borja:not([disabled])', { timeout: 15000 });
    await sida.click('#borja');
    await sida.waitForSelector('#kortvy:not([hidden])', { timeout: 5000 });
    if (!(await sida.isVisible('#prickar'))) return t.skip('WebGL saknas, figuren och menyn visas inte');

    // M6: dukarna är bilder för skärmläsare, och etiketten avslöjar inte kortets ord.
    const duk = await sida.evaluate(() => {
      const ord = (document.getElementById('kortord').textContent || '').trim();
      const ut = (id) => ({ role: document.getElementById(id).getAttribute('role'), etikett: document.getElementById(id).getAttribute('aria-label') });
      return { ord, plugg: ut('plugg-duk'), rutnat: ut('rutnat-duk') };
    });
    assert.ok(duk.ord.length > 0, 'kortet har ett ord att jämföra med');
    for (const [namn, d] of [['#plugg-duk', duk.plugg], ['#rutnat-duk', duk.rutnat]]) {
      assert.strictEqual(d.role, 'img', `${namn} har role="img"`);
      assert.ok(d.etikett && d.etikett.length > 0, `${namn} har aria-label`);
      assert.ok(!d.etikett.toLowerCase().includes(duk.ord.toLowerCase()), `${namn}: aria-label "${d.etikett}" nämner ordet "${duk.ord}"`);
    }

    // Rutnätskort: svara först, så att feedbacken gäller det valda tecknet.
    if (await sida.isVisible('#plugg-rutnat')) await sida.click('#alternativ button[data-ruta="1"]');
    await sida.click('#prickar');
    assert.ok(await sida.evaluate(() => document.getElementById('feedbackDialog').open), 'menyn öppnas');
    const id = await sida.evaluate(() => document.getElementById('feedback-tecken').textContent);
    assert.ok(id.length > 0, 'rubriken visar vad feedbacken gäller');
    const post = await sparaOchLas(sida, 'Handen rör sig för snabbt');
    kontrolleraPost(post, post.tecken, 'Handen rör sig för snabbt');
    assert.ok(post.appversion !== null || post.receptHash, 'version eller hash');
    // Dialogen ryms på 390 px utan sidledes scroll.
    const bredd = await sida.evaluate(() => ({ dialog: document.getElementById('feedbackDialog').getBoundingClientRect().right, fonster: innerWidth, scroll: document.documentElement.scrollWidth }));
    assert.ok(bredd.dialog <= bredd.fonster && bredd.scroll <= bredd.fonster, `dialogen ryms på 390 px: ${JSON.stringify(bredd)}`);
    await delaUtanShare(sida);
    await sida.click('#feedback-stang');
    assert.ok(!(await sida.evaluate(() => document.getElementById('feedbackDialog').open)), 'Stäng stänger menyn');
    assert.deepStrictEqual(fel, []);
  } finally {
    await ctx.close();
  }
});

test('F8 QA-arket (390x844): tre prickar, två kategorier, kommentar, spara, läs tillbaka och dela utan navigator.share', async (t) => {
  if (skal) return t.skip(skal);
  const { ctx, sida, fel } = await nyttSida();
  try {
    const id = JSON.parse(fs.readFileSync(path.join(ROT, 'data', 'tecken.json'), 'utf8'));
    const forsta = Object.keys(Array.isArray(id) ? Object.fromEntries(id.map((x) => [x.id, x])) : (id.tecken || id))[0];
    await sida.goto(`${bas}/motor/qa.html?ark=${encodeURIComponent(forsta)}`);
    await sida.waitForFunction(() => window.klar === true, null, { timeout: 15000 });
    if (!(await sida.evaluate((i) => !!window.TeckenRecept && Object.prototype.hasOwnProperty.call(window.TeckenRecept, i), forsta))) {
      return t.skip(`receptet ${forsta} kunde inte läsas in i QA-arket`);
    }
    if (!(await sida.isVisible('#prickar'))) return t.skip('WebGL saknas, QA-arket visar inte menyn');
    await sida.click('#prickar');
    assert.ok(await sida.evaluate(() => document.getElementById('feedbackDialog').open), 'menyn öppnas');
    await sida.selectOption('#feedback-vinkel', '90');
    await sida.selectOption('#feedback-fart', '0.75');
    const post = await sparaOchLas(sida, 'Munnen syns inte');
    kontrolleraPost(post, forsta, 'Munnen syns inte');
    assert.strictEqual(post.vinkel, 90);
    assert.strictEqual(post.fart, 0.75);
    const bredd = await sida.evaluate(() => ({ dialog: document.getElementById('feedbackDialog').getBoundingClientRect().right, fonster: innerWidth }));
    assert.ok(bredd.dialog <= bredd.fonster, `dialogen ryms på 390 px: ${JSON.stringify(bredd)}`);
    await delaUtanShare(sida);
    await sida.click('#feedback-stang');
    assert.ok(!(await sida.evaluate(() => document.getElementById('feedbackDialog').open)), 'Stäng stänger menyn');
    assert.deepStrictEqual(fel, []);
  } finally {
    await ctx.close();
  }
});
