'use strict';
// R11: den nya designen Scenen i hela appen: startskärmen, flikarna, spelet, Pluggkort och övningarna. Med ?design=vanlig är appen som förut.
// Samma mönster som i13-sidor.test.js: egen statisk server, axe-core och överhoppning när Playwright saknas.

const { test, before, after } = require('node:test');
const assert = require('node:assert');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { execSync } = require('node:child_process');
const { createRequire } = require('node:module');

const Design = require('../app/design.js');
const { harSettAlla } = require('./hjalp/plugg.js');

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
  '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.csv': 'text/csv; charset=utf-8',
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


/** Bokstäver, Meningar, Samtal och Möt tecknarna, och vad som syns när sidan är klar. */
const OVNINGAR = [['bokstaver.html', '#lasvy'], ['meningar.html', '#startvy'], ['samtal.html', '#samtalslista img'], ['personer.html', '.personkort .knapp']];

const lagring = () => { const m = {}; return { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = v; }, removeItem: (k) => { delete m[k]; } }; };

test('R11: designen är på från början, slås av och på i adressen och följer med mellan sidorna', () => {
  const l = lagring();
  assert.strictEqual(Design.valj('', l), true);
  assert.strictEqual(Design.valj('?design=annat', l), true);
  assert.strictEqual(Design.valj('?design=vanlig', l), false);
  assert.strictEqual(Design.valj('', l), false);
  assert.strictEqual(Design.valj('?design=scenen', l), true);
  assert.strictEqual(Design.valj('', l), true);
  assert.strictEqual(Design.valj('', null), true, 'fungerar utan lagring');
  assert.strictEqual(Design.valj('?design=vanlig', null), false, 'fungerar utan lagring');
});

test('R11: alla tio personer har en egen ordning av de fyra färgerna, och fyra personer får fyra olika', async () => {
  const { Personer } = await import('../motor/index.js');
  assert.deepStrictEqual(Object.keys(Design.PERSON).sort(), [...Personer.NAMN].sort());
  for (const o of Object.values(Design.PERSON)) assert.deepStrictEqual([...o].sort(), Object.keys(Design.FARGER).sort());
  for (const fyra of [['Alma', 'Lea', 'Kofi', 'Olle'], ['Ravi', 'Mei', 'Nora', 'Samir'], ['Ingrid', 'Olle', 'Kofi', 'Tage']]) {
    assert.strictEqual(new Set(Design.fyra(fyra)).size, 4);
  }
});

test('R11: i en hög duk får hela den kvadratiska bilden plats, och figuren står still när duken krymper', () => {
  const a = Design.plats({ zoom: 0.96 }, 390, 700, 48, 34, 20), b = Design.plats({ zoom: 0.96 }, 390, 600, 48, 34, 20);
  const V = 2 * 3.3 * Math.tan(10.5 * Math.PI / 180) / 1.22;
  // Var bildens mitt hamnar i dukens px, och hur många px en meter är.
  const px = (v, h) => h * v.zoom / V, mitt = (v, h) => h / 2 + v.skift * px(v, h);
  assert.ok(Math.abs(px(a, 700) - px(b, 600)) < 1e-6);
  assert.ok(Math.abs(mitt(a, 700) - mitt(b, 600)) < 1e-6);
  assert.ok(Math.abs(mitt(a, 700) - (48 + 20 + 195)) < 1e-6);
  // Närbilderna i spelet behåller sin egen sikte, och munnen siktar motorn på själv.
  assert.deepStrictEqual(Design.plats({ zoom: 1.5, sikte: [-0.03, 0.12, 0] }, 390, 700).sikte, [-0.03, 0.12, 0]);
  const mun = Design.plats({ zoom: 0.96, baraMunnen: true }, 390, 700, 48, 34, 20);
  assert.strictEqual(mun.sikte, undefined);
  assert.ok(Math.abs(mun.skift * 5.5 - a.skift * 1.22) < 1e-9);
});

