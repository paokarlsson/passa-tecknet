'use strict';
// F2: granskningsläget som sida (app/granska.html). Statiska kontroller körs alltid.
// I Playwright (som test/m6-axe.test.js) godkänns, underkänns och bedöms munnen på riktigt,
// svaren exporteras som JSON-fil och sidan körs genom axe. Utan Playwright hoppar de testen över.

const { test, before, after } = require('node:test');
const assert = require('node:assert');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { execSync } = require('node:child_process');
const { createRequire } = require('node:module');

const ROT = path.join(__dirname, '..');
const HTML = fs.readFileSync(path.join(ROT, 'app', 'granska.html'), 'utf8');
const TAGGAR = ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'];

test('F2-sida: granska.html laddar motorn, tecknen och granska.js', () => {
  assert.match(HTML, /<script src="\.\.\/motor\/engine\.js"><\/script>/);
  assert.match(HTML, /<script src="\.\.\/motor\/signs\.js"><\/script>/, 'signs.js laddar data/tecken.json');
  assert.match(HTML, /<script src="granska\.js"><\/script>/);
  assert.match(HTML, /import \{ TeckenScen \} from '\.\.\/motor\/render3d\.js'/);
  assert.match(HTML, /TeckenLaddning/);
  assert.match(HTML, /<html lang="sv">/);
});

test('F2-sida: helfigur, munnen i närbild och alla kontroller har etiketter', () => {
  assert.match(HTML, /id="helfigur"[^>]*role="img"[^>]*aria-label=/);
  assert.match(HTML, /id="munbild"[^>]*role="img"[^>]*aria-label=/);
  assert.match(HTML, /helfigur: true/);
  assert.match(HTML, /sikte: \[0, 0\.37, 0\.05\], zoom: 3\.4/, 'munnen ritas i närbild som i motor/qa.html');
  for (const id of ['namn', 'tecknval', 'kommentar', 'munkommentar']) {
    assert.match(HTML, new RegExp('<label[^>]*for="' + id + '"'), 'etikett saknas för #' + id);
  }
  for (const id of ['godkann', 'underkann', 'bedommun', 'exportera', 'dela', 'forra', 'nasta']) {
    assert.match(HTML, new RegExp('<button type="button" id="' + id + '">[^<]+</button>'), 'knapp saknas: #' + id);
  }
  assert.match(HTML, /localStorage\.setItem/);
  assert.match(HTML, /navigator/);
  assert.match(HTML, /nav\.share/);
  assert.match(HTML, /a\.download = /);
  assert.match(HTML, /G\.exportera\(/);
});

test('F2-sida: index.html länkar inte till granska-sidan, sw.js precachar den', () => {
  assert.doesNotMatch(fs.readFileSync(path.join(ROT, 'app', 'index.html'), 'utf8'), /granska\.html/);
  const { FILER } = require('../app/sw.js');
  assert.ok(FILER.includes('./granska.html') && FILER.includes('./granska.js'));
});

test('F2-sida: tecknen visas med utkastmärket och lexikonlänken som i spelvyn', () => {
  assert.match(HTML, /<script src="spel\.js"><\/script>/);
  assert.match(HTML, /S\.arUtkast\(g, id\)/);
  assert.match(HTML, /S\.lexikonLank\(recept\[id\]\.lex\)/);
  assert.match(HTML, /id="utkast-rad"[^>]*><span class="utkastmarke">Utkast<\/span> <a id="lexlank"/);
});

// --- Playwright ---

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
  '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json',
};

let server; let webblasare; let bas; let skal = null;

