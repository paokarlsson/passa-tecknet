// D3: riktade verb som rör sig mellan två platser i meningsformatet (motor/mening.js).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const Tecken = require('../motor/engine.js');
const T = Tecken;
const Mening = require('./hjalp/mening.js');
const meningar = require('../data/meningar.json');

const mening = (fran = 'vanster', till = 'hoger') => ({
  id: 'mamma-komma', svenska: 'Mamma kommer.',
  tecken: ['mamma', { id: 'komma', fran, till }, 'bra'],
});
const avst = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);

test('ett riktat verb med två kända platser är giltigt', () => {
  assert.deepEqual(Mening.valideraMening(mening()), []);
});

test('handen går från från-platsen till till-platsen under slaget', () => {
  for (const [fran, till] of [['vanster', 'hoger'], ['hoger', 'vanster'], ['fram-vanster', 'fram']]) {
    const tl = Mening.tidslinje(mening(fran, till));
    const del = tl.delar[1];
    const P1 = T.platsPunkt(Mening.PLATSER[fran]), P2 = T.platsPunkt(Mening.PLATSER[till]);
    const start = T.poseVid(tl.H, del.slagStart).W, slut = T.poseVid(tl.H, del.slagSlut).W;
    assert.ok(avst(start, P1) < 1e-3, `${fran}→${till}: start ${start} ska vara ${P1}`);
    assert.ok(avst(slut, P2) < 1e-3, `${fran}→${till}: slut ${slut} ska vara ${P2}`);
    // Mitt i slaget ligger handen mellan platserna i x-led.
    const mitt = T.poseVid(tl.H, (del.slagStart + del.slagSlut) / 2).W;
    const lo = Math.min(P1[0], P2[0]) - 0.02, hi = Math.max(P1[0], P2[0]) + 0.02;
    assert.ok(mitt[0] >= lo && mitt[0] <= hi, `mitt ${mitt[0]} utanför ${lo}–${hi}`);
    assert.deepEqual(tl.riktade, [{ index: 1, id: 'komma', fran, till, franPunkt: P1, tillPunkt: P2 }]);
    assert.equal(del.riktning.fran, fran);
    assert.equal(del.riktning.till, till);
  }
});

test('omvänd riktning ger omvänd rörelse', () => {
  const a = Mening.tidslinje(mening('vanster', 'hoger')), b = Mening.tidslinje(mening('hoger', 'vanster'));
  const dx = (tl) => T.poseVid(tl.H, tl.delar[1].slagSlut).W[0] - T.poseVid(tl.H, tl.delar[1].slagStart).W[0];
  assert.ok(dx(a) < -0.3, `vänster→höger ska gå mot −x, fick ${dx(a)}`);
  assert.ok(dx(b) > 0.3, `höger→vänster ska gå mot +x, fick ${dx(b)}`);
});

test('andra tecken påverkas inte och utan fran/till blir spåret som förut', () => {
  const vanlig = { id: 'x', svenska: 'x', tecken: ['mamma', 'komma', 'bra'] };
  const tl0 = Mening.tidslinje(vanlig), tl = Mening.tidslinje(mening());
  const t0 = tl0.delar[0].slagSlut;
  assert.ok(avst(T.poseVid(tl0.H, t0).W, T.poseVid(tl.H, t0).W) < 1e-9);
  assert.deepEqual(tl0.riktade, []);
});

test('okänd plats ger ett tydligt fel', () => {
  const m = mening('vanster', 'uppe');
  const fel = Mening.valideraMening(m);
  assert.ok(fel.some((f) => /tecken\[1\]\.till: okänd plats "uppe", tillåtna är vanster, hoger, fram/.test(f)), fel.join('\n'));
  assert.throws(() => Mening.tidslinje(m), /tecken\[1\]\.till: okänd plats "uppe"/);
  const utanFran = { id: 'y', svenska: 'y', tecken: [{ id: 'komma', till: 'fram' }] };
  assert.ok(Mening.valideraMening(utanFran).some((f) => /tecken\[0\]\.fran: okänd plats "undefined"/.test(f)));
});

test('riktat verb kan inte också ställa eller peka på en referent', () => {
  const m = { id: 'z', svenska: 'z', tecken: [{ id: 'komma', fran: 'vanster', till: 'fram', stall: 'a', plats: 'fram' }] };
  assert.ok(Mening.valideraMening(m).some((f) => /riktat verb/.test(f)));
});

// Verb som ska finnas i riktade meningar. Receptet för hjälpa heter "hjälp" i tecken.json;
// ge och fråga saknar recept ännu och läggs till här när de finns.
const VERB = ['hjälp'];

test('varje riktat verb i meningar.json går åt två håll och handen följer start- och slutplatsen', () => {
  for (const id of VERB) {
    const riktade = [];
    for (const m of meningar.meningar) {
      assert.deepEqual(Mening.valideraMening(m), [], m.id);
      m.tecken.forEach((t, i) => { if (t && t.id === id && t.fran !== undefined) riktade.push({ m, i, t }); });
    }
    assert.ok(riktade.length >= 2, `${id}: minst två riktade meningar, fick ${riktade.length}`);
    const riktningar = new Set(riktade.map(({ t }) => t.fran + '>' + t.till));
    assert.ok(riktningar.size >= 2, `${id}: minst två olika riktningar, fick ${[...riktningar]}`);
    assert.ok([...riktningar].some((r) => riktningar.has(r.split('>').reverse().join('>'))), `${id}: någon riktning ska finnas åt båda hållen`);
    for (const { m, i, t } of riktade) {
      const tl = Mening.tidslinje(m), del = tl.delar[i];
      const P1 = T.platsPunkt(Mening.PLATSER[t.fran]), P2 = T.platsPunkt(Mening.PLATSER[t.till]);
      const start = T.poseVid(tl.H, del.slagStart).W, slut = T.poseVid(tl.H, del.slagSlut).W;
      assert.ok(avst(start, P1) < 1e-3, `${m.id}: handen ska börja vid ${t.fran}`);
      assert.ok(avst(slut, P2) < 1e-3, `${m.id}: handen ska sluta vid ${t.till}`);
      assert.equal(del.riktning.fran, t.fran);
      assert.equal(del.riktning.till, t.till);
    }
  }
});

test('jag hjälper dig och du hjälper mig har motsatta riktningar', () => {
  const a = meningar.meningar.find((x) => x.id === 'jag-hjalper-dig').tecken[1];
  const b = meningar.meningar.find((x) => x.id === 'du-hjalper-mig').tecken[1];
  assert.deepEqual([a.fran, a.till], [b.till, b.fran]);
});

test('exempelmeningen i data/meningar.json är giltig och riktad', () => {
  const m = meningar.meningar.find((x) => x.id === 'mamma-komma-hit');
  assert.ok(m, 'mamma-komma-hit saknas');
  assert.deepEqual(Mening.valideraMening(m), []);
  const tl = Mening.tidslinje(m);
  assert.equal(tl.riktade.length, 1);
  assert.deepEqual(Mening.valideraAlla(meningar), []);
});