test('R11: med ?design=vanlig är sidorna som förut', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await nySida();
  await sida.goto(bas + '/app/index.html?design=vanlig'); // valet följer med till de andra sidorna
  await sida.waitForSelector('.lageskort.plugg');
  assert.strictEqual(await sida.locator('.flikar, .scen').count(), 0);
  await sida.goto(bas + '/app/plugg.html');
  await sida.waitForSelector('.amnesrad .amneskan');
  assert.strictEqual(await sida.locator('.flikar, .amnesrad img').count(), 0);
  assert.match(await sida.textContent('#kan-raknare'), /^Du kan 0 av \d+ tecken$/);
  for (const [fil, vanta] of OVNINGAR) {
    await sida.goto(`${bas}/app/${fil}`);
    await sida.waitForSelector(vanta.replace(' img', ' button'), { state: 'visible' });
    assert.strictEqual(await sida.locator('.ovning, .blad, .pluggscen, .lageskort img').count(), 0, fil);
    assert.strictEqual(await sida.getAttribute('.tillbakapil', 'href'), './', fil);
  }
  assert.deepStrictEqual(sida.konsolfel, []);
  await sida.context().close();
});

test('R11: startskärmen, fliken Titta och vägen in i spelet', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await nySida();
  await sida.goto(bas + '/app/index.html');
  await sida.waitForSelector('#vinka');
  assert.strictEqual(await sida.getAttribute('#flik-spela', 'aria-current'), 'page');
  const vem = await sida.textContent('.scennamn');
  await sida.click('#vinka');
  assert.notStrictEqual(await sida.textContent('.scennamn'), vem, 'ett tryck byter person');
  await korAxe(sida, 'startskärmen');
  await sida.click('#flik-titta');
  assert.ok(await sida.isVisible('#blad-titta a[href="./personer.html"]'));
  assert.ok(await sida.isHidden('#lage-spel'));
  await korAxe(sida, 'Titta');
  await sida.goBack();
  assert.ok(await sida.isVisible('#lage-spel'));
  await sida.click('#lage-spel');
  assert.ok(await sida.isVisible('#spelinstallning'));
  assert.ok(await sida.isHidden('.flikar'));
  await sida.click('#tillbaka-start');
  assert.strictEqual(await sida.evaluate(() => document.activeElement.id), 'lage-spel');
  assert.ok(await sida.isVisible('.flikar'));
  await sida.context().close();
});

test('R11: Pluggkort med ämnesbilder, en fråga utan att rulla och svaret i båda riktningarna', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await nySida();
  await harSettAlla(sida.context());
  await sida.goto(bas + '/app/plugg.html');
  await sida.waitForSelector('#borja:enabled');
  await sida.locator('.amnesrad').last().scrollIntoViewIfNeeded();
  const saknas = await sida.evaluate(() => Promise.all([...document.images].map((b) => { b.loading = 'eager'; return b.decode().then(() => '', () => b.src); })).then((x) => x.filter(Boolean)));
  assert.deepStrictEqual(saknas, [], 'alla bilder finns');
  await korAxe(sida, 'ämnena');
  await sida.click('#borja'); // startknappen följer med när man rullar
  const sedda = new Set();
  for (let i = 0; i < 6 && sedda.size < 2; i++) {
    const rutnat = await sida.isVisible('#plugg-rutnat');
    const forsta = !sedda.has(rutnat); sedda.add(rutnat);
    const { hojd, botten, scen, blad } = await sida.evaluate((r) => {
      const ruta = (x) => document.querySelector(x).getBoundingClientRect();
      return { hojd: innerHeight, botten: ruta('#svarsblad').bottom, scen: ruta(r ? '#rutnat-duk' : '#plugg-duk').height, blad: ruta('#svarsblad').height };
    }, rutnat);
    assert.ok(botten <= hojd + 1, `svaren syns utan att rulla (${botten} av ${hojd})`);
    assert.ok(scen > blad, 'figuren har mer plats än svaren');
    if (forsta) await korAxe(sida, rutnat ? 'fyra tecknare' : 'en fråga');
    await sida.locator('#alternativ button').first().click({ position: { x: 60, y: rutnat ? 90 : 20 } });
    await sida.waitForSelector('#nastakort', { state: 'visible' });
    if (forsta) await korAxe(sida, rutnat ? 'fyra tecknare, svaret' : 'svaret');
    await sida.click('#nastakort');
  }
  assert.strictEqual(sedda.size, 2, 'båda riktningarna');
  await sida.click('#avbryt');
  await sida.waitForSelector('.flikar', { state: 'visible' });
  await sida.context().close();
});

