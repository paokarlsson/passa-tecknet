'use strict';
// L6: Pluggkorts lådschema i ett helt pass. Missade kort kommer snart igen, nya släpps in lagom fort, båda
// hållen hör till samma kort, och Öva ändå flyttar inte upp något. Sist ett test i webbläsaren.

const { test, before, after } = require('node:test');
const assert = require('node:assert');
const { harSettAlla } = require('./hjalp/plugg.js');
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
  if (!pw) { skal = 'Playwright saknas, mobilvyn testas inte lokalt'; return; }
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

const K = require('../app/kort.js');
const P = require('../app/plugg.js');
const recept = require('../data/tecken.json');
const omfang = require('../data/omfang.json');

const DAG = K.DAG_MS;
const NU = new Date(2026, 11, 20, 18, 0).getTime();
const alfabet = 'abcdefghijklmnopqrstuvwxyz'.split('');
const TECKEN = alfabet.map((id) => ({ id, kategori: 'x' }));

/** Kör antal svar i ett pass. svar(id, nr) ger rätt eller fel. Ger ordningen och lådorna. */
function kor(antal, svar, { tecken = TECKEN, lador = [], nu = NU, ovaAnda = false, pass = P.nyttPass() } = {}) {
  const logg = [];
  for (let n = 0; n < antal; n++) {
    const kort = P.nastaKort(P.kortForTecken(tecken, lador, nu), nu, ['x'], pass, ovaAnda);
    if (!kort) break;
    const riktning = P.riktningIPass(pass, kort.id);
    const nytt = P.svaraIPass(pass, kort, riktning, svar(kort.id, n), nu);
    lador = P.uppdateraLador(lador, nytt);
    logg.push({ id: kort.id, riktning, lada: nytt.lada });
    nu += 6000;
  }
  return { ids: logg.map((x) => x.id), logg, lador, nu, pass };
}

test('ett missat kort kommer igen efter tre andra kort', () => {
  const { ids } = kor(5, (id, n) => n !== 0);
  assert.strictEqual(ids[0], 'a');
  assert.ok(!ids.slice(1, 4).includes('a'), ids.join(' '));
  assert.strictEqual(ids[4], 'a');
});

test('ett nytt tecken som blir rätt kommer en gång till efter fyra andra, åt andra hållet, och sedan kan man det', () => {
  const { ids, logg, lador } = kor(6, () => true);
  assert.strictEqual(ids[5], 'a');
  assert.ok(!ids.slice(1, 5).includes('a'));
  assert.notStrictEqual(logg[0].riktning, logg[5].riktning);
  const a = lador.find((k) => k.id === 'a');
  assert.strictEqual(a.lada, 2);
  assert.strictEqual(P.antalKan(lador), 1);
  assert.strictEqual(K.narText(a.nasta, NU), 'igen i morgon');
});

test('högst fem tecken är under inlärning samtidigt, också när allt blir fel', () => {
  for (const svar of [() => true, () => false, (id, n) => n % 3 !== 0]) {
    const { logg } = kor(45, svar); // 26 tecken räcker till 45 kort
    const lada = {};
    for (const x of logg) {
      lada[x.id] = x.lada;
      assert.ok(Object.values(lada).filter((l) => l < 2).length <= P.MAX_INLARNING);
    }
    logg.forEach((x, i) => assert.ok(!i || logg[i - 1].id !== x.id, 'samma tecken kommer inte två gånger i rad'));
  }
});

test('båda hållen flyttar samma kort: rätt och fel på Vem säger räknas', () => {
  const pass = P.nyttPass();
  const kort = { id: 'a', lada: 3, nasta: NU - DAG };
  assert.strictEqual(P.svaraIPass(pass, kort, 'ord-tecken', true, NU).lada, 4);
  assert.deepStrictEqual(P.svaraIPass(pass, kort, 'ord-tecken', false, NU), { id: 'a', lada: 0, nasta: NU });
  // Utan WebGL finns bara ett håll.
  assert.strictEqual(P.riktningIPass(pass, 'a', false), 'tecken-ord');
});

test('repetition kommer före nya kort', () => {
  const lador = ['x', 'y', 'z'].map((id, i) => ({ id, lada: 2 + i, nasta: NU - DAG }));
  assert.deepStrictEqual(kor(4, () => true, { lador }).ids, ['x', 'y', 'z', 'a']);
});

