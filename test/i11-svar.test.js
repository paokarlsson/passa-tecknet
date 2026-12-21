'use strict';
// I11: svar i rutnätet med tryck och Bekräfta (grön och röd markering), minskad rörelse
// (prefers-reduced-motion: inga rutor loopar, ett tryck spelar tecknet en gång) och reserv utan
// WebGL (tecken till ord i stället för rutnätet). Node-delen kontrollerar hjälpfunktionerna i
// app/plugg.js och kopplingen i app/plugg.html; Playwright-delen hoppar över där webbläsaren saknas.

const { test, before, after } = require('node:test');
const assert = require('node:assert');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { execSync } = require('node:child_process');
const { createRequire } = require('node:module');

const ROT = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(ROT, 'app', 'plugg.html'), 'utf8');
const P = require(path.join(ROT, 'app', 'plugg.js'));

/** Texten i funktionen namn (till nästa funktion på samma nivå). */
function funktion(namn) {
  const i = html.indexOf(`function ${namn}(`);
  assert.ok(i >= 0, `${namn}() finns`);
  const j = html.indexOf('\n    function ', i + 1);
  return html.slice(i, j > i ? j : undefined);
}

// ---------- Node: tryck och Bekräfta ----------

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

test('I11 svar: ett tryck i duken markerar rutan och Bekräfta skickar svaret', () => {
  // Trycket översätts till ruta med rutaVidPunkt och klickar knappen för samma ruta.
  const m = html.match(/rutnatDuk\.addEventListener\('click', \(e\) => \{[\s\S]*?\n {4}\}\);/);
  assert.ok(m, 'rutnätsduken lyssnar på click');
  assert.match(m[0], /P\.rutaVidPunkt\(/);
  assert.match(m[0], /button\[data-ruta="\$\{i\}"\]/);
  assert.match(m[0], /bokfort/, 'efter svaret går det inte att byta ruta');
  // Knappen heter Bekräfta när rutnätet visas.
  assert.match(html, /\$\('valj'\)\.textContent = iRutnat \? 'Bekräfta' : 'Välj';/);
  // Bekräfta går till bekraftaRuta i rutnätet, som markerar grönt och rött och bokför.
  assert.match(html, /if \(rutnatAlt && !\$\('plugg-rutnat'\)\.hidden\) bekraftaRuta\(vald\);/);
  const b = funktion('bekraftaRuta');
  assert.match(b, /P\.svarsMarkering\(rutnatAlt, valtId, aktuellt\.id\)/);
  assert.match(b, /classList\.toggle\('ratt'/);
  assert.match(b, /classList\.toggle\('fel'/);
  assert.match(b, /bokfor\(svar\.bedomning === 'kunde'\)/);
  assert.match(b, /\$\('nastakort'\)\.hidden = false/);
  // Grön och röd stil på rutmärkena.
  assert.match(html, /\.rutmarke\.ratt\{[^}]*var\(--ratt\)/);
  assert.match(html, /\.rutmarke\.fel\{[^}]*var\(--fel\)/);
  // Nytt kort tar bort markeringen.
  assert.match(funktion('visaRutnat'), /classList\.remove\('ratt', 'fel'\)/);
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

test('I11 minskad rörelse: plugg.html väljer stilla lista och stannar slingan', () => {
  assert.match(funktion('visaRutnat'), /rutnatStilla = P\.minskadRorelse\(window\)/);
  assert.match(html, /if \(rutnatStilla\) \{\s*rutnat\.visa\(P\.rutnatsListaStilla\(rutnatAlt, tidslinje, rutnatSpelad, rutnatTid, rutnatVal\)\);/);
  assert.match(html, /P\.enGangKlar\(rutnatTid, tl\.total\)\) \{ sattRitar\(false\); return; \}/);
  // Ett tryck (markeraRuta) spelar rutan en gång.
  assert.match(funktion('markeraRuta'), /if \(i >= 0 && rutnatStilla\) spelaRuta\(i\);/);
  const s = funktion('spelaRuta');
  assert.match(s, /rutnatSpelad = i;/);
  assert.match(s, /rutnatTid = 0;/);
  assert.match(s, /vackRutnat\(\)/);
});

// ---------- Node: utan WebGL ----------

test('I11 utan WebGL: kortet blir tecken till ord och rutnätet visas inte', () => {
  for (let i = 0; i < 6; i++) assert.strictEqual(P.riktningIOmgang(i, false), 'tecken-ord');
  assert.ok([0, 1, 2, 3].some((i) => P.riktningIOmgang(i, true) === 'ord-tecken'));
  assert.match(html, /riktning = P\.riktningIOmgang\(svarade, !!scen\);/);
  // Rutnätet skapas bara med en scen (WebGL).
  assert.match(html, /if \(rutnat \|\| !scen\) return rutnat;/);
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

test('I11 svar (Playwright): tryck markerar, Bekräfta ger grönt och rött och flyttar kortet', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await oppna({});
  if (!(await tillRutnat(sida))) { await sida.context().close(); return t.skip('WebGL saknas, rutnätet visas inte'); }
  assert.strictEqual((await sida.textContent('#valj')).trim(), 'Bekräfta');
  assert.ok(await sida.isDisabled('#valj'));

  await tryckRuta(sida, 1);
  assert.ok((await klasser(sida))[1].includes('vald'), 'ruta B markeras');
  assert.strictEqual(await sida.getAttribute('#alternativ button[data-ruta="1"]', 'aria-pressed'), 'true');
  await tryckRuta(sida, 2);
  const k = await klasser(sida);
  assert.ok(k[2].includes('vald') && !k[1].includes('vald'), 'trycket flyttar markeringen till C');
  assert.ok(await sida.isEnabled('#valj'));

  const fore = await sida.evaluate(() => localStorage.getItem('pluggkort-v1'));
  await sida.click('#valj');
  const efter = await klasser(sida);
  assert.strictEqual(efter.filter((c) => c.includes('ratt')).length, 1, 'en grön ruta');
  const rattRuta = efter.findIndex((c) => c.includes('ratt'));
  if (rattRuta === 2) assert.ok(!efter.some((c) => c.includes('fel')), 'rätt svar: ingen röd');
  else assert.ok(efter[2].includes('fel'), 'fel svar: vald ruta C blir röd');
  assert.ok(await sida.isVisible('#nastakort'));
  assert.ok(await sida.isHidden('#valj'));
  assert.notStrictEqual(await sida.evaluate(() => localStorage.getItem('pluggkort-v1')), fore, 'svaret sparas i lådschemat');
  // Efter svaret går det inte att byta ruta.
  await tryckRuta(sida, 0);
  assert.ok(!(await klasser(sida))[0].includes('vald'));
  assert.deepStrictEqual(sida.konsolfel, []);
  await sida.context().close();
});

test('I11 minskad rörelse (Playwright): inga rutor loopar, ett tryck spelar tecknet en gång', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await oppna({ reducedMotion: 'reduce' });
  if (!(await tillRutnat(sida))) { await sida.context().close(); return t.skip('WebGL saknas, rutnätet visas inte'); }
  assert.strictEqual(await sida.getAttribute('#plugg-rutnat', 'data-rorelse'), 'stilla');
  await sida.waitForFunction(() => document.getElementById('plugg-rutnat').dataset.ritar === '0', null, { timeout: 3000 });
  await sida.waitForTimeout(300);
  assert.strictEqual(await sida.getAttribute('#plugg-rutnat', 'data-ritar'), '0', 'ingen slinga utan tryck');

  await tryckRuta(sida, 3);
  assert.strictEqual(await sida.getAttribute('#plugg-rutnat', 'data-spelad'), '3');
  assert.ok((await klasser(sida))[3].includes('vald'));
  // Tecknet spelas en gång och slingan stannar sedan av sig själv.
  await sida.waitForFunction(() => document.getElementById('plugg-rutnat').dataset.ritar === '0', null, { timeout: 15000 });
  await sida.waitForTimeout(300);
  assert.strictEqual(await sida.getAttribute('#plugg-rutnat', 'data-ritar'), '0', 'tecknet loopar inte');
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