test('R11: ingen vågrät rullning i 320 px', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await nySida({ viewport: { width: 320, height: 568 } });
  for (const [fil, vanta] of [['index.html', '#vinka'], ['plugg.html', '#borja:enabled'], ...OVNINGAR]) {
    await sida.goto(`${bas}/app/${fil}`);
    await sida.waitForSelector(vanta);
    assert.ok(await sida.evaluate(() => document.documentElement.scrollWidth <= innerWidth), fil);
  }
  await sida.context().close();
});

/** Från startskärmen till första överlämningen med Alva och Bo. */
async function startaMatch(sida, lage, sort = 'vanlig') {
  await sida.goto(bas + '/app/index.html');
  await sida.click(lage);
  const falt = sida.locator('#namnlista input');
  await falt.nth(0).fill('Alva');
  await falt.nth(1).fill('Bo');
  await sida.evaluate((id) => {
    const rutor = [...document.querySelectorAll('#sortbrickor input')];
    const vald = rutor.find((r) => r.value === id);
    if (!vald.checked) vald.click();
    for (const r of rutor) if (r !== vald && r.checked) r.click();
  }, sort);
}
const redo = (sida) => sida.click('#redo:not([aria-disabled])');
/** Svarar rätt eller fel på frågan som visas. */
const svara = (sida, ratt) => sida.evaluate((r) => {
  const f = window.__spel.fraga;
  [...document.querySelectorAll('#svar .svarsknapp')].find((b) => (b.dataset.id === f.tecken) === r).click();
}, ratt);
/** Personen fyller scenen, ligger ovanför bladet, och allt ryms utan att rulla. */
async function kollaScenen(sida, skarm) {
  const m = await sida.evaluate(() => {
    const r = (x) => document.querySelector(x).getBoundingClientRect();
    return { b: innerWidth, h: innerHeight, sida: document.documentElement.scrollWidth, sidh: document.documentElement.scrollHeight, duk: r('#duk').width, scen: r('#spelscen').width, blad: r('#spelblad').bottom,
      farg: getComputedStyle(document.body).backgroundColor, vill: document.documentElement.style.getPropertyValue('--scen') };
  });
  assert.ok(m.sida <= m.b, `${skarm}: ingen vågrät rullning`);
  assert.ok(m.sidh <= m.h + 1 && m.blad <= m.h + 1, `${skarm}: ryms (${m.sidh} av ${m.h})`);
  assert.strictEqual(Math.round(m.duk), Math.round(m.scen), `${skarm}: duken fyller scenen`);
  const [r, g, b] = m.farg.match(/\d+/g).map(Number);
  assert.strictEqual('#' + [r, g, b].map((x) => x.toString(16).padStart(2, '0')).join(''), m.vill, `${skarm}: scenens färg`);
}

