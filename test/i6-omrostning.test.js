'use strict';
// I6: Hemlig omröstning, det lugna läget som i Passa flaggan. Motorn (app/omrostning.js) och skärmarna.
const { test, before, after, afterEach } = require('node:test');
const assert = require('node:assert');
const { tryckGenast, genast, stangKvar } = require('./genast.js');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { execSync } = require('node:child_process');
const { createRequire } = require('node:module');
const { valjSort, valdSort } = require('./hjalp/sort.js');
const { taMobilen } = require('./hjalp/match.js');

const ROT = path.join(__dirname, '..');
const S = require('../app/spel.js');
const O = require('../app/omrostning.js');
const HTML = fs.readFileSync(path.join(ROT, 'app/index.html'), 'utf8');

// ---- Motorn ----

const TRIO = [{ namn: 'Ada', grupp: 'Lätt' }, { namn: 'Bo', grupp: 'Medel' }, { namn: 'Cy', grupp: 'Svår' }];
const ny = (o = {}) => O.ny({ spelare: TRIO, fragor: 3, slump: S.skapaSlump(1), ...o });
/** Alla svarar: rätt eller fel enligt rattFor(namn), med samma insats. */
function allaSvarar(o, rattFor, insats = 2) {
  while (o.fas === 'lamna') { const n = O.valjare(o).namn; O.visaFragan(o); assert.ok(O.las(o, rattFor(n) ? 'ratt' : 'fel', insats)); }
}

test('I6: alla svarar i tur och ordning innan svaren visas', () => {
  const o = ny(), sett = [];
  while (o.fas === 'lamna') {
    sett.push(O.valjare(o).namn);
    assert.strictEqual(O.las(o, 'ratt', 1), false, 'svarar inte innan frågan visas');
    O.visaFragan(o);
    assert.strictEqual(O.avsloja(o, 'ratt'), null, 'inget avslöjas i förtid');
    O.las(o, 'ratt', 1);
  }
  assert.deepStrictEqual(sett.sort(), ['Ada', 'Bo', 'Cy']);
  assert.strictEqual(o.fas, 'klara');
  assert.strictEqual(o.resultat, null);
  O.avsloja(o, 'ratt');
  assert.strictEqual(o.fas, 'visa');
});

test('I6: rätt ger insatsen, fel drar av den, och insatsen är 1–3', () => {
  const o = ny();
  O.visaFragan(o);
  for (const i of [0, 4, 1.5, '2', undefined]) assert.strictEqual(O.las(o, 'ratt', i), false, String(i));
  assert.strictEqual(O.las(o, null, 2), false, 'utan svar går det inte att satsa');
  o.fas = 'lamna';
  allaSvarar(o, (n) => n !== 'Bo', 3);
  assert.deepStrictEqual(O.avsloja(o, 'ratt').map((r) => r.poang), [3, -3, 3]);
  assert.strictEqual(O.avsloja(o, 'ratt'), null, 'poängen räknas en gång');
  assert.deepStrictEqual(o.spelare.map((s) => [s.poang, s.ratt]), [[3, 1], [-3, 0], [3, 1]]);
  assert.strictEqual(O.andringText(3), '+3');
  assert.strictEqual(O.andringText(-3), '−3');
});

test('I6: den som svarar först byts varje fråga, och matchen slutar efter valt antal', () => {
  const o = ny(), forst = [];
  for (let i = 0; i < 3; i++) {
    assert.strictEqual(o.nr, i + 1);
    forst.push(O.valjare(o).namn);
    allaSvarar(o, (n) => n !== 'Cy');
    O.avsloja(o, 'ratt');
    O.nasta(o);
  }
  assert.strictEqual(new Set(forst).size, 3);
  assert.strictEqual(o.fas, 'slut');
  assert.deepStrictEqual(O.topplista(o).map((s) => [s.namn, s.placering]), [['Ada', 1], ['Bo', 1], ['Cy', 3]]);
  assert.strictEqual(O.vinstskal(O.topplista(o)), 'Lika många poäng: 6.');
});

