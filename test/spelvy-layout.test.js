'use strict';
// Spelvyn ryms utan scroll på vanliga och små mobiler, före och efter svaret, och de svar som
// varken är valda eller rätt tonas ner. Klassrum förklarar varför det är tomt.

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
  if (!pw) { skal = 'Playwright saknas, spelvyn testas lokalt'; return; }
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

const { svaraFel } = require('./hjalp/match.js');
const ORD = [...new Set(Object.values(require('../data/tecken.json')).map((r) => r.ord).filter(Boolean))];

// Utan typsnitt: så ser sidan ut innan Nunito har laddats, och reservtypsnittet är bredare.
// DejaVu Sans är GitHubs reservtypsnitt och bland de bredaste, så det används även lokalt om det finns.
for (const typsnitt of [true, false]) for (const [bredd, hojd] of [[320, 568], [360, 640], [375, 667], [390, 844]]) {
  test(`spelvyn ryms utan scroll på ${bredd}x${hojd} ${typsnitt ? 'med' : 'utan'} typsnittet, före och efter svaret`, async (t) => {
    if (skal) return t.skip(skal);
    const ctx = await webblasare.newContext({ viewport: { width: bredd, height: hojd }, serviceWorkers: 'block' });
    const sida = await ctx.newPage();
    if (!typsnitt) {
      await sida.route('**/*.woff2', (r) => r.abort());
      await sida.route('**/design.css', async (r) => {
        const svar = await r.fetch();
        await r.fulfill({ response: svar, body: `${await svar.text()}\n:root{--typsnitt:'DejaVu Sans',system-ui,sans-serif!important}` });
      });
    }
    await sida.goto(bas + '/app/index.html');
    if (typsnitt) await sida.evaluate(() => Promise.all([...document.fonts].map((f) => f.load())));
    await sida.click('#lage-spel');
    await sida.locator('#namnlista li input').first().fill('Alexandra-Marie');
    await sida.click('#starta');
    await sida.click('#redo');
    await sida.waitForSelector('#svar .svarsknapp');
    const kant = (val) => sida.$eval(val, (e) => e.getBoundingClientRect().bottom);
    assert.ok(await kant('#svar .svarsknapp:last-child') <= hojd, 'svaren ligger utanför skärmen');
    assert.ok(await sida.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'vågrät scroll');

    // S1: fel svar med bomb. Sedan slås bomben av i pausrutan, och då kommer Nästa.
    await svaraFel(sida);
    assert.ok(await sida.isVisible('#tillsammans'));
    assert.ok(await kant('#spelvy') <= hojd, 'facit med bomb ligger utanför skärmen');
    await sida.click('#paus');
    await sida.check('#paus-tidsgrans-av');
    await sida.click('#paus-fortsatt');
    await sida.waitForSelector('#nasta:not([hidden])');
    assert.ok(await kant('#nasta') <= hojd, 'Nästa ligger utanför skärmen');
    const farger = await sida.$$eval('#svar .svarsknapp:not(.ratt):not(.fel)', async (knappar) => {
      await Promise.all(knappar.flatMap((k) => k.getAnimations().map((a) => a.finished)));
      return knappar.map((k) => getComputedStyle(k).backgroundColor);
    });
    assert.ok(farger.length >= 2);
    assert.deepStrictEqual([...new Set(farger)], ['rgb(244, 243, 239)'], 'övriga svar ska vara neutrala');
    if (!typsnitt) { await ctx.close(); return; } // ordbrytningen provas med appens typsnitt
    // Frågan är slumpad, så varje ord i datat provas i knappen med rätt svar (den har också en ikon).
    const brutna = await sida.evaluate((ord) => {
      const knapp = document.querySelector('#svar .svarsknapp.ratt');
      const text = [...knapp.childNodes].find((n) => n.nodeType === Node.TEXT_NODE);
      return ord.filter((o) => {
        text.data = o;
        knapp.classList.toggle('langt', o.split(/\s+/).some((x) => x.length > 7));
        return knapp.offsetHeight > 60;
      });
    }, ORD);
    assert.deepStrictEqual(brutna, [], 'ord som bryts på två rader');
    await ctx.close();
  });
}

test('Klassrum utan granskade tecken förklarar läget i stället för att be om ett annat ämne', async (t) => {
  if (skal) return t.skip(skal);
  const ctx = await webblasare.newContext({ serviceWorkers: 'block' });
  const sida = await ctx.newPage();
  await sida.route('**/data/granskning.json', (r) => r.fulfill({ json: { tecken: {} } }));
  await sida.goto(bas + '/app/klassrum.html');
  await sida.waitForSelector('body[data-klar="ja"]');
  assert.ok(await sida.isVisible('#inga-granskade'));
  for (const val of ['#tomt', '#kategoriform', '#bladdra']) assert.ok(!(await sida.isVisible(val)), val);
  await ctx.close();
});
