// K8 (sprint 78, första delen): de sex återkommande personerna i motor/personer.js.
// Kläder och bakgrund följer teckenkategorin, och kontrasten håller R7:s krav i varje situation.
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');

const TeckenUtseende = require('../motor/utseende.js');
const TeckenPersoner = require('../motor/personer.js');
const U = TeckenUtseende;
const P = TeckenPersoner;
const omfang = require(path.join(__dirname, '..', 'data', 'omfang.json'));

const DUKAR = ['#eef1f4', '#e3e8ec']; // samma som test/r7-kontrast.test.js
const SITUATIONER = ['hemma', 'skola-jobb', 'mat-fika', 'ute-väder', 'resa', 'djur', 'standard'];

test('K8: sex personer med unika namn, ålder, vad de gillar och en presentation', () => {
  assert.strictEqual(P.PERSONER.length, 6);
  assert.deepStrictEqual([...new Set(P.NAMN)].sort(), ['Alma', 'Ingrid', 'Kofi', 'Nora', 'Samir', 'Tage']);
  for (const p of P.PERSONER) {
    assert.ok(Number.isInteger(p.alder) && p.alder > 0, p.namn + ': ålder');
    assert.ok(typeof p.gillar === 'string' && p.gillar.length > 3, p.namn + ': gillar');
    assert.ok(/^[A-ZÅÄÖ].+\.$/.test(p.presentation) && p.presentation.includes(p.namn), p.namn + ': presentation');
    assert.ok(U.FORVAL.some((f) => f.namn === p.namn), p.namn + ' bygger på ett förval');
    assert.deepStrictEqual(P.person(p.namn).namn, p.namn);
  }
  assert.strictEqual(P.person('Okänd'), null);
  assert.strictEqual(P.personISituation('Okänd', 'djur'), null);
});

test('K8: personerna skiljer sig i ålder, hudton, hår, kropp och kön; exakt en sitter i rullstol', () => {
  const u = P.NAMN.map((n) => Object.assign({}, U.STANDARD, P.personISituation(n, 'standard')));
  const antal = (f) => new Set(u.map(f)).size;
  assert.ok(antal((x) => x.alder) >= 3, 'minst tre åldersgrupper');
  assert.ok(new Set(P.PERSONER.map((p) => p.aldersgrupp)).size >= 3);
  assert.ok(antal((x) => x.hud) >= 4, 'minst fyra hudtoner');
  assert.ok(antal((x) => x.har) >= 4, 'minst fyra frisyrer');
  assert.ok(antal((x) => x.kropp) >= 3, 'minst tre kroppar');
  assert.ok(antal((x) => x.kon) >= 3, 'kvinna, man och neutral');
  assert.strictEqual(u.filter((x) => x.rullstol).length, 1, 'exakt en i rullstol');
  assert.strictEqual(u.find((x) => x.rullstol).namn, 'Nora');
  for (const p of P.PERSONER) {
    const ald = Object.assign({}, U.STANDARD, p.forval).alder;
    assert.strictEqual(ald, p.aldersgrupp, p.namn + ': åldersgruppen stämmer med förvalet');
  }
});

