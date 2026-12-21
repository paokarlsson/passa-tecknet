// C4: blinkspår i motorn.
const { test } = require('node:test');
const assert = require('node:assert');
require('../motor/engine.js');
const { Tecken } = globalThis;

const bas = { form: 'flat', rikt: 'upp', vrid: 'fram', start: { lage: 'neutral' }, steg: [{ typ: 'för', hall: 'höger', tid: 0.8 }] };
const prov = (total, steg = 0.01) => { const ut = []; for (let t = 0; t <= total + 1e-9; t += steg) ut.push(t); return ut; };

test('C4: Tecken.blinkVid finns och exporteras', () => {
  assert.strictEqual(typeof Tecken.blinkVid, 'function');
});

test('C4: värdet ligger alltid i 0–1', () => {
  const tl = Tecken.kompilera(bas);
  [tl, { total: 6 }, 12, null].forEach((tid) => {
    prov(12).forEach((t) => {
      const v = Tecken.blinkVid(tid, t);
      assert.ok(Number.isFinite(v) && v >= 0 && v <= 1, `v=${v} vid t=${t}`);
    });
  });
});

test('C4: det finns en blinkning nära frasens slut', () => {
  const tl = Tecken.kompilera(bas);
  [tl, { total: 2.5 }, { total: 6 }].forEach((tid) => {
    const nara = prov(tid.total).filter((t) => t >= tid.total - 0.4);
    assert.ok(Math.max(...nara.map((t) => Tecken.blinkVid(tid, t))) > 0.9, `total=${tid.total}`);
  });
});

test('C4: minst en naturlig blinkning på 6 s', () => {
  // lång fras så att slutblinkningen inte räknas
  const tid = { total: 20 };
  const max = Math.max(...prov(6).map((t) => Tecken.blinkVid(tid, t)));
  assert.ok(max > 0.9);
  // mellanrummen mellan blinkningarna är 3–5 s
  const starter = [];
  let forra = 0;
  prov(18).forEach((t) => { const v = Tecken.blinkVid(tid, t); if (v > 0 && forra === 0) starter.push(t); forra = v; });
  assert.ok(starter.length >= 3);
  for (let i = 1; i < starter.length; i++) {
    const d = starter[i] - starter[i - 1];
    assert.ok(d >= 2.9 && d <= 5.1, `mellanrum ${d}`);
  }
});

test('C4: en blinkning tar cirka 0,15 s', () => {
  const tid = { total: 20 };
  const stangda = prov(6, 0.001).filter((t) => Tecken.blinkVid(tid, t) > 0);
  const forsta = stangda.filter((t) => t < stangda[0] + 1);
  const langd = forsta[forsta.length - 1] - forsta[0];
  assert.ok(langd > 0.1 && langd < 0.2, `längd ${langd}`);
});

test('C4: samma t ger alltid samma värde', () => {
  const tl = Tecken.kompilera(bas);
  prov(10, 0.037).forEach((t) => {
    assert.strictEqual(Tecken.blinkVid(tl, t), Tecken.blinkVid(tl, t));
    assert.strictEqual(Tecken.blinkVid({ total: 8 }, t), Tecken.blinkVid({ total: 8 }, t));
  });
  // ordningen spelar ingen roll
  const fram = prov(8, 0.05).map((t) => Tecken.blinkVid({ total: 8 }, t));
  const bak = prov(8, 0.05).reverse().map((t) => Tecken.blinkVid({ total: 8 }, t)).reverse();
  assert.deepStrictEqual(fram, bak);
});
