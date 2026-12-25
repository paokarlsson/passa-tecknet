'use strict';
// I11: förstoring av en ruta i rutnätet (Vem säger ordet?) och feedbackprickarna
// medan rutnätet visas. Node-delen kontrollerar hjälpfunktionerna; Playwright-delen
// (390x844) hoppar över med ett tydligt skäl där webbläsaren saknas, som test/r10-lugn.test.js.

const { test, before, after } = require('node:test');
const assert = require('node:assert');
const { harSettAlla } = require('./hjalp/plugg.js');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { execSync } = require('node:child_process');
const { createRequire } = require('node:module');

const ROT = path.join(__dirname, '..');
const P = require(path.join(ROT, 'app', 'plugg.js'));

// ---------- Node ----------

test('I11 förstoring: knapparnas namn nämner bara bokstaven, aldrig tecknet', () => {
  const alt = ['hej', 'tack', 'katt', 'hund'];
  const k = P.forstoringsKnappar(alt);
  assert.deepStrictEqual(k.map((x) => x.etikett), ['Förstora tecken A', 'Förstora tecken B', 'Förstora tecken C', 'Förstora tecken D']);
  assert.deepStrictEqual(k.map((x) => x.ruta), [0, 1, 2, 3]);
  for (const x of k) for (const id of alt) assert.ok(!x.etikett.includes(id), `${x.etikett} avslöjar ${id}`);
});

test('I11 förstoring: feedbackprickarna syns medan rutnätet visas', () => {
  assert.strictEqual(P.prickarSyns({ webgl: true, visat: null, rutnat: true }), true);
  assert.strictEqual(P.prickarSyns({ webgl: true, visat: 'hej', rutnat: false }), true);
  assert.strictEqual(P.prickarSyns({ webgl: true, visat: null, rutnat: false }), false);
  assert.strictEqual(P.prickarSyns({ webgl: false, visat: 'hej', rutnat: true }), false);
  assert.strictEqual(P.prickarSyns(null), false);
  // Rubriken avslöjar inte svaret när feedbacken gäller det valda tecknet i rutnätet.
  const mal = P.feedbackMal({ visat: 'hej', aktuellt: 'hej', ord: 'hej', ordSynligt: true, valjer: true });
  assert.strictEqual(mal.rubrik, 'Tecknet som visas i figuren');
});

// ---------- Playwright, 390x844 ----------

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
  if (!pw) { skal = 'Playwright saknas, förstoringen testas lokalt'; return; }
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

/** Startar en omgång och svarar på kort tills ett ord-tecken-kort med rutnät visas. */
async function tillRutnat() {
  const ctx = await webblasare.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const sida = await ctx.newPage();
  sida.konsolfel = [];
  sida.on('pageerror', (e) => sida.konsolfel.push(String(e)));
  await harSettAlla(sida);
  await sida.goto(bas + '/app/plugg.html');
  await sida.waitForSelector('#borja:not([disabled])', { timeout: 15000 });
  await sida.click('#borja');
  for (let n = 0; n < 4; n++) {
    await sida.waitForSelector('#kortvy:not([hidden])', { timeout: 5000 });
    if (await sida.isVisible('#plugg-rutnat')) return sida;
    await sida.click('#alternativ button');
    await sida.click('#nastakort');
  }
  throw new Error('inget kort med rutnät visades');
}

/** Är elementet synligt och överst i sin mittpunkt (inte täckt av något annat)? */
const overst = (sida, sel) => sida.evaluate((sel) => {
  const el = document.querySelector(sel);
  if (!el) return false;
  const r = el.getBoundingClientRect();
  if (!r.width || !r.height) return false;
  const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  return !!t && (t === el || el.contains(t));
}, sel);