before(async () => {
  const pw = hamtaPlaywright();
  if (!pw) { skal = 'Playwright saknas, sidtestet körs lokalt'; return; }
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

async function oppna() {
  const ctx = await webblasare.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', acceptDownloads: true });
  const sida = await ctx.newPage();
  sida.konsolfel = [];
  sida.on('pageerror', (e) => sida.konsolfel.push(String(e)));
  await sida.goto(bas + '/app/granska.html');
  await sida.waitForSelector('body[data-klar="ja"]', { timeout: 10000 });
  return sida;
}

const status = (sida) => sida.textContent('#tecknstatus');
const lagrad = (sida) => sida.evaluate(() => JSON.parse(localStorage.getItem('passa-tecknet-granskning') || 'null'));

test('F2-sida: godkänn, underkänn med kommentar, munbedömning och export', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await oppna();
  const ids = await sida.$$eval('#tecknval option', (o) => o.map((x) => x.value));
  assert.ok(ids.length > 1, 'tecknen laddas in i väljaren');
  const [forsta, andra] = ids;

  // Utan namn sparas inget.
  await sida.click('#godkann');
  assert.match(await sida.textContent('#meddelande'), /namn/);
  assert.strictEqual(await lagrad(sida), null);

  // Godkänn med tangentbordet: namn, Tab till knappen och Enter.
  await sida.fill('#namn', 'Testgranskare');
  await sida.focus('#godkann');
  await sida.keyboard.press('Enter');
  assert.match(await status(sida), /godkänt \(Testgranskare/);
  assert.strictEqual((await lagrad(sida)).tecken[forsta].status, 'godkant');

  // Nästa tecken: underkänn kräver kommentar.
  await sida.click('#nasta');
  assert.strictEqual(await sida.inputValue('#tecknval'), andra);
  await sida.click('#underkann');
  assert.match(await sida.textContent('#meddelande'), /kommentar/);
  assert.notStrictEqual((await lagrad(sida)).tecken[andra].status, 'underkant');
  await sida.fill('#kommentar', 'Handformen ska vara knuten');
  await sida.click('#underkann');
  let g = await lagrad(sida);
  assert.strictEqual(g.tecken[andra].status, 'underkant');
  assert.strictEqual(g.tecken[andra].kommentar, 'Handformen ska vara knuten');
  // Det underkända tecknet visas för omgranskning och leder tillbaka till tecknet.
  assert.match(await sida.textContent('#omgranskning'), /Handformen ska vara knuten/);
  await sida.click('#forra');
  await sida.click('#omgranskning button');
  assert.strictEqual(await sida.inputValue('#tecknval'), andra);

  // Munbedömning: nej kräver kommentar.
  await sida.check('#mun-fel');
  await sida.click('#bedommun');
  assert.ok(!(await lagrad(sida)).tecken[andra].mun, 'munnen sparas inte utan kommentar');
  await sida.fill('#munkommentar', 'Munnen ska vara rund');
  await sida.click('#bedommun');
  g = await lagrad(sida);
  assert.deepStrictEqual({ ok: g.tecken[andra].mun.ok, kommentar: g.tecken[andra].mun.kommentar, av: g.tecken[andra].mun.av },
    { ok: false, kommentar: 'Munnen ska vara rund', av: 'Testgranskare' });

  // Svaren finns kvar efter omladdning.
  await sida.reload();
  await sida.waitForSelector('body[data-klar="ja"]', { timeout: 10000 });
  assert.strictEqual(await sida.inputValue('#namn'), 'Testgranskare');
  assert.match(await sida.textContent('#omgranskning'), /Handformen/);

  // Export som nedladdad JSON-fil med bara den här granskarens tecken.
  const [nedladdning] = await Promise.all([sida.waitForEvent('download'), sida.click('#exportera')]);
  assert.match(nedladdning.suggestedFilename(), /^granskning-Testgranskare\.json$/);
  const fil = await nedladdning.path();
  const ut = JSON.parse(fs.readFileSync(fil, 'utf8'));
  assert.deepStrictEqual(Object.keys(ut.tecken).sort(), [forsta, andra].sort());
  assert.strictEqual(ut.tecken[forsta].status, 'godkant');
  assert.strictEqual(ut.tecken[andra].mun.ok, false);

  // Dela använder navigator.share när den finns.
  await sida.evaluate(() => {
    window.__delat = null;
    Object.defineProperty(navigator, 'canShare', { configurable: true, value: () => false });
    Object.defineProperty(navigator, 'share', { configurable: true, value: async (d) => { window.__delat = d; } });
  });
  await sida.click('#dela');
  await sida.waitForFunction(() => window.__delat !== null);
  const delat = await sida.evaluate(() => window.__delat);
  assert.strictEqual(JSON.parse(delat.text).tecken[andra].status, 'underkant');

  assert.deepStrictEqual(sida.konsolfel, []);
  await sida.context().close();
});

test('F2-sida: granska.html klarar axe', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await oppna();
  await sida.fill('#namn', 'Axe');
  await sida.fill('#kommentar', 'Fel rörelse');
  await sida.click('#underkann');
  await sida.waitForTimeout(300);
  await sida.addScriptTag({ path: require.resolve('axe-core') });
  const res = await sida.evaluate((taggar) => window.axe.run(document, { runOnly: { type: 'tag', values: taggar } }), TAGGAR);
  const rapport = res.violations.map((v) => `${v.id} (${v.impact}): ${v.help}\n    mål: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`).join('\n');
  assert.deepStrictEqual(res.violations.map((v) => v.id), [], `axe-fel på granska.html:\n${rapport}`);
  assert.deepStrictEqual(sida.konsolfel, []);
  await sida.context().close();
});
