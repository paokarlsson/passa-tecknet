'use strict';
// U16, U17: Pluggkorts startsida. Startknappen syns alltid, ämnena är täta rader, och samma tal och samma
// ord används överallt. Playwright-delen hoppar över med ett tydligt skäl där webbläsaren saknas.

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
  if (!pw) { skal = 'Playwright saknas, mobilvyn testas inte lokalt'; return; }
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

const omfang = require('../data/omfang.json');
const medTecken = omfang.kategorier.filter((k) => k.tecken.length);
const antalTecken = medTecken.reduce((n, k) => n + k.tecken.length, 0);

/** Öppnar startsidan, med sparade kort om de ges. */
async function oppna(t, bredd, hojd, sparat) {
  const ctx = await webblasare.newContext({ viewport: { width: bredd, height: hojd }, serviceWorkers: 'block' });
  t.after(() => ctx.close());
  const sida = await ctx.newPage();
  if (sparat) await sida.addInitScript((x) => { if (!localStorage.getItem('pluggkort-v1')) localStorage.setItem('pluggkort-v1', x); }, JSON.stringify(sparat));
  await sida.goto(bas + '/app/plugg.html');
  await sida.waitForSelector('#borja:not([disabled])', { timeout: 15000 });
  return sida;
}
const helt = (sida, sel) => sida.locator(sel).evaluate((e) => {
  const r = e.getBoundingClientRect();
  return r.top >= 0 && r.bottom <= window.innerHeight && r.left >= 0 && r.right <= window.innerWidth;
});

for (const [b, h] of [[390, 844], [320, 568]]) {
  // Knappen ligger på scenen överst och flikarna nederst. På en låg skärm börjar ämnena efter en kort rullning.
  test(`U16: Starta omgång syns utan att rulla, och minst två ämnen, på ${b}x${h}`, async (t) => {
    if (skal) return t.skip(skal);
    const sida = await oppna(t, b, h);
    assert.ok(await helt(sida, '#borja'), 'knappen syns direkt');
    const m = await sida.evaluate((rulla) => {
      window.scrollTo(0, rulla);
      const start = document.querySelector('#startvy').getBoundingClientRect().bottom;
      const slut = document.querySelector('.flikar').getBoundingClientRect().top;
      const rader = [...document.querySelectorAll('#amneslista .amnesrad')].map((r) => r.getBoundingClientRect());
      return { synliga: rader.filter((r) => r.top >= start && r.bottom <= slut).length, lagst: Math.min(...rader.map((r) => r.height)), bredd: document.documentElement.scrollWidth, antal: rader.length };
    }, h > 800 ? 0 : 250);
    assert.ok(m.synliga >= 2, `${m.synliga} hela ämnen syns mellan knappen och flikarna`);
    assert.ok(m.lagst >= 44, 'raderna är minst 44 px höga');
    assert.ok(m.bredd <= b, 'sidan rullar inte i sidled');
    assert.strictEqual(m.antal, medTecken.length);
    // Knappen följer med när man rullar bland ämnena.
    await sida.evaluate(() => window.scrollTo(0, 250));
    assert.ok(await helt(sida, '#borja'), 'knappen syns efter rullning');
  });
}

test('U16: med tangentbordet hamnar inget ämne bakom den fasta knappen eller flikarna', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await oppna(t, 320, 568);
  const sedda = new Set();
  for (let i = 0; i < 40 && sedda.size < medTecken.length; i++) {
    await sida.keyboard.press('Tab');
    const f = await sida.evaluate(() => {
      const e = document.activeElement, r = e.getBoundingClientRect();
      return { amne: e.name === 'kategori' ? e.value : null, fri: r.top >= document.querySelector('#startvy').getBoundingClientRect().bottom && r.bottom <= document.querySelector('.flikar').getBoundingClientRect().top };
    });
    if (!f.amne) continue;
    assert.ok(f.fri, `${f.amne} syns helt när det har fokus`);
    sedda.add(f.amne);
  }
  assert.strictEqual(sedda.size, medTecken.length, 'alla ämnen nås');
});

test('U16: på en mycket låg skärm täcker knappen inte ämnena', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await oppna(t, 320, 256);
  await sida.evaluate(() => window.scrollTo(0, 500));
  assert.ok(await sida.evaluate(() => ['#startvy', '.pluggscen'].every((v) => document.querySelector(v).getBoundingClientRect().bottom <= 0)), 'knappen och scenen rullar undan');
});

