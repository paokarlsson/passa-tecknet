'use strict';
// M6: en hel tur i spelet (app/index.html) går att spela bara med tangentbordet på 390x844. Testet
// använder bara Tab, Shift+Tab, Enter och mellanslag: från startskärmen till kortet Passa tecknet, fyll i
// två spelare, Starta, visa tecknet, välj ett svar, gå vidare och nå nästa spelares tur. Efter tryck på
// kortet ska fokus ligga på rubriken Spelare, och på varje steg ska fokus synas (outline eller box-shadow)
// och aldrig ligga på ett dolt element. Hoppar över med ett tydligt skäl där Playwright saknas
// (som m6-tangentbord-plugg).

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

/** Rapport om elementet som har fokus: syns det, är det dolt, och hur ser det ut jämfört med ofokuserat. */
function rapport(sida) {
  return sida.evaluate(() => {
    const stil = (el) => { const s = getComputedStyle(el); return [s.outlineStyle, s.outlineWidth, s.outlineColor, s.boxShadow].join('|'); };
    const namn = (el) => (el.id ? '#' + el.id : el.tagName.toLowerCase() + ':' + (el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 20));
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
    ut.id = el.id;
    window.__forra = { el, stil: stil(el), namn: ut.namn };
    ut.ok = true;
    return ut;
  });
}

async function tryck(sida, tangent) {
  await sida.keyboard.press(tangent);
  return rapport(sida);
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

for (const tidsgrans of ['vanlig', 'av']) test(`M6 Spel (390x844, tidsgräns ${tidsgrans}): en tur från startskärmen till nästa spelare med enbart tangentbord och synligt fokus`, async (t) => {
  if (skal) return t.skip(skal);
  const ctx = await webblasare.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await ctx.addInitScript((v) => localStorage.setItem('passa-tecknet-tidsgrans', v), tidsgrans);
  const sida = await ctx.newPage();
  const fel = [];
  sida.on('pageerror', (e) => fel.push(String(e)));
  try {
    await sida.goto(bas + '/app/index.html');
    await sida.waitForSelector('#lage-spel', { state: 'visible', timeout: 15000 });
    const kb = sida.keyboard;

    // Startskärmen: Tab till kortet Passa tecknet, Enter. Fokus ska då ligga på rubriken Spelare.
    await till(sida, '#lage-spel', 'Tab', 10);
    await kb.press('Enter');
    await sida.waitForSelector('#spelinstallning:not([hidden])', { timeout: 5000 });
    const rubrik = await rapport(sida);
    assert.strictEqual(rubrik.id, 'spelare-rubrik', `fokus ska hamna på rubriken Spelare (hamnade på ${rubrik.namn})`);
    assert.strictEqual(await sida.evaluate(() => document.activeElement.textContent.trim()), 'Spelare');
    kontrollera(rubrik, 'Rubriken Spelare efter tryck på kortet');

    // Två spelare: Tab till första namnfältet, skriv, och vidare till nästa namnfält.
    const falt1 = await till(sida, '#namnlista input[type="text"]', 'Tab', 5);
    assert.ok(falt1.fokusSynligt);
    await kb.type('Anna');
    await till(sida, '#namnlista li:nth-child(2) input[type="text"]', 'Tab', 6);
    await kb.type('Bo');
    assert.deepStrictEqual(
      await sida.$$eval('#namnlista input[type="text"]', (l) => l.map((i) => i.value)), ['Anna', 'Bo'], 'två spelare är ifyllda');

    // Starta: Tab till knappen, Enter. Spelet visar passa-skärmen för första spelaren.
    await till(sida, '#starta', 'Tab', 30);
    // Shift+Tab ett steg bakåt och Tab framåt igen ger samma knapp.
    await tryck(sida, 'Shift+Tab');
    await till(sida, '#starta', 'Tab', 3);
    await kb.press('Enter');
    await sida.waitForSelector('#redo:visible', { timeout: 15000 });
    // S1: vem som börjar lottas.
    const forst = await sida.evaluate(() => window.__spel.spelare[window.__spel.haller].namn), sedan = forst === 'Anna' ? 'Bo' : 'Anna';
    const bomb = tidsgrans !== 'av';
    await sida.evaluate(() => { window.__spel.frikortChans = 0; });
    assert.strictEqual(await aktivt(sida), 'redo', 'fokus ligger på knappen');
    assert.strictEqual(await sida.textContent('#passaText'), bomb ? `${forst} börjar` : `Ge mobilen till ${forst}`);
    assert.match(await sida.textContent('#redo'), bomb ? /^Tänd stubinen!$/ : new RegExp(`^Jag är ${forst}`));
    kontrollera(await rapport(sida), 'knappen före första frågan');
    await kb.press('Enter');
    await sida.waitForSelector('#spelvy:not([hidden])', { timeout: 15000 });
    if (!(await sida.isVisible('#prickar'))) return t.skip('WebGL saknas, figuren och svarsknapparna visas inte');
    assert.strictEqual(await sida.textContent('#poang-namn'), forst);

    // Svara rätt: Tab till knappen, Enter.
    await sida.waitForSelector('#svar button.svarsknapp', { timeout: 5000 });
    await till(sida, `#svar button[data-id="${await sida.evaluate(() => window.__spel.fraga.tecken)}"]`, 'Tab', 15);
    await kb.press('Enter');
    if (!bomb) {
      assert.match(await sida.textContent('#aterkoppling'), /^\s*Rätt/);
      assert.strictEqual(await sida.locator('#svar button.svarsknapp:disabled').count(), await sida.locator('#svar button.svarsknapp').count(), 'svarsknapparna är låsta');
      // Efter svaret har Nästa fokus och syns. Shift+Tab och Tab tillbaka, sedan Enter.
      assert.strictEqual(await aktivt(sida), 'nasta', 'fokus flyttas till Nästa');
      kontrollera(await rapport(sida), 'Nästa efter svaret');
      await tryck(sida, 'Shift+Tab');
      kontrollera(await tryck(sida, 'Tab'), 'Tab till Nästa');
      assert.strictEqual(await aktivt(sida), 'nasta');
      await kb.press('Enter');
    }

    // Mobilen går till den andra, och knappen har fokus.
    await sida.waitForSelector('#passa:not([hidden])', { timeout: 5000 });
    if (bomb) assert.match(await sida.textContent('#smallText'), /^Rätt!/);
    assert.strictEqual(await sida.textContent('#passaText'), `${bomb ? 'Skicka' : 'Ge mobilen'} till ${sedan}`);
    assert.strictEqual(await aktivt(sida), 'redo', 'fokus ligger på Jag är …');
    kontrollera(await rapport(sida), 'Jag är …');
    assert.ok((await sida.textContent('#redo')).startsWith(`Jag är ${sedan}`));
    await sida.waitForSelector('#redo:not([aria-disabled])');
    await kb.press(' ');
    await sida.waitForSelector('#spelvy:not([hidden])', { timeout: 15000 });
    assert.strictEqual(await sida.textContent('#poang-namn'), sedan, 'nästa tur är den andras');
    // Den kan fortsätta med tangentbordet: Tab når en svarsknapp med synligt fokus.
    await sida.waitForSelector('#svar button.svarsknapp:not([disabled])', { timeout: 5000 });
    await till(sida, '#svar button.svarsknapp', 'Tab', 15);
    assert.deepStrictEqual(fel, []);
  } finally {
    await ctx.close();
  }
});
