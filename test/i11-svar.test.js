'use strict';
// I11: svar i rutnätet med ett tryck på bilden (grön och röd markering), minskad rörelse
// (prefers-reduced-motion: inga rutor loopar, ett tryck spelar tecknet en gång och Bekräfta svarar) och reserv utan
// WebGL (tecken till ord i stället för rutnätet). Node-delen kontrollerar hjälpfunktionerna i
// app/plugg.js; Playwright-delen hoppar över där webbläsaren saknas.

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

// ---------- Node: markeringen ----------

test('I11 svar: svarsMarkering ger grön på rätt ruta och röd på fel vald ruta', () => {
  const alt = ['hej', 'tack', 'katt', 'hund'];
  const fel = P.svarsMarkering(alt, 'katt', 'tack');
  assert.deepStrictEqual(fel.map((m) => m.markering), [null, 'ratt', 'fel', null]);
  assert.deepStrictEqual(fel.map((m) => m.bokstav), ['A', 'B', 'C', 'D']);
  const ratt = P.svarsMarkering(alt, 'tack', 'tack');
  assert.deepStrictEqual(ratt.map((m) => m.markering), [null, 'ratt', null, null]);
  // Svaret flyttar kortet som i dag: rätt = kunde, fel = kundeinte.
  assert.strictEqual(P.ordSvar('tack', 'tack').bedomning, 'kunde');
  assert.strictEqual(P.ordSvar('katt', 'tack').bedomning, 'kundeinte');
});

// ---------- Node: minskad rörelse ----------

test('I11 minskad rörelse: minskadRorelse läser prefers-reduced-motion', () => {
  const fonster = (matches) => ({ matchMedia: (q) => ({ matches: matches && q === P.MINSKAD_RORELSE }) });
  assert.strictEqual(P.MINSKAD_RORELSE, '(prefers-reduced-motion: reduce)');
  assert.strictEqual(P.minskadRorelse(fonster(true)), true);
  assert.strictEqual(P.minskadRorelse(fonster(false)), false);
  assert.strictEqual(P.minskadRorelse({}), false);
  assert.strictEqual(P.minskadRorelse({ matchMedia() { throw new Error('x'); } }), false);
});

test('I11 minskad rörelse: ingen ruta loopar, den tryckta spelas en gång', () => {
  const tl = { a: { total: 2 }, b: { total: 1 }, c: { total: 3 }, d: { total: 2 } };
  const alt = ['a', 'b', 'c', 'd'];
  const lista = (spelad, t) => P.rutnatsListaStilla(alt, (id) => tl[id], spelad, t, { zoom: 0.96 });
  // Inget tryck: alla står stilla oavsett tid.
  for (const t of [0, 0.5, 5, 100]) assert.deepStrictEqual(lista(-1, t).map((x) => x.t), [0, 0, 0, 0]);
  // Tryck på C: bara C rör sig, och stannar i slutet i stället för att börja om.
  assert.deepStrictEqual(lista(2, 1.5).map((x) => x.t), [0, 0, 1.5, 0]);
  assert.deepStrictEqual(lista(2, 3.5).map((x) => x.t), [0, 0, 3, 0]);
  assert.deepStrictEqual(lista(2, 50).map((x) => x.t), [0, 0, 3, 0]);
  assert.deepStrictEqual(lista(2, 1).map((x) => x.val), alt.map(() => ({ zoom: 0.96 })));
  assert.strictEqual(P.rutnatsListaStilla(['a', 'x'], (id) => tl[id] || null, 0, 1, {})[1], null);
  // Slingan vilar när tecknet har spelats en gång.
  assert.strictEqual(P.enGangKlar(1, 2), false);
  assert.strictEqual(P.enGangKlar(2, 2), true);
  assert.strictEqual(P.enGangKlar(0, 0), true);
  // Jämför med loopen: där börjar tecknet om efter pausen.
  assert.ok(P.loopTid(2 + P.RUTNAT_PAUS + 0.5, 2) < 1);
});

// ---------- Node: utan WebGL ----------

