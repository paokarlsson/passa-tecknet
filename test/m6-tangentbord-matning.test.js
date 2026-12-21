'use strict';
// M6: Mätsidan (app/matning.html) går att använda bara med tangentbordet på 390x844. Testet använder
// bara Tab, Shift+Tab, Enter och mellanslag: nå Starta mätning, starta med Enter (första gången) och
// mellanslag (andra gången), vänta på resultatet, nå Kopiera, JSON-rutan och länken. Fokus ska synas
// (outline eller box-shadow skiljer sig från ofokuserat), aldrig ligga på ett dolt element, Tab ska gå
// runt utan fälla och resultatet ska meddelas i ett element med aria-live. Playwright-delen hoppar över
// med ett tydligt skäl där webbläsaren saknas (som i m6-tangentbord-plugg).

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

const TYPER = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.csv': 'text/csv; charset=utf-8',
};

let server; let webblasare; let bas; let skal = null;

before(async () => {
  const pw = hamtaPlaywright();
  if (!pw) { skal = 'Playwright saknas, tangentbordstestet körs inte lokalt'; return; }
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

/** Ett tangenttryck, sedan en rapport om elementet som har fokus (som i m6-tangentbord-plugg). */
async function tryck(sida, tangent) {
  await sida.keyboard.press(tangent);
  return sida.evaluate(() => {
    const stil = (el) => { const s = getComputedStyle(el); return [s.outlineStyle, s.outlineWidth, s.outlineColor, s.boxShadow].join('|'); };
    const namn = (el) => (el.id ? '#' + el.id : el.tagName.toLowerCase() + ':' + (el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 20));
    const el = document.activeElement;
    const ut = { namn: el && el !== document.body ? namn(el) : 'inget' };
    const f = window.__forra;
    if (f && f.el !== el && f.el.isConnected && f.el.checkVisibility()) {
      ut.forra = { namn: f.namn, skiljer: stil(f.el) !== f.stil };
    }
    if (!el || el === document.body) { window.__forra = null; ut.ok = false; ut.skal = 'inget element har fokus'; return ut; }
    const s = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    ut.dolt = !el.checkVisibility({ visibilityProperty: true }) || !!el.closest('[hidden], [inert]') || r.width <= 0 || r.height <= 0;
    ut.fokusSynligt = el.matches(':focus-visible') && ((s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) >= 2) || s.boxShadow !== 'none');
    ut.stil = stil(el);
    ut.id = el.id;
    window.__forra = { el, stil: stil(el), namn: ut.namn };
    ut.ok = true;
    return ut;
  });
}

function kontrollera(r, ctx) {
  assert.ok(r.ok, `${ctx}: ${r.skal}`);
  assert.ok(!r.dolt, `${ctx}: fokus hamnade på ett dolt element (${r.namn})`);
  assert.ok(r.fokusSynligt, `${ctx}: fokus syns inte på ${r.namn} (${r.stil})`);
  if (r.forra) assert.ok(r.forra.skiljer, `${ctx}: ${r.forra.namn} ser likadan ut med och utan fokus`);
}

/** Tab (eller Shift+Tab) genom hela sidan tills fokus lämnar dokumentet eller kommer tillbaka till ett
 *  redan besökt element. Returnerar ordningen. Varje steg i sidan kontrolleras. */
async function runt(sida, tangent, max = 15) {
  const ordning = [];
  for (let n = 0; n < max; n++) {
    const r = await tryck(sida, tangent);
    if (!r.ok) return { ordning, utanfor: true };
    kontrollera(r, `${tangent} steg ${n + 1} (hittills ${ordning.join(' > ')})`);
    if (ordning.includes(r.namn)) return { ordning, varv: true };
    ordning.push(r.namn);
  }
  throw new Error(`Fokusfälla? ${tangent} lämnade aldrig sidan och gick inte varv: ${ordning.join(' > ')}`);
}

const aktivt = (sida) => sida.evaluate(() => document.activeElement && document.activeElement.id);

test('M6 Mätning (390x844): starta och nå resultatet med enbart tangentbord, synligt fokus, ingen fokusfälla', async (t) => {
  if (skal) return t.skip(skal);
  const ctx = await webblasare.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const sida = await ctx.newPage();
  const fel = [];
  sida.on('pageerror', (e) => fel.push(String(e)));
  try {
    await sida.goto(bas + '/app/matning.html');
    await sida.waitForSelector('#start', { timeout: 15000 });
    const kb = sida.keyboard;

    // Resultatet ska meddelas i en live-region som finns redan innan mätningen (och inte är dold).
    const live = await sida.evaluate(() => {
      const el = document.getElementById('status');
      return { aria: el.getAttribute('aria-live'), role: el.getAttribute('role'), dolt: !el.checkVisibility() || !!el.closest('[hidden]') };
    });
    assert.ok(live.aria === 'polite' || live.aria === 'assertive' || live.role === 'status' || live.role === 'alert', 'status är en live-region');
    assert.ok(!live.dolt, 'live-regionen är inte dold');

    // Före mätning: Tab når Starta mätning först, sedan länken, och går runt utan fälla.
    const fram = await tryck(sida, 'Tab');
    kontrollera(fram, 'första Tab');
    assert.strictEqual(fram.id, 'start', 'första Tab når Starta mätning');
    const lank = await tryck(sida, 'Tab');
    kontrollera(lank, 'andra Tab');
    assert.strictEqual(lank.namn.startsWith('a:'), true, `därefter länken (${lank.namn})`);
    const ut = await tryck(sida, 'Tab');
    assert.ok(!ut.ok || ut.id === 'start', 'Tab lämnar sidan eller går varv, ingen fälla');
    // Shift+Tab tillbaka till startknappen.
    if (!ut.ok) await tryck(sida, 'Shift+Tab');
    for (let n = 0; n < 3 && (await aktivt(sida)) !== 'start'; n++) await tryck(sida, 'Shift+Tab');
    assert.strictEqual(await aktivt(sida), 'start', 'Shift+Tab tillbaka till Starta mätning');
    kontrollera(await tryck(sida, 'Shift+Tab').then(async (r) => { await kb.press('Tab'); return r.ok ? r : { ok: true, dolt: false, fokusSynligt: true }; }), 'Shift+Tab från Starta');
    assert.strictEqual(await aktivt(sida), 'start');

    for (const [varv, tangent] of [[1, 'Enter'], [2, ' ']]) {
      assert.strictEqual(await aktivt(sida), 'start', `varv ${varv}: Starta mätning har fokus`);
      await kb.press(tangent);
      if (varv === 1 && await sida.isVisible('#matwebgl')) return t.skip('WebGL saknas, mätningen går inte att göra');
      // Under mätningen behåller knappen fokus och ett andra tryck startar inte om mätningen.
      await sida.waitForFunction(() => /Mäter|Byter/.test(document.getElementById('status').textContent), null, { timeout: 5000 });
      assert.strictEqual(await aktivt(sida), 'start', `varv ${varv}: fokus ligger kvar på knappen under mätningen`);
      await kb.press('Enter');
      await sida.waitForFunction(() => /^Klart\./.test(document.getElementById('status').textContent), null, { timeout: 45000 });

      // Resultatet: i live-regionen, och synligt.
      const status = await sida.textContent('#status');
      assert.match(status, /^Klart\. (Godkänt: båda målen nås\.|Inte godkänt: minst ett mål nås inte\.)$/, 'resultatet meddelas i live-regionen');
      assert.ok(await sida.isVisible('#resultat'), 'resultatet visas');
      assert.ok(await sida.evaluate(() => document.getElementById('status').closest('[aria-live], [role=status], [role=alert]') !== null), 'status ligger i ett element med aria-live/role');
      assert.strictEqual(await sida.getAttribute('#start', 'aria-disabled'), null, 'Starta mätning är på igen');

      // Fokus flyttas till resultatet (inte kvar på ingenting).
      assert.strictEqual(await aktivt(sida), 'resultat-rubrik', 'fokus flyttas till resultatrubriken');
      kontrollera(await tryck(sida, 'Shift+Tab'), 'Shift+Tab från resultatet');
      assert.strictEqual(await aktivt(sida), 'start', 'Shift+Tab från resultatet når Starta mätning');

      // Tab genom resten: Kopiera, JSON-rutan, länken. Sedan ut ur sidan utan fälla.
      const vag = [];
      for (let n = 0; n < 5; n++) {
        const r = await tryck(sida, 'Tab');
        if (!r.ok) break;
        kontrollera(r, `Tab efter resultatet (${vag.join(' > ')})`);
        vag.push(r.namn);
      }
      assert.deepStrictEqual(vag.slice(0, 3), ['#kopiera', '#json', vag[2]], `logisk ordning: ${vag.join(' > ')}`);
      assert.ok(vag[2].startsWith('a:'), `länken sist (${vag[2]})`);
      assert.ok(vag.length <= 3, `Tab lämnar sidan efter länken (${vag.join(' > ')})`);

      // Kopiera med tangentbord ger ett meddelande.
      for (let n = 0; n < 4 && (await aktivt(sida)) !== 'kopiera'; n++) await tryck(sida, 'Shift+Tab');
      assert.strictEqual(await aktivt(sida), 'kopiera');
      await kb.press(varv === 1 ? 'Enter' : ' ');
      await sida.waitForFunction(() => document.getElementById('kopierat').textContent !== '', null, { timeout: 3000 });
      assert.ok((await sida.inputValue('#json')).includes('"bedomning"'), 'JSON-rutan har resultatet');

      // Ingen fälla åt något håll.
      const f = await runt(sida, 'Tab');
      assert.ok(f.utanfor || f.varv, 'Tab går runt');
      const b = await runt(sida, 'Shift+Tab');
      assert.ok(b.utanfor || b.varv, 'Shift+Tab går runt');

      // Tillbaka till Starta mätning för nästa varv.
      for (let n = 0; n < 6 && (await aktivt(sida)) !== 'start'; n++) await tryck(sida, 'Tab');
      for (let n = 0; n < 6 && (await aktivt(sida)) !== 'start'; n++) await tryck(sida, 'Shift+Tab');
    }
    assert.deepStrictEqual(fel, []);
  } finally {
    await ctx.close();
  }
});