test('Öva ändå tar de svagaste ett varv och flyttar inte upp något, men ett missat kort börjar om', () => {
  const tecken = ['a', 'b', 'c'].map((id) => ({ id, kategori: 'x' }));
  const lador = [{ id: 'a', lada: 4, nasta: NU + 5 * DAG }, { id: 'b', lada: 2, nasta: NU + DAG }, { id: 'c', lada: 3, nasta: NU + 2 * DAG }];
  assert.strictEqual(P.nastaKort(P.kortForTecken(tecken, lador, NU), NU, ['x'], P.nyttPass()), null, 'inget är på tur');
  const allt = kor(25, () => true, { tecken, lador, ovaAnda: true });
  assert.deepStrictEqual(allt.ids, ['b', 'c', 'a']);
  assert.deepStrictEqual(allt.lador.slice().sort((x, y) => x.id.localeCompare(y.id)), lador, 'L6b: man kan inte klicka sig uppåt');
  const miss = kor(4, (id, n) => n !== 0, { tecken, lador, ovaAnda: true });
  assert.deepStrictEqual(miss.ids, ['b', 'c', 'a', 'b'], 'det missade kommer igen när inget annat återstår');
  assert.strictEqual(miss.lador.find((k) => k.id === 'b').lada, 1);
});

test('ett litet ämne tar slut i stället för att snurra', () => {
  const tecken = ['a', 'b', 'c'].map((id) => ({ id, kategori: 'x' }));
  const { ids, lador } = kor(50, () => true, { tecken });
  assert.strictEqual(ids.length, 6);
  assert.strictEqual(P.antalKan(lador), 3);
});

test('L6a: med en omgång om dagen har alla tecken kommit med inom rimlig tid', () => {
  const tecken = P.lattaForst(P.teckenMedNiva(recept, omfang)).map((t) => ({ id: t.id, kategori: 'x' }));
  const dagar = (pRatt) => {
    let fro = 11;
    const slump = () => { fro = (fro * 1664525 + 1013904223) >>> 0; return fro / 4294967296; };
    let lador = [];
    for (let d = 0; d < 200; d++) {
      const nu = new Date(2026, 11, 20 + d, 18).getTime();
      ({ lador } = kor(P.OMGANG, () => slump() < pRatt, { tecken, lador, nu }));
      if (lador.length === tecken.length) return d + 1;
    }
    return Infinity;
  };
  const [alla, nio] = [dagar(1), dagar(0.9)];
  assert.ok(alla <= 60, `alla rätt: ${alla} dagar`); // före L6 omkring 150
  assert.ok(nio <= 110, `90 % rätt: ${nio} dagar`); // före L6 mer än 600
});

test('Pluggkort: ett missat kort kommer igen som kort 5, och raden säger när', async (t) => {
  if (skal) return t.skip(skal);
  const ctx = await webblasare.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  t.after(() => ctx.close());
  const sida = await ctx.newPage();
  await harSettAlla(sida);
  await sida.goto(bas + '/app/plugg.html');
  await sida.click('#borja:not([disabled])');
  const lador = () => sida.evaluate(() => JSON.parse(localStorage.getItem('pluggkort-v1') || '{"lador":[]}').lador);
  /** Svarar fel på det visade kortet och ger dess id. Rätt svar syns först efteråt, så vi läser det sparade. */
  const svara = async () => {
    const fore = await lador();
    await sida.locator('#alternativ button').first().click();
    await sida.waitForSelector('#nastakort:not([hidden])');
    const efter = await lador();
    const nytt = efter.find((k) => !fore.some((f) => f.id === k.id && f.lada === k.lada && f.nasta === k.nasta));
    return { id: nytt.id, lada: nytt.lada, text: await sida.textContent('#kortinstruktion'), nr: await sida.textContent('#kortnr') };
  };
  const sett = [];
  for (let i = 0; i < 9; i++) {
    sett.push(await svara());
    await sida.click('#nastakort');
  }
  for (const [i, x] of sett.entries()) {
    assert.match(x.nr, new RegExp(`^Kort\\s${i + 1} · \\d+\\srätt · \\d+\\sfel$`));
    const [, r, f] = /(\d+)\srätt · (\d+)\sfel/.exec(x.nr).map(Number);
    assert.strictEqual(r + f, i + 1, 'räknaren har med svaret man nyss gav');
    assert.match(x.text, x.lada < 2 ? /Kortet kommer snart igen\.$/ : /Kortet kommer igen i morgon\.$/);
    assert.ok(!x.id.includes('|'), 'ett kort per tecken');
  }
  const miss = sett.findIndex((x) => x.lada === 0);
  if (miss >= 0 && miss < 4) {
    const igen = sett.findIndex((x, i) => i > miss && x.id === sett[miss].id);
    assert.ok(igen - miss >= 4 && igen - miss <= 5, `missades som kort ${miss + 1}, kom igen som ${igen + 1}`);
  }
});
