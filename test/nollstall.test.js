'use strict';
// Nollställ i Pluggkorts inställningar: övningen börjar om, och val, namn och egna texter blir kvar.
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { execSync } = require('node:child_process');
const { createRequire } = require('node:module');
const N = require('../app/nollstall.js');

const ROT = path.join(__dirname, '..');

function lagring(start = {}) {
  const m = new Map(Object.entries(start));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), alla: () => Object.fromEntries(m) };
}

/** Allt som appen sparar. Ett nytt sparat värde måste läggas in här, och då väljer man om det ska nollställas. */
const KVAR = ['passa-tecknet-feedback', 'passa-tecknet-granskning', 'passa-tecknet-granskare', 'passa-tecknet-dolj-utkast', 'passa-tecknet-match',
  'passa-tecknet-sorter', 'passa-tecknet:installningar', 'passa-tecknet:ljud', 'passa-tecknet-antal-fragor', 'passa-tecknet-tidsgrans',
  'passa-tecknet-kvall', 'passa-tecknet-niva:', 'passa-tecknet-tycktill', 'passa-tecknet:helskarm'];
const GAMLA = ['passa-tecknet:design', 'passa-tecknet-alder:', 'passa-tecknet-egentecknare']; // städas bort av appen

test('övningen nollställs, och ämnen, inställningar, namn, match och egna texter blir kvar', () => {
  const start = Object.fromEntries([...N.TAS_BORT, ...KVAR].map((k) => [k, '"x"']));
  start['pluggkort-v1'] = JSON.stringify({ valda: ['djur'], lador: [{ id: 'hund', lada: 3, nasta: 1 }], smart: true });
  start['passa-tecknet:meningar'] = JSON.stringify({ langd: 'korta', senaste: ['m1'] });
  const l = lagring(start);
  assert.strictEqual(N.nollstall(l), true);
  assert.deepStrictEqual(l.alla(), {
    ...Object.fromEntries(KVAR.map((k) => [k, '"x"'])),
    'pluggkort-v1': JSON.stringify({ valda: ['djur'], lador: [], smart: true }),
    'passa-tecknet:meningar': JSON.stringify({ langd: 'korta', senaste: [] }),
  });
});

test('tom, trasig och spärrad lagring ger inget fel', () => {
  const tom = lagring();
  assert.strictEqual(N.nollstall(tom), true);
  assert.deepStrictEqual(tom.alla(), {});
  const trasig = lagring({ 'pluggkort-v1': '{', 'passa-tecknet:meningar': '[]' });
  assert.strictEqual(N.nollstall(trasig), true);
  assert.deepStrictEqual(trasig.alla(), {});
  assert.strictEqual(N.nollstall(null), false);
});

test('varje nyckel i appen är antingen nollställd eller medvetet kvar', () => {
  const kanda = new Set([...N.TAS_BORT, ...Object.keys(N.TOMS), ...KVAR, ...GAMLA]);
  const APP = path.join(ROT, 'app');
  for (const f of fs.readdirSync(APP).filter((x) => /\.(html|js)$/.test(x) && x !== 'sw.js')) {
    for (const [, n] of fs.readFileSync(path.join(APP, f), 'utf8').matchAll(/'((?:passa-tecknet[-:]|pluggkort-)[\w:-]+)'/g)) {
      assert.ok(kanda.has(n), `${f}: ${n} saknas i nollstall.js eller i listan KVAR`);
    }
  }
});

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
  '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.csv': 'text/csv; charset=utf-8',
};

let server; let webblasare; let bas; let skal = null;

before(async () => {
  const pw = hamtaPlaywright();
  if (!pw) { skal = 'Playwright saknas, webbläsartesterna körs lokalt'; return; }
  try {
    webblasare = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  } catch (e) { skal = 'chromium startar inte: ' + String(e.message).split('\n')[0]; return; }
  server = http.createServer((req, res) => {
    const fil = path.normalize(path.join(ROT, decodeURIComponent(new URL(req.url, 'http://x').pathname)));
    if (!fil.startsWith(ROT)) { res.writeHead(403); res.end(); return; }
    fs.readFile(fil, (fel, data) => {
      res.writeHead(fel ? 404 : 200, { 'content-type': TYPER[path.extname(fil)] || 'application/octet-stream' });
      res.end(data);
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  bas = `http://127.0.0.1:${server.address().port}/app/`;
});
after(async () => { if (webblasare) await webblasare.close(); if (server) server.close(); });


const { SPARAT } = require('./hjalp/plugg.js');
for (const [width, height] of [[390, 844], [320, 568]]) test(`Nollställ frågar först och räknar sedan om från noll, ${width}x${height}`, async (t) => {
  if (skal) return t.skip(skal);
  const kontext = await webblasare.newContext({ viewport: { width, height }, serviceWorkers: 'block' });
  t.after(() => kontext.close());
  const kan = JSON.parse(SPARAT); kan.lador = kan.lador.slice(0, 12).map((k) => ({ ...k, lada: 3 }));
  await kontext.addInitScript((text) => {
    if (sessionStorage.getItem('lagt')) return;
    sessionStorage.setItem('lagt', '1');
    localStorage.setItem('pluggkort-v1', text);
    localStorage.setItem('passa-tecknet:missade', JSON.stringify(['hej']));
  }, JSON.stringify(kan));
  const sida = await kontext.newPage();
  await sida.goto(bas + 'plugg.html');
  await sida.waitForSelector('#borja:enabled');
  const raknare = () => sida.textContent('#kan-raknare');
  assert.match(await raknare(), /Du kan\s*12/);
  const amnen = await sida.locator('#amneslista input:checked').count();
  assert.ok(amnen > 0);

  // Avbryt och att stänga rutan ändrar inget.
  await sida.click('#visa-installningar');
  await sida.click('#nollstall');
  assert.strictEqual(await sida.evaluate(() => document.activeElement.id), 'nollstall-sakert');
  assert.strictEqual(await sida.isVisible('#nollstall'), false, 'knappen byts mot frågan');
  const m = await sida.evaluate(() => { const d = document.getElementById('installningar'); return d.scrollWidth <= d.clientWidth; });
  assert.ok(m, 'rutan ryms på bredden');
  assert.ok(await sida.evaluate(() => document.getElementById('nollstall-nej').getBoundingClientRect().bottom <= document.getElementById('installningar').getBoundingClientRect().bottom), 'svarsknapparna syns direkt');
  await sida.click('#nollstall-nej');
  await sida.click('#nollstall');
  await sida.click('#installningar .stang-ruta');
  assert.match(await raknare(), /Du kan\s*12/);
  await sida.click('#visa-installningar');
  assert.strictEqual(await sida.isVisible('#nollstall-ja'), false, 'frågan är borta när rutan öppnas igen');

  await sida.click('#nollstall');
  await sida.click('#nollstall-ja');
  assert.match(await sida.textContent('#nollstall-status'), /från noll/);
  assert.match(await raknare(), /Du kan\s*0/);
  await sida.click('#installningar .stang-ruta');
  assert.strictEqual(await sida.evaluate(() => localStorage.getItem('passa-tecknet:missade')), null);
  await sida.reload();
  await sida.waitForSelector('#borja:enabled');
  assert.match(await raknare(), /Du kan\s*0/);
  assert.strictEqual(await sida.locator('#amneslista input:checked').count(), amnen, 'ämnena är kvar');
});
