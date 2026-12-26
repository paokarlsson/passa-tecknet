// K8: de tio namnen bokstaveras i kategorin Jag, du och andra, och spelet visar situationen resa.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const TeckenPersoner = require('../motor/personer.js');
const P = TeckenPersoner;
const Sorter = require('../app/sorter.js');
const B = require('../app/bokstavera.js');
const { skapaSlump } = require('../app/spel.js');
const ALFABET = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'handalfabet.json'), 'utf8'));

const NAMN = P.NAMN.map((n) => n.toLocaleUpperCase('sv'));

test('K8: med namnlistan är rätt svar och alla alternativ namn på de tio personerna', () => {
  assert.equal(NAMN.length, 10);
  const valda = new Set();
  for (let fro = 1; fro <= 100; fro++) {
    const q = Sorter.RUNDSORTER.bokstavera.valj(ALFABET, skapaSlump(fro), NAMN);
    assert.ok(q, 'fråga för frö ' + fro);
    assert.equal(q.alternativ.length, 4);
    assert.equal(new Set(q.alternativ).size, 4);
    assert.ok(NAMN.includes(q.ord), q.ord);
    assert.ok(q.alternativ.every((o) => NAMN.includes(o)), q.alternativ.join());
    assert.equal(q.alternativ[q.ratt], q.ord);
    valda.add(q.ord);
  }
  assert.ok(valda.size > 1, 'olika frön ger olika namn');
});

test('K8: namnfrågan är stabil med fast frö', () => {
  assert.deepEqual(
    Sorter.RUNDSORTER.bokstavera.valj(ALFABET, skapaSlump(4), NAMN),
    Sorter.RUNDSORTER.bokstavera.valj(ALFABET, skapaSlump(4), NAMN));
});

test('K8: utan namnlista ger Bokstavera samma resultat som förut', () => {
  for (const fro of [1, 5, 9, 33]) {
    const forvantat = B.skapaFraga(ALFABET, skapaSlump(fro));
    assert.deepEqual(Sorter.RUNDSORTER.bokstavera.valj(ALFABET, skapaSlump(fro)), forvantat);
    assert.deepEqual(Sorter.bokstavera(ALFABET, skapaSlump(fro), undefined), forvantat);
  }
});

test('K8: tecken om att resa ger situationen resa med tecken-id', () => {
  assert.equal(P.personISituation('Alma', 'resa-vader', 'tåg').situation, 'resa');
  assert.equal(P.personISituation('Alma', 'resa-vader', 'regn').situation, 'ute-väder');
});

test('K8: den som säger "Jag heter ..." är den personen, och ingen talar om sig själv i tredje person', () => {
  const { meningar } = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'meningar.json'), 'utf8'));
  let egna = 0;
  for (const m of meningar) {
    const heter = /^Jag heter (.+)\.$/.exec(m.svenska);
    if (heter) { egna++; assert.ok(P.NAMN.includes(heter[1]), `${m.id}: ${heter[1]} är ingen av tecknarna`); }
    for (const forra of [null, ...P.NAMN]) for (const x of [0, 0.35, 0.7, 0.999]) {
      const namn = P.tecknareFor(m, forra, () => x);
      if (heter) assert.equal(namn, heter[1], m.id);
      else {
        assert.ok(!m.svenska.includes(namn), `${namn} tecknar ${m.svenska}`);
        assert.notEqual(namn, forra);
      }
    }
  }
  assert.ok(egna >= 2);
  // Utan mening är det samma val som förut.
  for (const x of [0, 0.5, 0.999]) assert.equal(P.tecknareFor(null, 'Alma', () => x), P.nastaPerson('Alma', () => x));
});