test('K8: alla 6 × 7 kombinationer ger kompletta utseenden med god kontrast', () => {
  for (const namn of P.NAMN) {
    for (const sit of SITUATIONER) {
      const u = P.personISituation(namn, sit);
      const vad = namn + ' i ' + sit;
      assert.strictEqual(u.situation, sit, vad);
      assert.ok(u.bakgrund && u.bakgrund.namn && /^#[0-9a-f]{6}$/.test(u.bakgrund.farg), vad + ': bakgrund');
      assert.ok(u.rekvisita && u.rekvisita.namn, vad + ': rekvisita');
      assert.ok(U.TROJTYG.includes(u.overdelFarg), vad + ': tröjfärgen finns i TROJTYG');
      assert.ok(U.VAL.overdel.includes(u.overdel), vad + ': överdel');
      assert.ok(U.VAL.huvudbonad.includes(Object.assign({}, U.STANDARD, u).huvudbonad), vad + ': huvudbonad');
      let L;
      assert.doesNotThrow(() => { L = U.los(u); }, vad + ': los');
      assert.strictEqual(L.overdelNamn, u.overdelFarg, vad);
      assert.ok(L.handkontrast >= 2.6, vad + ': händerna mot tröjan ' + L.handkontrast.toFixed(2));
      const troja = U.TYG[u.overdelFarg];
      for (const duk of DUKAR) {
        assert.ok(U.kontrast(troja, duk) >= 3, vad + ': tröjan mot duken ' + duk);
      }
      assert.ok(U.kontrast(troja, u.bakgrund.farg) >= 3, vad + ': tröjan mot bakgrunden');
    }
  }
});

test('K8: kläderna följer situationen', () => {
  for (const namn of P.NAMN) {
    const ute = P.personISituation(namn, 'ute-väder');
    const bonad = Object.assign({}, U.STANDARD, P.PERSONER.find((p) => p.namn === namn).forval).huvudbonad;
    assert.strictEqual(ute.huvudbonad, bonad === 'sjal' ? 'sjal' : 'mössa', namn + ': mössa ute');
    assert.strictEqual(P.personISituation(namn, 'skola-jobb').overdel, 'skjorta');
    assert.strictEqual(P.personISituation(namn, 'resa').rekvisita.namn, 'resväska');
  }
  // standard behåller förvalets egna kläder när kontrasten räcker
  const alma = P.personISituation('Alma', 'standard');
  assert.strictEqual(alma.overdel, 'tröja');
  assert.strictEqual(alma.overdelFarg, 'marin');
});

test('K8: varje kategori i data/omfang.json ger en situation och ett komplett utseende', () => {
  const forvantat = { 'mat-fika': 'mat-fika', djur: 'djur', 'resa-vader': 'ute-väder', 'hemma-skola-jobb': 'hemma', raddning: 'standard' };
  for (const k of omfang.kategorier) {
    const sit = P.situationFor(k.id);
    assert.ok(SITUATIONER.includes(sit), k.id);
    if (forvantat[k.id]) assert.strictEqual(sit, forvantat[k.id], k.id);
    for (const namn of P.NAMN) {
      const u = P.personISituation(namn, k.id);
      assert.strictEqual(u.situation, sit);
      assert.ok(U.los(u).handkontrast >= 2.6, namn + ' i ' + k.id);
    }
  }
  assert.strictEqual(P.situationFor('finns-inte'), 'standard');
});

test('I11: olikaPersoner ger fyra olika personer, och alla sex kommer med över tid', () => {
  const slump = U.mulberry32(11);
  const sedda = new Set();
  for (let i = 0; i < 100; i++) {
    const namn = P.olikaPersoner(4, slump);
    assert.strictEqual(new Set(namn).size, 4, namn.join());
    for (const n of namn) { assert.ok(P.NAMN.includes(n), n); sedda.add(n); }
  }
  assert.strictEqual(sedda.size, 6);
  assert.strictEqual(new Set(P.olikaPersoner(4, () => 0.999999)).size, 4);
  assert.strictEqual(P.olikaPersoner(10, slump).length, 6, 'högst alla sex');
});

test('K8/K3: nastaInomSex väljer aldrig samma person två gånger i rad', () => {
  const slump = U.mulberry32(78);
  let forra = null;
  const sedda = new Set();
  for (let i = 0; i < 200; i++) {
    const n = P.nastaInomSex(forra, slump);
    assert.ok(P.NAMN.includes(n), n);
    assert.notStrictEqual(n, forra, 'dragning ' + i);
    sedda.add(n);
    forra = n;
  }
  assert.strictEqual(sedda.size, 6, 'alla sex kommer med');
  // även med en slump som ger extremvärden
  assert.notStrictEqual(P.nastaInomSex('Nora', () => 0.999999), 'Nora');
  assert.notStrictEqual(P.nastaInomSex('Alma', () => 0), 'Alma');
});
