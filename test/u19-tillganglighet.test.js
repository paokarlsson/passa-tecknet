'use strict';
// U19, U21, U23, U24: rätt och fel utan färg, fokus på svaren, stor text och axe med wcag21a.
// Playwright-delen följer test/h2-spel.test.js och hoppar över där webbläsaren saknas.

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

const { valjSort } = require('./hjalp/sort.js');
const { harSettAlla } = require('./hjalp/plugg.js');
const TAGGAR = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

async function tillFragan({ bredd = 390, hojd = 844, sort = 'vanlig', wl = webblasare } = {}) {
  const ctx = await wl.newContext({ viewport: { width: bredd, height: hojd }, serviceWorkers: 'block' });
  const sida = await ctx.newPage();
  sida.konsolfel = [];
  sida.on('pageerror', (e) => sida.konsolfel.push(String(e)));
  await sida.goto(bas + '/app/index.html');
  await sida.click('#lage-spel');
  await sida.waitForSelector('#starta');
  await sida.waitForTimeout(300);
  await valjSort(sida, sort);
  await sida.click('#starta');
  await sida.focus('#redo');
  await sida.keyboard.press('Enter');
  await sida.waitForSelector('#spelvy:not([hidden])');
  return sida;
}
const slut = async (sida) => { assert.deepStrictEqual(sida.konsolfel, []); await sida.context().close(); };

test('U21: ett tryck på Tab når första svaret, och frågan besvaras inte av sig själv', async (t) => {
  if (skal) return t.skip(skal);
  for (const sort of ['vanlig', 'udda', 'pussla']) {
    const sida = await tillFragan({ sort });
    assert.strictEqual(await sida.evaluate(() => document.activeElement.id), 'svar', sort);
    await sida.keyboard.press('Enter');
    assert.ok(await sida.isHidden('#nasta'), 'Enter på gruppen svarar inte');
    await sida.keyboard.press('Tab');
    assert.ok(await sida.evaluate(() => document.activeElement === document.querySelector('#svar button')), sort);
    await slut(sida);
  }
});

test('U24: spelvyn före svaret klarar axe med wcag21a, även på 320x568', async (t) => {
  if (skal) return t.skip(skal);
  for (const [bredd, hojd] of [[390, 844], [320, 568]]) {
    for (const sort of ['vanlig', 'udda', 'pussla']) {
      const sida = await tillFragan({ bredd, hojd, sort });
      await sida.waitForTimeout(300);
      await sida.addScriptTag({ path: require.resolve('axe-core') });
      const fel = await sida.evaluate(async (v) => (await window.axe.run(document, { runOnly: { type: 'tag', values: v } })).violations.map((x) => x.id), TAGGAR);
      assert.deepStrictEqual(fel, [], `${sort} ${bredd}`);
      await slut(sida);
    }
  }
});

test('U24: Se igen har ett namn som börjar med den synliga texten', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await tillFragan();
  assert.strictEqual(await sida.textContent('#seIgen'), 'Se igen · halv fart');
  assert.strictEqual(await sida.getByRole('button', { name: 'Se igen · halv fart', exact: true }).count(), 1);
  await slut(sida);
});

test('U23: med 150 och 200 % text ryms spelvyn på bredden', async (t) => {
  if (skal) return t.skip(skal);
  for (const px of [24, 32]) {
    const stor = await hamtaPlaywright().chromium.launch({ args: [`--blink-settings=defaultFontSize=${px}`] });
    try {
      for (const bredd of [390, 320]) {
        const sida = await tillFragan({ bredd, wl: stor });
        const mat = () => sida.evaluate(() => ({
          rot: getComputedStyle(document.documentElement).fontSize,
          bredd: document.documentElement.scrollWidth,
          utanfor: [...document.querySelectorAll('#spelvy button, #spelvy .livtext, #spelvy .pill')].filter((e) => e.offsetParent && e.getBoundingClientRect().right > innerWidth).map((e) => e.id || e.className),
          hog: document.getElementById('seIgen').getBoundingClientRect().height,
        }));
        const fore = await mat();
        assert.strictEqual(fore.rot, `${px}px`);
        assert.ok(fore.bredd <= bredd, `${px} px, ${bredd}: sidan är ${fore.bredd} px bred`);
        assert.deepStrictEqual(fore.utanfor, [], `${px} px, ${bredd}`);
        assert.ok(fore.hog < 200, `Se igen är ${fore.hog} px hög`);
        await sida.click('#svar .svarsknapp');
        const efter = await mat();
        assert.ok(efter.bredd <= bredd, `${px} px, ${bredd}: facit är ${efter.bredd} px brett`);
        assert.deepStrictEqual(efter.utanfor, [], `${px} px, ${bredd}, facit`);
        await slut(sida);
      }
    } finally { await stor.close(); }
  }
});

test('U19: rätt och fel på ordkorten har ikon och olika ram', async (t) => {
  if (skal) return t.skip(skal);
  const ctx = await webblasare.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await harSettAlla(ctx);
  const sida = await ctx.newPage();
  await sida.goto(bas + '/app/plugg.html');
  await sida.click('#borja:not([disabled])');
  let klart = false;
  for (let i = 0; i < 25 && !klart; i++) {
    await sida.waitForSelector('#kortvy:not([hidden])');
    const ordkort = await sida.locator('#alternativ button[data-tecken]').count() > 0 && await sida.isHidden('#plugg-rutnat');
    await sida.locator('#alternativ button').first().click();
    if (await sida.isVisible('#valj')) await sida.click('#valj');
    if (ordkort && await sida.locator('#alternativ button.fel').count()) { klart = true; break; }
    await sida.click('#nastakort');
    if (await sida.isVisible('#pausruta')) await sida.click('#fortsatt');
  }
  assert.ok(klart, 'något ordkort blev fel');
  const m = await sida.evaluate(() => ['ratt', 'fel'].map((k) => {
    const b = document.querySelector(`#alternativ button.${k}`);
    return { ikon: !!b.querySelector('svg.ikon'), ram: getComputedStyle(b).borderTopStyle, namn: b.getAttribute('aria-label') };
  }));
  assert.deepStrictEqual(m.map((x) => [x.ikon, x.ram]), [[true, 'double'], [true, 'dashed']]);
  assert.match(m[0].namn, /\(rätt svar\)$/);
  await ctx.close();
});
