'use strict';
// U8, U22: pausrutan med Fortsätt, tidsgräns, ljud, vibration och Avsluta match. U6: en pausad match behåller sin sort.

const { test, before, after } = require('node:test');
const assert = require('node:assert');
const { valjSort } = require('./hjalp/sort.js');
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

after(async () => {
  if (webblasare) await webblasare.close();
  if (server) await new Promise((r) => server.close(r));
});

const S = require('../app/spel.js');

const { utanFrikort, svaraRatt, taMobilen } = require('./hjalp/match.js');

async function oppna({ viewport = { width: 390, height: 844 }, sort = 'vanlig', bomb = true } = {}) {
  const ctx = await webblasare.newContext({ viewport, serviceWorkers: 'block' });
  const sida = await ctx.newPage();
  sida.konsolfel = [];
  sida.on('pageerror', (e) => sida.konsolfel.push(String(e)));
  await sida.goto(bas + '/app/index.html');
  await sida.click('#lage-spel');
  await valjSort(sida, sort);
  if (!bomb) await sida.click('#tidsgrans-av');
  await sida.click('#starta');
  await utanFrikort(sida);
  return sida;
}
async function fraga(val) {
  const sida = await oppna(val);
  await sida.click('#redo');
  await sida.waitForSelector('#svar .svarsknapp');
  return sida;
}
const slut = async (sida) => { assert.deepStrictEqual(sida.konsolfel, []); await sida.context().close(); };
const bomb = (sida) => sida.evaluate(() => ({ ...window.__spel.bomb }));
const runda = (sida) => sida.evaluate(() => ({ runda: window.__spel.runda, spelare: window.__spel.fraga && window.__spel.fraga.spelare }));
const recept = () => Object.fromEntries(['a', 'b', 'c', 'd', 'e'].map((id) => [id, { ord: id, form: id }]));
const nytt = (extra) => S.nyttSpel({ recept: recept(), slump: () => 0.5, rundor: 4, spelare: ['Ada', 'Bo', 'Cy'], ...extra });

test('U22: Mer tid fördubblar en brinnande stubin och Vanlig halverar den', () => {
  const spel = nytt();
  S.nastaFraga(spel);
  S.startaBomb(spel, 0);
  const { stubin } = spel.bomb;
  assert.strictEqual(S.bytTidsgrans(spel, 'mer', 5000), 'mer');
  assert.strictEqual(spel.bomb.stubin, stubin * 2);
  assert.strictEqual(S.bombKvar(spel, 5000), (stubin - 5000) * 2);
  S.bytTidsgrans(spel, 'vanlig', 5000);
  assert.strictEqual(S.bombKvar(spel, 5000), stubin - 5000);
  S.bytTidsgrans(spel, 'vanlig', 5000);
  assert.strictEqual(S.bombKvar(spel, 5000), stubin - 5000, 'samma val ändrar inget');
});

test('U22: Bomb av tar bort liven och släpper in utslagna, och på igen ger nya liv', () => {
  const spel = nytt();
  S.nastaFraga(spel);
  Object.assign(spel.spelare[1], { liv: 0, ute: true });
  S.bytTidsgrans(spel, 'av', 0);
  assert.strictEqual(spel.bomb, null);
  assert.ok(spel.spelare.every((s) => !s.ute && S.livText(s) === ''));
  // Den som var ute får frågor igen, och alla får lika många.
  const lika = nytt({ tidsgrans: 'vanlig' });
  S.nastaFraga(lika);
  Object.assign(lika.spelare[(lika.fraga.spelare + 1) % 3], { liv: 0, ute: true });
  S.bytTidsgrans(lika, 'av', 0);
  const turer = [0, 0, 0];
  while (!lika.klart) { if (lika.fraga.svarat !== null) S.nastaFraga(lika); turer[lika.fraga.spelare] += 1; S.svara(lika, lika.fraga.tecken); }
  assert.deepStrictEqual(turer, [4, 4, 4]);
  assert.ok(S.laddaSpel(JSON.parse(JSON.stringify(S.sparaSpel(spel, 0))), { recept: recept() }));
  S.bytTidsgrans(spel, 'mer', 0);
  assert.ok(spel.spelare.every((s) => s.liv === 3 && !s.ute));
  assert.ok(S.startaBomb(spel, 0).stubin > 0);
});