test('I11 utan WebGL: kortet blir tecken till ord och rutnätet visas inte', () => {
  for (let i = 0; i < 6; i++) assert.strictEqual(P.riktningIOmgang(i, false), 'tecken-ord');
  assert.ok([0, 1, 2, 3].some((i) => P.riktningIOmgang(i, true) === 'ord-tecken'));
});

// ---------- Playwright ----------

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
  if (!pw) { skal = 'Playwright saknas, svaret i rutnätet testas lokalt'; return; }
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

/** Öppnar Pluggkort och startar en omgång. */
async function oppna(ctxVal, initSkript) {
  const ctx = await webblasare.newContext(Object.assign({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }, ctxVal));
  if (initSkript) await ctx.addInitScript(initSkript);
  const sida = await ctx.newPage();
  sida.konsolfel = [];
  sida.on('pageerror', (e) => sida.konsolfel.push(String(e)));
  await harSettAlla(sida);
  await sida.goto(bas + '/app/plugg.html');
  await sida.waitForSelector('#borja:not([disabled])', { timeout: 15000 });
  await sida.click('#borja');
  return sida;
}

/** Svarar på kort tills ett ord-tecken-kort med rutnät visas (null om inget kommer). */
async function tillRutnat(sida) {
  for (let n = 0; n < 4; n++) {
    await sida.waitForSelector('#kortvy:not([hidden])', { timeout: 5000 });
    if (await sida.isVisible('#plugg-rutnat')) return sida;
    await sida.click('#alternativ button');
    await sida.click('#nastakort');
  }
  return null;
}

/** Trycker mitt i ruta i (0 A uppe vänster … 3 D nere höger). */
async function tryckRuta(sida, i) {
  const r = await sida.locator('#rutnat-duk').boundingBox();
  await sida.mouse.click(r.x + r.width * (i % 2 ? 0.75 : 0.25), r.y + r.height * (i < 2 ? 0.25 : 0.75));
}

const klasser = (sida) => sida.evaluate(() => [...document.querySelectorAll('#plugg-rutnat .rutmarke')].map((m) => m.className));

test('I11 svar (Playwright): ett tryck på en bild svarar direkt, ger grönt och rött och flyttar kortet', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await oppna({});
  if (!(await tillRutnat(sida))) { await sida.context().close(); return t.skip('WebGL saknas, rutnätet visas inte'); }
  assert.ok(await sida.isHidden('#valj'), 'ingen Bekräfta-knapp');
  // Svarsknapparna är bilderna: varje knapp täcker sin ruta och heter Tecken A–D för skärmläsare.
  const duk = await sida.locator('#rutnat-duk').boundingBox();
  for (let i = 0; i < 4; i++) {
    const knapp = sida.getByRole('button', { name: 'Tecken ' + 'ABCD'[i], exact: true });
    const r = await knapp.boundingBox();
    assert.ok(Math.abs(r.width - duk.width / 2) < 2 && Math.abs(r.height - duk.height / 2) < 2, 'knappen är lika stor som rutan');
    assert.ok(Math.abs(r.x - duk.x - (i % 2) * duk.width / 2) < 2 && Math.abs(r.y - duk.y - (i < 2 ? 0 : 1) * duk.height / 2) < 2, 'knappen ligger över rutan');
  }

  const fore = await sida.evaluate(() => localStorage.getItem('pluggkort-v1'));
  await tryckRuta(sida, 2);
  const efter = await klasser(sida);
  assert.strictEqual(efter.filter((c) => c.includes('ratt')).length, 1, 'en grön ruta');
  const rattRuta = efter.findIndex((c) => c.includes('ratt'));
  if (rattRuta === 2) assert.ok(!efter.some((c) => c.includes('fel')), 'rätt svar: ingen röd');
  else assert.ok(efter[2].includes('fel'), 'fel svar: vald ruta C blir röd');
  assert.ok(await sida.isVisible('#nastakort'));
  const sparat = await sida.evaluate(() => localStorage.getItem('pluggkort-v1'));
  assert.notStrictEqual(sparat, fore, 'svaret sparas i lådschemat');
  // Efter svaret går det inte att byta ruta.
  await tryckRuta(sida, 0);
  assert.deepStrictEqual(await klasser(sida), efter);
  assert.strictEqual(await sida.evaluate(() => localStorage.getItem('pluggkort-v1')), sparat);
  // Nästa kort är tecken till ord: ordknapparna ligger på sin vanliga plats under figuren.
  await sida.click('#nastakort');
  assert.ok(await sida.isHidden('#plugg-rutnat'));
  assert.strictEqual(await sida.locator('#alternativ button.sekundar:visible').count(), 4);
  assert.deepStrictEqual(sida.konsolfel, []);
  await sida.context().close();
});