test('I6: frågorna kommer från snittet av nivåerna, avrundat nedåt', () => {
  const g = (...l) => O.gemensamGrupp(l, S.NIVAGRUPPER);
  assert.strictEqual(g('Lätt', 'Lätt'), 'Lätt');
  assert.strictEqual(g('Lätt', 'Medel'), 'Lätt');
  assert.strictEqual(g('Lätt', 'Svår'), 'Medel');
  assert.strictEqual(g('Svår', 'Svår', 'Medel'), 'Medel');
  assert.strictEqual(g('Svår', 'Svår'), 'Svår');
});

test('I6: en sparad match fortsätter, ett halvfärdigt svar visas inte för någon annan, och trasig data ger null', () => {
  const o = ny();
  O.visaFragan(o); O.las(o, 'ratt', 2); O.visaFragan(o);
  const kopia = () => JSON.parse(JSON.stringify(o));
  const p = O.ladda(kopia());
  assert.strictEqual(p.fas, 'lamna');
  assert.strictEqual(O.valjare(p).namn, O.valjare(o).namn);
  assert.strictEqual(O.antalSvar(p), 1);
  allaSvarar(p, () => true, 1); O.avsloja(p, 'ratt');
  assert.strictEqual(p.resultat.reduce((a, r) => a + r.poang, 0), 4);
  assert.strictEqual(O.ladda(JSON.parse(JSON.stringify(p))).fas, 'visa');
  const trasig = [null, {}, { fas: 'x' }, { spelare: [] }, { ordning: [0, 0, 1] }, { tur: 2 }, { svar: [] }, { nr: 9 }, { totalt: 0 }, { fas: 'klara' }];
  for (const t of trasig) assert.strictEqual(O.ladda(t && Object.keys(t).length ? { ...kopia(), ...t } : t), null, JSON.stringify(t));
});

test('I6: allas svar räknas i statistiken och loggen, och ett missat tecken hamnar bland dem att öva', () => {
  const lagring = { d: {}, getItem(k) { return this.d[k] ?? null; }, setItem(k, v) { this.d[k] = String(v); }, removeItem(k) { delete this.d[k]; } };
  const Statistik = globalThis.Statistik || require('../app/statistik.js');
  const Larlogg = globalThis.Larlogg || require('../app/larlogg.js');
  assert.ok(Statistik && Larlogg);
  const recept = JSON.parse(fs.readFileSync(path.join(ROT, 'data/tecken.json'), 'utf8'));
  const spel = S.nyttSpel({ recept, slump: S.skapaSlump(4), rundor: 5, spelare: ['Alla'], tidsgrans: 'av', nivaPerSpelare: ['Medel'], statistikLagring: lagring });
  const f = S.nastaFraga(spel), fel = f.alternativ.find((x) => x !== f.tecken), kvar = spel.spelare[0].lek.length;
  assert.strictEqual(S.svaraAlla(spel, [f.tecken, fel, f.tecken]), f.tecken);
  assert.strictEqual(S.svaraAlla(spel, [fel]), null, 'bara en gång');
  assert.deepStrictEqual(Larlogg.las(lagring).map((r) => [r.id, r.ratt]), [[f.tecken, true], [f.tecken, false], [f.tecken, true]]);
  assert.deepStrictEqual(spel.missade, [f.tecken]);
  assert.strictEqual(spel.spelare[0].lek.length, kvar, 'tecknet kommer inte tillbaka i matchen');
  assert.ok(S.nastaFraga(spel), 'nästa fråga går att dra');
});

test('I6: reglerna stämmer med motorn', () => {
  const r = HTML.slice(HTML.indexOf('id="regler-rost"'), HTML.indexOf('id="regler-bomb"'));
  const insatser = O.INSATSER.map((i) => i.poang);
  assert.ok(r.includes(`Satsa ${insatser[0]}–${insatser[insatser.length - 1]} poäng`));
  const val = [...HTML.matchAll(/name="antal-fragor" id="antal-(\d+)" value="(\d+)"( checked)?/g)];
  assert.deepStrictEqual(val.map((v) => Number(v[2])), [...O.ANTAL]);
  assert.strictEqual(Number(val.find((v) => v[3])[2]), O.ANTAL_STANDARD);
  for (const [v, svar] of [['5', 5], ['15', 15], ['7', 10], [null, 10]]) assert.strictEqual(O.tolkaAntal(v), svar);
});