test('U16: när ämnena rullar syns inget av dem mellan eller bakom texterna i randen överst', async (t) => {
  if (skal) return t.skip(skal);
  for (const [b, h] of [[390, 844], [320, 568], [1024, 768]]) {
    const sida = await oppna(t, b, h);
    for (const y of [0, 100, 182, 190, 215, 260, 330, 700]) {
      const m = await sida.evaluate((v) => {
        window.scrollTo(0, v);
        const scen = document.querySelector('.pluggscen').getBoundingClientRect();
        const inne = ['#borja', '#borja-hint'].map((s) => document.querySelector(s).getBoundingClientRect());
        // Under knappen och texten ska scenen ligga, inte ett ämne eller ett kort.
        const bakom = inne.map((r) => document.elementsFromPoint(r.left + 8, r.bottom - 3).find((e) => e.closest('.pluggscen, #kategoriform')));
        return { ryms: inne.every((r) => r.top >= 0 && r.bottom <= scen.bottom), scen: bakom.every((e) => e && e.closest('.pluggscen')) };
      }, y);
      assert.deepStrictEqual(m, { ryms: true, scen: true }, `${b}x${h}, rullat ${y}`);
    }
  }
});

test('U16: med dubbel textstorlek i webbläsaren ryms allt på bredden, och knappen täcker inte ämnena', async (t) => {
  if (skal) return t.skip(skal);
  const stor = await hamtaPlaywright().chromium.launch({ args: ['--blink-settings=defaultFontSize=32'] });
  t.after(() => stor.close());
  const sida = await (await stor.newContext({ viewport: { width: 320, height: 568 }, serviceWorkers: 'block' })).newPage();
  await sida.goto(bas + '/app/plugg.html');
  await sida.waitForSelector('#borja:not([disabled])', { timeout: 15000 });
  const m = await sida.evaluate(() => ({
    rot: getComputedStyle(document.documentElement).fontSize, bredd: document.documentElement.scrollWidth,
    lage: getComputedStyle(document.querySelector('#startvy')).position,
    rubrik: document.querySelector('h1').getBoundingClientRect().top, knapp: document.querySelector('#visa-installningar').getBoundingClientRect().bottom,
  }));
  assert.strictEqual(m.rot, '32px', 'webbläsaren har dubbel textstorlek');
  assert.ok(m.bredd <= 320, `sidan är ${m.bredd} px bred`);
  assert.notStrictEqual(m.lage, 'sticky');
  assert.ok(m.rubrik >= m.knapp, 'rubriken står under knappen Inställningar');
});

test('U17: talet överst är summan av ämnenas tal, och de gamla orden är borta', async (t) => {
  if (skal) return t.skip(skal);
  const nu = Date.now(), DAG = 864e5;
  const ids = medTecken.flatMap((k) => k.tecken);
  const lador = ids.slice(0, 40).map((id, i) => ({ id, lada: i % 5, nasta: nu + (i % 3 ? DAG : -DAG) }));
  const sida = await oppna(t, 390, 844, { valda: medTecken.map((k) => k.id), lador });
  const kan = lador.filter((k) => k.lada >= 2).length;
  assert.strictEqual(await sida.textContent('#kan-raknare'), `Du kan ${kan} av ${antalTecken} tecken`);
  const rader = await sida.locator('.amneskan').allTextContents();
  const tal = rader.map((r) => /^Kan (\d+) av (\d+)$/.exec(r).slice(1).map(Number));
  assert.strictEqual(tal.reduce((n, [a]) => n + a, 0), kan);
  assert.strictEqual(tal.reduce((n, [, a]) => n + a, 0), antalTecken);
  const paTur = lador.filter((k) => k.nasta <= nu).length;
  assert.strictEqual(await sida.textContent('#borja-hint'), `${paTur} kort att repetera, sedan nya tecken.`);
  assert.doesNotMatch(await sida.locator('#plugg').innerText(), /sitter|på tur/i);
});

