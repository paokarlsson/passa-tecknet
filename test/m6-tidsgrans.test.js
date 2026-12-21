'use strict';
// K-0130 (M6/R10): bomben går att stänga av eller förlänga (WCAG 2.2.1), och pulsen
// vibrerar bara när ljudet är på.
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const S = require('../app/spel.js');

const ROT = path.join(__dirname, '..');
const las = (f) => fs.readFileSync(path.join(ROT, 'app', f), 'utf8');

const recept = () => ({
  a: { ord: 'A', form: 'f1' }, b: { ord: 'B', form: 'f2' }, c: { ord: 'C', form: 'f3' },
  d: { ord: 'D', form: 'f4' }, e: { ord: 'E', form: 'f5' },
});
const spelMed = (extra) => S.nyttSpel({ recept: recept(), slump: () => 0.5, rundor: 4, spelare: ['Ada', 'Bo'], niva: 3, ...extra });

test('Bomb av ger ett spel utan bomb (bomb: null) som spara/läs klarar', () => {
  const spel = spelMed({ tidsgrans: 'av' });
  assert.strictEqual(spel.bomb, null);
  assert.strictEqual(spel.liv, null);
  assert.strictEqual(S.startaBomb(spel, 0), null);
  assert.strictEqual(S.arSlut(spel), false);
  const data = JSON.parse(JSON.stringify(S.sparaSpel(spel, 0)));
  assert.strictEqual(data.bomb, null);
  const laddat = S.laddaSpel(data, { recept: recept() });
  assert.ok(laddat);
  assert.strictEqual(laddat.bomb, null);
});

test('Vanlig (och utan val) ger stubin inom nivåns intervall', () => {
  const s = S.svarighetForNiva(3, null);
  for (const val of [{ tidsgrans: 'vanlig' }, {}]) {
    for (const slump of [0, 0.5, 1]) {
      const spel = spelMed({ ...val, slump: () => slump });
      assert.ok(spel.bomb);
      const st = S.lottaStubin(spel);
      assert.ok(st >= s.stubinMin && st <= s.stubinMax, `stubin ${st}`);
    }
  }
});

test('Mer tid ger en stubin inom dubbla intervallet (fast slump)', () => {
  const s = S.svarighetForNiva(3, null);
  const lagsta = S.lottaStubin(spelMed({ tidsgrans: 'mer', slump: () => 0 }));
  const hogsta = S.lottaStubin(spelMed({ tidsgrans: 'mer', slump: () => 1 }));
  const mitt = S.lottaStubin(spelMed({ tidsgrans: 'mer', slump: () => 0.5 }));
  assert.strictEqual(lagsta, s.stubinMin * 2);
  assert.strictEqual(hogsta, s.stubinMax * 2);
  assert.strictEqual(mitt, Math.round(s.stubinMin * 2 + 0.5 * (s.stubinMax * 2 - s.stubinMin * 2)));
  const bomb = S.startaBomb(spelMed({ tidsgrans: 'mer', slump: () => 0 }), 0);
  assert.strictEqual(bomb.stubin, s.stubinMin * 2);
});

test('Mer tid följer med när matchen sparas och läses', () => {
  const spel = spelMed({ tidsgrans: 'mer' });
  const data = JSON.parse(JSON.stringify(S.sparaSpel(spel, 0)));
  assert.strictEqual(data.tidsgrans, 'mer');
  const laddat = S.laddaSpel(data, { recept: recept(), slump: () => 0 });
  assert.strictEqual(laddat.tidsgrans, 'mer');
  assert.strictEqual(S.lottaStubin(laddat), S.svarighetForNiva(3, null).stubinMin * 2);
});

test('Valet sparas i localStorage och ogiltiga värden blir Vanlig', () => {
  const lager = new Map();
  const lagring = { getItem: (k) => (lager.has(k) ? lager.get(k) : null), setItem: (k, v) => lager.set(k, String(v)) };
  assert.strictEqual(S.laddaTidsgrans(lagring), 'vanlig');
  S.sparaTidsgrans(lagring, 'mer');
  assert.strictEqual(lager.get(S.TIDSGRANS_NYCKEL), 'mer');
  assert.strictEqual(S.laddaTidsgrans(lagring), 'mer');
  S.sparaTidsgrans(lagring, 'av');
  assert.strictEqual(S.laddaTidsgrans(lagring), 'av');
  lager.set(S.TIDSGRANS_NYCKEL, 'strunt');
  assert.strictEqual(S.laddaTidsgrans(lagring), 'vanlig');
  assert.strictEqual(S.laddaTidsgrans(null), 'vanlig');
  const trasig = { getItem() { throw new Error('nej'); }, setItem() { throw new Error('nej'); } };
  assert.strictEqual(S.laddaTidsgrans(trasig), 'vanlig');
  assert.doesNotThrow(() => S.sparaTidsgrans(trasig, 'av'));
});

