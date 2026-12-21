'use strict';
// M6: Pluggkort (app/plugg.html) går att använda bara med tangentbordet på 390x844. Testet använder
// bara Tab, Shift+Tab, Enter och mellanslag: starta en omgång, (vänd kortet), svara (också i rutnätet
// med fyra tecken), gå vidare till nästa kort och öppna och stäng menyn med tre prickar. På varje steg
// ska fokus synas (outline eller box-shadow skiljer sig från ofokuserat) och aldrig ligga på ett dolt
// element. Playwright-delen hoppar över med ett tydligt skäl där webbläsaren saknas (som i11-mobil).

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

/** Ett tangenttryck, sedan en rapport om elementet som har fokus. Körs i sidan så att samma element kan
 *  jämföras ofokuserat: förra elementets outline och box-shadow nu mot när det hade fokus. */
async function tryck(sida, tangent) {
  await sida.keyboard.press(tangent);
  return sida.evaluate(() => {
    const stil = (el) => { const s = getComputedStyle(el); return [s.outlineStyle, s.outlineWidth, s.outlineColor, s.boxShadow].join('|'); };
    const namn = (el) => (el.id ? '#' + el.id : el.tagName.toLowerCase() + (el.dataset && el.dataset.ruta ? `[${el.dataset.ruta}]` : '') + ':' + (el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 20));
    const el = document.activeElement;
    const ut = { namn: el && el !== document.body ? namn(el) : 'inget' };
    // Förra elementet: ofokuserat ska det se annorlunda ut än när det hade fokus.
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
    ut.id = el.id; ut.iDialog = !!el.closest('dialog');
    window.__forra = { el, stil: stil(el), namn: ut.namn };
    ut.ok = true;
    return ut;
  });
}

/** Kontrollerar ett fokussteg: fokus finns, syns och ligger inte på ett dolt element. */
function kontrollera(r, ctx) {
  assert.ok(r.ok, `${ctx}: ${r.skal}`);
  assert.ok(!r.dolt, `${ctx}: fokus hamnade på ett dolt element (${r.namn})`);
  assert.ok(r.fokusSynligt, `${ctx}: fokus syns inte på ${r.namn} (${r.stil})`);
  if (r.forra) assert.ok(r.forra.skiljer, `${ctx}: ${r.forra.namn} ser likadan ut med och utan fokus`);
}

/** Trycker tangenten tills elementet som matchar sel har fokus. Varje steg kontrolleras. */
async function till(sida, sel, tangent = 'Tab', max = 40) {
  const besokta = [];
  for (let n = 0; n < max; n++) {
    const r = await tryck(sida, tangent);
    kontrollera(r, `${tangent} mot ${sel} (steg ${n + 1}, hittills ${besokta.join(' > ')})`);
    besokta.push(r.namn);
    if (await sida.evaluate((s) => document.activeElement.matches(s), sel)) return r;
  }
  throw new Error(`${tangent} nådde aldrig ${sel}: ${besokta.join(' > ')}`);
}

const aktivt = (sida) => sida.evaluate(() => document.activeElement && document.activeElement.id);

/** Öppnar menyn med tre prickar, kryssar en ruta med mellanslag, sparar, och stänger med Enter. */
async function provaMenyn(sida, tangent) {
  const kb = sida.keyboard;
  assert.ok(await sida.isVisible('#prickar'), 'menyn med tre prickar syns');
  await till(sida, '#prickar', tangent);
  await kb.press('Enter');
  assert.ok(await sida.evaluate(() => document.getElementById('feedbackDialog').open), 'Enter på prickarna öppnar menyn');
  const inne = await sida.evaluate(() => !!document.activeElement.closest('dialog'));
  assert.ok(inne, 'fokus flyttas in i menyn');
  const f0 = await tryck(sida, 'Tab'); // fokus i menyn ska vara synligt och i menyn
  kontrollera(f0, 'Tab i menyn');
  assert.ok(f0.iDialog, 'Tab stannar i menyn (modal)');
  // Tillbaka till första kryssrutan med Shift+Tab, kryssa med mellanslag.
  await till(sida, 'input[name="fel"][value="handform"]', 'Shift+Tab', 4);
  await kb.press(' ');
  assert.ok(await sida.isChecked('input[name="fel"][value="handform"]'), 'mellanslag kryssar Handform');
  await till(sida, '#feedback-spara', 'Tab', 20);
  await kb.press('Enter');
  assert.strictEqual(await sida.textContent('#feedback-status'), 'Tack, sparat', 'Spara med Enter');
  const stang = await till(sida, '#feedback-stang', 'Tab', 4);
  assert.ok(stang.iDialog);
  await kb.press(' ');
  assert.ok(!(await sida.evaluate(() => document.getElementById('feedbackDialog').open)), 'Stäng med mellanslag stänger menyn');
  assert.strictEqual(await aktivt(sida), 'prickar', 'fokus går tillbaka till prickarna');
  kontrollera(await tryck(sida, 'Tab').then(async (r) => { await sida.keyboard.press('Shift+Tab'); return r; }), 'Tab ut ur menyn');
}

