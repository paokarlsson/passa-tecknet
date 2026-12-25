'use strict';
// H4: sorterna Spegeln och Snabbare och snabbare är inkopplade i spelet (app/index.html).
// Playwright-delen följer test/m6-axe.test.js och hoppar över med ett tydligt skäl där
// webbläsaren saknas (CI). Ritslingan lägger det som skickas till renderaren i window.__visning.

const { test, before, after } = require('node:test');
const assert = require('node:assert');
const { valjSort, valdSort } = require('./hjalp/sort.js');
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
  if (!pw) { skal = 'Playwright saknas, H4-spelet testas lokalt'; return; }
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

async function nySida() {
  const ctx = await webblasare.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  // Bomben är av, annars kan den smälla och byta tur innan tecknet har spelats klart.
  await ctx.addInitScript(() => localStorage.setItem('passa-tecknet-tidsgrans', 'av'));
  const sida = await ctx.newPage();
  sida.konsolfel = [];
  sida.on('pageerror', (e) => sida.konsolfel.push(String(e)));
  return sida;
}

// Figuren ritas i mjukvara i CI, ibland bara några bildrutor i sekunden. Appen räknar högst 0,1 s per
// bildruta, så ett tecken kan då ta många gånger längre tid än normalt. Vänta därför på tillståndet, med god marginal.
const UPPSPELNING_MS = 90000;

/** Väljer sorten och startar spelet. Returnerar sidan när spelvyn ritar. */
async function startaMed(sort) {
  const sida = await nySida();
  await sida.goto(bas + '/app/index.html');
  await sida.click('#lage-spel');
  await sida.waitForSelector('#starta');
  await sida.waitForTimeout(300);
  if (sort !== null) await valjSort(sida, sort);
  await sida.click('#starta');
  if (await sida.isVisible('#redo').catch(() => false)) await sida.click('#redo');
  await sida.waitForSelector('#spelvy:not([hidden])', { timeout: 5000 });
  await sida.waitForFunction(() => !!window.__visning, null, { timeout: UPPSPELNING_MS });
  return sida;
}

const lasVisning = (sida) => sida.evaluate(() => Object.assign({}, window.__visning,
  { niva: window.__spel.fraga.svarighet, sortText: document.getElementById('poang-sort').textContent,
    sortDold: document.getElementById('poang-sort').hidden }));

test('H4: sortvalet har ett tillgängligt namn och går att byta med tangentbordet', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await nySida();
  await sida.goto(bas + '/app/index.html');
  await sida.click('#lage-spel');
  await sida.waitForSelector('#starta');
  assert.strictEqual(await valdSort(sida), 'vanlig');
  assert.strictEqual(await sida.getByRole('group', { name: 'Vad vill ni spela?' }).count(), 1);
  await sida.getByRole('checkbox', { name: 'Vanlig', exact: true }).focus();
  await sida.keyboard.press('Space');
  assert.strictEqual(await valdSort(sida), 'vanlig', 'minst en sort är alltid vald');
  await sida.keyboard.press('Tab');
  await sida.keyboard.press('Space');
  assert.strictEqual(await valdSort(sida), 'vanlig,spegeln');
  assert.match(await sida.textContent('#sort-text'), /^2 sorter valda/);
  await sida.keyboard.press('Shift+Tab');
  await sida.keyboard.press('Space');
  assert.strictEqual(await valdSort(sida), 'spegeln');
  assert.match(await sida.textContent('#sort-text'), /vänsterhänt eller från sidan/);
  assert.deepStrictEqual(sida.konsolfel, []);
  await sida.context().close();
});

test('H4: med Vanlig ritas tecknet som i dag (ingen spegel, nivåns vinkel och fart)', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await startaMed(null);
  await sida.waitForTimeout(300);
  const v = await lasVisning(sida);
  assert.strictEqual(v.sort, 'vanlig');
  assert.strictEqual(v.spegel, v.vansterhant, 'bara den vänsterhänta tecknaren är spegelvänd');
  assert.strictEqual(v.vy, v.niva.vinkel);
  assert.strictEqual(v.fart, v.niva.fart);
  assert.strictEqual(v.sortDold, true, 'Vanlig visar ingen sortrad');
  assert.deepStrictEqual(sida.konsolfel, []);
  await sida.context().close();
});

