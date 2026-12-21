'use strict';
// M6: Klassrum, Tyck till, Svåraste tecknen och Personerna går att använda bara med tangentbordet på
// 390x844. Testet använder bara Tab, Shift+Tab, Enter, mellanslag (och pilar i radiogrupper):
//  - Klassrum: välj en kategori och starta visningen (bläddra, Se igen, Långsamt, Visa ordet).
//  - Tyck till: fyll i och skicka formuläret (först tomt, sedan ifyllt), sedan Dela.
//  - Svåraste tecknen och Personerna: nå alla länkar och knappar utan fälla.
// På varje steg ska fokus synas (outline eller box-shadow skiljer sig från ofokuserat), elementet ska ha
// ett namn och aldrig vara dolt. Playwright-delen hoppar över med ett tydligt skäl där webbläsaren saknas.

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

/** Ett tangenttryck, sedan en rapport om elementet som har fokus (namn, synlighet, fokusmarkering). */
async function tryck(sida, tangent) {
  await sida.keyboard.press(tangent);
  return rapport(sida);
}

function rapport(sida) {
  return sida.evaluate(() => {
    const stil = (el) => { const s = getComputedStyle(el); return [s.outlineStyle, s.outlineWidth, s.outlineColor, s.boxShadow].join('|'); };
    const namnAv = (el) => {
      const aria = el.getAttribute('aria-label');
      if (aria && aria.trim()) return aria.trim();
      if (el.labels && el.labels.length) return [...el.labels].map((l) => l.textContent.trim()).join(' ').trim();
      return (el.textContent || '').trim();
    };
    window.__uid = window.__uid || new WeakMap();
    window.__nr = window.__nr || 0;
    const el = document.activeElement;
    const ut = {};
    const f = window.__forra;
    if (f && f.el !== el && f.el.isConnected && f.el.checkVisibility()) {
      ut.forra = { namn: f.namn, skiljer: stil(f.el) !== f.stil };
    }
    if (!el || el === document.body || el === document.documentElement) {
      window.__forra = null; ut.namn = 'inget'; ut.ok = false; ut.skal = 'inget element har fokus'; return ut;
    }
    if (!window.__uid.has(el)) window.__uid.set(el, ++window.__nr);
    ut.uid = window.__uid.get(el);
    ut.rad = el.tagName.toLowerCase() + (el.id ? '#' + el.id : '');
    ut.namn = ut.rad + ':' + namnAv(el).slice(0, 24);
    ut.accNamn = namnAv(el);
    const s = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    ut.dolt = !el.checkVisibility({ visibilityProperty: true }) || !!el.closest('[hidden], [inert]') || r.width <= 0 || r.height <= 0;
    ut.fokusSynligt = el.matches(':focus-visible') && ((s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) >= 2) || s.boxShadow !== 'none');
    ut.stil = stil(el);
    ut.radio = el.type === 'radio' ? 'radio:' + el.name : null;
    window.__forra = { el, stil: stil(el), namn: ut.namn };
    ut.ok = true;
    return ut;
  });
}

