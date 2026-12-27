'use strict';
// Helskärm och installation: knappen och raden på startskärmen, helskärm som följer med mellan sidorna,
// och att inget hamnar under klockan eller strecket längst ner när appen är öppnad från hemskärmen.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { execSync } = require('node:child_process');
const { createRequire } = require('node:module');

const ROT = path.join(__dirname, '..');
const APP = path.join(ROT, 'app');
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

const SIDOR = fs.readdirSync(APP).filter((f) => f.endsWith('.html'));

test('alla sidor går att visa över hela skärmen och laddar helskarm.js', () => {
  for (const f of SIDOR) {
    const t = fs.readFileSync(path.join(APP, f), 'utf8');
    assert.match(t, /<meta name="viewport" content="[^"]*viewport-fit=cover">/, f);
    assert.match(t, /<meta name="apple-mobile-web-app-capable" content="yes">/, f);
    assert.match(t, /<link rel="manifest" href="manifest.webmanifest">/, f);
    assert.match(t, /<link rel="apple-touch-icon" href="ikoner\/vinken-180.png">/, f);
    assert.match(t, /<script src="\.\/helskarm\.js"><\/script>/, f);
  }
});

let server; let webblasare; let bas; let skal = null;

test.before(async () => {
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
test.after(async () => { if (webblasare) await webblasare.close(); if (server) server.close(); });

async function oppna(t, val = {}, fore) {
  const kontext = await webblasare.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', ...val });
  t.after(() => kontext.close());
  const sida = await kontext.newPage();
  if (fore) await sida.addInitScript(fore);
  return sida;
}
const start = async (sida, adress = 'index.html') => { await sida.goto(bas + adress); await sida.waitForSelector('#vinka'); };
const iHelskarm = (sida, vill) => sida.waitForFunction((v) => Boolean(document.fullscreenElement) === v, vill);

test('knappen slår på helskärm, den kommer tillbaka på nästa sida, och den som lämnar den slipper den', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await oppna(t);
  await start(sida);
  const knapp = sida.locator('#helskarm');
  assert.strictEqual(await knapp.getAttribute('aria-label'), 'Helskärm');
  await knapp.click();
  await iHelskarm(sida, true);
  await sida.waitForFunction(() => document.querySelector('#helskarm').getAttribute('aria-label') === 'Lämna helskärm');

  // Webbläsaren lämnar helskärm vid sidbytet. Första trycket på nästa sida tar tillbaka den.
  await sida.click('#flik-plugga');
  await sida.waitForSelector('#borja:enabled');
  await iHelskarm(sida, false);
  await sida.locator('#smartkort input').click();
  await iHelskarm(sida, true);

  await sida.evaluate(() => document.exitFullscreen());
  await iHelskarm(sida, false);
  await sida.waitForFunction(() => sessionStorage.getItem('passa-tecknet:helskarm') === null);
  await sida.locator('#smartkort input').click();
  await sida.waitForTimeout(300);
  assert.strictEqual(await sida.evaluate(() => Boolean(document.fullscreenElement)), false);
});

test('i den installerade appen finns varken knappen eller raden', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await oppna(t, {}, () => {
    const vanlig = window.matchMedia.bind(window);
    window.matchMedia = (f) => (f.includes('display-mode: fullscreen') ? { matches: true, addEventListener() {} } : vanlig(f));
  });
  await start(sida);
  assert.deepStrictEqual(await sida.evaluate(() => ['helskarm', 'installera'].map((id) => document.getElementById(id).hidden)), [true, true]);
});

test('Installera appen visar webbläsarens ruta när den finns, och försvinner när appen är installerad', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await oppna(t);
  await start(sida);
  assert.strictEqual(await sida.locator('#installera').isVisible(), false, 'utan webbläsarens ruta finns inget att trycka på');
  const hindrad = await sida.evaluate(() => {
    const e = new Event('beforeinstallprompt', { cancelable: true });
    window.visad = 0;
    e.prompt = async () => { window.visad++; };
    e.userChoice = Promise.resolve({ outcome: 'accepted' });
    window.dispatchEvent(e);
    return e.defaultPrevented;
  });
  assert.strictEqual(hindrad, true);
  await sida.click('#installera');
  await sida.waitForSelector('#installera', { state: 'hidden' });
  assert.strictEqual(await sida.evaluate(() => window.visad), 1);
});

test('på iPhone visar Installera appen stegen via Dela', async (t) => {
  if (skal) return t.skip(skal);
  const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
  for (const [width, height] of [[390, 844], [320, 568]]) {
    const sida = await oppna(t, { userAgent: iphone, viewport: { width, height } });
    await start(sida);
    await sida.click('#installera');
    const m = await sida.locator('#installeraDialog').evaluate((d) => ({ text: d.innerText, ryms: d.scrollHeight <= d.clientHeight + 1 && d.scrollWidth <= d.clientWidth }));
    assert.match(m.text, /Lägg till på hemskärmen/);
    assert.ok(m.ryms, `rutan ryms på ${width}x${height}`);
    await sida.click('#installera-stang');
    assert.strictEqual(await sida.locator('#installeraDialog').isVisible(), false);
  }
});

