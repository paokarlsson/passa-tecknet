'use strict';
// M6 (andra delen): reflow och klickytor (WCAG 2.2: 1.4.10 och 2.5.8).
// Öppnar app/index.html och app/plugg.html i 320x640 och i 640 px bredd med deviceScaleFactor 2
// (approximation av 200 % zoom). Kontrollerar att ingen vågrät scroll uppstår och att alla synliga
// knappar, länkar och inmatningsfält är minst 24x24 px. Samma uppstart och fallback som m6-axe:
// utan Playwright hoppar testet över med ett tydligt skäl.

const { test, before, after } = require('node:test');
const assert = require('node:assert');
const { harSettAlla } = require('./hjalp/plugg.js');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { execSync } = require('node:child_process');
const { createRequire } = require('node:module');

const ROT = path.join(__dirname, '..');
const MIN = 24;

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
  if (!pw) { skal = 'Playwright saknas, reflow körs lokalt'; return; }
  try {
    webblasare = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  } catch (e) { skal = 'Playwright saknas, reflow körs lokalt (chromium startar inte: ' + String(e.message).split('\n')[0] + ')'; return; }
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

const LAGEN = [
  { namn: '320x640', viewport: { width: 320, height: 640 }, deviceScaleFactor: 1 },
  { namn: '640 px med deviceScaleFactor 2', viewport: { width: 640, height: 640 }, deviceScaleFactor: 2 },
];

const SIDOR = [
  { namn: 'start', url: '/app/index.html', vanta: '#starta' },
  { namn: 'plugg', url: '/app/plugg.html', vanta: '#borja:not([disabled])' },
];

async function oppna(lage, sidaInfo) {
  const ctx = await webblasare.newContext({ viewport: lage.viewport, deviceScaleFactor: lage.deviceScaleFactor, serviceWorkers: 'block' });
  const sida = await ctx.newPage();
  if (sidaInfo.namn === 'plugg') await harSettAlla(sida);
  await sida.goto(bas + sidaInfo.url);
  if (sidaInfo.url === '/app/index.html') await sida.click('#lage-spel');
  await sida.waitForSelector(sidaInfo.vanta, { timeout: 8000 });
  await sida.waitForTimeout(300);
  return sida;
}

/** Bredd på sidan mot fönstret. */
function matScroll(sida) {
  return sida.evaluate(() => {
    const d = document.documentElement;
    // De element som sticker ut till höger, för en begriplig felrapport.
    const utanfor = [];
    for (const el of document.body.querySelectorAll('*')) {
      const r = el.getBoundingClientRect();
      if (r.width && r.right > d.clientWidth + 0.5) {
        utanfor.push((el.id ? '#' + el.id : el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.split(' ').join('.') : '')) + ` (${Math.round(r.right)})`);
      }
    }
    return { scrollWidth: d.scrollWidth, clientWidth: d.clientWidth, utanfor: utanfor.slice(0, 8) };
  });
}

/** Synliga interaktiva element under 24x24 px. Länkar inne i löptext (inline-undantaget i 2.5.8)
    räknas inte. */
function smaKlickytor(sida, min) {
  return sida.evaluate((min) => {
    const sel = 'button, a[href], input:not([type="hidden"]), select, textarea, [role="button"], [role="radio"], [role="link"]';
    const sma = [];
    for (const el of document.querySelectorAll(sel)) {
      const stil = getComputedStyle(el);
      if (stil.visibility === 'hidden' || stil.display === 'none') continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (el.closest('.sr, .dold')) continue;
      // Inline-undantaget: en länk i en mening med annan text runt sig.
      if (el.tagName === 'A' && stil.display === 'inline') {
        const forald = el.parentElement;
        const egen = (el.textContent || '').trim();
        const helt = (forald && forald.textContent || '').trim();
        if (forald && helt.length > egen.length && !['NAV', 'LI'].includes(forald.tagName)) continue;
      }
      // En etikett som omsluter eller pekar på fältet ger en större klickyta.
      let w = r.width; let h = r.height;
      if (el.tagName === 'INPUT' && (el.type === 'checkbox' || el.type === 'radio')) {
        const lab = el.closest('label') || (el.id && document.querySelector(`label[for="${CSS.escape(el.id)}"]`));
        if (lab) { const lr = lab.getBoundingClientRect(); w = Math.max(w, lr.width); h = Math.max(h, lr.height); }
      }
      if (w < min - 0.5 || h < min - 0.5) {
        const namn = el.id ? '#' + el.id : el.tagName.toLowerCase() + (el.className ? '.' + String(el.className).split(' ').join('.') : '');
        sma.push(`${namn} "${(el.textContent || el.value || '').trim().slice(0, 30)}" ${Math.round(w)}x${Math.round(h)}`);
      }
    }
    return sma;
  }, min);
}

for (const lage of LAGEN) {
  for (const s of SIDOR) {
    test(`M6: ${s.namn} i ${lage.namn} har ingen vågrät scroll`, async (t) => {
      if (skal) return t.skip(skal);
      const sida = await oppna(lage, s);
      const m = await matScroll(sida);
      await sida.context().close();
      assert.ok(m.scrollWidth <= m.clientWidth, `${s.namn}: scrollWidth ${m.scrollWidth} > clientWidth ${m.clientWidth}; utanför: ${m.utanfor.join(', ')}`);
    });

    test(`M6: ${s.namn} i ${lage.namn} har klickytor på minst 24x24 px`, async (t) => {
      if (skal) return t.skip(skal);
      const sida = await oppna(lage, s);
      const sma = await smaKlickytor(sida, MIN);
      await sida.context().close();
      assert.deepStrictEqual(sma, [], `${s.namn}: för små klickytor:\n  ${sma.join('\n  ')}`);
    });
  }
}

// K-0062: Om, Svåraste tecknen och Möt tecknarna har ingen vågrät scroll i 320 px.
const OVRIGA = [
  { namn: 'om', url: '/app/om.html', vanta: '#om' },
  { namn: 'svarast', url: '/app/svarast.html', vanta: '#svarast' },
  { namn: 'personer', url: '/app/personer.html', vanta: '#personlista li, #personfel:not([hidden])' },
  { namn: 'sjalvtest', url: '/app/sjalvtest.html', vanta: '#start:not([hidden])' },
];

for (const s of OVRIGA) {
  test(`M6: ${s.namn} i 320x640 har ingen vågrät scroll`, async (t) => {
    if (skal) return t.skip(skal);
    const sida = await oppna(LAGEN[0], s);
    const m = await matScroll(sida);
    await sida.context().close();
    assert.ok(m.scrollWidth <= m.clientWidth, `${s.namn}: scrollWidth ${m.scrollWidth} > clientWidth ${m.clientWidth}; utanför: ${m.utanfor.join(', ')}`);
  });
}

test('M6: övningskortet i plugg i 320 px har ingen vågrät scroll och stora klickytor', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await oppna(LAGEN[0], SIDOR[1]);
  await sida.click('#borja');
  await sida.waitForSelector('#kortvy:not([hidden])', { timeout: 5000 });
  await sida.waitForTimeout(300);
  const m = await matScroll(sida);
  const sma = await smaKlickytor(sida, MIN);
  await sida.context().close();
  assert.ok(m.scrollWidth <= m.clientWidth, `övningskort: scrollWidth ${m.scrollWidth} > clientWidth ${m.clientWidth}`);
  assert.deepStrictEqual(sma, [], `övningskort: för små klickytor:\n  ${sma.join('\n  ')}`);
});