/** Kontrollerar ett fokussteg: fokus finns, syns, har ett namn och ligger inte på ett dolt element. */
function kontrollera(r, ctx) {
  assert.ok(r.ok, `${ctx}: ${r.skal}`);
  assert.ok(!r.dolt, `${ctx}: fokus hamnade på ett dolt element (${r.namn})`);
  assert.ok(r.accNamn, `${ctx}: ${r.rad} saknar namn`);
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

/** Allt som går att fokusera med Tab och syns just nu (en per radiogrupp). */
function forvantade(sida) {
  return sida.evaluate(() => {
    const sett = new Set(); const lista = [];
    for (const el of document.querySelectorAll('a[href], button, input, textarea, select, [tabindex]')) {
      if (el.disabled || el.tabIndex < 0 || el.closest('[hidden], [inert]') || !el.checkVisibility({ visibilityProperty: true })) continue;
      const nyckel = el.type === 'radio' ? 'radio:' + el.name : (el.id || el.outerHTML.slice(0, 60));
      if (sett.has(nyckel)) continue;
      sett.add(nyckel); lista.push(nyckel);
    }
    return lista;
  });
}

/** Tab framåt genom hela sidan (från början) tills fokus lämnar sidan eller varvar. Ger de besökta. */
async function rundtur(sida, ctx, max = 80) {
  // Anroparen har just öppnat eller laddat om sidan, så Tab börjar från sidans början.
  await sida.evaluate(() => { window.__forra = null; });
  const besokta = []; const uid = new Set();
  for (let n = 0; n < max; n++) {
    const r = await tryck(sida, 'Tab');
    if (!r.ok) return { besokta, slut: 'ut' };
    kontrollera(r, `${ctx}: Tab steg ${n + 1} (hittills ${besokta.map((b) => b.namn).join(' > ')})`);
    if (uid.has(r.uid)) return { besokta, slut: 'varv' };
    uid.add(r.uid); besokta.push(r);
  }
  throw new Error(`${ctx}: Tab tog sig inte runt på ${max} steg (fälla?): ${besokta.map((b) => b.namn).slice(-6).join(' > ')}`);
}

/** Tab runt, kontrollera att allt nåddes och att Shift+Tab tar samma väg tillbaka. */
async function kontrolleraRunt(sida, ctx) {
  const vantat = await forvantade(sida);
  const { besokta } = await rundtur(sida, ctx);
  assert.ok(besokta.length > 0, `${ctx}: inget fokuserbart alls`);
  const nadda = new Set(besokta.map((b) => b.radio || (b.rad.includes('#') ? b.rad.split('#')[1] : null)));
  for (const v of vantat) {
    if (v.startsWith('radio:') || !/^[\w-]+$/.test(v)) continue;
    assert.ok(nadda.has(v), `${ctx}: ${v} nåddes inte med Tab (nåddes: ${besokta.map((b) => b.namn).join(' > ')})`);
  }
  for (const v of vantat.filter((x) => x.startsWith('radio:'))) assert.ok(nadda.has(v), `${ctx}: ingen i ${v} nåddes`);
  assert.strictEqual(besokta.length, vantat.length, `${ctx}: antalet Tab-stopp (${besokta.map((b) => b.namn).join(' > ')}) ska vara ${vantat.length}`);
  // Fokus har lämnat sidan efter sista stoppet. Shift+Tab tar tillbaka till sista och sedan bakåt till första.
  for (let i = besokta.length - 1; i >= 0; i--) {
    const r = await tryck(sida, 'Shift+Tab');
    kontrollera(r, `${ctx}: Shift+Tab mot ${besokta[i].namn}`);
    assert.strictEqual(r.uid, besokta[i].uid, `${ctx}: Shift+Tab ska gå tillbaka till ${besokta[i].namn} men gav ${r.namn}`);
  }
  return besokta;
}

async function nySida(sida0, viewport) {
  const ctx = await webblasare.newContext({ viewport: viewport || { width: 390, height: 844 }, serviceWorkers: 'block' });
  const sida = await ctx.newPage();
  // Inget tecken är granskat i riktiga data, och Klassrum visar bara granskade. Testet låter alla räknas som granskade.
  await sida.route('**/data/granskning.json', async (route) => {
    const g = JSON.parse(fs.readFileSync(path.join(ROT, 'data', 'granskning.json'), 'utf8'));
    for (const id of Object.keys(g.tecken)) g.tecken[id] = { ...g.tecken[id], status: 'granskat' };
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify(g) });
  });
  const fel = [];
  sida.on('pageerror', (e) => fel.push(String(e)));
  return { ctx, sida, fel };
}