test('R11: matchen med bomb: överlämningen, frågan, fel svar och smällen', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await nySida({ reducedMotion: 'reduce' });
  await startaMatch(sida, '#lage-spel');
  await korAxe(sida, 'spelarna');
  await sida.click('#starta');
  await sida.waitForSelector('#passa', { state: 'visible' });
  const farg = () => sida.evaluate(() => document.documentElement.style.getPropertyValue('--scen'));
  const vem = (await sida.textContent('#passaText')).split(' ')[0];
  assert.strictEqual(await farg(), Design.radfarg(['Alva', 'Bo'].indexOf(vem)), 'spelarens färg');
  await korAxe(sida, 'överlämningen');
  await redo(sida);
  assert.strictEqual(await farg(), Design.farg(await sida.textContent('#personnamn')), 'personens färg');
  assert.strictEqual(await sida.textContent('#uppgift'), 'Vilket ord är tecknet?');
  await kollaScenen(sida, 'frågan');
  await korAxe(sida, 'frågan');
  await svara(sida, false);
  await kollaScenen(sida, 'fel svar');
  await korAxe(sida, 'fel svar');
  await sida.evaluate(() => Object.assign(window.__spel.bomb, { stubin: 30000, kvar: 50, startad: performance.now() }));
  await sida.waitForSelector('#spelvy.smallt #small-vem');
  assert.match(await sida.textContent('#small-vem'), /tappade ett liv/);
  assert.ok(await sida.isVisible('#tillsammans'), 'alla gör tecknet tillsammans');
  await kollaScenen(sida, 'smällen');
  await korAxe(sida, 'smällen');
  await sida.context().close();
});

test('R11: hemlig omröstning: frågan med insatserna, allas svar och resultatet i spelarnas färger', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await nySida({ reducedMotion: 'reduce' });
  await startaMatch(sida, '#lage-rost');
  await sida.click('label[for="antal-5"]');
  await sida.click('#starta');
  for (let fraga = 0; fraga < 5; fraga++) {
    for (let i = 0; i < 2; i++) {
      await redo(sida);
      if (!fraga && !i) await kollaScenen(sida, 'omröstningen');
      const alva = (await sida.textContent('#poang-namn')) === 'Alva';
      await svara(sida, alva);
      if (!fraga && !i) await korAxe(sida, 'omröstningen');
      await sida.click('.insats[data-insats="2"]');
    }
    if (!fraga) assert.match(await sida.textContent('#passaText'), /Alla har svarat/);
    await redo(sida);
    if (!fraga) { await kollaScenen(sida, 'allas svar'); await korAxe(sida, 'allas svar'); }
    await sida.click('#nasta:not([aria-disabled])');
  }
  await sida.waitForSelector('#slut', { state: 'visible' });
  assert.strictEqual(await sida.textContent('#slutText'), 'Alva vann!');
  assert.strictEqual(await sida.evaluate(() => document.documentElement.style.getPropertyValue('--scen')), Design.radfarg(0));
  await korAxe(sida, 'resultatet');
  await sida.context().close();
});

test('R11: alla sorter ryms på en liten mobil, i liggande läge och med duken över hela scenen', async (t) => {
  if (skal) return t.skip(skal);
  await Promise.all([[320, 568], [844, 390]].map(async ([width, height]) => {
    const sida = await nySida({ viewport: { width, height }, reducedMotion: 'reduce' });
    await sida.addInitScript(() => localStorage.removeItem('passa-tecknet-match')); // annars kommer frågan om den pausade matchen
    for (const sort of ['udda', 'bokstavera', 'vadsager', 'fragaellerinte', 'svaraitecken']) {
      await startaMatch(sida, '#lage-spel', sort);
      await sida.click('#starta');
      await redo(sida);
      await kollaScenen(sida, `${sort} ${width}`);
    }
    assert.deepStrictEqual(sida.konsolfel, []);
    await sida.context().close();
  }));
});

