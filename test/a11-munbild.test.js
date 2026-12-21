// A11: munbild ur det svenska ordet.
const { test } = require('node:test');
const assert = require('node:assert');
require('../motor/engine.js');
const Munbild = require('../motor/munbild.js');
const V = require('../motor/validera.js');
const DATA = require('../data/tecken.json');

const T = globalThis.Tecken;

test('Munbild finns både som modul och som global', () => {
  assert.strictEqual(typeof Munbild.franOrd, 'function');
  assert.strictEqual(globalThis.Munbild, Munbild);
});

test('MAMMA börjar med bilabial och FIKA med labiodental', () => {
  assert.strictEqual(Munbild.franOrd('MAMMA').segment[0], 'bilabial');
  assert.strictEqual(Munbild.franOrd('mamma').segment[0], 'bilabial');
  assert.strictEqual(Munbild.franOrd('FIKA').segment[0], 'labiodental');
  assert.deepStrictEqual(Munbild.franOrd('fika'), { segment: ['labiodental', 'utdragen', 'öppen'] });
});

test('vokaler och konsonanter ger rätt munform', () => {
  assert.deepStrictEqual(Munbild.franOrd('bo').segment, ['bilabial', 'rund']);
  assert.deepStrictEqual(Munbild.franOrd('pu').segment, ['bilabial', 'framskjuten']);
  assert.deepStrictEqual(Munbild.franOrd('vag').segment, ['labiodental', 'öppen']);
  assert.deepStrictEqual(Munbild.franOrd('vi').segment, ['labiodental', 'utdragen']);
  assert.deepStrictEqual(Munbild.franOrd('må').segment, ['bilabial', 'rund']);
  assert.deepStrictEqual(Munbild.franOrd('äta').segment, ['halvöppen', 'tunga', 'öppen']);
});

test('lika segment i rad slås ihop och osynliga bokstäver hoppas över', () => {
  assert.deepStrictEqual(Munbild.franOrd('mm').segment, ['bilabial']);
  assert.deepStrictEqual(Munbild.franOrd('kaka').segment, ['öppen']);
});

test('långa ord får högst tre segment, första och sista behålls', () => {
  for (const ord of ['mamma', 'bibliotek', 'chokladboll', 'fotbollsplan', 'verkstadsarbetare']) {
    const s = Munbild.franOrd(ord).segment;
    assert.ok(s.length >= 1 && s.length <= 3, ord + ': ' + s.length);
    s.forEach((n, i) => i > 0 && assert.notStrictEqual(n, s[i - 1], ord + ' har lika segment i rad'));
  }
  assert.deepStrictEqual(Munbild.franOrd('mamma').segment, ['bilabial', 'öppen']);
  assert.strictEqual(Munbild.franOrd('bibliotek').segment[0], 'bilabial');
});

test('ord utan synliga bokstäver ger ett segment ändå', () => {
  for (const ord of ['', 'kg', '123', null, undefined]) {
    const m = Munbild.franOrd(ord);
    assert.strictEqual(m.segment.length, 1);
    assert.ok(Object.prototype.hasOwnProperty.call(T.MUNFORM, m.segment[0]), String(ord));
  }
});

test('alla ord i data/tecken.json ger 1–3 segment med namn ur MUNFORM', () => {
  const ord = Object.entries(DATA).map(([id, r]) => r.ord || id);
  assert.ok(ord.length > 100);
  for (const o of ord) {
    const m = Munbild.franOrd(o);
    assert.deepStrictEqual(Object.keys(m), ['segment'], o);
    assert.ok(m.segment.length >= 1 && m.segment.length <= 3, o + ': ' + m.segment.length);
    for (const n of m.segment) assert.ok(Object.prototype.hasOwnProperty.call(T.MUNFORM, n), o + ': ' + n);
  }
});

test('ett recept med mun = franOrd(ord) kompilerar utan fel', () => {
  for (const o of ['mamma', 'fika', 'hej', 'tack', 'bil']) {
    const r = { ord: o, form: 'flat', rikt: 'upp', vrid: 'fram', steg: [{ typ: 'för', hall: 'fram' }], mun: Munbild.franOrd(o) };
    assert.deepStrictEqual(V.valideraRecept(o, r), [], o);
    const tl = T.kompilera(r);
    assert.ok(tl.mun, o);
    const m = T.munVid(tl.mun, tl.total / 2);
    for (const p of Object.keys(T.MUNFORM.vila)) assert.ok(Number.isFinite(m[p]), o + '.' + p);
  }
});

test('alla recept i data/tecken.json kompilerar med mun ur franOrd', () => {
  for (const [id, rec] of Object.entries(DATA)) {
    const r = Object.assign({}, rec, { mun: Munbild.franOrd(rec.ord || id) });
    assert.doesNotThrow(() => T.kompilera(r), id);
  }
});
