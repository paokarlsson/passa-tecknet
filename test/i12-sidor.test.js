'use strict';
// I12 och K8 i webbläsaren: ett pass i Meningar och en person som berättar i Möt tecknarna.
// Samma mönster som m6-axe-sidor.test.js: egen statisk server, axe-core och överhoppning när Playwright saknas.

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

const syns = (sida, id) => sida.isVisible(id);

test('I12: ett helt pass, med rätt och fel svar, facit på svenska och resultatet sist', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await nySida();
  await sida.goto(bas + '/app/meningar.html');
  await sida.check('input[value=kort]');
  await korAxe(sida, 'meningar.html, valet av längd');
  await sida.click('#borja');
  await sida.waitForSelector('#alternativ button');
  await korAxe(sida, 'meningar.html, en mening');
  const { recept, meningar } = {
    recept: JSON.parse(fs.readFileSync(path.join(ROT, 'data', 'tecken.json'), 'utf8')),
    meningar: JSON.parse(fs.readFileSync(path.join(ROT, 'data', 'meningar.json'), 'utf8')).meningar,
  };
  // Ett tecken i en mening kan vara ett id, { bokstavera } eller { id, fran, till }.
  const ordetFor = (tecken) => { const id = tecken.id || tecken; return (id.bokstavera ? id.bokstavera[0] + id.bokstavera.slice(1).toLowerCase() : (recept[id] && recept[id].ord) || id); };
  const lasta = [];
  for (let nr = 1; nr <= 6; nr++) {
    assert.match(await sida.textContent('#raknare'), new RegExp(`^Mening\\s${nr} av\\s6$`));
    assert.strictEqual(await sida.locator('#rutor .ruta').count(), 2);
    assert.ok(!(await syns(sida, '#svenska')), 'svenskan visas inte förrän alla tecken är svarade');
    // Första svarsordet varje gång. Rutan visar rätt ord även när svaret var fel.
    for (let i = 0; i < 2; i++) {
      await sida.waitForTimeout(360); // spärren mot dubbeltryck
      await sida.locator('#alternativ button').first().click();
    }
    await sida.waitForSelector('#svenska', { state: 'visible' });
    if (nr === 1) await korAxe(sida, 'meningar.html, facit');
    const svenska = await sida.textContent('#svenska');
    const mening = meningar.find((m) => m.svenska === svenska && m.tecken.length === 2);
    assert.ok(mening, 'okänd mening: ' + svenska);
    lasta.push(mening.id);
    const rutor = await sida.locator('#rutor .ruta').allTextContents();
    mening.tecken.forEach((id, i) => assert.ok(rutor[i].endsWith(ordetFor(id)), `${mening.id}: ${rutor[i]}`));
    const { hojd, botten } = await sida.evaluate(() => ({ hojd: innerHeight, botten: document.getElementById('nasta').getBoundingClientRect().bottom }));
    assert.ok(botten <= hojd, `Nästa mening syns utan scroll (${botten} av ${hojd})`);
    await sida.click('#nasta');
  }
  assert.strictEqual(new Set(lasta).size, 6);
  await sida.waitForSelector('#slutvy', { state: 'visible' });
  assert.match(await sida.textContent('#slut-text'), /av 12 tecken/);
  await korAxe(sida, 'meningar.html, resultatet');
  await sida.click('#igen');
  await sida.waitForSelector('#alternativ button');
  await sida.context().close();
});

test('I12: ett tryck på en ruta visar bara det tecknet, ett till hela meningen', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await nySida();
  await sida.goto(bas + '/app/meningar.html');
  await sida.click('#borja');
  await sida.waitForSelector('#rutor .ruta');
  const hela = () => sida.getAttribute('#hela', 'aria-pressed');
  assert.strictEqual(await hela(), 'true');
  await sida.locator('#rutor .ruta').nth(1).click();
  assert.strictEqual(await hela(), 'false');
  await sida.waitForSelector('#rutor li:nth-child(2) .ruta.nu');
  await sida.click('#hela');
  assert.strictEqual(await hela(), 'true');
  await sida.click('#langsamt');
  assert.strictEqual(await sida.getAttribute('#langsamt', 'aria-pressed'), 'true');
  await sida.click('#avbryt');
  assert.ok(await syns(sida, '#borja'));
  assert.deepStrictEqual(sida.konsolfel, []);
  await sida.context().close();
});