test('U16: valda ämnen styr omgången, och utan ämnen går den inte att starta', async (t) => {
  if (skal) return t.skip(skal);
  const minst = medTecken.slice().sort((a, b) => a.tecken.length - b.tecken.length)[0];
  const sida = await oppna(t, 390, 844, { valda: [minst.id], lador: [] });
  assert.strictEqual(await sida.locator('.amnesrad input:checked').count(), 1);
  assert.match(await sida.textContent('#borja-hint'), /^Nya tecken/);
  await sida.click(`#amnesnamn-${minst.id}`); // hela raden går att trycka på
  assert.ok(await sida.isDisabled('#borja'));
  assert.match(await sida.textContent('#borja-hint'), /Kryssa i minst ett ämne/);
});

test('U16: efter Sluta plugga syns både framstegen överst och knappen', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await oppna(t, 390, 844);
  await sida.evaluate(() => window.scrollTo(0, 300));
  await sida.click('#borja');
  await sida.waitForSelector('#kortvy:not([hidden])');
  await sida.click('#avbryt');
  assert.ok(await helt(sida, '#kan-raknare'), 'framstegen syns');
  assert.ok(await helt(sida, '#borja'), 'knappen syns');
  assert.strictEqual(await sida.evaluate(() => document.activeElement.id), 'borja');
});

test('U16: tecknen med utkastmärke och länk till lexikonet finns kvar i en egen lista', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await oppna(t, 390, 844);
  await sida.click('#visa-tecken');
  const amne = sida.locator('#teckenlistor details').first();
  await amne.locator('summary').click();
  assert.strictEqual(await amne.locator('li').count(), medTecken[0].tecken.length);
  assert.ok(await amne.locator('a[href*="teckensprakslexikon"]').first().isVisible());
});

test('Smart läge: alla ämnen är med, vanliga och lätta tecken kommer först, och ämnesvalet finns kvar efteråt', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await oppna(t, 390, 844, { valda: ['djur'], lador: [] });
  assert.ok(!(await sida.isChecked('#smart')), 'av från början');
  await sida.click('#smartnamn');
  assert.strictEqual(await sida.textContent('#kategorier legend'), 'Alla ämnen är med');
  assert.ok(await sida.isDisabled('#amne-djur'));
  await sida.reload();
  await sida.waitForSelector('#borja:not([disabled])', { timeout: 15000 });
  assert.ok(await sida.isChecked('#smart'), 'valet är sparat');
  await sida.click('#borja');
  const forst = require('../app/smart.js').smartOrdning(medTecken.flatMap((k) => k.tecken).map((id) => ({ id })), require('../data/tecken.json'), require('../data/ordfrekvens.json').zipf);
  await sida.waitForSelector('#kortvy:not([hidden])');
  assert.strictEqual(await sida.textContent('#kortfraga'), `Nytt tecken: ${forst[0].id}`);
  await sida.click('#avbryt');
  await sida.click('#smartnamn');
  assert.ok(await sida.isEnabled('#amne-djur'));
  assert.deepStrictEqual(await sida.locator('.amnesrad input[name=kategori]:checked').evaluateAll((l) => l.map((e) => e.value)), ['djur']);
});

test('U16: Inställningar ligger bakom kugghjulet överst och valen sparas', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await oppna(t, 390, 844);
  assert.ok(await helt(sida, '#visa-installningar'), 'kugghjulet syns utan att rulla');
  assert.ok(!(await sida.isVisible('#vansterhant')), 'inställningarna är dolda tills de öppnas');
  await sida.click('#visa-installningar');
  await sida.check('#vansterhant');
  await sida.fill('#fartreglage', '0.75');
  assert.strictEqual(await sida.textContent('#fart-varde'), '75 %');
  await sida.click('#installningar .stang-ruta');
  assert.ok(!(await sida.isVisible('#vansterhant')));
  assert.strictEqual(await sida.evaluate(() => document.activeElement.id), 'visa-installningar', 'fokus går tillbaka till kugghjulet');
  await sida.reload();
  await sida.waitForSelector('#borja:not([disabled])', { timeout: 15000 });
  await sida.click('#visa-installningar');
  assert.ok(await sida.isChecked('#vansterhant'));
  assert.strictEqual(await sida.inputValue('#fartreglage'), '0.75');
  // Ett tryck utanför rutan stänger den.
  await sida.mouse.click(5, 5);
  assert.ok(!(await sida.isVisible('#vansterhant')));
  // Under en omgång syns inte kugghjulet.
  await sida.click('#borja');
  await sida.waitForSelector('#kortvy:not([hidden])');
  assert.ok(!(await sida.isVisible('#visa-installningar')));
});
