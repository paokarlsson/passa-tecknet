'use strict';
// K-0130 (M6/R10): bomben går att stänga av eller förlänga (WCAG 2.2.1), och pulsen
// vibrerar efter en egen inställning (U7).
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

/** Stubinen i första rundan när slumpen ger v. */
const stubin = (v, extra) => S.lottaStubin(Object.assign(spelMed(extra), { slump: () => v }));

test('Vanlig (och utan val) ger en första stubin på 2 till 4 minuter', () => {
  for (const val of [{ tidsgrans: 'vanlig' }, {}]) assert.deepStrictEqual([0, 0.5, 1].map((v) => stubin(v, val)), [120000, 180000, 240000]);
});

test('Mer tid ger dubbla stubinen', () => {
  assert.deepStrictEqual([0, 0.5, 1].map((v) => stubin(v, { tidsgrans: 'mer' })), [240000, 360000, 480000]);
  assert.strictEqual(S.startaBomb(spelMed({ tidsgrans: 'mer', slump: () => 0 }), 0).stubin, 240000);
});

test('Mer tid följer med när matchen sparas och läses', () => {
  const spel = spelMed({ tidsgrans: 'mer' });
  const data = JSON.parse(JSON.stringify(S.sparaSpel(spel, 0)));
  assert.strictEqual(data.tidsgrans, 'mer');
  const laddat = S.laddaSpel(data, { recept: recept(), slump: () => 0 });
  assert.strictEqual(laddat.tidsgrans, 'mer');
  assert.strictEqual(S.lottaStubin(laddat), S.STUBIN.min * 2);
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

test('U7: pulsSlag vibrerar när inställningen är på, oavsett ljudet (körs med falsk navigator)', () => {
  const html = las('index.html');
  const start = html.indexOf('function pulsSlag()');
  const slut = html.indexOf('\n  setInterval(', start);
  assert.ok(start > 0 && slut > start);
  const kropp = html.slice(start, slut);
  const kor = (vibration, ljudPa) => {
    const anrop = [];
    const document = { body: { classList: { add() {}, remove() {}, toggle() {} }, style: { setProperty() {} } } };
    const fn = new Function('S', 'navigator', 'window', 'document', 'spel', 'performance', 'lugnRorelse', 'bombGar', 'stoppaPuls', 'installningar',
      'clearTimeout', 'setTimeout', `let pulsTimer = null, slagTimer = null; ${kropp}; pulsSlag(); return pulsTimer;`);
    const nav = { vibrate: (ms) => anrop.push(ms) };
    const spel = { bomb: { stubin: 10000 } };
    fn({ bombKvar: () => 5000, bombAndel: () => 0.5, pulsIntervall: () => 500, vibrera: (n, ms) => n.vibrate(ms) }, nav,
      ljudPa === undefined ? {} : { Ljud: { paSlaget: () => ljudPa, spela: () => ljudPa } }, document, spel, { now: () => 0 }, null,
      () => true, () => {}, { vibration }, () => {}, () => 1);
    return anrop;
  };
  assert.deepStrictEqual(kor(true, true), [40], 'ljud på');
  assert.deepStrictEqual(kor(true, false), [40], 'ljud av');
  assert.deepStrictEqual(kor(true, undefined), [40], 'utan ljudmodul');
  assert.deepStrictEqual(kor(false, true), [], 'avstängd vibration');
});