/** Personen fyller scenen, bladet ryms på skärmen, och sidan har personens färg. */
async function kollaOvning(sida, skarm, vem) {
  await sida.evaluate(() => new Promise((k) => requestAnimationFrame(() => requestAnimationFrame(k))));
  const m = await sida.evaluate(() => {
    const r = (x) => document.querySelector(x).getBoundingClientRect();
    const [duk, scen, blad] = [r('#lasvy .talar, #lasvy #duk'), r('#lasvy .scenyta'), r('#lasvy .blad')];
    const c = getComputedStyle(document.body).backgroundColor.match(/\d+/g).map((x) => Number(x).toString(16).padStart(2, '0'));
    return { b: innerWidth, h: innerHeight, sida: document.documentElement.scrollWidth, duk: duk.width, dukh: duk.height, scen: scen.width, botten: blad.bottom, farg: '#' + c.slice(0, 3).join('') };
  });
  assert.ok(m.sida <= m.b, `${skarm}: ingen vågrät rullning`);
  assert.ok(m.botten <= m.h + 1, `${skarm}: ryms (${m.botten} av ${m.h})`);
  assert.strictEqual(Math.round(m.duk), Math.round(m.scen), `${skarm}: duken fyller scenen`);
  assert.ok(m.dukh > 200, `${skarm}: personen får plats (${m.dukh})`);
  if (vem) assert.strictEqual(m.farg, Design.farg(vem), `${skarm}: personens färg`);
}
const vem = (sida) => sida.getAttribute('#duk', 'data-person');
const oppna = async (sida, i) => { await sida.goto(`${bas}/app/${OVNINGAR[i][0]}`); await sida.waitForSelector(OVNINGAR[i][1], { state: 'visible' }); };

test('R11: Bokstäver: alla bokstäver, ett ord, en fråga med svar och resultatet', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await nySida({ reducedMotion: 'reduce' });
  await oppna(sida, 0);
  assert.strictEqual(await sida.getAttribute('.tillbakapil', 'href'), './plugg.html');
  await kollaOvning(sida, 'alla bokstäver', await vem(sida));
  await korAxe(sida, 'alla bokstäver');
  await sida.fill('#ordet', 'Alva');
  await sida.click('#visa');
  assert.strictEqual(await sida.locator('.blad .ruta').count(), 4);
  await sida.click('#trana-bokstaver');
  await kollaOvning(sida, 'bokstavsfrågan', await vem(sida));
  await korAxe(sida, 'bokstavsfrågan');
  const facit = await sida.getAttribute('#duk', 'data-text');
  await sida.locator('#alternativ button').filter({ hasNotText: facit }).first().click();
  await kollaOvning(sida, 'bokstavens svar');
  await korAxe(sida, 'bokstavens svar');
  for (let i = 1; i < 10; i++) {
    await sida.click('#nasta');
    await sida.waitForTimeout(360); // spärren mot dubbeltryck
    await sida.locator('#alternativ button').first().click();
  }
  await sida.click('#nasta');
  assert.match(await sida.textContent('.sluttopp #slut-rubrik'), /av 10 rätt/);
  assert.ok(await sida.isVisible('#slutvy .blad #igen'));
  await korAxe(sida, 'bokstävernas resultat');
  await sida.context().close();
});

test('R11: Meningar: förstasidan, frågan och svaret', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await nySida({ reducedMotion: 'reduce' });
  await oppna(sida, 1);
  assert.ok(await sida.evaluate(() => document.querySelector('.pluggbild').decode().then(() => true, () => false)), 'bilden finns');
  await korAxe(sida, 'Meningars förstasida');
  await sida.click('#borja');
  await kollaOvning(sida, 'meningen', await vem(sida));
  await korAxe(sida, 'meningen');
  while (!await sida.isVisible('#besked')) {
    await sida.locator('#alternativ button:visible').first().click();
    await sida.waitForTimeout(360);
  }
  await kollaOvning(sida, 'meningens svar', await vem(sida));
  await korAxe(sida, 'meningens svar');
  await sida.context().close();
});