test('M6 Klassrum (390x844): välj ämne och starta visningen med enbart tangentbord', async (t) => {
  if (skal) return t.skip(skal);
  const { ctx, sida, fel } = await nySida();
  try {
    await sida.goto(bas + '/app/klassrum.html');
    await sida.waitForSelector('body[data-klar="ja"]', { timeout: 15000 });
    const kb = sida.keyboard;
    const antalKat = await sida.locator('#kategorival input').count();
    assert.ok(antalKat >= 2, 'minst två ämnen att välja bland');

    // Tab runt hela sidan: varje stopp syns, har namn och fokusmarkering, och Tab fastnar inte.
    await kontrolleraRunt(sida, 'Klassrum');

    // Välj en kategori: Tab till första ämnet, mellanslag avmarkerar, och så vidare tills inget är valt.
    await sida.reload();
    await sida.waitForSelector('body[data-klar="ja"]', { timeout: 15000 });
    const forsta = await till(sida, '#kategorival input');
    assert.ok(forsta.accNamn.length > 0);
    for (let i = 0; i < antalKat; i++) {
      if (i > 0) await till(sida, '#kategorival input');
      if (await sida.evaluate(() => document.activeElement.checked)) await kb.press(' ');
    }
    assert.strictEqual(await sida.locator('#kategorival input:checked').count(), 0, 'inget ämne valt efter mellanslag');
    await sida.waitForFunction(() => !document.getElementById('tomt').hidden);
    assert.ok(await sida.locator('#nasta').isDisabled(), 'Nästa är avstängd utan ämne');

    // Shift+Tab tillbaka till första ämnet och kryssa det med mellanslag.
    await till(sida, '#kategorival label:first-child input', 'Shift+Tab', antalKat + 2);
    await kb.press(' ');
    const valt = await sida.evaluate(() => document.activeElement.value);
    assert.strictEqual(await sida.locator('#kategorival input:checked').count(), 1, 'ett ämne är valt');
    await sida.waitForFunction(() => /^Tecken 1 av \d+$/.test(document.getElementById('position').textContent), null, { timeout: 15000 });
    const n = Number((await sida.textContent('#position')).match(/av (\d+)/)[1]);
    assert.ok(n >= 1, `ämnet ${valt} har tecken`);
    assert.ok(new URL(sida.url()).search.includes(encodeURIComponent(valt)) || sida.url().includes(valt), 'valet syns i adressen');

    // Starta visningen: Tab till Nästa (om det finns fler tecken) och bläddra med Enter/mellanslag.
    assert.ok(await sida.locator('#forra').isDisabled(), 'Förra är avstängd på första tecknet');
    if (n >= 2) {
      await till(sida, '#nasta');
      await kb.press('Enter');
      assert.strictEqual(await sida.textContent('#position'), `Tecken 2 av ${n}`, 'Enter på Nästa visar tecken 2');
      await till(sida, '#forra', 'Shift+Tab', 3);
      await kb.press(' ');
      assert.strictEqual(await sida.textContent('#position'), `Tecken 1 av ${n}`, 'mellanslag på Förra går tillbaka');
    }
    await till(sida, '#seigen', 'Tab', 5);
    await kb.press('Enter');
    assert.strictEqual(await sida.getAttribute('#klassrum-duk', 'data-fart'), '1');
    await till(sida, '#langsamt');
    await kb.press(' ');
    assert.strictEqual(await sida.getAttribute('#klassrum-duk', 'data-fart'), '0.5', 'Långsamt spelar med halv fart');
    await till(sida, '#visaord');
    await kb.press('Enter');
    assert.ok(await sida.isVisible('#ord'), 'Visa ordet visar ordet');
    assert.strictEqual(await sida.getAttribute('#visaord', 'aria-pressed'), 'true');
    assert.strictEqual(await sida.textContent('#visaord'), 'Dölj ordet');
    await kb.press(' ');
    assert.ok(!(await sida.isVisible('#ord')), 'Dölj ordet döljer ordet');

    // Tab ut ur knapparna genom sidfoten, och ingen fälla.
    await sida.reload();
    await sida.waitForSelector('body[data-klar="ja"]', { timeout: 15000 });
    await kontrolleraRunt(sida, 'Klassrum efter visning');
    assert.deepStrictEqual(fel, []);
  } finally { await ctx.close(); }
});

test('M6 Tyck till (390x844): fyll i och skicka formuläret med enbart tangentbord', async (t) => {
  if (skal) return t.skip(skal);
  const { ctx, sida, fel } = await nySida();
  try {
    await sida.goto(bas + '/app/tycktill.html');
    const kb = sida.keyboard;
    await kontrolleraRunt(sida, 'Tyck till');

    // Skicka tomt med Enter på Skicka/spara: ett tydligt meddelande, inget sparas.
    await sida.reload();
    await till(sida, '#spara', 'Tab', 30);
    await kb.press('Enter');
    assert.match(await sida.textContent('#status'), /^Svara på alla frågor/, 'tomt formulär ger en uppmaning');

    // Fråga 1: Tab till gruppen, mellanslag väljer 1, pil höger flyttar till 2.
    await sida.reload();
    await till(sida, 'input[name="forstaelse"]');
    await kb.press(' ');
    assert.strictEqual(await sida.evaluate(() => document.querySelector('input[name="forstaelse"]:checked').value), '1', 'mellanslag väljer 1');
    kontrollera(await tryck(sida, 'ArrowRight'), 'pil höger i första gruppen');
    assert.strictEqual(await sida.evaluate(() => document.querySelector('input[name="forstaelse"]:checked').value), '2', 'pil höger väljer 2');
    // Fråga 2: Tab lämnar gruppen och går till nästa grupp, pil vänster från 1 hoppar till 5.
    await till(sida, 'input[name="tecknare"]');
    await kb.press(' ');
    assert.strictEqual(await sida.evaluate(() => document.querySelector('input[name="tecknare"]:checked').value), '1');
    kontrollera(await tryck(sida, 'ArrowLeft'), 'pil vänster i andra gruppen');
    assert.strictEqual(await sida.evaluate(() => document.querySelector('input[name="tecknare"]:checked').value), '5', 'pil vänster går runt till 5');
    // Fråga 3: Lagom med pil ned.
    await till(sida, 'input[name="svarighet"]');
    await kb.press(' ');
    kontrollera(await tryck(sida, 'ArrowDown'), 'pil ned i tredje gruppen');
    assert.strictEqual(await sida.evaluate(() => document.querySelector('input[name="svarighet"]:checked').value), 'lagom');
    // Fritext.
    await till(sida, '#kommentar');
    await kb.type('Tydlig tecknare');
    assert.strictEqual(await sida.inputValue('#kommentar'), 'Tydlig tecknare');
    // Shift+Tab tillbaka till tredje gruppen (den valda raden) och Tab fram till Skicka/spara igen.
    const bak = await tryck(sida, 'Shift+Tab');
    kontrollera(bak, 'Shift+Tab från kommentaren');
    assert.strictEqual(await sida.evaluate(() => document.activeElement.name), 'svarighet');
    assert.strictEqual(await sida.evaluate(() => document.activeElement.value), 'lagom', 'valt alternativ har fokus i gruppen');
    await till(sida, '#kommentar', 'Tab', 2);
    await till(sida, '#spara', 'Tab', 2);
    await kb.press('Enter');
    assert.match(await sida.textContent('#status'), /^Tack! Svaret är sparat \(1 sparade svar\)\.$/, 'Enter skickar formuläret');
    const sparat = await sida.evaluate(() => JSON.stringify(Object.keys(localStorage).map((k) => localStorage.getItem(k))));
    assert.ok(sparat.includes('Tydlig tecknare'), 'svaret finns sparat');
    // Mellanslag på Skicka/spara skickar också (ett svar till).
    await kb.press(' ');
    assert.match(await sida.textContent('#status'), /\(2 sparade svar\)/, 'mellanslag skickar formuläret');

    // Dela med mellanslag: något meddelande eller delning, och fokus ligger kvar på knappen.
    await till(sida, '#dela', 'Tab', 2);
    await kb.press(' ');
    await sida.waitForFunction(() => document.getElementById('status').textContent !== '' && !/sparade svar/.test(document.getElementById('status').textContent), null, { timeout: 5000 }).catch(() => {});
    kontrollera(await rapport(sida), 'efter Dela');
    await sida.reload();
    await kontrolleraRunt(sida, 'Tyck till efter skicka');
    assert.deepStrictEqual(fel, []);
  } finally { await ctx.close(); }
});