/** Vyerna där något ligger högst upp eller längst ner på skärmen. */
const VYER = [
  ['index.html', (s) => s.waitForSelector('#vinka')],
  ['index.html', async (s) => { await s.waitForSelector('#vinka'); await s.click('#lage-spel'); }],
  ['index.html#titta', (s) => s.waitForSelector('#vinka')],
  ['plugg.html', (s) => s.waitForSelector('#borja:enabled')],
  ['plugg.html', async (s) => { await s.waitForSelector('#borja:enabled'); await s.evaluate(() => scrollTo(0, 330)); }],
  ['plugg.html', async (s) => { await s.click('#borja'); await s.waitForSelector('#kortvy:not([hidden])'); }],
  ...SIDOR.filter((f) => f !== 'index.html' && f !== 'plugg.html').map((f) => [f, (s) => s.waitForTimeout(700)]),
];
test('från hemskärmen: inget att trycka på eller läsa hamnar under klockan, och det som ligger fast nertill går fritt från strecket', async (t) => {
  if (skal) return t.skip(skal);
  const vy = async ([adress, redo], i) => {
    const sida = await oppna(t);
    const cdp = await sida.context().newCDPSession(sida);
    await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 47, bottom: 34 } });
    await sida.goto(bas + adress);
    await redo(sida);
    const fel = await sida.evaluate(() => {
      const ut = [];
      const syns = (e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true });
      // Text mäts där den står, utan luften runt om.
      const ruta = (e) => { if (!e.matches('h1,.ingress')) return e.getBoundingClientRect(); const o = document.createRange(); o.selectNodeContents(e); return o.getBoundingClientRect(); };
      const namn = (e) => `${e.tagName}#${e.id} ${e.textContent.trim().slice(0, 30)}`;
      const fast = (e) => { for (let p = e; p && p !== document.body; p = p.parentElement) if (/fixed|sticky/.test(getComputedStyle(p).position)) return true; return false; };
      for (const e of document.querySelectorAll('h1,a,button,input,select,.ingress')) {
        if (!syns(e) || e.closest('.sr') || e.id === 'vinka') continue; // vinka är själva scenen, som ska gå hela vägen upp
        const r = ruta(e);
        if (r.width < 2 || r.height < 2) continue;
        if ((scrollY === 0 || (fast(e) && !e.closest('.pluggscen'))) && r.top < 47 && r.bottom > 0) ut.push('under klockan: ' + namn(e));
        if (fast(e) && e.matches('button,a') && r.top < innerHeight && r.bottom > innerHeight - 34) ut.push('under strecket: ' + namn(e));
      }
      const rubrik = ruta(document.querySelector('h1'));
      const ingress = [...document.querySelectorAll('.ingress')].find(syns);
      if (ingress && rubrik.height > 2 && scrollY === 0 && ruta(ingress).top < rubrik.bottom - 6) ut.push('ingressen ligger på rubriken');
      return ut;
    });
    await sida.close();
    return fel.length ? `${i} ${adress}: ${fel.join(', ')}` : null;
  };
  const fel = [];
  const ko = VYER.map((v, i) => [v, i]);
  await Promise.all([1, 2].map(async () => { for (let v = ko.shift(); v; v = ko.shift()) fel.push(await vy(...v)); }));
  assert.deepStrictEqual(fel.filter(Boolean), []);
});

test('Chrome tycker att den byggda sajten går att installera', async (t) => {
  if (skal) return t.skip(skal);
  const os = require('node:os');
  const { execFileSync } = require('node:child_process');
  const ut = fs.mkdtempSync(path.join(os.tmpdir(), 'passa-sajt-'));
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'passa-profil-'));
  execFileSync('node', [path.join(ROT, 'verktyg/bygg-sajt.mjs'), ut], { cwd: ROT, stdio: 'pipe' });
  const s = http.createServer((req, res) => {
    let u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (u.endsWith('/')) u += 'index.html';
    fs.readFile(path.join(ut, path.normalize(u)), (fel, data) => { res.writeHead(fel ? 404 : 200, { 'content-type': TYPER[path.extname(u)] || 'application/octet-stream' }); res.end(data); });
  });
  await new Promise((r) => s.listen(0, '127.0.0.1', r));
  // En egen profil: i ett privat fönster går inget att installera.
  const kontext = await hamtaPlaywright().chromium.launchPersistentContext(profil, { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  t.after(async () => { await kontext.close(); s.close(); for (const m of [ut, profil]) fs.rmSync(m, { recursive: true, force: true }); });
  const sida = await kontext.newPage();
  await sida.goto(`http://localhost:${s.address().port}/`);
  await sida.evaluate(() => navigator.serviceWorker.ready.then(() => 1));
  const cdp = await kontext.newCDPSession(sida);
  assert.deepStrictEqual((await cdp.send('Page.getAppManifest')).errors, []);
  assert.deepStrictEqual((await cdp.send('Page.getInstallabilityErrors')).installabilityErrors, []);
});
