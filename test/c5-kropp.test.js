// C5: överkroppen lutar och vrider sig, axlarna kan ryckas. Lägena är ogranskade utkast.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const Tecken = require('../motor/engine.js');
const { valideraRecept } = require('../motor/validera.js');

const bas = (extra) => Object.assign({ form: 'flat', rikt: 'upp', vrid: 'fram', start: { lage: 'neutral' }, steg: [{ typ: 'för', hall: 'höger', tid: 0.8 }] }, extra);
const mitt = (tl) => (tl.slagStart + tl.slagSlut) / 2;
const handpose = (p) => ({ W: p.W, d: p.d, n: p.n, form: p.form, phi: p.phi });
const AXEL = Tecken.GRUNDFIGUR.axel;

test('C5: kroppVid och KROPPLAGE exporteras, neutralt utan kropp', () => {
  assert.equal(typeof Tecken.kroppVid, 'function');
  assert.ok(Tecken.KROPPLAGE.ryck && Tecken.KROPPLAGE['vrid-hoger'] && Tecken.KROPPLAGE['luta-vanster']);
  const tl = Tecken.kompilera(bas());
  assert.deepEqual(Tecken.kroppVid(tl, mitt(tl)), { luta: 0, vrid: 0, axlar: 0 });
  assert.deepEqual(Tecken.kroppVid(null, 0.5), { luta: 0, vrid: 0, axlar: 0 });
});

test('C5: kroppVid följer förloppet och är neutralt före och efter slaget', () => {
  const tl = Tecken.kompilera(bas({ kropp: { forlopp: ['luta-hoger', 'ryck'] } }));
  const d = tl.slagSlut - tl.slagStart;
  assert.ok(Tecken.kroppVid(tl, tl.slagStart + d * 0.25).luta < -0.05);
  assert.ok(Tecken.kroppVid(tl, tl.slagStart + d * 0.85).axlar > 0.9);
  assert.deepEqual(Tecken.kroppVid(tl, 0), { luta: 0, vrid: 0, axlar: 0 });
  assert.deepEqual(Tecken.kroppVid(tl.kropp, tl.total), { luta: 0, vrid: 0, axlar: 0 });
  assert.throws(() => Tecken.kompilera(bas({ kropp: ['hoppa'] })), /kroppsläge/);
});

test('C5: recept utan kropp ger oförändrade poser och axlar som står still', () => {
  const utan = Tecken.kompilera(bas());
  const med = Tecken.kompilera(bas({ kropp: ['ryck'] }));
  for (const t of [0, utan.slagStart, mitt(utan), utan.slagSlut, utan.total]) {
    for (const h of ['H', 'V']) {
      const p = Tecken.poseVid(utan[h], t);
      assert.deepEqual(Tecken.axelVid(utan, h, t), AXEL[h]);
      // handposen själv påverkas inte av kroppsspåret
      assert.deepEqual(handpose(Tecken.poseVid(med[h], t)), handpose(p));
    }
  }
});

test('C5: vid axelryck ligger axelpunkterna högre', () => {
  const tl = Tecken.kompilera(bas({ kropp: ['ryck'] }));
  const t = mitt(tl);
  const H = Tecken.axelVid(tl, 'H', t), V = Tecken.axelVid(tl, 'V', t);
  assert.ok(H[1] > AXEL.H[1] + 0.02, 'höger axel högre');
  assert.ok(V[1] > AXEL.V[1] + 0.02, 'vänster axel högre');
  // före slaget är axlarna på sin vanliga plats
  const S0 = Tecken.axelVid(tl, 'H', 0);
  for (let i = 0; i < 3; i++) assert.ok(Math.abs(S0[i] - AXEL.H[i]) < 1e-9);
});

test('C5: vid vridning flyttas axelpunkterna åt motsatta håll i djupled', () => {
  for (const lage of ['vrid-hoger', 'vrid-vanster']) {
    const tl = Tecken.kompilera(bas({ kropp: [lage] }));
    const t = mitt(tl);
    const dH = Tecken.axelVid(tl, 'H', t)[2] - AXEL.H[2];
    const dV = Tecken.axelVid(tl, 'V', t)[2] - AXEL.V[2];
    assert.ok(Math.abs(dH) > 0.02 && Math.abs(dV) > 0.02, lage + ' flyttar i z');
    assert.ok(Math.sign(dH) === -Math.sign(dV), lage + ' åt motsatta håll');
  }
});

test('C5: kedja behåller kroppsspåret och axelpunkten', () => {
  const tl = Tecken.kedja([bas({ kropp: ['ryck'] }), bas()]);
  const t = tl.delar[0].slagStart + 0.4;
  assert.ok(Tecken.kroppVid(tl, t).axlar > 0.9);
  assert.ok(Tecken.axelVid(tl, 'H', t)[1] > AXEL.H[1] + 0.02);
});

test('C5: validering av kropp', () => {
  assert.deepEqual(valideraRecept('x', bas({ kropp: ['ryck'] })), []);
  assert.deepEqual(valideraRecept('x', bas({ kropp: { forlopp: ['luta-hoger', 'vrid-vanster'] } })), []);
  const fel = valideraRecept('x', bas({ kropp: ['hoppa'] }));
  assert.ok(fel.length > 0 && /kroppsläge/.test(fel.join(' ')));
  assert.ok(valideraRecept('x', bas({ kropp: 'ryck' })).length > 0);
  assert.ok(valideraRecept('x', bas({ kropp: { forlopp: [] } })).length > 0);
  assert.ok(valideraRecept('x', bas({ kropp: [] })).length > 0);
});