test('U22: tiderna i texten stämmer med stubinen', () => {
  const html = fs.readFileSync(path.join(ROT, 'app', 'index.html'), 'utf8');
  const [min, max] = [S.STUBIN.min / 60000, S.STUBIN.max / 60000];
  assert.ok(html.includes(`Första bomben smäller efter ${min}–${max} minuter.`));
  assert.ok(html.includes(`dubbelt så lång tid, ${2 * min}–${2 * max} minuter i första rundan`));
});

test('U8: en öppen fråga som inte går att spara ges om till samma spelare', () => {
  const spel = nytt();
  S.nastaFraga(spel); S.svara(spel, spel.fraga.tecken); S.nastaFraga(spel);
  spel.fraga.tecken = 'pussla-ratt';
  let laddat = S.laddaSpel(JSON.parse(JSON.stringify(S.sparaSpel(spel, 0))), { recept: recept() });
  // Turen överlever även att matchen sparas en gång till innan nästa fråga.
  laddat = S.laddaSpel(JSON.parse(JSON.stringify(S.sparaSpel(laddat, 0))), { recept: recept() });
  const vem = spel.fraga.spelare;
  const f = S.nastaFraga(laddat);
  assert.strictEqual(f.spelare, vem);
  assert.strictEqual(laddat.runda, 2);
  // Var frågan besvarad går turen vidare.
  spel.fraga.svarat = 'x'; spel.skaPassa = true;
  laddat = S.laddaSpel(JSON.parse(JSON.stringify(S.sparaSpel(spel, 0))), { recept: recept() });
  assert.notStrictEqual(S.nastaFraga(laddat).spelare, vem);
  assert.strictEqual(laddat.runda, 3);
});

test('U8: pausen stoppar bomben, och Fortsätt och Escape startar den igen', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await fraga();
  await sida.evaluate(() => Object.assign(window.__spel.bomb, { stubin: 30000, kvar: 1500, startad: performance.now() }));
  await sida.click('#paus');
  const fore = await bomb(sida);
  assert.strictEqual(fore.startad, null);
  await sida.waitForTimeout(1800);
  assert.strictEqual((await bomb(sida)).kvar, fore.kvar);
  assert.ok(await sida.isHidden('#nasta'));
  await sida.evaluate(() => { window.__spel.bomb.kvar = 30000; }); // så att den inte smäller mellan klicken
  await sida.click('#paus-fortsatt');
  assert.ok(await sida.isHidden('#pausDialog'));
  assert.notStrictEqual((await bomb(sida)).startad, null);
  await sida.click('#paus');
  await sida.keyboard.press('Escape');
  assert.ok(await sida.isHidden('#pausDialog'));
  assert.notStrictEqual((await bomb(sida)).startad, null);
  await slut(sida);
});

test('U8: Avsluta sparar matchen, Fortsätt match ger samma fråga, och en ny match frågar först', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await fraga();
  const tecken = await sida.evaluate(() => window.__spel.fraga.tecken);
  await sida.click('#paus');
  assert.match(await sida.textContent('#paus-hint'), /sparas/);
  await sida.click('#paus-avsluta');
  assert.ok(await sida.isVisible('#fortsatt'));
  assert.strictEqual(await sida.evaluate(() => document.body.classList.contains('bomb-aktiv')), false);
  await sida.click('#lage-spel');
  await sida.click('#starta');
  assert.ok(await sida.isVisible('#ersattDialog'));
  await sida.click('#ersatt-avbryt');
  assert.ok(await sida.isVisible('#starta'));
  await sida.click('#starta');
  await sida.click('#ersatt-fortsatt');
  await sida.click('#redo');
  assert.strictEqual(await sida.evaluate(() => window.__spel.fraga.tecken), tecken);
  await sida.click('#paus');
  await sida.click('#paus-avsluta');
  await sida.click('#lage-spel');
  await sida.click('#starta');
  await sida.click('#ersatt-ny');
  assert.ok(await sida.isVisible('#rundstart'));
  assert.strictEqual((await runda(sida)).runda, 0);
  await slut(sida);
});