test('I11 förstoring (390x844): knapp, Långsamt, Stäng, Välj och prickarna', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await tillRutnat();
  if (!(await sida.isVisible('#plugg-rutnat'))) return t.skip('WebGL saknas, rutnätet visas inte');

  // Prickarna syns och går att trycka på medan rutnätet visas.
  assert.ok(await sida.isVisible('#prickar'), 'prickarna syns inte med rutnätet');
  await sida.locator('#prickar').scrollIntoViewIfNeeded();
  assert.ok(await overst(sida, '#prickar'), 'prickarna är täckta av rutnätet');

  // Fyra förstoringsknappar med namn som inte avslöjar svaret.
  const knappar = await sida.evaluate(() => [...document.querySelectorAll('#plugg-rutnat .forstora')].map((b) => ({
    namn: b.getAttribute('aria-label'), text: b.textContent.trim(), bredd: b.getBoundingClientRect().width,
  })));
  const alternativ = await sida.evaluate(() => [...document.querySelectorAll('#alternativ button')].map((b) => b.dataset.tecken));
  const ord = await sida.evaluate(() => document.getElementById('kortord').textContent);
  assert.deepStrictEqual(knappar.map((k) => k.namn), ['Förstora tecken A', 'Förstora tecken B', 'Förstora tecken C', 'Förstora tecken D']);
  for (const k of knappar) {
    assert.ok(k.bredd >= 44, 'knappen är minst 44 px');
    for (const id of alternativ) assert.ok(!k.namn.includes(id) && !k.text.includes(id), `${k.namn} avslöjar ${id}`);
    assert.ok(!k.namn.includes(ord));
  }

  // Knappen öppnar förstoringen med Långsamt och Stäng. Tecknet upprepas, så ingen knapp spelar det igen.
  await sida.click('#plugg-rutnat .forstora[data-ruta="2"]');
  assert.ok(await sida.isVisible('#forstoring'));
  assert.ok(await sida.isHidden('#plugg-rutnat'));
  assert.ok(await sida.isVisible('#plugg-duk'), 'tecknet visas stort i figuren');
  assert.strictEqual(await sida.textContent('#forstoring-rubrik'), 'Tecken C');
  for (const id of ['#forstoring-langsamt', '#forstoring-stang']) assert.ok(await sida.isVisible(id), id);
  assert.ok(await sida.isVisible('#prickar'), 'prickarna syns i förstoringen');
  await sida.click('#forstoring-langsamt');
  assert.strictEqual(await sida.getAttribute('#forstoring', 'data-fart'), '0.5');
  assert.strictEqual(await sida.textContent('#forstoring-langsamt'), 'Normal fart');
  await sida.click('#forstoring-langsamt'); // ett tryck till ger normal fart
  assert.strictEqual(await sida.getAttribute('#forstoring', 'data-fart'), '1');

  // Stäng: rutnätet är tillbaka och fokus står på samma rutas förstoringsknapp.
  await sida.click('#forstoring-stang');
  assert.ok(await sida.isHidden('#forstoring'));
  assert.ok(await sida.isVisible('#plugg-rutnat'));
  assert.ok(await sida.isVisible('#prickar'));
  assert.strictEqual(await sida.evaluate(() => document.activeElement.getAttribute('aria-label')), 'Förstora tecken C');

  // Feedback från förstoringen före svaret avslöjar inte om tecknet är det rätta.
  for (let i = 0; i < 4; i++) {
    await sida.click(`#plugg-rutnat .forstora[data-ruta="${i}"]`);
    await sida.click('#prickar');
    assert.strictEqual(await sida.textContent('#feedback-tecken'), 'Tecknet som visas i figuren');
    await sida.click('#feedback-stang');
    await sida.click('#forstoring-stang');
  }

  // Välj i förstoringen svarar med det förstorade tecknet och visar svaret i rutnätet.
  await sida.click('#plugg-rutnat .forstora[data-ruta="1"]');
  assert.strictEqual(await sida.textContent('#forstoring-valj'), 'Välj tecken B');
  await sida.focus('#forstoring-valj');
  await sida.keyboard.press('Enter');
  assert.ok(await sida.isHidden('#forstoring'));
  assert.ok(await sida.isVisible('#plugg-rutnat'));
  assert.ok(await sida.evaluate(() => /ratt|fel/.test(document.querySelector('#alternativ button[data-ruta="1"]').className)), 'B är svaret');
  assert.strictEqual(await sida.evaluate(() => document.activeElement.id), 'nastakort');
  // Efter svaret går det att förstora men inte att svara igen.
  await sida.click('#plugg-rutnat .forstora[data-ruta="0"]');
  assert.ok(await sida.isHidden('#forstoring-valj'));

  assert.deepStrictEqual(sida.konsolfel, []);
  await sida.context().close();
});

test('I11 (390x844): ordet står i frågan och fyra olika personer tecknar, samma person i förstoringen', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await tillRutnat();
  const vy = await sida.evaluate(() => ({
    fraga: document.getElementById('kortfraga').textContent,
    ord: document.getElementById('kortord').textContent,
    personer: [...document.querySelectorAll('#plugg-rutnat .rutmarke')].map((m) => m.dataset.person),
  }));
  assert.ok(vy.ord.length > 0);
  assert.strictEqual(vy.fraga, `Vem säger ”${vy.ord}”?`);
  assert.ok(await sida.isHidden('#kortord'), 'ordet står bara i frågan');
  assert.strictEqual(new Set(vy.personer).size, 4, `fyra olika personer: ${vy.personer.join()}`);
  for (let i = 0; i < 4; i++) {
    await sida.click(`#plugg-rutnat .forstora[data-ruta="${i}"]`);
    assert.strictEqual(await sida.textContent('#personnamn'), vy.personer[i]);
    await sida.click('#forstoring-stang');
  }
  assert.deepStrictEqual(sida.konsolfel, []);
  await sida.context().close();
});
