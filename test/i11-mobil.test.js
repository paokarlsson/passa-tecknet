'use strict';
// I11/M6: vyn Vilket tecken betyder ordet? (rutnätet 2x2 i app/plugg.html) ryms på 390x844 utan scroll,
// och ett svar går att välja och bekräfta med enbart tangentbordet. Playwright-delen hoppar över med ett
// tydligt skäl där webbläsaren saknas, som test/i11-forstoring.test.js.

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

/** Startar en omgång och svarar på kort tills ett ord-tecken-kort med rutnät visas. */
async function tillRutnat() {
  const ctx = await webblasare.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const sida = await ctx.newPage();
  sida.konsolfel = [];
  sida.on('pageerror', (e) => sida.konsolfel.push(String(e)));
  await sida.goto(bas + '/app/plugg.html');
  await sida.waitForSelector('#borja:not([disabled])', { timeout: 15000 });
  await sida.click('#borja');
  for (let n = 0; n < 4; n++) {
    await sida.waitForSelector('#kortvy:not([hidden])', { timeout: 5000 });
    if (await sida.isVisible('#plugg-rutnat')) return sida;
    await sida.click('#alternativ button');
    await sida.click('#nastakort');
  }
  throw new Error('inget kort med rutnät visades');
}

/** Elementets ruta i fönstret och om den ligger helt inom 390x844. */
const imFonstret = (sida, sel) => sida.evaluate((sel) => {
  const el = document.querySelector(sel);
  if (!el) return { finns: false };
  const r = el.getBoundingClientRect();
  return {
    finns: true, vanster: r.left, topp: r.top, hoger: r.right, botten: r.bottom, bredd: r.width, hojd: r.height,
    inom: r.width > 0 && r.height > 0 && r.left >= 0 && r.top >= 0 && r.right <= window.innerWidth && r.bottom <= window.innerHeight,
    fonster: [window.innerWidth, window.innerHeight],
  };
}, sel);

/** Har elementet i fokus en synlig kontur (:focus-visible med outline)? */
const synligtFokus = (sida) => sida.evaluate(() => {
  const el = document.activeElement;
  if (!el || el === document.body) return { ok: false, skal: 'inget fokus' };
  const s = getComputedStyle(el);
  const synlig = el.matches(':focus-visible') && s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) >= 2;
  return { ok: synlig, skal: `${el.id || el.textContent} outline ${s.outlineStyle} ${s.outlineWidth}`, text: el.textContent.trim() };
});

test('I11 mobil (390x844): rutnätet, A–D och Bekräfta ryms utan scroll', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await tillRutnat();
  if (!(await sida.isVisible('#plugg-rutnat'))) return t.skip('WebGL saknas, rutnätet visas inte');

  assert.strictEqual(await sida.evaluate(() => [window.scrollX, window.scrollY]).then((v) => v.join()), '0,0', 'sidan står längst upp');
  assert.deepStrictEqual(await sida.evaluate(() => [window.innerWidth, window.innerHeight]), [390, 844]);
  // Ingen sidled scroll.
  assert.ok(await sida.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'sidan scrollar i sidled');

  const alla = {};
  for (const [namn, sel] of [
    ['rutnätet', '#plugg-rutnat'], ['duken', '#rutnat-duk'], ['Bekräfta', '#valj'],
    ['A', '#plugg-rutnat .rutmarke[data-ruta="0"]'], ['B', '#plugg-rutnat .rutmarke[data-ruta="1"]'],
    ['C', '#plugg-rutnat .rutmarke[data-ruta="2"]'], ['D', '#plugg-rutnat .rutmarke[data-ruta="3"]'],
    ['knapp A', '#alternativ button[data-ruta="0"]'], ['knapp D', '#alternativ button[data-ruta="3"]'],
    ['förstora D', '#plugg-rutnat .forstora[data-ruta="3"]'],
  ]) {
    alla[namn] = await imFonstret(sida, sel);
    assert.ok(alla[namn].finns, `${namn} finns`);
    assert.ok(alla[namn].inom, `${namn} ligger inte helt inom 390x844 utan scroll: ${JSON.stringify(alla[namn])}`);
  }
  assert.strictEqual(await sida.evaluate(() => document.getElementById('valj').textContent), 'Bekräfta');
  assert.ok(await sida.isVisible('#valj'), 'Bekräfta syns');
  // 2x2: duken är kvadratisk och rutorna A–D ligger i två rader och två kolumner.
  assert.ok(Math.abs(alla.duken.bredd - alla.duken.hojd) < 2, 'duken är kvadratisk');
  assert.ok(alla.A.vanster < alla.B.vanster && alla.A.topp === alla.B.topp, 'B ligger höger om A');
  assert.ok(alla.C.topp > alla.A.topp && alla.D.vanster === alla.B.vanster, 'C och D ligger på andra raden');
  // Bekräfta är en tillräckligt stor knapp.
  assert.ok(alla.Bekräfta.hojd >= 44, 'Bekräfta är minst 44 px hög');
  // Efter svaret ryms Nästa också.
  await sida.click('#alternativ button[data-ruta="0"]');
  await sida.click('#valj');
  assert.ok((await imFonstret(sida, '#nastakort')).inom, 'Nästa ryms utan scroll');
  assert.deepStrictEqual(sida.konsolfel, []);
  await sida.context().close();
});

