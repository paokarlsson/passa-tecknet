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
    fn({ bombKvar: () => 5000, pulsIntervall: () => 500, vibrera: (n, ms) => n.vibrate(ms) }, nav,
      ljudPa === undefined ? {} : { Ljud: { paSlaget: () => ljudPa, spela: () => ljudPa } }, document, spel, { now: () => 0 }, null,
      () => true, () => {}, { vibration }, () => {}, () => 1);
    return anrop;
  };
  assert.deepStrictEqual(kor(true, true), [40], 'ljud på');
  assert.deepStrictEqual(kor(true, false), [40], 'ljud av');
  assert.deepStrictEqual(kor(true, undefined), [40], 'utan ljudmodul');
  assert.deepStrictEqual(kor(false, true), [], 'avstängd vibration');
});