test('K8: personen berättar mening för mening, svaret är dolt först och sist kommer nästa person', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await nySida();
  const { personer } = JSON.parse(fs.readFileSync(path.join(ROT, 'data', 'berattelser.json'), 'utf8'));
  await sida.goto(bas + '/app/personer.html');
  await sida.waitForSelector('.personkort .knapp:not([hidden])', { timeout: 20000 });
  await korAxe(sida, 'personer.html, listan');
  await sida.click('text=Träffa Alma');
  await sida.waitForSelector('#lasvy', { state: 'visible' });
  assert.ok(!(await syns(sida, '#personlista')));
  assert.ok(await sida.isDisabled('#forra'));
  for (const [i, m] of personer.Alma.entries()) {
    assert.strictEqual(await sida.textContent('#vem'), `Alma · ${i + 1} av ${personer.Alma.length}`);
    assert.strictEqual(await sida.textContent('#svenska'), '');
    assert.strictEqual(await sida.locator('#rutor .ruta').count(), m.tecken.length);
    await sida.click('#nasta');
    assert.strictEqual(await sida.textContent('#svenska'), m.svenska);
    if (i === 0) await korAxe(sida, 'personer.html, svaret');
    if (i < personer.Alma.length - 1) await sida.click('#nasta');
  }
  assert.strictEqual(await sida.textContent('#nasta'), 'Träffa Samir');
  await sida.click('#nasta');
  assert.match(await sida.textContent('#vem'), /^Samir · 1 av/);
  await sida.click('#avbryt');
  assert.ok(await syns(sida, '#personlista'));
  assert.strictEqual(await sida.evaluate(() => document.activeElement.textContent), 'Träffa Samir', 'fokus tillbaka på kortet');
  await sida.context().close();
});

test('I12: Jag heter Alma tecknas av Alma, och förstoringsknappen ligger i bilden även på en låg skärm', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await nySida(400, 700);
  const alla = JSON.parse(fs.readFileSync(path.join(ROT, 'data', 'meningar.json'), 'utf8')).meningar;
  const egna = alla.filter((m) => m.svenska.startsWith('Jag heter '));
  await sida.route('**/data/meningar.json', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ meningar: egna }) }));
  await sida.goto(bas + '/app/meningar.html');
  await sida.click('#borja');
  for (let nr = 0; nr < egna.length; nr++) {
    await sida.waitForSelector('#alternativ button', { state: 'visible' });
    const lage = await sida.evaluate(() => {
      const d = document.getElementById('duk').getBoundingClientRect(), k = document.getElementById('oppna-stor').getBoundingClientRect();
      const knapp = document.getElementById('oppna-stor');
      const svar = [...document.querySelectorAll('#alternativ button')].pop().getBoundingClientRect();
      return { inne: k.left >= d.left && k.right <= d.right && k.top >= d.top && k.bottom <= d.bottom,
        fri: knapp.contains(document.elementFromPoint(k.left + k.width / 2, k.top + k.height / 2)), ryms: svar.bottom <= innerHeight };
    });
    assert.deepStrictEqual(lage, { inne: true, fri: true, ryms: true });
    const vem = await sida.getAttribute('#duk', 'data-person');
    for (let i = 0; i < 3; i++) { await sida.waitForTimeout(360); await sida.locator('#alternativ button').first().click(); }
    await sida.waitForSelector('#svenska', { state: 'visible' });
    assert.strictEqual(await sida.textContent('#svenska'), `Jag heter ${vem}.`);
    await sida.click('#nasta');
  }
  assert.deepStrictEqual(sida.konsolfel, []);
  await sida.context().close();
});
