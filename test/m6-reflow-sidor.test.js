'use strict';
// M6 (reflow, resten av sidorna): granska, klassrum, mätning och Tyck till i 320x640 och i 640 px bredd
// med deviceScaleFactor 2 (approximation av 200 % zoom). Samma kontroller som test/m6-reflow.test.js:
// ingen vågrät scroll och alla synliga klickytor minst 24x24 px (samma undantag för länkar i löptext
// och kryssrutor/radioknappar med etikett). Sidorna väntas in som i test/m6-axe.test.js.
// Utan Playwright hoppar testet över med ett tydligt skäl.

const { test, before, after } = require('node:test');
const assert = require('node:assert');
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

/** Bredd på sidan mot fönstret (samma som i m6-reflow.test.js). */
function matScroll(sida) {
  return sida.evaluate(() => {
    const d = document.documentElement;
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

/** Synliga interaktiva element under 24x24 px (samma regel som i m6-reflow.test.js). */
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
      if (el.tagName === 'A' && stil.display === 'inline') {
        const forald = el.parentElement;
        const egen = (el.textContent || '').trim();
        const helt = (forald && forald.textContent || '').trim();
        if (forald && helt.length > egen.length && !['NAV', 'LI'].includes(forald.tagName)) continue;
      }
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

function forstaTecken() {
  const recept = JSON.parse(fs.readFileSync(path.join(ROT, 'data', 'tecken.json'), 'utf8'));
  const tecken = recept.tecken && typeof recept.tecken === 'object' && !Array.isArray(recept.tecken) ? recept.tecken : recept;
  return Object.keys(tecken).find((k) => !k.startsWith('_') && !k.startsWith('$'));
}

/** Granska: ett underkänt tecken i localStorage, som öppnas från listan (som i m6-axe.test.js). */
async function oppnaGranska(sida) {
  await sida.addInitScript((id) => {
    const g = { version: 1, tecken: {} };
    g.tecken[id] = { status: 'underkant', av: 'Testgranskare', datum: '2026-01-01', kommentar: 'Handformen ser fel ut' };
    localStorage.setItem('passa-tecknet-granskning', JSON.stringify(g));
    localStorage.setItem('passa-tecknet-granskare', 'Testgranskare');
  }, forstaTecken());
  await sida.goto(bas + '/app/granska.html');
  await sida.waitForSelector('body[data-klar="ja"]', { timeout: 8000 });
  await sida.waitForTimeout(400);
  await sida.locator('#omgranskning button').first().click();
  await sida.waitForTimeout(300);
  assert.strictEqual(await sida.evaluate(() => document.activeElement.id), 'kommentar', 'granska: tecknet öppnades inte');
}

/** Klassrum: startläget (val av kategorier) eller storskärmen med tre granskade tecken. */
async function oppnaKlassrum(sida, granskade) {
  if (granskade) {
    const omfang = JSON.parse(fs.readFileSync(path.join(ROT, 'data', 'omfang.json'), 'utf8'));
    const ider = omfang.kategorier[0].tecken.slice(0, 3);
    await sida.route('**/data/granskning.json', (route) => route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({ version: 1, tecken: Object.fromEntries(ider.map((id) => [id, { status: 'granskat', av: 'Testgranskare', datum: '2026-01-01', kommentar: '' }])) }),
    }));
  }
  await sida.goto(bas + '/app/klassrum.html');
  await sida.waitForSelector('body[data-klar="ja"]', { timeout: 8000 });
  await sida.waitForTimeout(400);
  if (granskade) {
    assert.match(await sida.textContent('#position'), /Tecken 1 av 3/, 'klassrum: tecknen visas inte');
    await sida.click('#visaord');
    await sida.waitForTimeout(200);
  } else {
    assert.ok((await sida.locator('#kategorival input[type=checkbox]').count()) >= 1, 'klassrum: kategorivalet saknar kryssrutor');
  }
}

const SIDOR = [
  { namn: 'granska (med ett tecken öppet)', oppna: oppnaGranska },
  { namn: 'klassrum (val av kategorier)', oppna: (s) => oppnaKlassrum(s, false) },
  { namn: 'klassrum (storskärmen)', oppna: (s) => oppnaKlassrum(s, true) },
  { namn: 'matning', oppna: async (s) => { await s.goto(bas + '/app/matning.html'); await s.waitForSelector('#start', { timeout: 8000 }); await s.waitForTimeout(300); } },
  { namn: 'tycktill', oppna: async (s) => { await s.goto(bas + '/app/tycktill.html'); await s.waitForSelector('#formular', { timeout: 8000 }); await s.waitForTimeout(300); } },
  { namn: 'meningar (en mening)', oppna: async (s) => { await s.goto(bas + '/app/meningar.html'); await s.check('input[value=lang]'); await s.click('#borja'); await s.waitForSelector('#alternativ button', { timeout: 8000 }); } },
  { namn: 'bokstäver (alla)', oppna: async (s) => { await s.goto(bas + '/app/bokstaver.html'); await s.fill('#ordet', 'Alexander', { timeout: 20000 }); await s.click('#visa'); } },
  { namn: 'bokstäver (ett svar)', oppna: async (s) => { await s.goto(bas + '/app/bokstaver.html'); await s.click('#trana-ord', { timeout: 20000 }); await s.click('#alternativ button'); await s.waitForSelector('#nasta'); } },
  { namn: 'samtal (tittar)', oppna: async (s) => { await s.goto(bas + '/app/samtal.html'); await s.click('#samtalslista button', { timeout: 20000 }); await s.waitForSelector('#framat'); } },
  { namn: 'samtal (en fråga)', oppna: async (s) => { await s.goto(bas + '/app/samtal.html'); await s.click('#samtalslista li:last-child button', { timeout: 20000 }); await s.click('#till-fragor'); await s.waitForSelector('#alternativ button'); } },
  { namn: 'personer (Ingrid berättar)', oppna: async (s) => { await s.goto(bas + '/app/personer.html'); await s.click('text=Träffa Ingrid', { timeout: 20000 }); await s.click('#nasta'); } },
];

async function oppna(lage, sidaInfo) {
  const ctx = await webblasare.newContext({ viewport: lage.viewport, deviceScaleFactor: lage.deviceScaleFactor, serviceWorkers: 'block' });
  const sida = await ctx.newPage();
  await sidaInfo.oppna(sida);
  return sida;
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