// ---- Sidan ----

function hamtaPlaywright() {
  try { return require('playwright'); } catch { /* prova global */ }
  try {
    const glob = execSync('npm root -g', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    return createRequire(path.join(glob, 'noop.js'))('playwright');
  } catch { return null; }
}
const TYPER = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8' };
const ARG = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
let server; let pw; let webblasare; let bas; let skal = null;

before(async () => {
  pw = hamtaPlaywright();
  if (!pw) { skal = 'Playwright saknas'; return; }
  try { webblasare = await pw.chromium.launch({ args: ARG }); } catch (e) { skal = 'Chromium startar inte'; return; }
  server = http.createServer((req, res) => {
    const fil = path.normalize(path.join(ROT, decodeURIComponent(new URL(req.url, 'http://x').pathname)));
    fs.readFile(fil, (fel, data) => {
      if (fel) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { 'content-type': TYPER[path.extname(fil)] || 'application/octet-stream' });
      res.end(data);
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  bas = `http://127.0.0.1:${server.address().port}`;
});
afterEach(() => stangKvar(webblasare));
after(async () => {
  if (webblasare) await webblasare.close();
  if (server) await new Promise((r) => server.close(r));
});

async function starta({ bredd = 390, hojd = 844, namn = ['Ada', 'Bo'], sort, wl = webblasare } = {}) {
  const ctx = await wl.newContext({ viewport: { width: bredd, height: hojd }, serviceWorkers: 'block' });
  const sida = await ctx.newPage();
  sida.konsolfel = [];
  sida.on('pageerror', (e) => sida.konsolfel.push(String(e)));
  await sida.goto(bas + '/app/index.html');
  await sida.click('#lage-rost');
  await sida.waitForSelector('#spelinstallning:not([hidden])');
  while (await sida.locator('#namnlista li').count() < namn.length) await sida.click('#laggTill');
  for (const [i, n] of namn.entries()) await sida.locator('#namnlista input[type="text"]').nth(i).fill(n);
  await sida.check('#antal-5');
  if (sort) await valjSort(sida, sort);
  await sida.click('#starta');
  await sida.waitForSelector('#passa:not([hidden])');
  return sida;
}
const slut = async (sida) => { assert.deepStrictEqual(sida.konsolfel, []); await sida.context().close(); };
const facit = (sida) => sida.evaluate(() => window.__spel.fraga.tecken);
const vem = (sida) => sida.evaluate(() => { const o = window.__spel.omrostning; return o.spelare[o.ordning[o.tur]].namn; });
/** Den som står på tur tar mobilen, svarar och låser med insatsen. */
async function svara(sida, ratt, insats) {
  await taMobilen(sida);
  await sida.waitForSelector('#svar .svarsknapp');
  const id = await facit(sida);
  await sida.evaluate(([x, r]) => [...document.querySelectorAll('#svar .svarsknapp')].find((b) => (b.dataset.id === x) === r).click(), [id, ratt]);
  await sida.click(`.insats[data-insats="${insats}"]`);
  await sida.waitForSelector('#passa:not([hidden])');
}
const TAGGAR = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
async function axe(sida, var_) {
  await sida.waitForSelector('#blixt', { state: 'hidden' });
  await sida.waitForTimeout(250);
  if (!(await sida.evaluate(() => !!window.axe))) await sida.addScriptTag({ path: require.resolve('axe-core') });
  const f = await sida.evaluate(async (v) => (await window.axe.run(document, { runOnly: { type: 'tag', values: v } })).violations.map((x) => `${x.id} ${x.nodes[0].target}`), TAGGAR);
  assert.deepStrictEqual(f, [], var_);
}

test('I6: en hel fråga: svaren är hemliga tills alla har svarat, och poängen stämmer', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await starta();
  assert.ok(await sida.isHidden('#passa-bomb'));
  const forst = await vem(sida);
  assert.strictEqual(await sida.textContent('#passaText'), `${forst} svarar först`);
  await axe(sida, 'lämna över');
  await taMobilen(sida);
  assert.strictEqual(await sida.textContent('#poang-namn'), forst);
  assert.ok(await sida.isHidden('#bomb-rad'));
  assert.strictEqual(await sida.locator('.insats:disabled').count(), 3, 'insatsen väntar på ett svar');
  const tecknare = await sida.textContent('#personnamn');
  await sida.click('#seIgen');
  assert.ok(await sida.isDisabled('#seIgen'));
  // Svaret går att ändra tills det låses.
  await sida.locator('#svar .svarsknapp').nth(0).click();
  await sida.locator('#svar .svarsknapp').nth(1).click();
  assert.deepStrictEqual(await sida.$$eval('#svar .svarsknapp', (l) => l.map((b) => b.getAttribute('aria-pressed'))), ['false', 'true', 'false', 'false']);
  assert.strictEqual(await sida.textContent('#aterkoppling'), '', 'inget facit än');
  await axe(sida, 'svara');
  const id = await facit(sida);
  const ord = (await sida.textContent(`#svar [data-id="${id}"]`)).trim();
  await sida.click(`#svar [data-id="${id}"]`);
  await tryckGenast(sida, '#passa:not([hidden])', 'redo');
  await sida.click('.insats[data-insats="3"]');
  const andra = await vem(sida);
  assert.notStrictEqual(andra, forst);
  assert.strictEqual(await sida.textContent('#passaText'), `Ge mobilen till ${andra}`);
  assert.match(await sida.textContent('#passa-titta'), /^1 av 2 har svarat/);
  assert.ok(!(await sida.textContent('#passa')).includes(`«${ord}»`), 'svaret syns inte för nästa');
  assert.strictEqual(await genast(sida), 'spärrad', 'knappen är spärrad en halv sekund efter låset');
  assert.ok(await sida.isVisible('#passa'), 'ett tryck direkt efter låset hoppar inte förbi');
  await taMobilen(sida);
  assert.strictEqual(await facit(sida), id, 'samma fråga');
  assert.strictEqual(await sida.textContent('#personnamn'), tecknare, 'samma tecknare');
  assert.ok(await sida.isEnabled('#seIgen'), 'nästa spelare har sitt eget Se igen');
  assert.strictEqual(await sida.locator('#svar .vald').count(), 0);
  await sida.locator(`#svar .svarsknapp:not([data-id="${id}"])`).first().click();
  await sida.click('.insats[data-insats="2"]');
  assert.strictEqual(await sida.textContent('#passaText'), 'Alla har svarat!');
  await axe(sida, 'alla har svarat');
  await taMobilen(sida);
  await sida.waitForSelector('#roster li');
  assert.strictEqual(await sida.textContent('#aterkoppling'), `Det var «${ord}»`);
  assert.strictEqual(await sida.textContent('#tillsammans'), 'Gör tecknet tillsammans!');
  assert.ok(await sida.isVisible('#facitPaus'), 'slingan går att pausa');
  const rader = await sida.$$eval('#roster li', (l) => l.map((x) => [x.className, x.querySelector('.namn').textContent, x.querySelector('.andring').textContent, x.querySelector('.summa').textContent]));
  assert.deepStrictEqual(rader.find((r) => r[1] === forst), ['ratt', forst, '+3', '3 p']);
  assert.deepStrictEqual(rader.find((r) => r[1] === andra), ['fel', andra, '−2', '−2 p']);
  await axe(sida, 'allas svar');
  await sida.click('#nasta:not([aria-disabled])');
  assert.strictEqual(await sida.textContent('#passaText'), `${andra} svarar först`);
  await slut(sida);
});

test('I6: en hel match slutar med poäng, vinnare och revansch', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await starta({ namn: ['Ada', 'Bo', 'Cy'] });
  for (let f = 0; f < 5; f++) {
    for (let i = 0; i < 3; i++) { const n = await vem(sida); await svara(sida, n === 'Ada', n === 'Bo' ? 1 : 2); }
    await taMobilen(sida);
    await sida.waitForSelector('#nasta:not([aria-disabled])');
    assert.strictEqual(await sida.textContent('#nasta'), f === 4 ? 'Se vinnaren!' : 'Nästa fråga');
    await sida.click('#nasta');
  }
  assert.strictEqual(await sida.textContent('#slutText'), 'Ada vann!');
  assert.strictEqual(await sida.textContent('#slutSkal'), 'Flest poäng: 10.');
  assert.deepStrictEqual(await sida.$$eval('#topplista .poang', (l) => l.map((x) => x.textContent)), ['10 p5 rätt', '−5 p0 rätt', '−10 p0 rätt']);
  assert.ok(await sida.isVisible('#attova'));
  assert.strictEqual(await sida.evaluate(() => localStorage.getItem('passa-tecknet-match')), null);
  assert.strictEqual(await sida.locator('#revansch input[value="svaraitecken"]').count(), 0);
  await axe(sida, 'slutet');
  await sida.click('#igen');
  assert.deepStrictEqual(await sida.evaluate(() => { const o = window.__spel.omrostning; return [o.nr, o.totalt, o.spelare.map((s) => s.poang)]; }), [1, 5, [0, 0, 0]]);
  await slut(sida);
});

test('I6: en avbruten match fortsätter med samma fråga och låsta svar, i varje sort', async (t) => {
  if (skal) return t.skip(skal);
  await Promise.all(['vanlig', 'vadsager', 'bokstavera', 'udda', 'hurmanga', 'fragaellerinte'].map(async (sort) => {
    const sida = await starta({ sort });
    await svara(sida, true, 3);
    await taMobilen(sida);
    const fore = await sida.evaluate(() => [window.__spel.fraga.tecken, window.__spel.fraga.alternativ.join()]);
    await sida.click('#paus');
    assert.ok(await sida.isHidden('#paus-tidsgrans'), 'ingen tidsgräns i pausrutan');
    await sida.click('#paus-avsluta');
    assert.match(await sida.textContent('#fortsatt-text'), /Ada, Bo · Hemlig omröstning, fråga 1 av 5/);
    await sida.reload();
    await sida.click('#fortsatt');
    assert.match(await sida.textContent('#passaText'), /^Ge mobilen till /, sort);
    assert.deepStrictEqual(await sida.evaluate(() => [window.__spel.fraga.tecken, window.__spel.fraga.alternativ.join()]), fore, sort);
    await svara(sida, false, 1);
    await taMobilen(sida);
    await sida.waitForSelector('#roster li');
    // Laddas sidan om när svaren visas är poängen kvar och räknas inte igen.
    await sida.reload();
    await sida.click('#fortsatt');
    await sida.waitForSelector('#roster li');
    assert.deepStrictEqual((await sida.$$eval('#roster .summa', (l) => l.map((x) => x.textContent))).sort(), ['3 p', '−1 p'], sort);
    await sida.click('#nasta:not([aria-disabled])');
    assert.strictEqual(await sida.textContent('#passa-rost'), 'Fråga 2 av 5', sort);
    await taMobilen(sida);
    assert.ok(await sida.locator('#svar .svarsknapp').count() >= 2, sort);
    await slut(sida);
  }));
});

test('I6: en sparad fråga som inte går att visa längre byts, och ingen har svarat på den nya', async (t) => {
  if (skal) return t.skip(skal);
  const sida = await starta();
  await svara(sida, true, 3);
  await sida.evaluate(() => {
    const k = 'passa-tecknet-match', d = JSON.parse(localStorage.getItem(k));
    d.omrostning.fraga.alternativ[0] = d.omrostning.fraga.tecken = 'finns-inte';
    localStorage.setItem(k, JSON.stringify(d));
  });
  await sida.reload();
  await sida.click('#fortsatt');
  assert.match(await sida.textContent('#passaText'), / svarar först$/);
  assert.deepStrictEqual(await sida.evaluate(() => [window.__spel.omrostning.nr, window.__spel.runda, window.__spel.omrostning.svar]), [1, 1, [null, null]]);
  await slut(sida);
});

test('I6: upplägget byter regler och val, och Svara i tecken finns bara i Passa tecknet', async (t) => {
  if (skal) return t.skip(skal);
  const ctx = await webblasare.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const sida = await ctx.newPage();
  sida.konsolfel = [];
  sida.on('pageerror', (e) => sida.konsolfel.push(String(e)));
  await sida.goto(bas + '/app/index.html');
  await sida.waitForSelector('#lage-rost');
  await axe(sida, 'startskärmen');
  await sida.click('#lage-spel');
  assert.ok(await sida.isVisible('#tidsgrans') && await sida.isHidden('#antal-fragor'));
  await valjSort(sida, 'svaraitecken');
  await sida.click('#tillbaka-start');
  await sida.click('#lage-rost');
  assert.ok(await sida.isHidden('#tidsgrans') && await sida.isVisible('#antal-fragor'));
  assert.ok(await sida.isHidden('#sort-svaraitecken'));
  assert.strictEqual(await valdSort(sida), 'vanlig');
  await sida.click('#regler summary');
  assert.ok(await sida.isVisible('#regler-rost') && await sida.isHidden('#regler-bomb'));
  await axe(sida, 'upplägget');
  await sida.check('#antal-15');
  await sida.click('#tillbaka-start');
  assert.strictEqual(await sida.evaluate(() => document.activeElement.id), 'lage-rost');
  await sida.click('#lage-spel');
  assert.strictEqual(await valdSort(sida), 'svaraitecken', 'valet i Passa tecknet är kvar');
  await sida.reload();
  await sida.click('#lage-rost');
  assert.ok(await sida.isChecked('#antal-15'), 'antalet är sparat');
  await slut(sida);
});

const LANGA = ['Alexandra-Marie', 'Bo', 'Maximiliana-Elisabet'];
test('I6: svar, insats och knappar ryms på små skärmar', async (t) => {
  if (skal) return t.skip(skal);
  await Promise.all([[390, 844], [320, 568], [375, 667], [844, 390], [667, 375]].map(async ([bredd, hojd]) => {
    const var_ = `${bredd}x${hojd}`, sida = await starta({ bredd, hojd, namn: LANGA });
    const koll = (id) => sida.evaluate((i) => {
      const r = document.getElementById(i).getBoundingClientRect();
      return { nere: Math.round(r.bottom - innerHeight), bredd: document.documentElement.scrollWidth - innerWidth };
    }, id);
    const krav = async (id, vad) => { const k = await koll(id); assert.ok(k.nere <= 0 && k.bredd <= 0, `${var_} ${vad}: ${JSON.stringify(k)}`); };
    await krav('redo', 'första överlämningen');
    await taMobilen(sida);
    await sida.waitForSelector('#svar .svarsknapp');
    await sida.locator('#svar .svarsknapp').first().click();
    await krav('insats', 'insatsen');
    for (const h of await sida.$$eval('.insats,#svar .svarsknapp', (l) => l.map((b) => b.getBoundingClientRect().height))) assert.ok(h >= 44, `${var_}: ${h}`);
    await sida.click('.insats[data-insats="1"]');
    for (let i = 0; i < 2; i++) { await krav('redo', 'överlämningen'); await svara(sida, true, 1); }
    await krav('redo', 'alla har svarat');
    await taMobilen(sida);
    await sida.waitForSelector('#roster li');
    await krav('nasta', 'Nästa fråga');
    await slut(sida);
  }));
});

test('I6: med 200 % text på 320 px sticker inget ut åt sidan', async (t) => {
  if (skal) return t.skip(skal);
  const wl = await pw.chromium.launch({ args: [...ARG, '--blink-settings=defaultFontSize=32'] });
  try {
    const sida = await starta({ bredd: 320, hojd: 568, namn: LANGA, wl });
    const utanfor = () => sida.evaluate(() => [...document.querySelectorAll('main *')]
      .filter((e) => { const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1 && !e.closest('svg,.dold,.sr,body[data-vy="spelvy"] .titelblock') && getComputedStyle(e).visibility !== 'hidden' && (r.right > innerWidth + 1 || r.left < -1); })
      .map((e) => e.id || e.className || e.tagName));
    assert.deepStrictEqual(await utanfor(), [], 'överlämningen');
    for (let i = 0; i < 3; i++) {
      await taMobilen(sida);
      await sida.waitForSelector('#svar .svarsknapp');
      assert.deepStrictEqual(await utanfor(), [], 'frågan');
      await sida.locator('#svar .svarsknapp').first().click();
      await sida.click('.insats[data-insats="2"]');
    }
    await taMobilen(sida);
    await sida.waitForSelector('#roster li');
    assert.deepStrictEqual(await utanfor(), [], 'svaren');
    await slut(sida);
  } finally { await wl.close(); }
});
