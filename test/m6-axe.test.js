'use strict';
// M6 (första delen): automatisk WCAG-kontroll med axe-core i Playwright.
// Kör axe (wcag2a, wcag2aa, wcag21aa, wcag22aa) på startskärmen, i spelvyn, på passa- och
// vinnarskärmen och på
// plugg.html (listan och ett övningskort med svarsalternativ). Playwright finns inte i CI
// (npm ci utan webbläsare), så testet hoppar över med ett tydligt skäl där.
// Kända fel står i KANDA_FEL med regel-id och skäl. Nya fel fäller testet.
// I10: plugg.html och plugg.js nämner inte Teckna själv (utom kommentarer om borttagningen).

const { test, before, after } = require('node:test');
const assert = require('node:assert');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { execSync } = require('node:child_process');
const { createRequire } = require('node:module');

const ROT = path.join(__dirname, '..');

/** Kända axe-fel per skärm: { regel, skal }. Rättas i app-filerna, inte här. */
const KANDA_FEL = {
  start: [
    { regel: 'target-size', skal: 'Åldersväljaren (#spelaralder-N) i spelarlistan är under 24 px. Rättas i R7-spårets design.css, inte här.' },
  ],
  spel: [],
  passa: [],
  vinnare: [],
  plugglista: [],
  pluggkort: [],
  tycktill: [],
  om: [],
  svarast: [],
  personer: [],
  granska: [],
  klassrum: [],
};

const TAGGAR = ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'];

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

async function nySida(bredd = 390, hojd = 844) {
  // Service workern stängs av så att varje sida laddas från servern.
  const ctx = await webblasare.newContext({ viewport: { width: bredd, height: hojd }, serviceWorkers: 'block' });
  const sida = await ctx.newPage();
  sida.konsolfel = [];
  sida.on('pageerror', (e) => sida.konsolfel.push(String(e)));
  return sida;
}

async function korAxe(sida, skarm) {
  await sida.addScriptTag({ path: require.resolve('axe-core') });
  const res = await sida.evaluate((taggar) => window.axe.run(document, { runOnly: { type: 'tag', values: taggar } }), TAGGAR);
  const kanda = new Set((KANDA_FEL[skarm] || []).map((k) => k.regel));
  const nya = res.violations.filter((v) => !kanda.has(v.id));
  const rapport = nya.map((v) => `${v.id} (${v.impact}): ${v.help}\n    mål: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`).join('\n');
  assert.deepStrictEqual(nya.map((v) => v.id), [], `Nya axe-fel på ${skarm}:\n${rapport}`);
  assert.deepStrictEqual(sida.konsolfel, [], `Sidfel på ${skarm}`);
}

test('M6: startskärmen (index.html) klarar axe', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await nySida();
  await sida.goto(bas + '/app/index.html');
  await sida.click('#lage-spel');
  await sida.waitForSelector('#starta');
  await korAxe(sida, 'start');
  await sida.context().close();
});

test('M6: spelvyn klarar axe', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await nySida();
  await sida.goto(bas + '/app/index.html');
  await sida.click('#lage-spel');
  await sida.waitForSelector('#starta');
  await sida.waitForTimeout(300);
  await sida.click('#starta');
  if (await sida.isVisible('#redo').catch(() => false)) await sida.click('#redo');
  await sida.waitForSelector('#spelvy:not([hidden])', { timeout: 5000 });
  await sida.waitForTimeout(400);
  await korAxe(sida, 'spel');
  await sida.context().close();
});

// Startskärmen har två spelare som förval, så Starta leder till passa-skärmen.
async function startaMatch(sida) {
  await sida.goto(bas + '/app/index.html');
  await sida.click('#lage-spel');
  await sida.waitForSelector('#starta');
  await sida.waitForTimeout(300);
  await sida.click('#starta');
  await sida.waitForSelector('#passa:not([hidden])', { timeout: 5000 });
}

test('M6: passa-skärmen klarar axe', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await nySida();
  await startaMatch(sida);
  await sida.waitForTimeout(300);
  assert.ok(await sida.isVisible('#redo'), 'passa-skärmen saknar Jag är-knappen');
  await korAxe(sida, 'passa');
  await sida.context().close();
});

