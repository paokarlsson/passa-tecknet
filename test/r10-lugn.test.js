'use strict';
// R10: blixten (och skakning och konfetti) syns inte vid minskad rörelse.
// Playwright-delen följer test/m6-axe.test.js och test/h4-spel.test.js och hoppar över med ett
// tydligt skäl där webbläsaren saknas (CI). Skärmbilden tas mitt i blixten.

const { test, before, after } = require('node:test');
const assert = require('node:assert');
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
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

const TYPER = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.csv': 'text/csv; charset=utf-8',
};

let server; let webblasare; let bas; let skal = null;

before(async () => {
  const pw = hamtaPlaywright();
  if (!pw) { skal = 'Playwright saknas, R10-lugn testas lokalt'; return; }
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

/** Startar spelet med given reducedMotion och returnerar sidan när svarsknapparna finns. */
async function starta(reducedMotion) {
  const ctx = await webblasare.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', reducedMotion });
  const sida = await ctx.newPage();
  sida.konsolfel = [];
  sida.on('pageerror', (e) => sida.konsolfel.push(String(e)));
  sida.on('console', (m) => {
    if (m.type() !== 'error') return;
    // Webbläsaren hämtar /favicon.ico av sig själv och testservern svarar 404. Det är brus som
    // inte kommer från appen. Alla andra console.error (även andra 404) räknas som fel.
    if (/\/favicon\.ico$/.test(m.location().url || '')) return;
    sida.konsolfel.push('console.error: ' + m.text());
  });
  await sida.goto(bas + '/app/index.html');
  await sida.click('#lage-spel');
  await sida.waitForSelector('#starta');
  await sida.waitForTimeout(300);
  await sida.click('#starta');
  if (await sida.isVisible('#redo').catch(() => false)) await sida.click('#redo');
  await sida.waitForSelector('#spelvy:not([hidden])', { timeout: 5000 });
  await sida.waitForSelector('#svar button:not([disabled])', { timeout: 5000 });
  return sida;
}

/** Klickar rätt eller fel svarsknapp. */
async function svara(sida, ratt) {
  await sida.evaluate((ratt) => {
    const facit = window.__spel.fraga.tecken;
    const knappar = [...document.getElementById('svar').children];
    const k = knappar.find((b) => (b.dataset.id === facit) === ratt);
    k.click();
  }, ratt);
}

/** Läser blixtens läge och de animationer som körs (namn) direkt efter svaret. */
const lasLage = (sida) => sida.evaluate(() => {
  const b = document.getElementById('blixt');
  const stil = getComputedStyle(b);
  return {
    blixtSyns: !b.hidden && stil.display !== 'none',
    blixtKlass: b.className,
    skak: document.getElementById('tecknarkort').classList.contains('skak'),
    animationer: document.getAnimations().map((a) => a.animationName || ''),
  };
});

const RORELSE = /^(blixt-in-ut|skak|konfettifall)$/;

async function skarmbild(sida, namn) {
  const fil = path.join(os.tmpdir(), `r10-lugn-${namn}.png`);
  const buf = await sida.screenshot({ path: fil });
  assert.ok(buf.length > 0, 'skärmbilden är tom');
}

for (const ratt of [true, false]) {
  const ord = ratt ? 'rätt' : 'fel';

  test(`R10: utan minskad rörelse syns blixten vid ${ord}`, async (t) => {
    if (skal) return t.skip(skal);
    const sida = await starta('no-preference');
    await svara(sida, ratt);
    await sida.waitForTimeout(100); // mitt i blixten (400 ms)
    const l = await lasLage(sida);
    await skarmbild(sida, `${ord}-rorelse`);
    assert.ok(l.blixtSyns, `blixten syns inte: ${JSON.stringify(l)}`);
    assert.match(l.blixtKlass, ratt ? /\bratt\b/ : /\bfel\b/);
    assert.ok(l.animationer.includes('blixt-in-ut'), `blixtanimationen körs inte: ${l.animationer}`);
    if (!ratt) assert.ok(l.skak && l.animationer.includes('skak'), `kortet skakar inte vid fel: ${JSON.stringify(l)}`);
    assert.deepStrictEqual(sida.konsolfel, []);
    await sida.context().close();
  });

  test(`R10: med reducedMotion reduce syns ingen blixt och inga animationer vid ${ord}`, async (t) => {
    if (skal) return t.skip(skal);
    const sida = await starta('reduce');
    assert.ok(await sida.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches));
    await svara(sida, ratt);
    await sida.waitForTimeout(100); // där blixten annars hade varit mitt i
    const l = await lasLage(sida);
    await skarmbild(sida, `${ord}-lugn`);
    assert.strictEqual(l.blixtSyns, false, `blixten syns: ${JSON.stringify(l)}`);
    assert.strictEqual(l.skak, false, 'kortet skakar');
    assert.deepStrictEqual(l.animationer.filter((n) => RORELSE.test(n)), [], `animationer körs: ${l.animationer}`);
    assert.deepStrictEqual(sida.konsolfel, []);
    await sida.context().close();
  });
}

test('R10: med reducedMotion reduce stoppar CSS:en blixt, skak och konfetti även om klasserna sätts', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await starta('reduce');
  const l = await sida.evaluate(() => {
    const b = document.getElementById('blixt');
    b.hidden = false;
    b.className = 'blixt fel';
    document.getElementById('tecknarkort').classList.add('skak');
    const lager = document.createElement('div');
    lager.className = 'konfetti';
    for (let i = 0; i < 5; i++) lager.append(document.createElement('span'));
    document.body.append(lager);
    return {
      blixtDisplay: getComputedStyle(b).display,
      konfettiDisplay: getComputedStyle(lager).display,
      animationer: document.getAnimations().map((a) => a.animationName || ''),
    };
  });
  await skarmbild(sida, 'tvingad-lugn');
  assert.strictEqual(l.blixtDisplay, 'none');
  assert.strictEqual(l.konfettiDisplay, 'none');
  assert.deepStrictEqual(l.animationer.filter((n) => RORELSE.test(n)), [], `animationer körs: ${l.animationer}`);
  await sida.context().close();
});
