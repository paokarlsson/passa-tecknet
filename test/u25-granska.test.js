'use strict';
// U25: granskningssidan har fart, paus och vinkel, fel att kryssa i och en export som går att läsa in igen.
// Sidorna Tyck till, Möt tecknarna, Svåraste tecknen och Granska tecknen går att hitta.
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

const os = require('node:os');

async function oppna({ bredd = 390, hojd = 844, lugn = false } = {}) {
  const ctx = await webblasare.newContext({ viewport: { width: bredd, height: hojd }, serviceWorkers: 'block', acceptDownloads: true, reducedMotion: lugn ? 'reduce' : 'no-preference' });
  const sida = await ctx.newPage();
  sida.konsolfel = [];
  sida.on('pageerror', (e) => sida.konsolfel.push(String(e)));
  await sida.goto(bas + '/app/granska.html');
  await sida.waitForSelector('body[data-klar="ja"]', { timeout: 10000 });
  return sida;
}
const slut = async (sida) => { assert.deepStrictEqual(sida.konsolfel, []); await sida.context().close(); };
const spelas = (sida) => sida.evaluate(() => window.GranskaSida.uppspelning());
const lagrad = (sida) => sida.evaluate(() => JSON.parse(localStorage.getItem('passa-tecknet-granskning') || 'null'));

test('U25: paus, plats, fart och vinkel styr uppspelningen', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await oppna();
  assert.strictEqual((await spelas(sida)).pausad, false);
  await sida.click('#paus');
  assert.strictEqual((await sida.textContent('#paus')).trim(), 'Spela');
  const a = await spelas(sida);
  await sida.waitForTimeout(300);
  assert.strictEqual((await spelas(sida)).tid, a.tid, 'tecknet står still');
  await sida.getByText('25 %').click();
  await sida.getByText('Från sidan').click();
  const b = await spelas(sida);
  assert.deepStrictEqual([b.fart, b.vinkel], [0.25, 90]);
  await sida.click('#paus');
  await sida.focus('#plats');
  await sida.keyboard.press('End');
  const c = await spelas(sida);
  assert.ok(c.pausad && c.tid > 0, 'reglaget pausar och flyttar');
  await slut(sida);
  const lugn = await oppna({ lugn: true });
  assert.strictEqual((await spelas(lugn)).pausad, true, 'med lugn rörelse börjar tecknet pausat');
  await slut(lugn);
});

test('U25: ett ikryssat fel räcker som kommentar, och Nästa som är kvar hoppar över beslutade', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await oppna();
  const ids = await sida.$$eval('#tecknval option', (o) => o.map((x) => x.value));
  await sida.fill('#namn', 'Testgranskare');
  await sida.click('#underkann');
  assert.match(await sida.textContent('#meddelande'), /Kryssa i vad som är fel/);
  await sida.getByLabel('Handen', { exact: true }).check();
  await sida.getByLabel('Rörelsen', { exact: true }).check();
  await sida.click('#underkann');
  assert.strictEqual((await lagrad(sida)).tecken[ids[0]].kommentar, 'Handen, Rörelsen');
  assert.strictEqual(await sida.locator('input[name="fel"]:checked').count(), 0);
  assert.match(await sida.textContent('#framsteg'), /^1 av /);
  await sida.click('#nasta');
  await sida.click('#godkann');
  await sida.click('#forra');
  await sida.click('#nastaKvar');
  assert.strictEqual(await sida.inputValue('#tecknval'), ids[2]);
  await slut(sida);
});

test('U25: den nedladdade filen går att läsa in på en annan enhet och i data/granskning.json', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await oppna();
  const ids = await sida.$$eval('#tecknval option', (o) => o.map((x) => x.value));
  await sida.fill('#namn', 'Ada');
  await sida.click('#godkann');
  const [ner] = await Promise.all([sida.waitForEvent('download'), sida.click('#exportera')]);
  const katalog = fs.mkdtempSync(path.join(os.tmpdir(), 'u25-'));
  const fil = path.join(katalog, 'granskning-Ada.json');
  await ner.saveAs(fil);
  await slut(sida);

  const annan = await oppna();
  await annan.fill('#namn', 'Bo');
  await annan.click('#nasta');
  await annan.click('#godkann');
  await annan.setInputFiles('#filval', fil);
  await annan.waitForFunction(() => /inläst/.test(document.getElementById('meddelande').textContent));
  const g = await lagrad(annan);
  assert.strictEqual(g.tecken[ids[0]].av, 'Ada');
  assert.strictEqual(g.tecken[ids[1]].av, 'Bo', 'egna svar finns kvar');
  const trasig = path.join(katalog, 'trasig.json');
  fs.writeFileSync(trasig, '{"version":1,"tecken":{"hej":{"status":"okänd"}}}');
  await annan.setInputFiles('#filval', trasig);
  await annan.waitForFunction(() => /går inte att läsa/.test(document.getElementById('meddelande').textContent));
  assert.deepStrictEqual(await lagrad(annan), g);
  await slut(annan);

  const mal = path.join(katalog, 'granskning.json');
  fs.copyFileSync(path.join(ROT, 'data', 'granskning.json'), mal);
  const { kor } = await import('../verktyg/granskning-in.mjs');
  assert.strictEqual(kor(['--mal', mal, fil]).kod, 0);
  assert.strictEqual(JSON.parse(fs.readFileSync(mal, 'utf8')).tecken[ids[0]].status, 'godkant');
  fs.rmSync(katalog, { recursive: true });
});

test('U25: beslutsknapparna är stora och sidan ryms på 320 px', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await oppna({ bredd: 320, hojd: 568 });
  for (const id of ['#godkann', '#underkann']) {
    const r = await sida.locator(id).boundingBox();
    assert.ok(r.height >= 60 && r.width >= 120, `${id} ${JSON.stringify(r)}`);
  }
  assert.strictEqual(await sida.evaluate(() => document.documentElement.scrollWidth), 320);
  await slut(sida);
});

test('U25: sidorna är länkade där man letar', () => {
  const las = (f) => fs.readFileSync(path.join(ROT, 'app', f), 'utf8');
  const spel = las('index.html');
  assert.match(spel.slice(spel.indexOf('id="slut"')), /tycktill\.html/);
  const fot = spel.slice(spel.indexOf('<footer class="sidfot"'));
  for (const l of ['personer.html', 'svarast.html', 'tycktill.html', 'om.html']) assert.ok(fot.includes(`./${l}`), l);
  assert.match(las('om.html'), /granska\.html/);
});
