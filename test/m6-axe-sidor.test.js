'use strict';
// K-0128 (M6): axe-kontroll av app/klassrum.html och app/matning.html efter att sidorna laddat klart.
// Samma mönster som m6-axe.test.js: egen statisk server, axe-core (wcag2a, wcag2aa, wcag21aa, wcag22aa)
// och överhoppning när Playwright eller webbläsaren saknas (som i CI).

const { test, before, after } = require('node:test');
const assert = require('node:assert');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { execSync } = require('node:child_process');
const { createRequire } = require('node:module');

const ROT = path.join(__dirname, '..');
const TAGGAR = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

function hamtaPlaywright() {
  try { return require('playwright'); } catch { /* prova global */ }
  try {
    const glob = execSync('npm root -g', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    return createRequire(path.join(glob, 'noop.js'))('playwright');
  } catch { return null; }
}

function hamtaAxe() {
  try { return require.resolve('axe-core'); } catch { return null; }
}

const TYPER = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.csv': 'text/csv; charset=utf-8',
};

let server; let webblasare; let bas; let skal = null; let axeSokvag = null;

before(async () => {
  const pw = hamtaPlaywright();
  if (!pw) { skal = 'Playwright saknas, axe körs lokalt'; return; }
  axeSokvag = hamtaAxe();
  if (!axeSokvag) { skal = 'axe-core saknas, axe körs lokalt'; return; }
  try {
    webblasare = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  } catch (e) { skal = 'Playwright saknas, axe körs lokalt (chromium startar inte: ' + String(e.message).split('\n')[0] + ')'; return; }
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

async function nySida(bredd = 390, hojd = 844) {
  const ctx = await webblasare.newContext({ viewport: { width: bredd, height: hojd }, serviceWorkers: 'block' });
  const sida = await ctx.newPage();
  sida.konsolfel = [];
  sida.on('pageerror', (e) => sida.konsolfel.push(String(e)));
  return sida;
}

async function korAxe(sida, skarm) {
  await sida.addScriptTag({ path: axeSokvag });
  const res = await sida.evaluate((taggar) => window.axe.run(document, { runOnly: { type: 'tag', values: taggar } }), TAGGAR);
  const rapport = res.violations.map((v) => `${v.id} (${v.impact}): ${v.help}\n    mål: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`).join('\n');
  assert.deepStrictEqual(res.violations.map((v) => v.id), [], `axe-fel på ${skarm}:\n${rapport}`);
  assert.deepStrictEqual(sida.konsolfel, [], `Sidfel på ${skarm}`);
}

test('K-0128: klassrum.html klarar axe efter laddning', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await nySida(1280, 800);
  const omfang = JSON.parse(fs.readFileSync(path.join(ROT, 'data', 'omfang.json'), 'utf8'));
  const granskade = omfang.kategorier[0].tecken.slice(0, 3);
  await sida.route('**/data/granskning.json', (route) => route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify({ version: 1, tecken: Object.fromEntries(granskade.map((id) => [id, { status: 'granskat', av: 'Testgranskare', datum: '2026-01-01', kommentar: '' }])) }),
  }));
  await sida.goto(bas + '/app/klassrum.html');
  await sida.waitForSelector('body[data-klar="ja"]', { timeout: 8000 });
  await sida.waitForTimeout(400);
  assert.ok((await sida.locator('#kategorival input[type=checkbox]').count()) >= 1, 'kategorivalet saknar kryssrutor');
  await korAxe(sida, 'klassrum.html');
  await sida.context().close();
});

test('K-0128: matning.html klarar axe efter laddning', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await nySida();
  await sida.goto(bas + '/app/matning.html');
  await sida.waitForSelector('#start:not([disabled])', { timeout: 8000 });
  await sida.waitForLoadState('networkidle');
  await korAxe(sida, 'matning.html');
  await sida.context().close();
});
