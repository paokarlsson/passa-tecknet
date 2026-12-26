'use strict';
// I13 och B11 i webbläsaren: ett samtal med frågor, och bokstäverna att titta på och träna.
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

async function nySida(val = {}) {
  const ctx = await webblasare.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', ...val });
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

const las = (fil) => JSON.parse(fs.readFileSync(path.join(ROT, 'data', fil), 'utf8'));
/** Knappen ska synas utan att man rullar på en mobil på 390x844. */
async function rymsUtanScroll(sida, id) {
  const { hojd, botten } = await sida.evaluate((x) => ({ hojd: innerHeight, botten: document.querySelector(x).getBoundingClientRect().bottom }), id);
  assert.ok(botten <= hojd, `${id} syns utan scroll (${botten} av ${hojd})`);
}

test('I13: titta på ett samtal, svara på frågorna och läs hela samtalet', async (t) => {
  if (skal) return t.skip(skal);
  const { samtal } = las('samtal.json'), s = samtal[0];
  const sida = await nySida();
  await sida.goto(bas + '/app/samtal.html');
  await sida.waitForSelector('#samtalslista button');
  assert.strictEqual(await sida.locator('#samtalslista button').count(), samtal.length);
  await korAxe(sida, 'samtal.html, listan');
  await sida.click(`[data-id="${s.id}"]`);
  await sida.waitForSelector('#duk0.talar');
  assert.ok(await sida.locator('#duk1.lyssnar').count());
  assert.ok(!(await sida.innerText('#lasvy')).includes(s.repliker[0].svenska), 'ingen svenska medan man tittar');
  await rymsUtanScroll(sida, '#till-fragor');
  await korAxe(sida, 'samtal.html, tittar');
  // Den som tecknar är stor, och de byter plats när den andra svarar.
  for (let i = 0; i < 2; i++) await sida.click('#framat');
  assert.strictEqual(await sida.textContent('#vem'), s.personer[s.repliker[2].vem]);
  assert.strictEqual(await sida.getAttribute('#duk1', 'class'), 'talar');
  await sida.click('#till-fragor');
  for (const [i, f] of s.fragor.entries()) {
    assert.strictEqual(await sida.textContent('#fraga'), f.fraga);
    assert.ok(await sida.isHidden('#besked'));
    if (i === 0) await korAxe(sida, 'samtal.html, en fråga');
    await sida.waitForTimeout(360); // spärren mot dubbeltryck
    await sida.getByRole('button', { name: f.svar[i === 1 ? 1 : 0], exact: true }).click();
    assert.match(await sida.textContent('#fraga'), i === 1 ? /Rätt svar:/ : /^Rätt!/);
    assert.strictEqual(await sida.textContent('#svenska'), s.repliker[f.replik].svenska);
    assert.strictEqual(await sida.textContent('#vem'), s.personer[s.repliker[f.replik].vem]);
    await rymsUtanScroll(sida, '#nasta');
    if (i === 1) await korAxe(sida, 'samtal.html, ett svar');
    await sida.click('#nasta');
  }
  assert.strictEqual(await sida.textContent('#slut-rubrik'), `2 av ${s.fragor.length} rätt`);
  assert.deepStrictEqual(await sida.locator('#manus button span').allTextContents(), s.repliker.map((r) => r.svenska));
  await sida.locator('#manus button').nth(4).click();
  assert.strictEqual(await sida.textContent('#vem'), s.personer[s.repliker[4].vem]);
  await korAxe(sida, 'samtal.html, resultatet');
  await sida.click('#annat');
  assert.match(await sida.textContent(`[data-id="${s.id}"]`), /Bäst: 2 av 3 rätt/);
  await sida.context().close();
});

test('I13: samtalet går vidare av sig självt, men inte med minskad rörelse', async (t) => {
  if (skal) return t.skip(skal);
  const nu = (sida) => sida.evaluate(() => [...document.querySelectorAll('#prickar li')].findIndex((p) => p.className === 'nu'));
  // En sida i taget: två samtidigt är fyra 3D-dukar, och det orkar inte en maskin utan grafikkort.
  const oppna = async (val) => {
    const sida = await nySida(val);
    await sida.goto(bas + '/app/samtal.html');
    await sida.click('[data-id="vilse"]');
    return sida;
  };
  const stang = async (sida) => { assert.deepStrictEqual(sida.konsolfel, []); await sida.context().close(); };
  const vanlig = await oppna();
  const t0 = Date.now();
  await vanlig.waitForFunction(() => document.querySelector('#prickar li:nth-child(2)').className === 'nu', null, { timeout: 60000 });
  const tid = Date.now() - t0;
  await stang(vanlig);
  const lugn = await oppna({ reducedMotion: 'reduce' });
  await lugn.waitForTimeout(tid + 1000); // längre än det tog för samtalet som går av sig självt
  assert.strictEqual(await nu(lugn), 0);
  await lugn.click('#framat');
  assert.strictEqual(await nu(lugn), 1);
  await stang(lugn);
});

test('B11: titta på en bokstav och bokstavera ett eget ord', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await nySida();
  await sida.goto(bas + '/app/bokstaver.html');
  await sida.waitForSelector('#bokstavslista button');
  assert.strictEqual(await sida.locator('#bokstavslista button').count(), 29);
  await rymsUtanScroll(sida, '#trana-bokstaver');
  await rymsUtanScroll(sida, '#visa');
  await korAxe(sida, 'bokstaver.html, alla bokstäver');
  await sida.getByRole('button', { name: 'Å', exact: true }).click();
  assert.strictEqual(await sida.textContent('#visad'), 'Å');
  assert.strictEqual(await sida.getAttribute('#duk', 'aria-label'), 'Tecknaren visar Å');
  await sida.fill('#ordet', '12');
  await sida.click('#visa');
  assert.match(await sida.textContent('#ordfel'), /minst en bokstav/);
  await sida.fill('#ordet', 'Kofi 2');
  await sida.press('#ordet', 'Enter');
  assert.strictEqual(await sida.textContent('#ordfel'), '');
  assert.deepStrictEqual(await sida.locator('#rutor .ruta').allTextContents(), ['K', 'O', 'F', 'I']);
  await sida.locator('#rutor .ruta').nth(2).click();
  await sida.waitForSelector('#rutor li:nth-child(3) .ruta.nu');
  assert.strictEqual(await sida.getAttribute('#hela', 'aria-pressed'), 'false');
  await korAxe(sida, 'bokstaver.html, ett ord');
  await sida.context().close();
});