test('U8: Avsluta före första frågan sparar ingen match', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await oppna();
  await sida.click('#paus-passa');
  await sida.click('#paus-avsluta');
  assert.ok(await sida.isVisible('#lage-spel'));
  assert.ok(await sida.isHidden('#fortsatt'));
  await slut(sida);
});

test('U8: Avsluta på sista frågan visar resultatet', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await fraga({ bomb: false });
  await sida.evaluate(() => { window.__spel.runda = window.__spel.totalt; });
  await sida.click('#paus');
  assert.match(await sida.textContent('#paus-hint'), /resultatet/);
  await sida.click('#paus-avsluta');
  assert.ok(await sida.isVisible('#slut'));
  await slut(sida);
});

test('U8: bakåtknappen öppnar pausrutan, även andra gången', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await fraga();
  for (let i = 0; i < 2; i++) {
    await sida.evaluate(() => history.back());
    await sida.waitForSelector('#pausDialog[open]');
    await sida.click('#paus-fortsatt');
    assert.ok(await sida.isVisible('#spelvy'));
  }
  await slut(sida);
});

test('U22: Bomb av i pausrutan gäller direkt och sparas till nästa match', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await fraga();
  await sida.click('#paus');
  await sida.check('#paus-tidsgrans-av');
  assert.match(await sida.textContent('#paus-tidsgrans-hint'), /inga liv/);
  await sida.click('#paus-fortsatt');
  assert.ok(await sida.isHidden('#bomb-rad'));
  assert.ok(await sida.isHidden('#poang-liv'));
  await sida.waitForTimeout(300);
  assert.strictEqual(await sida.evaluate(() => document.body.classList.contains('bomb-aktiv')), false);
  assert.strictEqual(await sida.evaluate(() => localStorage.getItem('passa-tecknet-tidsgrans')), 'av');
  assert.ok(await sida.isChecked('#tidsgrans-av'));
  await sida.click('#paus');
  await sida.check('#paus-tidsgrans-vanlig');
  await sida.click('#paus-fortsatt');
  assert.ok((await bomb(sida)).startad !== null, 'bomben brinner igen');
  await slut(sida);
});

test('U8: ljud i pausrutan och i upplägget är samma inställning', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await fraga();
  await sida.click('#paus');
  await sida.check('#paus-ljud');
  assert.strictEqual(await sida.evaluate(() => window.Ljud.paSlaget()), true);
  assert.strictEqual(await sida.isChecked('#ljud'), true);
  await sida.uncheck('#paus-ljud');
  assert.strictEqual(await sida.evaluate(() => window.Ljud.paSlaget()), false);
  await slut(sida);
});

test('U6: en pausad match i Bokstavera fortsätter i Bokstavera hos samma spelare, även efter omladdning', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await fraga({ sort: 'bokstavera' });
  const forst = (await runda(sida)).spelare;
  await svaraRatt(sida);
  await taMobilen(sida);
  const fore = await runda(sida);
  assert.deepStrictEqual(fore, { runda: 2, spelare: 1 - forst });
  await sida.click('#paus');
  await sida.click('#paus-avsluta');
  await sida.reload();
  await sida.click('#fortsatt');
  await utanFrikort(sida);
  await sida.click('#redo');
  assert.deepStrictEqual(await runda(sida), fore);
  assert.match(await sida.textContent('#poang-sort'), /Bokstavera/);
  await slut(sida);
});

test('U8: rutan ryms på 320x568, och pausknappen täcker ingen text', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await oppna({ viewport: { width: 320, height: 568 } });
  const krock = await sida.evaluate(() => {
    const k = document.getElementById('paus-passa').getBoundingClientRect();
    const r = document.createRange();
    r.selectNodeContents(document.getElementById('passaText'));
    return [...r.getClientRects()].some((a) => a.right > k.left && a.left < k.right && a.bottom > k.top && a.top < k.bottom);
  });
  assert.strictEqual(krock, false);
  await sida.click('#paus-passa');
  const d = await sida.evaluate(() => { const e = document.getElementById('pausDialog'); return [e.scrollHeight, e.clientHeight]; });
  assert.ok(d[0] <= d[1], `rutan rullar: ${d}`);
  await slut(sida);
});