test('Startskärmen har valet med etikett, tre lägen och klickytor på minst 24 px', () => {
  const html = las('index.html');
  assert.match(html, /<fieldset id="tidsgrans"[^>]*>\s*<legend>Tidsgräns[^<]*<\/legend>/);
  for (const [id, text] of [['vanlig', 'Vanlig'], ['mer', 'Mer tid'], ['av', 'Bomb av']]) {
    assert.match(html, new RegExp(`<label[^>]*for="tidsgrans-${id}"[^>]*><input type="radio" name="tidsgrans" id="tidsgrans-${id}" value="${id}"[^>]*> ${text}</label>`));
  }
  assert.match(html, /\.tidsgrans \.tidsval\{[^}]*min-height:44px/);
  assert.match(html, /\.tidsgrans \.tidsval input\{[^}]*min-width:24px;min-height:24px/);
});

test('Matchen skapas med det valda läget och valet sparas vid ändring', () => {
  const html = las('index.html');
  assert.match(html, /S\.nyttSpel\(\{[^]*?tidsgrans: valdTidsgrans\(\) \}\)/);
  assert.doesNotMatch(html, /bomb: true/);
  assert.match(html, /S\.laddaTidsgrans\(/);
  assert.match(html, /S\.sparaTidsgrans\(lagring, valdTidsgrans\(\)\)/);
});

test('pulsSlag vibrerar bara när ljudet är på (statiskt)', () => {
  const html = las('index.html');
  const rad = html.split('\n').filter((r) => r.includes('S.vibrera(navigator'));
  assert.strictEqual(rad.length, 1);
  assert.match(rad[0], /window\.Ljud\s*&&\s*window\.Ljud\.paSlaget\(\)/);
  assert.ok(rad[0].indexOf('paSlaget') < rad[0].indexOf('S.vibrera'), 'villkoret ska stå före anropet');
});

test('pulsSlag vibrerar bara när ljudet är på (körs med falsk navigator)', () => {
  const html = las('index.html');
  const start = html.indexOf('function pulsSlag()');
  const slut = html.indexOf('\n  setInterval(', start);
  assert.ok(start > 0 && slut > start);
  const kropp = html.slice(start, slut);
  const kor = (ljudPa, ljud) => {
    const anrop = [];
    const document = { body: { classList: { add() {}, remove() {}, toggle() {} }, style: { setProperty() {} } } };
    const fn = new Function('S', 'navigator', 'window', 'document', 'spel', 'performance', 'lugnRorelse', 'bombGar', 'stoppaPuls',
      'clearTimeout', 'setTimeout', `let pulsTimer = null, slagTimer = null; ${kropp}; pulsSlag(); return pulsTimer;`);
    const nav = { vibrate: (ms) => anrop.push(ms) };
    const spel = { bomb: { stubin: 10000 } };
    fn({ bombKvar: () => 5000, pulsIntervall: () => 500, vibrera: (n, ms) => n.vibrate(ms) }, nav,
      ljud === undefined ? {} : { Ljud: { paSlaget: () => ljudPa } }, document, spel, { now: () => 0 }, null,
      () => true, () => {}, () => {}, () => 1);
    return anrop;
  };
  assert.deepStrictEqual(kor(true, {}), [40], 'ljud på ger vibration');
  assert.deepStrictEqual(kor(false, {}), [], 'ljud av ger ingen vibration');
  assert.deepStrictEqual(kor(false, undefined), [], 'utan ljudmodul ger ingen vibration');
});

test('om.html nämner att tidsgränsen går att stänga av eller förlänga', () => {
  assert.match(las('om.html'), /Tidsgränsen[^<]*bomben[^<]*stänga av eller förlänga/);
});