test('M6: vinnarskärmen klarar axe', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await nySida();
  await startaMatch(sida);
  // Snabbaste vägen: svara på första alternativet, Nästa, och Jag är … tills slutskärmen visas.
  for (let i = 0; i < 200 && !(await sida.isVisible('#slut')); i++) {
    if (await sida.isVisible('#redo')) { await sida.click('#redo'); continue; }
    const knapp = sida.locator('#svar button:not([disabled])').first();
    if (await knapp.count()) { await knapp.click(); continue; }
    if (await sida.isVisible('#nasta')) { await sida.click('#nasta'); continue; }
    await sida.waitForTimeout(50);
  }
  await sida.waitForSelector('#slut:not([hidden])', { timeout: 5000 });
  assert.ok((await sida.locator('#topplista li').count()) >= 2, 'topplistan saknar spelare');
  await sida.waitForTimeout(2200); // konfettin tas bort efter 2 s
  await korAxe(sida, 'vinnare');
  await sida.context().close();
});

test('M6: plugg.html (listan och ett övningskort) klarar axe', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await nySida();
  await sida.goto(bas + '/app/plugg.html');
  await sida.waitForSelector('#borja:not([disabled])', { timeout: 8000 });
  await korAxe(sida, 'plugglista');
  await sida.click('#borja');
  await sida.waitForSelector('#kortvy:not([hidden])', { timeout: 5000 });
  await sida.waitForTimeout(300);
  // Kortet visas med svarsalternativ (eller Visa ordet för riktningen ord-tecken).
  const alternativ = await sida.locator('#alternativ:not([hidden]) button').count();
  const visaord = await sida.isVisible('#visaord');
  assert.ok(alternativ >= 2 || visaord, `övningskortet saknar svarsalternativ (${alternativ})`);
  await korAxe(sida, 'pluggkort');
  await sida.context().close();
});

test('N1: tycktill.html (formuläret Tyck till) klarar axe', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await nySida();
  await sida.goto(bas + '/app/tycktill.html');
  await sida.waitForSelector('#formular');
  await korAxe(sida, 'tycktill');
  await sida.context().close();
});

// K-0062: de övriga sidorna Om, Svåraste tecknen och Möt tecknarna.
const OVRIGA = [
  { namn: 'om', url: '/app/om.html', vanta: '#om' },
  { namn: 'svarast', url: '/app/svarast.html', vanta: '#svarast' },
  { namn: 'personer', url: '/app/personer.html', vanta: '#personlista li, #personfel:not([hidden])' },
];

for (const s of OVRIGA) {
  test(`M6: ${s.url.slice(5)} klarar axe`, async (t) => {
    if (skal) return t.skip(skal);
    const sida = await nySida();
    await sida.goto(bas + s.url);
    await sida.waitForSelector(s.vanta, { timeout: 8000 });
    await sida.waitForTimeout(400);
    await korAxe(sida, s.namn);
    await sida.context().close();
  });
}