// Figuren ritas i mjukvara i CI, ibland bara några bildrutor i sekunden. Appen räknar högst 0,1 s per
// bildruta, så ett tecken kan då ta många gånger längre tid än normalt. Vänta därför på tillståndet, med god marginal.
const UPPSPELNING_MS = 90000;

test('I11 minskad rörelse (Playwright): inga rutor loopar, ett tryck spelar tecknet en gång', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await oppna({ reducedMotion: 'reduce' });
  if (!(await tillRutnat(sida))) { await sida.context().close(); return t.skip('WebGL saknas, rutnätet visas inte'); }
  assert.strictEqual(await sida.getAttribute('#plugg-rutnat', 'data-rorelse'), 'stilla');
  await sida.waitForFunction(() => document.getElementById('plugg-rutnat').dataset.ritar === '0', null, { timeout: UPPSPELNING_MS });
  await sida.waitForTimeout(300);
  assert.strictEqual(await sida.getAttribute('#plugg-rutnat', 'data-ritar'), '0', 'ingen slinga utan tryck');

  await tryckRuta(sida, 3);
  assert.strictEqual(await sida.getAttribute('#plugg-rutnat', 'data-spelad'), '3');
  assert.ok((await klasser(sida))[3].includes('vald'));
  // Tecknet spelas en gång och slingan stannar sedan av sig själv.
  await sida.waitForFunction(() => document.getElementById('plugg-rutnat').dataset.ritar === '0', null, { timeout: UPPSPELNING_MS });
  await sida.waitForTimeout(300);
  assert.strictEqual(await sida.getAttribute('#plugg-rutnat', 'data-ritar'), '0', 'tecknet loopar inte');
  // Trycket visar bara tecknet. Svaret skickas med Bekräfta.
  assert.ok(await sida.isHidden('#nastakort'));
  assert.strictEqual((await sida.textContent('#valj')).trim(), 'Bekräfta');
  await sida.click('#valj');
  assert.ok(await sida.isVisible('#nastakort'));
  assert.deepStrictEqual(sida.konsolfel, []);
  await sida.context().close();
});

test('I11 utan WebGL (Playwright): tecken till ord i stället för rutnätet', async (t) => {
  if (skal) return t.skip(skal);
  const utanWebGL = () => {
    const org = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (typ, ...rest) {
      return /webgl/i.test(String(typ)) ? null : org.call(this, typ, ...rest);
    };
  };
  const sida = await oppna({}, utanWebGL);
  for (let n = 0; n < 4; n++) {
    await sida.waitForSelector('#kortvy:not([hidden])', { timeout: 5000 });
    assert.ok(await sida.isHidden('#plugg-rutnat'), 'rutnätet visas inte utan WebGL');
    assert.ok(await sida.isHidden('#valj'), 'ingen Bekräfta-knapp: ordknappar svarar direkt');
    const texter = await sida.evaluate(() => [...document.querySelectorAll('#alternativ button')].map((b) => b.textContent));
    assert.strictEqual(texter.length, 4);
    assert.ok(texter.every((x) => !/^Tecken [A-D]$/.test(x)), 'knapparna är ord, inte Tecken A–D');
    await sida.click('#alternativ button');
    await sida.click('#nastakort');
  }
  assert.deepStrictEqual(sida.konsolfel, []);
  await sida.context().close();
});