test('R11: Samtal: affischerna, samtalet i den tecknandes färg, frågan och hela samtalet', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await nySida({ reducedMotion: 'reduce' });
  await oppna(sida, 2);
  assert.strictEqual(await sida.getAttribute('.tillbakapil', 'href'), './#titta');
  const saknas = await sida.evaluate(() => Promise.all([...document.images].map((b) => b.decode().then(() => '', () => b.src))).then((x) => x.filter(Boolean)));
  assert.deepStrictEqual(saknas, [], 'varje samtal har en bild');
  await korAxe(sida, 'samtalen');
  await sida.click('[data-id="pa-taget"]');
  await kollaOvning(sida, 'samtalet', 'Alma');
  await korAxe(sida, 'samtalet');
  await sida.click('#framat');
  await sida.click('#framat');
  assert.strictEqual(await sida.textContent('#vem'), 'Kofi');
  await kollaOvning(sida, 'nästa person', 'Kofi');
  await sida.click('#till-fragor');
  await kollaOvning(sida, 'samtalets fråga');
  for (let i = 0; i < 3; i++) {
    await sida.waitForTimeout(360);
    await sida.locator('#alternativ button').first().click();
    if (!i) { await kollaOvning(sida, 'samtalets svar'); await korAxe(sida, 'samtalets svar'); }
    await sida.click('#nasta');
  }
  assert.ok(await sida.isVisible('#manus'));
  await korAxe(sida, 'hela samtalet');
  await sida.click('#annat');
  assert.strictEqual(await sida.locator('#samtalslista .lageskort img').count(), 3, 'bilderna finns kvar');
  assert.strictEqual(await sida.evaluate(() => document.documentElement.style.getPropertyValue('--scen')), '#ffffff');
  await sida.context().close();
});

test('R11: Möt tecknarna: kort i personernas färger, och personen som berättar', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await nySida({ reducedMotion: 'reduce' });
  await oppna(sida, 3);
  const kort = await sida.evaluate(() => [...document.querySelectorAll('.personkort')].map((k) => [k.querySelector('h2').textContent, k.style.getPropertyValue('--rad')]));
  assert.strictEqual(kort.length, 10);
  for (const [namn, farg] of kort) assert.strictEqual(farg, Design.farg(namn), namn);
  await korAxe(sida, 'korten');
  await sida.locator('.personkort', { hasText: 'Mei' }).click({ position: { x: 300, y: 60 } }); // hela kortet går att trycka på
  await kollaOvning(sida, 'Mei berättar', 'Mei');
  await korAxe(sida, 'Mei berättar');
  await sida.click('#nasta');
  await kollaOvning(sida, 'svaret', 'Mei');
  await sida.click('#avbryt');
  assert.ok(await sida.isVisible('#personlista'));
  await sida.context().close();
});

test('R11: övningarna ryms på en liten mobil och i liggande läge', async (t) => {
  if (skal) return t.skip(skal);
  await Promise.all([[320, 568], [844, 390]].map(async ([width, height]) => {
    const sida = await nySida({ viewport: { width, height }, reducedMotion: 'reduce' });
    await oppna(sida, 0);
    await sida.click('#trana-ord');
    await kollaOvning(sida, `ord ${width}`);
    await sida.locator('#alternativ button').first().click();
    await kollaOvning(sida, `ordets svar ${width}`);
    await oppna(sida, 1);
    await sida.click('#borja');
    await kollaOvning(sida, `mening ${width}`);
    await oppna(sida, 2);
    await sida.locator('#samtalslista button').first().click();
    await kollaOvning(sida, `samtal ${width}`);
    await sida.click('#till-fragor');
    await kollaOvning(sida, `fråga ${width}`);
    await oppna(sida, 3);
    await sida.locator('.personkort .knapp').first().click();
    await kollaOvning(sida, `person ${width}`);
    assert.deepStrictEqual(sida.konsolfel, []);
    await sida.context().close();
  }));
});

test('R11: textsidorna följer den nya designen och går att använda', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await nySida();
  for (const fil of ['om', 'tycktill', 'svarast', 'sjalvtest', 'klassrum', 'granska']) {
    await sida.goto(`${bas}/app/${fil}.html`);
    assert.match(await sida.evaluate(() => getComputedStyle(document.querySelector('h1')).fontFamily), /Onest/, fil);
    assert.strictEqual(await sida.locator('.emblem:visible').count(), 0, `${fil}: den gamla loggan syns inte`);
    await korAxe(sida, fil);
  }
  await sida.context().close();
});
