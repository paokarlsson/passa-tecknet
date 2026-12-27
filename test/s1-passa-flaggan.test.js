'use strict';
// S1, S2, S8, S10: bomben som i Passa flaggan. Rätt svar skickar mobilen vidare, fel svar gör att man
// behåller den, bomben tickar hela rundan och sist kvar vinner. Fler fall finns i spel.test.js och s3-small.test.js.
const { test, before, after, afterEach } = require('node:test');
const assert = require('node:assert');
const { tryckGenast, genast, stangKvar } = require('./genast.js');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { execSync } = require('node:child_process');
const { createRequire } = require('node:module');

const ROT = path.join(__dirname, '..');
const S = require('../app/spel.js');

function hamtaPlaywright() {
  try { return require('playwright'); } catch { /* prova global */ }
  try {
    const glob = execSync('npm root -g', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    return createRequire(path.join(glob, 'noop.js'))('playwright');
  } catch { return null; }
}

const TYPER = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8' };

let server; let webblasare; let bas; let skal = null;

before(async () => {
  const pw = hamtaPlaywright();
  if (!pw) { skal = 'Playwright saknas'; return; }
  try {
    webblasare = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  } catch (e) { skal = 'chromium startar inte: ' + String(e.message).split('\n')[0]; return; }
  server = http.createServer((req, res) => {
    const fil = path.normalize(path.join(ROT, decodeURIComponent(new URL(req.url, 'http://x').pathname)));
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

afterEach(() => stangKvar(webblasare));
after(async () => {
  if (webblasare) await webblasare.close();
  if (server) await new Promise((r) => server.close(r));
});

const { utanFrikort, svaraRatt, svaraFel, haller } = require('./hjalp/match.js');
const RECEPT = Object.fromEntries('abcdefgh'.split('').map((id) => [id, { ord: id, form: id }]));
const NAMN = ['Ada', 'Bo', 'Cem', 'Disa', 'Elin', 'Farid', 'Gun', 'Hugo'];
const nytt = (antal, fro, extra) => S.nyttSpel({ recept: RECEPT, slump: S.skapaSlump(fro), spelare: NAMN.slice(0, antal), statistikLagring: null, ...extra });
const fel = (f) => f.alternativ.find((id) => id !== f.tecken);

test('S1: rätt svar skickar mobilen vidare och fel svar gör att man behåller den', () => {
  for (const antal of [2, 3, 5, 8]) for (let fro = 1; fro <= 10; fro++) {
    const spel = nytt(antal, fro), slump = S.skapaSlump(fro + 100);
    let forra = null, forraRatt = null;
    const mottagare = [];
    for (let i = 0; i < 80; i++) {
      const f = S.nastaFraga(spel);
      if (forra !== null) assert[forraRatt ? 'notStrictEqual' : 'strictEqual'](f.spelare, forra, `fråga ${i}`);
      if (forra !== f.spelare) mottagare.push(f.spelare);
      forra = f.spelare; forraRatt = slump() < 0.6;
      S.svara(spel, forraRatt ? f.tecken : fel(f));
    }
    // Alla får mobilen en gång per varv, i slumpad ordning.
    for (let i = 0; i + antal <= mottagare.length; i += antal) assert.strictEqual(new Set(mottagare.slice(i, i + antal)).size, antal);
  }
});

test('S1: vem som börjar är slumpad', () => {
  const antal = [0, 0, 0];
  for (let fro = 1; fro <= 300; fro++) antal[nytt(3, fro).haller] += 1;
  assert.ok(antal.every((n) => n > 60), String(antal));
});

test('S2: en hel match slutar med en vinnare som har liv kvar, och bara rätt svar räddar någon från bomben', () => {
  const vinster = [0, 0];
  for (let fro = 1; fro <= 300; fro++) {
    const spel = nytt(2, fro), slump = S.skapaSlump(fro + 1000);
    let nu = 0;
    while (!spel.klart) {
      const f = S.nastaFraga(spel);
      S.startaBomb(spel, nu);
      nu += 5000;
      if (S.tickaBomb(spel, nu)) continue;
      const ratt = slump() < (f.spelare === 0 ? 0.9 : 0.3);
      S.svara(spel, ratt ? f.tecken : fel(f));
      nu += ratt ? 2000 : S.FEL_MS;
      S.tickaBomb(spel, nu);
    }
    const kvar = spel.spelare.filter((s) => s.liv > 0);
    assert.strictEqual(kvar.length, 1);
    assert.strictEqual(S.topplista(spel)[0].namn, kvar[0].namn);
    vinster[spel.spelare.indexOf(kvar[0])] += 1;
  }
  assert.ok(vinster[0] > 200, `den som kan mest vann ${vinster[0]} av 300`);
});

test('S1, S4: pulsen är lugn i de första varven, dock högst halva stubinen, och ökar sedan jämnt till 1', () => {
  for (const [antal, varv] of [[2, 2], [4, 2], [5, 1]]) {
    const spel = nytt(antal, 3);
    S.nastaFraga(spel); S.startaBomb(spel, 0);
    while (spel.varvKlara < varv) { assert.strictEqual(S.bombAndel(spel, 1000), 0); S.svara(spel, spel.fraga.tecken); S.nastaFraga(spel); }
    const { stubin } = spel.bomb;
    let forra = S.bombAndel(spel, 1000);
    for (let nu = 1000; nu <= stubin; nu += 1000) { const a = S.bombAndel(spel, nu); assert.ok(a >= forra && a <= 1); forra = a; }
    assert.strictEqual(S.bombAndel(spel, stubin), 1);
  }
  const trog = nytt(3, 4);
  S.nastaFraga(trog); S.startaBomb(trog, 0);
  assert.strictEqual(S.bombAndel(trog, trog.bomb.stubin * 0.45), 0);
  assert.ok(S.bombAndel(trog, trog.bomb.stubin * 0.75) > 0.4, 'går det långsamt ökar pulsen ändå efter halva stubinen');
});

test('S1: tecknen blir svårare för varje runda', () => {
  const data = (f) => JSON.parse(fs.readFileSync(path.join(ROT, 'data', f), 'utf8'));
  const recept = data('tecken.json'), omfang = data('omfang.json');
  for (const grupp of S.NIVAGRUPPER) {
    const spel = S.nyttSpel({ recept, omfang, slump: S.skapaSlump(5), spelare: ['Ada', 'Bo', 'Cem'], nivaPerSpelare: [grupp, grupp, grupp], statistikLagring: null });
    let forra = 0;
    for (let runda = 0; runda < 9; runda++) {
      spel.smallar = runda;
      const tak = S.rundansTak(spel, grupp);
      assert.ok(tak >= forra);
      for (let i = 0; i < 4; i++) {
        const f = S.nastaFraga(spel), n = S.nivaForTecken(omfang, f.tecken);
        assert.ok(n && n.niva <= tak, `${grupp}, runda ${runda + 1}: ${f.tecken} över ${tak}`);
        S.svara(spel, f.tecken);
      }
      forra = tak;
    }
    assert.strictEqual(forra, S.nivaForGrupp(grupp, omfang.nivaer).max);
  }
});

// ---- Sidan ----

async function starta({ bredd = 390, hojd = 844, namn = ['Ada', 'Bo'], wl = webblasare } = {}) {
  const ctx = await wl.newContext({ viewport: { width: bredd, height: hojd }, serviceWorkers: 'block' });
  const sida = await ctx.newPage();
  sida.konsolfel = [];
  sida.on('pageerror', (e) => sida.konsolfel.push(String(e)));
  await sida.goto(bas + '/app/index.html');
  await sida.click('#lage-spel');
  await sida.waitForTimeout(300);
  while (await sida.locator('#namnlista li').count() < namn.length) await sida.click('#laggTill');
  for (const [i, n] of namn.entries()) await sida.locator('#namnlista input[type="text"]').nth(i).fill(n);
  await sida.click('#starta');
  await utanFrikort(sida);
  await sida.click('#redo');
  await sida.waitForSelector('#svar .svarsknapp');
  return sida;
}
const slut = async (sida) => { assert.deepStrictEqual(sida.konsolfel, []); await sida.context().close(); };
const TAGGAR = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
async function axe(sida, var_) {
  await sida.waitForSelector('#blixt', { state: 'hidden' });
  await sida.addScriptTag({ path: require.resolve('axe-core') });
  const f = await sida.evaluate(async (v) => (await window.axe.run(document, { runOnly: { type: 'tag', values: v } })).violations.map((x) => x.id), TAGGAR);
  assert.deepStrictEqual(f, [], var_);
}
/** Allt på skärmen syns utan att rulla, inget sticker ut åt sidan, och pausknappen täcker ingen text. */
const ryms = (sida, hojdKrav) => sida.evaluate((krav) => {
  const fel = [];
  const d = document.documentElement;
  if (d.scrollWidth > innerWidth) fel.push(`bredd ${d.scrollWidth}`);
  const k = document.getElementById('redo').getBoundingClientRect();
  if (krav && k.bottom > innerHeight) fel.push(`knappen slutar vid ${k.bottom}`);
  if (k.height < 44) fel.push(`knappen är ${k.height} hög`);
  const p = document.getElementById('paus-passa').getBoundingClientRect();
  for (const id of ['smallText', 'passaText', 'passa-bomb']) {
    const e = document.getElementById(id), r = e.getBoundingClientRect();
    if (e.offsetParent && r.width && r.right > p.left && r.left < p.right && r.bottom > p.top && r.top < p.bottom) fel.push(`pausknappen täcker ${id}`);
  }
  return fel;
}, hojdKrav);

test('S1: efter ett rätt svar står det vad det var och vem som ska ha mobilen, och ett snabbt dubbeltryck hoppar inte förbi', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await starta();
  const forst = await haller(sida);
  const ord = await sida.evaluate(() => document.querySelector(`#svar button[data-id="${window.__spel.fraga.tecken}"]`).textContent);
  await tryckGenast(sida, '#passa:not([hidden])', 'redo');
  await svaraRatt(sida);
  assert.strictEqual(await genast(sida), 'spärrad', 'knappen är spärrad i en halv sekund');
  assert.ok(await sida.isVisible('#passa'), 'ett tryck direkt efter svaret hoppar inte förbi');
  assert.strictEqual(await sida.textContent('#smallText'), `Rätt! Det var «${ord}».`);
  assert.strictEqual(await sida.textContent('#passaText'), `Skicka till ${forst === 'Ada' ? 'Bo' : 'Ada'}`);
  await sida.click('#redo:not([aria-disabled])');
  assert.notStrictEqual(await haller(sida), forst);
  assert.ok(await sida.isVisible('#svar'));
  await slut(sida);
});

test('S8: ett frikort skickar mobilen vidare utan fråga, och nästa spelare får en fråga', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await starta();
  const forst = await haller(sida);
  await svaraRatt(sida);
  await sida.evaluate(() => { window.__spel.frikortChans = 1; });
  await sida.click('#redo:not([aria-disabled])');
  assert.strictEqual(await sida.textContent('#smallText'), 'Frikort! Du slipper svara.');
  assert.strictEqual(await sida.textContent('#redo'), 'Skicka vidare!');
  assert.notStrictEqual(await haller(sida), forst);
  assert.notStrictEqual(await sida.evaluate(() => window.__spel.bomb.startad), null, 'bomben tickar');
  await axe(sida, 'frikort');
  await sida.click('#redo:not([aria-disabled])');
  assert.strictEqual(await sida.textContent('#passaText'), `Skicka till ${forst}`);
  await sida.click('#redo:not([aria-disabled])');
  assert.ok(await sida.isVisible('#svar'), 'aldrig två frikort i rad');
  assert.strictEqual(await haller(sida), forst);
  await slut(sida);
});

for (const [bredd, hojd] of [[390, 844], [375, 667], [320, 568], [844, 390], [667, 375], [568, 320]]) {
  test(`S1: överlämningen och frikortet ryms på ${bredd}x${hojd}`, async (t) => {
    if (skal) return t.skip(skal);
    const sida = await starta({ bredd, hojd, namn: ['Alexandra-Marie', 'Maximiliana-Elisabet'] });
    await svaraRatt(sida);
    assert.deepStrictEqual(await ryms(sida, true), []);
    await axe(sida, 'överlämning');
    await sida.evaluate(() => { window.__spel.frikortChans = 1; });
    await sida.click('#redo:not([aria-disabled])');
    assert.deepStrictEqual(await ryms(sida, true), []);
    await slut(sida);
  });
}

test('S1, U23: med 200 % text ryms facit, överlämningen och frikortet på bredden', async (t) => {
  if (skal) return t.skip(skal);
  const wl = await hamtaPlaywright().chromium.launch({ args: ['--blink-settings=defaultFontSize=32'] });
  try {
    for (const bredd of [390, 320]) {
      const sida = await starta({ bredd, wl });
      // Skakningen vid fel svar flyttar kortet 6 px åt sidan. Sidan ska inte gå att rulla i sidled medan den pågår.
      assert.deepStrictEqual(await sida.evaluate(() => {
        const k = document.getElementById('tecknarkort');
        k.classList.add('skak');
        const a = k.getAnimations().find((x) => x.animationName === 'skak');
        a.pause();
        const bredder = [0, 140, 280].map((ms) => { a.currentTime = ms; return document.documentElement.scrollWidth; });
        k.classList.remove('skak');
        return bredder;
      }), [bredd, bredd, bredd], `skakningen ${bredd}`);
      await svaraFel(sida);
      await sida.waitForSelector('#tecknarkort:not(.skak)');
      assert.deepStrictEqual(await sida.evaluate(() => [...document.querySelectorAll('#spelvy *')].filter((e) => e.offsetParent && !e.closest('.dold,.sr') && e.getBoundingClientRect().right > innerWidth + 1).map((e) => e.id || e.className)), [], `facit ${bredd}`);
      await sida.waitForFunction(() => window.__spel.fraga.svarat === null, null, { timeout: 8000 });
      await svaraRatt(sida);
      assert.deepStrictEqual(await ryms(sida, false), [], `överlämning ${bredd}`);
      await sida.evaluate(() => { window.__spel.frikortChans = 1; });
      await sida.click('#redo:not([aria-disabled])');
      assert.deepStrictEqual(await ryms(sida, false), [], `frikort ${bredd}`);
      await slut(sida);
    }
  } finally { await wl.close(); }
});