test('M6 Pluggkort (390x844): ett helt kort med enbart tangentbord, synligt fokus och aldrig fokus på dolda element', async (t) => {
  if (skal) return t.skip(skal);
  const ctx = await webblasare.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const sida = await ctx.newPage();
  const fel = [];
  sida.on('pageerror', (e) => fel.push(String(e)));
  try {
    await sida.goto(bas + '/app/plugg.html');
    await sida.waitForSelector('#borja:not([disabled])', { timeout: 15000 });
    const kb = sida.keyboard;

    // Start: Tab genom startsidan (ämnen, inställningar) till Starta omgång, sedan Enter.
    await till(sida, '#borja', 'Tab', 150);
    // Shift+Tab ett steg bakåt och Tab framåt igen ger samma knapp.
    await tryck(sida, 'Shift+Tab');
    await till(sida, '#borja', 'Tab', 3);
    await kb.press('Enter');
    await sida.waitForSelector('#kortvy:not([hidden])', { timeout: 5000 });
    assert.ok(await sida.evaluate(() => document.activeElement.closest('#kortvy') !== null), 'fokus flyttas in i kortet');
    if (!(await sida.isVisible('#prickar'))) return t.skip('WebGL saknas, figuren och menyn visas inte');

    const sett = new Set();
    let menyProvad = false;
    for (let kort = 0; kort < 4 && sett.size < 2; kort++) {
      await sida.waitForSelector('#kortvy:not([hidden])', { timeout: 5000 });
      const rutnat = await sida.isVisible('#plugg-rutnat');
      sett.add(rutnat ? 'ord-tecken' : 'tecken-ord');

      // Vänd kortet: om Visa ordet finns når man den med Tab och trycker Enter.
      if (await sida.isVisible('#visaord')) {
        await till(sida, '#visaord');
        await kb.press('Enter');
        assert.ok(await sida.isVisible('#kortord'), 'Enter på Visa ordet visar ordet');
      }

      if (rutnat) {
        assert.ok(await sida.isDisabled('#valj'), 'Bekräfta är avstängd utan val');
        await till(sida, '#alternativ button[data-ruta="0"]');
        await till(sida, '#alternativ button[data-ruta="1"]');
        // Shift+Tab tillbaka till A och Tab framåt till B igen.
        await till(sida, '#alternativ button[data-ruta="0"]', 'Shift+Tab', 2);
        await till(sida, '#alternativ button[data-ruta="1"]', 'Tab', 2);
        await kb.press(kort % 2 ? 'Enter' : ' ');
        assert.strictEqual(await sida.getAttribute('#alternativ button[data-ruta="1"]', 'aria-pressed'), 'true', 'Tecken B är valt');
        assert.ok(await sida.isEnabled('#valj'), 'Bekräfta är på efter valet');
        if (!menyProvad) { await provaMenyn(sida, 'Shift+Tab'); menyProvad = true; await till(sida, '#alternativ button[data-ruta="1"]'); }
        await till(sida, '#valj');
        await kb.press('Enter');
        const svar = await sida.evaluate(() => ({
          text: document.getElementById('kortinstruktion').textContent,
          ratt: document.querySelectorAll('#plugg-rutnat .rutmarke.ratt').length,
        }));
        assert.strictEqual(svar.ratt, 1, 'exakt en ruta är rätt');
        assert.ok(/^(Rätt!|Fel, rätt svar är tecken [A-D]\.)$/.test(svar.text), `rätt eller fel visas: ${svar.text}`);
      } else {
        if (!menyProvad) { await provaMenyn(sida, 'Tab'); menyProvad = true; }
        await till(sida, '#alternativ button');
        await kb.press(kort % 2 ? ' ' : 'Enter');
        const text = await sida.textContent('#kortinstruktion');
        assert.ok(/^(Rätt!|Fel, rätt svar är .+\.)$/.test(text), `rätt eller fel visas: ${text}`);
        assert.ok(await sida.isVisible('#kortord'), 'ordet visas efter svaret');
      }

      // Efter svaret: Nästa har fokus (utan att man tabbar dit) och syns tydligt.
      assert.strictEqual(await aktivt(sida), 'nastakort', 'fokus flyttas till Nästa');
      assert.strictEqual(await sida.locator('#alternativ button:disabled').count(), 4, 'svarsknapparna är låsta');
      // Shift+Tab och Tab tillbaka kontrolleras, sedan Enter på Nästa.
      await tryck(sida, 'Shift+Tab');
      kontrollera(await tryck(sida, 'Tab'), 'Tab till Nästa');
      assert.strictEqual(await aktivt(sida), 'nastakort');
      await kb.press(kort % 2 ? ' ' : 'Enter');
      await sida.waitForFunction((n) => /Kort \d+ av/.test(document.getElementById('kortnr').textContent) && !document.getElementById('kortvy').hidden && document.getElementById('kortnr').textContent.includes(`Kort ${n + 2} `), kort);
      // Fokus ska ha flyttats till det nya kortet och synas.
      assert.ok(await sida.evaluate(() => document.activeElement.closest('#kortvy') !== null), 'fokus ligger i nästa kort');
    }
    assert.ok(menyProvad, 'menyn med tre prickar provades');
    assert.strictEqual(sett.size, 2, `både tecken-ord och ord-tecken provades (${[...sett].join(', ')})`);
    assert.deepStrictEqual(fel, []);
  } finally {
    await ctx.close();
  }
});
