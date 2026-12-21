// C6: munformer som inte kommer från svenskan.
const { test } = require('node:test');
const assert = require('node:assert');
const Tecken = require('../motor/engine.js');
const V = require('../motor/validera.js');

const T = Tecken;
const NYA = ['spända', 'spetsade', 'sammanpressade', 'tungspets', 'luftpust', 'insugna'];
const PARAM = Object.keys(T.MUNFORM.vila);
const skiljer = (a, b) => PARAM.filter((n) => Math.abs(a[n] - b[n]) > 1e-9);

test('de nya munformerna finns i MUNFORM med alla parametrar', () => {
  for (const nm of NYA) {
    assert.ok(Object.prototype.hasOwnProperty.call(T.MUNFORM, nm), 'saknas: ' + nm);
    for (const p of PARAM) assert.strictEqual(typeof T.MUNFORM[nm][p], 'number', nm + '.' + p);
    assert.deepStrictEqual(Object.keys(T.MUNFORM[nm]).sort(), [...PARAM].sort(), nm);
  }
});

test('varje ny form skiljer sig från vila och från alla andra former', () => {
  for (const nm of NYA) {
    assert.ok(skiljer(T.MUNFORM[nm], T.MUNFORM.vila).length > 0, nm + ' är lika med vila');
    for (const annan of Object.keys(T.MUNFORM)) {
      if (annan === nm) continue;
      assert.ok(skiljer(T.MUNFORM[nm], T.MUNFORM[annan]).length > 0, nm + ' är lika med ' + annan);
    }
  }
});

test('de nya formerna går att använda i ett recept utan fel', () => {
  for (const nm of NYA) {
    const r = { ord: 'x', form: 'flat', rikt: 'upp', vrid: 'fram', steg: [{ typ: 'för', hall: 'fram' }], mun: { segment: ['bilabial', nm] } };
    assert.deepStrictEqual(V.valideraRecept('x', r), [], nm);
    const tl = T.kompilera(r);
    const mitt = T.munVid(tl.mun, tl.total / 2);
    for (const p of PARAM) assert.ok(Number.isFinite(mitt[p]), nm + '.' + p);
    assert.deepStrictEqual(T.munform(nm), T.MUNFORM[nm]);
    const svag = T.munform({ form: nm, styrka: 0.5 });
    for (const p of PARAM) assert.ok(Number.isFinite(svag[p]), nm + ' styrka ' + p);
    // Formen nås någon gång under tecknet.
    let nadd = false;
    for (let t = 0; t <= tl.total; t += 0.01) {
      const m = T.munVid(tl.mun, t);
      if (skiljer(m, T.MUNFORM[nm]).length === 0) { nadd = true; break; }
    }
    assert.ok(nadd, nm + ' nås aldrig i munspåret');
  }
});