// K-0074: granskningsläget. Ett underkänt tecken läggs i localStorage så att listan
// "Underkända tecken att granska om" har en knapp, som sedan öppnar tecknet med kommentarsfältet.
test('M6: granska.html (listan och ett öppet tecken) klarar axe och går att använda med tangentbord', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await nySida();
  const recept = JSON.parse(fs.readFileSync(path.join(ROT, 'data', 'tecken.json'), 'utf8'));
  const tecken = recept.tecken && typeof recept.tecken === 'object' && !Array.isArray(recept.tecken) ? recept.tecken : recept;
  const forsta = Object.keys(tecken).find((k) => !k.startsWith('_') && !k.startsWith('$'));
  await sida.addInitScript((id) => {
    const g = { version: 1, tecken: {} };
    g.tecken[id] = { status: 'underkant', av: 'Testgranskare', datum: '2026-01-01', kommentar: 'Handformen ser fel ut' };
    localStorage.setItem('passa-tecknet-granskning', JSON.stringify(g));
    localStorage.setItem('passa-tecknet-granskare', 'Testgranskare');
  }, forsta);
  await sida.goto(bas + '/app/granska.html');
  await sida.waitForSelector('body[data-klar="ja"]', { timeout: 8000 });
  await sida.waitForTimeout(400);

  // Knapparna och kommentarsfältet har tillgängliga namn.
  for (const [roll, namn] of [['button', 'Godkänn'], ['button', 'Underkänn'], ['textbox', /Kommentar \(krävs/]]) {
    assert.strictEqual(await sida.getByRole(roll, { name: namn, exact: typeof namn === 'string' }).count(), 1, `saknar ${roll} med namnet ${namn}`);
  }
  const knappar = await sida.locator('#granska button').all();
  for (const k of knappar) {
    const namn = (await k.evaluate((el) => (el.getAttribute('aria-label') || el.textContent || '').trim()));
    assert.ok(namn, 'en knapp i granska.html saknar namn');
  }

  // Listan med underkända tecken visas.
  assert.ok((await sida.locator('#omgranskning button').count()) >= 1, 'listan över underkända tecken är tom');
  await korAxe(sida, 'granska');

  // Öppna tecknet från listan: fokus hamnar i kommentarsfältet.
  await sida.locator('#omgranskning button').first().click();
  await sida.waitForTimeout(300);
  assert.strictEqual(await sida.evaluate(() => document.activeElement.id), 'kommentar');
  await korAxe(sida, 'granska');

  // Tangentbord: från kommentaren når Tab Godkänn och sedan Underkänn.
  const ordning = [];
  for (let i = 0; i < 2; i++) {
    await sida.keyboard.press('Tab');
    ordning.push(await sida.evaluate(() => document.activeElement.id));
  }
  assert.deepStrictEqual(ordning, ['godkann', 'underkann'], 'Tab-ordningen kommentar → Godkänn → Underkänn');
  // Från början av sidan nås kommentarsfältet med Tab, före besluten.
  await sida.evaluate(() => document.activeElement.blur());
  await sida.locator('#namn').focus();
  const sett = [];
  for (let i = 0; i < 20 && !sett.includes('underkann'); i++) {
    await sida.keyboard.press('Tab');
    sett.push(await sida.evaluate(() => document.activeElement.id));
  }
  const iK = sett.indexOf('kommentar'), iG = sett.indexOf('godkann'), iU = sett.indexOf('underkann');
  assert.ok(iK >= 0 && iK < iG && iG < iU, `Tab-ordningen från namnet: ${sett.join(', ')}`);
  // Underkänn med kommentar via tangentbord fungerar.
  await sida.locator('#kommentar').focus();
  await sida.keyboard.type('Testkommentar');
  await sida.keyboard.press('Tab');
  await sida.keyboard.press('Tab');
  await sida.keyboard.press('Enter');
  await sida.waitForTimeout(200);
  assert.match(await sida.textContent('#meddelande'), /underkänt/);
  await sida.context().close();
});

// K-0081: Klassrumsläget. Startläget har kategorivalet, och när tecknen visas finns
// duken, positionen och knapparna. Inget tecken är granskat i data/granskning.json än,
// så svaret läggs om i testet med några granskade tecken.
async function oppnaKlassrum(sida, granskade) {
  if (granskade) {
    await sida.route('**/data/granskning.json', (route) => route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({ version: 1, tecken: Object.fromEntries(granskade.map((id) => [id, { status: 'granskat', av: 'Testgranskare', datum: '2026-01-01', kommentar: '' }])) }),
    }));
  }
  await sida.goto(bas + '/app/klassrum.html');
  await sida.waitForSelector('body[data-klar="ja"]', { timeout: 8000 });
  await sida.waitForTimeout(400);
}

test('K-0081: klassrum.html i startläget (val av kategorier) klarar axe', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await nySida();
  await oppnaKlassrum(sida, null);
  assert.ok((await sida.locator('#kategorival input[type=checkbox]').count()) >= 1, 'kategorivalet saknar kryssrutor');
  await korAxe(sida, 'klassrum');
  await sida.context().close();
});

test('K-0081: klassrum.html när tecknen visas på storskärm klarar axe', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await nySida(1920, 1080);
  const omfang = JSON.parse(fs.readFileSync(path.join(ROT, 'data', 'omfang.json'), 'utf8'));
  await oppnaKlassrum(sida, omfang.kategorier[0].tecken.slice(0, 3));
  assert.match(await sida.textContent('#position'), /Tecken 1 av 3/);
  await korAxe(sida, 'klassrum');
  await sida.click('#visaord');
  await sida.click('#nasta');
  assert.match(await sida.textContent('#position'), /Tecken 2 av 3/);
  assert.ok(await sida.isVisible('#ord'), 'ordet visas inte');
  await korAxe(sida, 'klassrum');
  await sida.context().close();
});

test('I10: plugg-sidan nämner inte Teckna själv utanför kommentarer', () => {
  const html = fs.readFileSync(path.join(ROT, 'app', 'plugg.html'), 'utf8').replace(/<!--[\s\S]*?-->/g, '');
  assert.doesNotMatch(html, /teckna själv/i);
  const js = fs.readFileSync(path.join(ROT, 'app', 'plugg.js'), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\s\/\/.*$/gm, '');
  assert.doesNotMatch(js, /teckna själv/i);
});