test('I11 mobil (390x844): välj och bekräfta med enbart Tab och Enter eller mellanslag', async (t) => {
  if (skal) return t.skip(skal);
  for (const tangent of ['Enter', ' ']) {
    const sida = await tillRutnat();
    if (!(await sida.isVisible('#plugg-rutnat'))) { await sida.context().close(); return t.skip('WebGL saknas, rutnätet visas inte'); }
    const kb = sida.keyboard;

    // Bekräfta är avstängd innan något är valt.
    assert.ok(await sida.isDisabled('#valj'), 'Bekräfta är avstängd utan val');

    // Fokus startar på ordet. Tab går vidare genom rutorna till Tecken B (inga musklick härifrån).
    const val = 1;
    let funnen = false;
    const besokta = [];
    for (let n = 0; n < 12 && !funnen; n++) {
      await kb.press('Tab');
      const f = await synligtFokus(sida);
      assert.ok(f.ok, `fokus syns inte: ${f.skal}`);
      besokta.push(f.text);
      funnen = await sida.evaluate((v) => document.activeElement.matches(`#alternativ button[data-ruta="${v}"]`), val);
    }
    assert.ok(funnen, `Tab nådde aldrig Tecken B (${besokta.join(' | ')})`);
    assert.ok((await imFonstret(sida, '#alternativ button[data-ruta="1"]')).inom, 'knappen med fokus ligger inom fönstret');
    await kb.press(tangent);
    assert.strictEqual(await sida.getAttribute('#alternativ button[data-ruta="1"]', 'aria-pressed'), 'true', 'Tecken B är valt');
    assert.ok(await sida.evaluate(() => document.querySelector('#plugg-rutnat .rutmarke[data-ruta="1"]').classList.contains('vald')), 'ruta B är markerad');
    assert.ok(await sida.isEnabled('#valj'), 'Bekräfta är på efter valet');

    // Tab vidare till Bekräfta (efter D) och bekräfta.
    let vidBekrafta = false;
    for (let n = 0; n < 6 && !vidBekrafta; n++) {
      await kb.press('Tab');
      const f = await synligtFokus(sida);
      assert.ok(f.ok, `fokus syns inte: ${f.skal}`);
      vidBekrafta = await sida.evaluate(() => document.activeElement.id === 'valj');
    }
    assert.ok(vidBekrafta, 'Tab nådde aldrig Bekräfta');
    assert.ok((await imFonstret(sida, '#valj')).inom, 'Bekräfta med fokus ligger inom fönstret');
    await kb.press(tangent);

    // Rätt eller fel visas: texten, en grön rätt ruta och, vid fel val, en röd ruta.
    const svar = await sida.evaluate(() => ({
      text: document.getElementById('kortinstruktion').textContent,
      ratt: [...document.querySelectorAll('#plugg-rutnat .rutmarke.ratt')].map((m) => m.dataset.ruta),
      fel: [...document.querySelectorAll('#plugg-rutnat .rutmarke.fel')].map((m) => m.dataset.ruta),
      nasta: !document.getElementById('nastakort').hidden,
      fokus: document.activeElement.id,
    }));
    assert.strictEqual(svar.ratt.length, 1, 'exakt en ruta är markerad som rätt');
    assert.ok(/^(Rätt!|Fel, rätt svar är tecken [A-D]\.)$/.test(svar.text), `rätt eller fel visas: ${svar.text}`);
    if (svar.ratt[0] === '1') { assert.strictEqual(svar.text, 'Rätt!'); assert.deepStrictEqual(svar.fel, []); }
    else {
      assert.deepStrictEqual(svar.fel, ['1']);
      assert.strictEqual(svar.text, `Fel, rätt svar är tecken ${'ABCD'[Number(svar.ratt[0])]}.`);
    }
    assert.ok(svar.nasta, 'Nästa visas');
    assert.strictEqual(svar.fokus, 'nastakort', 'fokus flyttas till Nästa');
    assert.ok((await synligtFokus(sida)).ok, 'Nästa har synligt fokus');
    // Svarsknapparna är låsta efter bekräftelsen.
    assert.strictEqual(await sida.locator('#alternativ button:disabled').count(), 4);
    assert.deepStrictEqual(sida.konsolfel, []);
    await sida.context().close();
  }
});