test('M6 Svåraste tecknen (390x844): alla länkar och knappar nås utan fälla, utan och med statistik', async (t) => {
  if (skal) return t.skip(skal);
  // Utan statistik: bara länkar.
  {
    const { ctx, sida, fel } = await nySida();
    try {
      await sida.goto(bas + '/app/svarast.html');
      await sida.waitForSelector('#tom:not([hidden])');
      const besokta = await kontrolleraRunt(sida, 'Svåraste utan statistik');
      assert.ok(besokta.every((b) => b.rad.startsWith('a') || b.rad.startsWith('button#temaknapp')), 'bara länkar och lägesknappen utan statistik');
      assert.ok(besokta.length >= 5, 'länken tillbaka och sidfotens fyra länkar');
      assert.deepStrictEqual(fel, []);
    } finally { await ctx.close(); }
  }
  // Med statistik: Dela-knappen syns och nås.
  {
    const { ctx, sida, fel } = await nySida();
    try {
      await sida.addInitScript(() => {
        localStorage.setItem('passa-tecknet:statistik', JSON.stringify({ hej: { ratt: 1, totalt: 4 }, tack: { ratt: 3, totalt: 4 } }));
      });
      await sida.goto(bas + '/app/svarast.html');
      await sida.waitForSelector('#dela:not([hidden])');
      const besokta = await kontrolleraRunt(sida, 'Svåraste med statistik');
      assert.ok(besokta.some((b) => b.rad === 'button#dela'), 'Dela nås med Tab');
      await till(sida, '#dela', 'Tab', besokta.length);
      await sida.keyboard.press('Enter');
      await sida.waitForFunction(() => document.getElementById('delastatus').textContent !== '', null, { timeout: 5000 }).catch(() => {});
      kontrollera(await rapport(sida), 'efter Dela');
      assert.deepStrictEqual(fel, []);
    } finally { await ctx.close(); }
  }
});

test('M6 Personerna (390x844): alla länkar nås utan fälla och inget dolt får fokus', async (t) => {
  if (skal) return t.skip(skal);
  const { ctx, sida, fel } = await nySida();
  try {
    await sida.goto(bas + '/app/personer.html');
    await sida.waitForSelector('#personlista li');
    const besokta = await kontrolleraRunt(sida, 'Personerna');
    assert.ok(besokta.length >= 4, 'sidfotens länkar nås');
    assert.ok(besokta.every((b) => b.rad.startsWith('a') || b.rad.startsWith('button#temaknapp')), 'personkorten har inga fokusfällor (bara länkar och lägesknappen får fokus)');
    assert.deepStrictEqual(fel, []);
  } finally { await ctx.close(); }
});
