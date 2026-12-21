'use strict';
// P5: klassrumsläget som sida (app/klassrum.html). Statiska kontroller körs alltid i Node.
// I Playwright bläddras med knappar och piltangenter, ordet döljs och visas, ?kat= förväljer
// kategorier och sidan körs genom axe. Utan Playwright hoppar de testen över.

const { test, before, after } = require('node:test');
const assert = require('node:assert');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { execSync } = require('node:child_process');
const { createRequire } = require('node:module');
const K = require('../app/klassrum.js');

const ROT = path.join(__dirname, '..');
const HTML = fs.readFileSync(path.join(ROT, 'app', 'klassrum.html'), 'utf8');
const TAGGAR = ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'];

test('P5-sida: klassrum.html laddar motorn som plugg.html och klassrum.js', () => {
  assert.match(HTML, /<html lang="sv">/);
  assert.strictEqual((HTML.match(/<h1[\s>]/g) || []).length, 1);
  assert.match(HTML, /<link rel="stylesheet" href="design\.css">/);
  assert.match(HTML, /<script src="\.\.\/motor\/engine\.js"><\/script>/);
  assert.match(HTML, /<script src="\.\/klassrum\.js"><\/script>/);
  assert.match(HTML, /import \{ TeckenScen \} from '\.\.\/motor\/render3d\.js'/);
  assert.match(HTML, /Tecken\.kompilera\(/);
});

test('P5-sida: stor duk, kategorival, ord och knapparna Förra, Nästa, Se igen, Långsamt', () => {
  assert.match(HTML, /<canvas id="klassrum-duk"[^>]*aria-label=/);
  assert.match(HTML, /<fieldset id="kategorier">\s*<legend>Ämnen<\/legend>/);
  assert.match(HTML, /box\.type = 'checkbox'/);
  assert.match(HTML, /<p id="ord" hidden><\/p>/);
  for (const [id, text] of [['forra', 'Förra'], ['nasta', 'Nästa'], ['seigen', 'Se igen'], ['langsamt', 'Långsamt']]) {
    assert.match(HTML, new RegExp(`<button type="button" class="sekundar" id="${id}">${text}</button>`), id);
  }
  assert.match(HTML, /<button type="button" class="sekundar" id="visaord" aria-pressed="false">Visa ordet<\/button>/);
});

test('P5-sida: piltangenter och mellanslag styr bläddringen, ?kat= läses och skrivs', () => {
  assert.match(HTML, /'ArrowRight'/);
  assert.match(HTML, /'ArrowLeft'/);
  assert.match(HTML, /e\.key === ' '/);
  assert.match(HTML, /K\.paramTillKat\(location\.search\)/);
  assert.match(HTML, /history\.replaceState\([^)]*K\.delaLank\(/);
});

test('P5-sida: sw.js precachar sidan och modulen, om.html länkar, index.html är orörd', () => {
  delete require.cache[require.resolve('../app/sw.js')];
  const { FILER } = require('../app/sw.js');
  assert.ok(FILER.includes('./klassrum.html'));
  assert.ok(FILER.includes('./klassrum.js'));
  const om = fs.readFileSync(path.join(ROT, 'app', 'om.html'), 'utf8');
  assert.match(om, /<a href="\.\/klassrum\.html">Klassrum<\/a>/);
  assert.doesNotMatch(fs.readFileSync(path.join(ROT, 'app', 'index.html'), 'utf8'), /klassrum\.html/);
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

// Alla tecken räknas som granskade i webbläsartestet, så att listorna inte är tomma.
const omfang = require('../data/omfang.json');
const recept = require('../data/tecken.json');
const allaGranskade = { tecken: Object.fromEntries(Object.keys(recept).map((id) => [id, { status: 'granskat' }])) };
const lista = (valda) => K.byggLista({ recept, omfang, granskning: allaGranskade, valda });
const ordFor = (id) => (recept[id] && recept[id].ord) || id;

let server; let webblasare; let bas; let skal = null;

before(async () => {
  const pw = hamtaPlaywright();
  if (!pw) { skal = 'Playwright saknas, sidtestet körs lokalt'; return; }
  try {
    webblasare = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  } catch (e) { skal = 'Playwright saknas (chromium startar inte: ' + String(e.message).split('\n')[0] + ')'; return; }
  server = http.createServer((req, res) => {
    const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (url === '/data/granskning.json') {
      res.writeHead(200, { 'content-type': TYPER['.json'] });
      res.end(JSON.stringify(allaGranskade));
      return;
    }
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

async function oppna(sok = '') {
  const ctx = await webblasare.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block' });
  const sida = await ctx.newPage();
  sida.konsolfel = [];
  sida.on('pageerror', (e) => sida.konsolfel.push(String(e)));
  await sida.goto(bas + '/app/klassrum.html' + sok);
  await sida.waitForSelector('body[data-klar="ja"]', { timeout: 10000 });
  return sida;
}

const valdaKryss = (sida) => sida.$$eval('#kategorival input:checked', (b) => b.map((x) => x.value));

test('P5-sida: ?kat= förväljer kategorier, knappar och tangenter bläddrar', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await oppna('?kat=familj,djur');
  assert.deepStrictEqual(await valdaKryss(sida), ['familj', 'djur']);
  const forvantat = lista(['familj', 'djur']);
  assert.ok(forvantat.length > 2);
  assert.strictEqual(await sida.textContent('#position'), `Tecken 1 av ${forvantat.length}`);
  assert.strictEqual(await sida.getAttribute('#klassrum-duk', 'data-tecken'), forvantat[0]);
  assert.ok(await sida.isDisabled('#forra'));

  await sida.click('#nasta');
  assert.strictEqual(await sida.getAttribute('#klassrum-duk', 'data-tecken'), forvantat[1]);
  await sida.click('#forra');
  assert.strictEqual(await sida.getAttribute('#klassrum-duk', 'data-tecken'), forvantat[0]);

  await sida.evaluate(() => document.activeElement && document.activeElement.blur());
  await sida.keyboard.press('ArrowRight');
  await sida.keyboard.press('ArrowRight');
  assert.strictEqual(await sida.getAttribute('#klassrum-duk', 'data-tecken'), forvantat[2]);
  await sida.keyboard.press('ArrowLeft');
  assert.strictEqual(await sida.getAttribute('#klassrum-duk', 'data-tecken'), forvantat[1]);
  await sida.keyboard.press(' ');
  assert.strictEqual(await sida.textContent('#position'), `Tecken 3 av ${forvantat.length}`);

  await sida.click('#langsamt');
  assert.strictEqual(await sida.getAttribute('#klassrum-duk', 'data-fart'), '0.5');
  await sida.click('#seigen');
  assert.strictEqual(await sida.getAttribute('#klassrum-duk', 'data-fart'), '1');
  assert.strictEqual(await sida.getAttribute('#klassrum-duk', 'data-tecken'), forvantat[2]);

  assert.deepStrictEqual(sida.konsolfel, []);
  await sida.context().close();
});

test('P5-sida: ordet döljs och visas, kategorivalet skrivs till adressen', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await oppna('?kat=djur');
  const djur = lista(['djur']);
  assert.ok(await sida.isHidden('#ord'));
  await sida.click('#visaord');
  assert.ok(await sida.isVisible('#ord'));
  assert.strictEqual(await sida.textContent('#ord'), ordFor(djur[0]));
  assert.strictEqual(await sida.getAttribute('#visaord', 'aria-pressed'), 'true');
  await sida.click('#nasta');
  assert.strictEqual(await sida.textContent('#ord'), ordFor(djur[1]), 'ordet följer med vid bläddring');
  await sida.click('#visaord');
  assert.ok(await sida.isHidden('#ord'));

  await sida.check('#kategorival input[value="familj"]');
  assert.strictEqual(new URL(sida.url()).searchParams.get('kat'), 'familj,djur');
  // L6: kategorifilen hämtas vid behov, så vänta tills listan är omräknad.
  const vantad = `Tecken 1 av ${lista(['familj', 'djur']).length}`;
  await sida.waitForFunction((t) => document.querySelector('#position')?.textContent === t, vantad, { timeout: 10000 }).catch(() => {});
  assert.strictEqual(await sida.textContent('#position'), vantad);
  await sida.uncheck('#kategorival input[value="djur"]');
  assert.strictEqual(new URL(sida.url()).searchParams.get('kat'), 'familj');

  await sida.reload();
  await sida.waitForSelector('body[data-klar="ja"]', { timeout: 10000 });
  assert.deepStrictEqual(await valdaKryss(sida), ['familj']);
  assert.deepStrictEqual(sida.konsolfel, []);
  await sida.context().close();
});

test('P5-sida: klassrum.html klarar axe', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await oppna('?kat=familj');
  await sida.click('#visaord');
  await sida.waitForTimeout(300);
  await sida.addScriptTag({ path: require.resolve('axe-core') });
  const res = await sida.evaluate((taggar) => window.axe.run(document, { runOnly: { type: 'tag', values: taggar } }), TAGGAR);
  const rapport = res.violations.map((v) => `${v.id} (${v.impact}): ${v.help}\n    mål: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`).join('\n');
  assert.deepStrictEqual(res.violations.map((v) => v.id), [], `axe-fel på klassrum.html:\n${rapport}`);
  assert.deepStrictEqual(sida.konsolfel, []);
  await sida.context().close();
});
