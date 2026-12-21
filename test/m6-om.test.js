'use strict';
// M6: Om-sidan (app/om.html) med tillgänglighetsredogörelse. Strukturen kontrolleras alltid,
// axe körs i Playwright som i m6-axe.test.js och hoppar över när chromium saknas.
// Sajtbygget (verktyg/bygg-sajt.mjs) ska ta med om.html till sajtens rot.

const { test, before, after } = require('node:test');
const assert = require('node:assert');
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execSync } = require('node:child_process');
const { createRequire } = require('node:module');

const ROT = path.join(__dirname, '..');
const OM = path.join(ROT, 'app', 'om.html');
const TAGGAR = ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'];
const las = () => fs.readFileSync(OM, 'utf8');

function hamtaPlaywright() {
  try { return require('playwright'); } catch { /* prova global */ }
  try {
    const glob = execSync('npm root -g', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    return createRequire(path.join(glob, 'noop.js'))('playwright');
  } catch { return null; }
}

const TYPER = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
};

let server; let webblasare; let bas; let skal = null;

before(async () => {
  const pw = hamtaPlaywright();
  if (!pw) { skal = 'Playwright saknas, axe körs lokalt'; return; }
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

test('M6: om.html har lang="sv", en h1 och en rubrik för tillgänglighetsredogörelsen', () => {
  const html = las();
  assert.match(html, /<html lang="sv">/);
  assert.strictEqual((html.match(/<h1[\s>]/g) || []).length, 1, 'sidan ska ha exakt en h1');
  assert.match(html, /<h2[^>]*>Tillgänglighetsredogörelse<\/h2>/);
  assert.match(html, /<link rel="stylesheet" href="design\.css">/, 'samma design som plugg.html');
});

test('M6: redogörelsen tar upp uppfyllt, kända brister med skärmläsare och kontakt', () => {
  const html = las();
  assert.match(html, /<h3>Vad som är uppfyllt<\/h3>/);
  assert.match(html, /<h3>Kända brister<\/h3>/);
  assert.match(html, /skärmläsare/i);
  assert.match(html, /<h3>Kontakta oss<\/h3>/);
});

test('M6: om.html har en tack-avdelning för granskare (O5)', () => {
  const html = las();
  assert.match(html, /<h2 id="tack-rubrik">Tack till granskarna<\/h2>/);
  assert.match(html, /id="tack-tom"/);
  assert.match(html, /id="tack-lista"/);
});

test('M6: om.html länkar tillbaka till spelet, och plugg länkar inte till om.html än', () => {
  assert.match(las(), /<a[^>]*href="\.\/"[^>]*>Tillbaka till spelet<\/a>/);
  // G9 (K-0033) lade till länken från startvyn i index.html; den kontrolleras i test/g9-dagens.test.js.
  assert.match(fs.readFileSync(path.join(ROT, 'app', 'index.html'), 'utf8'), /href="\.\/om\.html"/);
  for (const f of ['plugg.html']) {
    assert.doesNotMatch(fs.readFileSync(path.join(ROT, 'app', f), 'utf8'), /om\.html/, `${f} länkar till om.html`);
  }
});

test('M6: sajtbygget tar med om.html i sajtens rot', () => {
  const ut = fs.mkdtempSync(path.join(os.tmpdir(), 'passa-om-'));
  try {
    execSync(`node "${path.join(ROT, 'verktyg/bygg-sajt.mjs')}" "${ut}"`, { cwd: ROT, stdio: 'pipe' });
    const fil = path.join(ut, 'om.html');
    assert.ok(fs.existsSync(fil), 'om.html saknas i sajtbygget');
    assert.match(fs.readFileSync(fil, 'utf8'), /Tillgänglighetsredogörelse/);
  } finally {
    fs.rmSync(ut, { recursive: true, force: true });
  }
});

test('M6: om.html klarar axe', async (t) => {
  if (skal) return t.skip(skal);
  const ctx = await webblasare.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const sida = await ctx.newPage();
  const sidfel = [];
  sida.on('pageerror', (e) => sidfel.push(String(e)));
  await sida.goto(bas + '/app/om.html');
  await sida.waitForSelector('h1');
  await sida.addScriptTag({ path: require.resolve('axe-core') });
  const res = await sida.evaluate((taggar) => window.axe.run(document, { runOnly: { type: 'tag', values: taggar } }), TAGGAR);
  const rapport = res.violations.map((v) => `${v.id} (${v.impact}): ${v.help}\n    mål: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`).join('\n');
  assert.deepStrictEqual(res.violations.map((v) => v.id), [], `axe-fel på om.html:\n${rapport}`);
  assert.deepStrictEqual(sidfel, [], 'sidfel på om.html');
  await ctx.close();
});
