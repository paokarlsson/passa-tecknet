'use strict';
// K7: spelarens egen tecknare (app/egentecknare.js) är inkopplad i spelet (app/index.html).
// Playwright-delen följer test/g11-spel.test.js och hoppar över med ett tydligt skäl där
// webbläsaren saknas (CI). Spelvyn lägger tecknaren som ritas i window.__tecknare.

const { test, before, after } = require('node:test');
const assert = require('node:assert');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { execSync } = require('node:child_process');
const { createRequire } = require('node:module');

const ROT = path.join(__dirname, '..');
const HTML = fs.readFileSync(path.join(ROT, 'app', 'index.html'), 'utf8');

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
  if (!pw) { skal = 'Playwright saknas, K7-spelet testas lokalt'; return; }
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

test('K7: egentecknare.js laddas efter motorn och ligger i precachen', () => {
  const iSkript = HTML.indexOf('<script src="./egentecknare.js"></script>');
  assert.ok(iSkript > 0, 'egentecknare.js laddas inte');
  assert.ok(iSkript > HTML.indexOf('<script src="../motor/utseende.js">'));
  assert.ok(iSkript > HTML.indexOf('<script src="../motor/personer.js">'));
  assert.ok(iSkript < HTML.indexOf('window.EgenTecknare'), 'skriptet ska laddas före koden som använder det');
  const { FILER } = require('../app/sw.js');
  assert.ok(FILER.includes('./egentecknare.js'), 'egentecknare.js saknas i FILER');
  assert.ok(fs.existsSync(path.join(ROT, 'app', 'egentecknare.js')));
});

async function oppna(sida, namn) {
  await sida.goto(bas + '/app/index.html');
  await sida.click('#lage-spel');
  await sida.waitForSelector('#starta');
  await sida.waitForTimeout(300);
  const falt = sida.locator('#namnlista input[type="text"]');
  for (const [i, n] of namn.entries()) await falt.nth(i).fill(n);
}

async function bygg(sida, rad, namn, val) {
  const li = sida.locator('#namnlista li').nth(rad);
  const knapp = li.getByRole('button', { name: `Egen figur för ${namn}` });
  await knapp.focus();
  await sida.keyboard.press('Enter'); // byggaren går att öppna med tangentbord
  assert.strictEqual(await knapp.getAttribute('aria-expanded'), 'true');
  await grupp(li, 'Hudton').getByLabel(`Ton ${val.hud + 1}`, { exact: true }).check();
  await grupp(li, 'Hår').getByLabel(val.har, { exact: true }).check();
  await grupp(li, 'Tröja').getByLabel(val.troja, { exact: true }).check();
  await grupp(li, 'Kroppsform').getByLabel(val.kropp, { exact: true }).check();
}

// Varje fält är en radiogrupp med legend: fieldset med tillgängligt namn.
const grupp = (li, namn) => li.getByRole('group', { name: namn, exact: true });
const vald = async (li, namn) => grupp(li, namn).locator('input:checked').inputValue();

async function startaRunda(sida) {
  await sida.click('#starta');
  await sida.waitForSelector('#redo:visible', { timeout: 5000 });
  await sida.click('#redo');
  await sida.waitForSelector('#spelvy:not([hidden])', { timeout: 5000 });
  await sida.waitForFunction(() => window.__tecknare, null, { timeout: 5000 });
  return sida.evaluate(() => ({
    t: window.__tecknare, tur: window.__spel.spelare[window.__spel.fraga.spelare].namn,
  }));
}

const ANNA = { hud: 4, har: 'afro', troja: 'röd', kropp: 'kraftig' };
const BO = { hud: 0, har: 'snagg', troja: 'grön', kropp: 'smal' };

test('K7: en byggd figur används när det är spelarens tur och finns kvar efter omladdning', async (t) => {
  if (skal) return t.skip(skal);
  const ctx = await webblasare.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const sida = await ctx.newPage();
  const konsolfel = [];
  sida.on('pageerror', (e) => konsolfel.push(String(e)));
  sida.on('console', (m) => { if (m.type() === 'error') konsolfel.push(m.text()); });
  await oppna(sida, ['Anna', 'Bo']);
  await bygg(sida, 0, 'Anna', ANNA);
  await bygg(sida, 1, 'Bo', BO);
  const { t: tecknare, tur } = await startaRunda(sida);
  const mal = tur === 'Anna' ? ANNA : BO;
  assert.strictEqual(tecknare.egen, true, 'figuren används');
  assert.strictEqual(tecknare.spelare, tur);
  assert.strictEqual(tecknare.hud, mal.hud);
  assert.strictEqual(tecknare.har, mal.har);
  assert.strictEqual(tecknare.overdelFarg, mal.troja);
  assert.strictEqual(tecknare.kropp, mal.kropp);
  assert.strictEqual(await sida.textContent('#personnamn'), tur, 'figurens ägare står vid duken');

  // Omladdning: valet finns kvar och används igen.
  await oppna(sida, ['Anna', 'Bo']);
  const li = sida.locator('#namnlista li').nth(0);
  await li.getByRole('button', { name: 'Egen figur för Anna' }).click();
  assert.strictEqual(await vald(li, 'Hudton'), String(ANNA.hud));
  assert.strictEqual(await vald(li, 'Hår'), ANNA.har);
  assert.strictEqual(await vald(li, 'Tröja'), ANNA.troja);
  assert.strictEqual(await vald(li, 'Kroppsform'), ANNA.kropp);
  const igen = await startaRunda(sida);
  assert.strictEqual(igen.t.egen, true);
  assert.strictEqual(igen.t.hud, (igen.tur === 'Anna' ? ANNA : BO).hud);
  assert.deepStrictEqual(konsolfel, []);
  await ctx.close();
});

test('K7: spelare utan egen figur tecknas av en av de sex personerna', async (t) => {
  if (skal) return t.skip(skal);
  const ctx = await webblasare.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const sida = await ctx.newPage();
  const konsolfel = [];
  sida.on('pageerror', (e) => konsolfel.push(String(e)));
  await oppna(sida, ['Anna', 'Bo']);
  await bygg(sida, 0, 'Anna', ANNA);
  const { t: tecknare, tur } = await startaRunda(sida);
  const personer = await sida.evaluate(() => TeckenPersoner.NAMN);
  if (tur === 'Anna') {
    assert.strictEqual(tecknare.egen, true);
    assert.strictEqual(tecknare.hud, ANNA.hud);
  } else {
    assert.strictEqual(tecknare.egen, false);
    assert.ok(personer.includes(tecknare.id), tecknare.id);
  }
  assert.deepStrictEqual(konsolfel, []);
  await ctx.close();
});

test('K7: figuren kan tas bort och kontrollerna har etiketter', async (t) => {
  if (skal) return t.skip(skal);
  const ctx = await webblasare.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const sida = await ctx.newPage();
  await oppna(sida, ['Anna', 'Bo']);
  await bygg(sida, 0, 'Anna', ANNA);
  const li = sida.locator('#namnlista li').nth(0);
  for (const e of ['Hudton', 'Hår', 'Tröja', 'Kroppsform']) assert.strictEqual(await grupp(li, e).count(), 1, e);
  await li.getByRole('button', { name: 'Ta bort figuren' }).click();
  assert.strictEqual(await sida.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('passa-tecknet-egentecknare') || '{}')).length), 0);
  await ctx.close();
});
