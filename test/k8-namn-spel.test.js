// K8: de sex namnen bokstaveras i kategorin Pekningar och personer, och spelet visar situationen resa.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

require('../motor/utseende.js');
require('../motor/personer.js');
const P = globalThis.TeckenPersoner;
const Sorter = require('../app/sorter.js');
const B = require('../app/bokstavera.js');
const { skapaSlump } = require('../app/spel.js');
const ALFABET = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'handalfabet.json'), 'utf8'));
const html = fs.readFileSync(path.join(__dirname, '..', 'app', 'index.html'), 'utf8');

const NAMN = P.NAMN.map((n) => n.toLocaleUpperCase('sv'));

test('K8: med namnlistan är rätt svar och alla alternativ namn på de sex personerna', () => {
  assert.equal(NAMN.length, 6);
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

test('K8: index.html skickar namnlistan för pekningar-personer och tecken-id till personISituation', () => {
  assert.match(html, /fragansKategori\(f\) === 'pekningar-personer'/);
  assert.match(html, /Pn\.NAMN\.map/);
  assert.match(html, /s\.valj\(handalfabet, Math\.random, namn\)/);
  const anrop = html.match(/Pers\.personISituation\([^)]*\)/g) || [];
  assert.ok(anrop.length >= 2);
  for (const a of anrop) assert.match(a, /fragaKategori, fragaTeckenId\)/);
  assert.match(html, /fragaTeckenId = fragansTeckenId\(f\);/);
  assert.match(html, /fragaTeckenId = fragansTeckenId\(spel\.fraga\);/);
});

test('K8: tecken om att resa ger situationen resa med tecken-id', () => {
  assert.equal(P.personISituation('Alma', 'resa-vader', 'tåg').situation, 'resa');
  assert.equal(P.personISituation('Alma', 'resa-vader', 'regn').situation, 'ute-väder');
});