test('H4: Spegeln ritar spelvyn spegelvänd eller från sidan (vinkel 50) och visar sortens namn', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await startaMed('spegeln');
  await sida.waitForTimeout(300);
  const a = await lasVisning(sida);
  assert.strictEqual(a.sort, 'spegeln');
  assert.ok(a.spegel === true || a.sortVinkel === 50, `varken spegel eller vinkel 50: ${JSON.stringify(a)}`);
  assert.strictEqual(a.vy, a.niva.vinkel + a.sortVinkel);
  assert.strictEqual(a.fart, a.niva.fart);
  assert.strictEqual(a.sortDold, false);
  assert.match(a.sortText, /Spegeln/);
  // Vyn lottas en gång per runda: den står still inom rundan.
  await sida.waitForTimeout(500);
  const b = await lasVisning(sida);
  assert.strictEqual(b.spegel, a.spegel);
  assert.strictEqual(b.vy, a.vy);
  assert.deepStrictEqual(sida.konsolfel, []);
  await sida.context().close();
});

test('H4: Snabbare och snabbare ökar farten över tid, och Se igen ger fortfarande halv fart', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await startaMed('snabbare');
  const a = await lasVisning(sida);
  // Vänta tills farten har ökat tydligt, så att omstarten vid Se igen syns.
  await sida.waitForFunction((fart) => window.__visning.sortFart > fart * 1.4, a.sortFart, { timeout: UPPSPELNING_MS });
  const b = await lasVisning(sida);
  assert.strictEqual(a.sort, 'snabbare');
  assert.ok(a.sortFart < 1, `farten börjar under normal fart (${a.sortFart})`);
  assert.ok(b.sortFart > a.sortFart, `farten ökar: ${a.sortFart} -> ${b.sortFart}`);
  assert.ok(b.fart > a.fart);
  assert.ok(Math.abs(b.fart - b.niva.fart * b.sortFart) < 1e-9, 'sortens fart multipliceras med nivåns');
  assert.strictEqual(b.spegel, b.vansterhant);
  assert.strictEqual(b.vy, b.niva.vinkel);
  assert.match(b.sortText, /Snabbare och snabbare/);
  // Se igen: halv nivåfart gånger sortens fart (som börjar om).
  await sida.click('#seIgen');
  // Nästa bildruta efter trycket visar den nya farten.
  await sida.waitForFunction((fart) => window.__visning.sortFart < fart, b.sortFart, { timeout: UPPSPELNING_MS });
  const c = await lasVisning(sida);
  assert.ok(c.sortFart < b.sortFart, 'sortens fart börjar om vid Se igen');
  assert.ok(Math.abs(c.fart - 0.5 * c.niva.fart * c.sortFart) < 1e-9, `Se igen ger halv fart: ${JSON.stringify(c)}`);
  assert.deepStrictEqual(sida.konsolfel, []);
  await sida.context().close();
});

test('K-0059: i Snabbare och snabbare spelas tecknet om tills sortFart når 1, sedan upprepas det i normal fart', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await startaMed('snabbare');
  await sida.waitForFunction(() => window.__visning && window.__visning.sortFart === 1, null, { timeout: UPPSPELNING_MS });
  const a = await lasVisning(sida);
  assert.strictEqual(a.sortFart, 1);
  assert.ok(a.varv >= 1, `tecknet har spelats om (${a.varv} varv)`);
  // Ett helt varv i normal fart, sedan en kort vila och nya varv i normal fart.
  await sida.waitForFunction(() => window.__visning.t >= window.__visning.slut, null, { timeout: UPPSPELNING_MS });
  const b = await lasVisning(sida);
  await sida.waitForFunction(() => window.__visning.t < window.__visning.slut, null, { timeout: UPPSPELNING_MS });
  const c = await lasVisning(sida);
  assert.strictEqual(c.sortFart, 1, 'farten börjar inte om');
  assert.strictEqual(c.varv, b.varv);
  assert.deepStrictEqual(sida.konsolfel, []);
  await sida.context().close();
});

test('Med Vanlig och Spegeln upprepas tecknet tills man svarar', async (t) => {
  if (skal) return t.skip(skal);
  for (const sort of [null, 'spegeln']) {
    const sida = await startaMed(sort);
    await sida.waitForFunction(() => window.__visning.t >= window.__visning.slut, null, { timeout: UPPSPELNING_MS });
    // Två varv till: tecknet börjar om och når slutet igen.
    for (let i = 0; i < 2; i++) {
      await sida.waitForFunction(() => window.__visning.t < window.__visning.slut, null, { timeout: UPPSPELNING_MS });
      await sida.waitForFunction(() => window.__visning.t >= window.__visning.slut, null, { timeout: UPPSPELNING_MS });
    }
    assert.strictEqual(await sida.evaluate(() => window.__spel.fraga.svarat), null);
    assert.deepStrictEqual(sida.konsolfel, []);
    await sida.context().close();
  }
});