test('B11: ett pass med tio bokstäver, fel svar sparas och visas i resultatet', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await nySida();
  await sida.goto(bas + '/app/bokstaver.html');
  await sida.click('#trana-bokstaver');
  const missade = [];
  for (let nr = 1; nr <= 10; nr++) {
    assert.match(await sida.textContent('#raknare'), new RegExp(`^Bokstav\\s${nr} av\\s10$`));
    assert.strictEqual(await sida.textContent('#visad'), '', 'bokstaven syns inte före svaret');
    assert.strictEqual(await sida.getAttribute('#duk', 'aria-label'), 'Tecknaren visar en bokstav');
    if (nr === 1) await korAxe(sida, 'bokstaver.html, en fråga');
    const ratt = await sida.getAttribute('#duk', 'data-text');
    const alla = await sida.locator('#alternativ button').allTextContents();
    assert.ok(alla.includes(ratt));
    const val = nr <= 2 ? alla.find((x) => x !== ratt) : ratt;
    if (val !== ratt) missade.push(ratt);
    await sida.waitForTimeout(360);
    await sida.locator('#alternativ button').nth(alla.indexOf(val)).click();
    assert.strictEqual(await sida.textContent('#fraga'), val === ratt ? `Rätt! Det är ${ratt}.` : `Det var ${ratt}. Du valde ${val}.`);
    await rymsUtanScroll(sida, '#nasta');
    if (nr === 1) {
      await korAxe(sida, 'bokstaver.html, ett fel svar');
      await sida.waitForTimeout(360);
      await sida.locator('#alternativ button').nth(alla.indexOf(val)).click(); // jämför
      assert.strictEqual(await sida.textContent('#visad'), val);
      assert.match(await sida.textContent('#raknare'), /^Bokstav\s1 av/);
    }
    await sida.click('#nasta');
  }
  assert.strictEqual(await sida.textContent('#slut-rubrik'), '8 av 10 rätt');
  assert.deepStrictEqual(await sida.locator('#slut-lista li').allTextContents(), missade);
  await korAxe(sida, 'bokstaver.html, resultatet');
  const steg = await sida.evaluate(() => window.Bokstavslage.las());
  for (const b of missade) assert.strictEqual(steg[b], 0);
  assert.strictEqual(Object.values(steg).filter((x) => x === 1).length, 8);
  await sida.click('#klar');
  await sida.click('#trana-ord');
  assert.match(await sida.textContent('#raknare'), /^Ord\s1 av\s6$/);
  const ordet = await sida.getAttribute('#duk', 'data-text');
  assert.ok(await sida.isHidden('#rutor'), 'ordet står inte före svaret');
  await sida.getByRole('button', { name: ordet, exact: true }).click();
  assert.match(await sida.textContent('#fraga'), /^Rätt!/);
  assert.deepStrictEqual(await sida.locator('#rutor .ruta').allTextContents(), [...ordet]);
  assert.deepStrictEqual(sida.konsolfel, []);
  await sida.context().close();
});
