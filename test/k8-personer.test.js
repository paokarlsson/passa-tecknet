// K8 (sprint 78, första delen): de återkommande personerna i motor/personer.js.
// Varje person har egna kläder, bakgrunden följer teckenkategorin, och kontrasten håller R7:s krav i varje situation.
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

test('K8: tio personer med unika namn, ålder, vad de gillar och en presentation', () => {
  assert.strictEqual(P.PERSONER.length, 10);
  assert.deepStrictEqual([...new Set(P.NAMN)].sort(), ['Alma', 'Ingrid', 'Kofi', 'Mei', 'Nora', 'Nour', 'Olle', 'Ravi', 'Samir', 'Tage']);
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

test('K8: alla kombinationer av person och situation ger kompletta utseenden med god kontrast', () => {
  for (const namn of P.NAMN) {
    for (const sit of SITUATIONER) {
      const u = P.personISituation(namn, sit);
      const vad = namn + ' i ' + sit;
      assert.strictEqual(u.situation, sit, vad);
      assert.ok(u.bakgrund && u.bakgrund.namn && /^#[0-9a-f]{6}$/.test(u.bakgrund.farg), vad + ': bakgrund');
      assert.ok(u.rekvisita && u.rekvisita.namn, vad + ': rekvisita');
      assert.ok(U.TROJTYG.includes(u.overdelFarg) || u.overdelFarg in U.MORKTYG, vad + ': tröjfärgen är ett tröjtyg');
      assert.ok(U.VAL.overdel.includes(u.overdel), vad + ': överdel');
      assert.ok(U.VAL.huvudbonad.includes(Object.assign({}, U.STANDARD, u).huvudbonad), vad + ': huvudbonad');
      let L;
      assert.doesNotThrow(() => { L = U.los(u); }, vad + ': los');
      assert.strictEqual(L.overdelNamn, u.overdelFarg, vad);
      assert.ok(L.handkontrast >= 2.6, vad + ': händerna mot tröjan ' + L.handkontrast.toFixed(2));
      // Kravet gäller allt tyg som händerna rör sig framför: tröjan, mönstret och hängslena.
      const tyger = [L.farg.overdel, ...(u.monster ? [L.farg.monster] : []), ...(u.hangslen ? [L.farg.hangslen] : [])];
      for (const tyg of tyger) {
        assert.ok(U.kontrast(L.farg.hud, tyg) >= 2.6, vad + ': händerna mot ' + tyg);
        for (const duk of [...DUKAR, u.bakgrund.farg]) assert.ok(U.kontrast(tyg, duk) >= 3, vad + ': ' + tyg + ' mot ' + duk);
      }
    }
  }
});

test('K8: ingen är klädd som någon annan, och kläderna är desamma i alla situationer', () => {
  const PLAGG = ['overdel', 'overdelFarg', 'monster', 'monsterFarg', 'hangslen', 'hangslenFarg', 'underdel', 'underdelFarg', 'skor', 'skorFarg', 'huvudbonad', 'huvudbonadFarg'];
  const klader = (namn, sit) => JSON.stringify(PLAGG.map((k) => P.personISituation(namn, sit)[k]));
  for (const namn of P.NAMN) {
    for (const sit of SITUATIONER) assert.strictEqual(klader(namn, sit), klader(namn, 'standard'), namn + ' i ' + sit);
  }
  const u = P.NAMN.map((n) => P.personISituation(n, 'hemma'));
  assert.strictEqual(new Set(u.map((x) => x.overdelFarg)).size, 10, 'alla har olika tröjfärg');
  assert.strictEqual(new Set(u.map((x) => [x.har, x.harfarg, x.hud, x.glasogon, x.skagg, x.huvudbonad].join())).size, 10, 'alla ser olika ut');
  for (const x of u) {
    assert.ok(x.monster === undefined || U.MONSTER.includes(x.monster), x.id + ': mönster');
    for (const k of ['overdelFarg', 'monsterFarg', 'hangslenFarg', 'underdelFarg', 'skorFarg', 'huvudbonadFarg']) assert.ok(x[k] === undefined || U.tygFarg(x[k]), x.id + ': ' + k);
  }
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

test('I11: olikaPersoner ger fyra olika personer, och alla tio kommer med över tid', () => {
  const slump = U.mulberry32(11);
  const sedda = new Set();
  for (let i = 0; i < 100; i++) {
    const namn = P.olikaPersoner(4, slump);
    assert.strictEqual(new Set(namn).size, 4, namn.join());
    for (const n of namn) { assert.ok(P.NAMN.includes(n), n); sedda.add(n); }
  }
  assert.strictEqual(sedda.size, 10);
  assert.strictEqual(new Set(P.olikaPersoner(4, () => 0.999999)).size, 4);
  assert.strictEqual(P.olikaPersoner(20, slump).length, 10, 'högst alla tio');
});

test('K8/K3: nastaPerson väljer aldrig samma person två gånger i rad', () => {
  const slump = U.mulberry32(78);
  let forra = null;
  const sedda = new Set();
  for (let i = 0; i < 200; i++) {
    const n = P.nastaPerson(forra, slump);
    assert.ok(P.NAMN.includes(n), n);
    assert.notStrictEqual(n, forra, 'dragning ' + i);
    sedda.add(n);
    forra = n;
  }
  assert.strictEqual(sedda.size, 10, 'alla tio kommer med');
  // även med en slump som ger extremvärden
  assert.notStrictEqual(P.nastaPerson('Nora', () => 0.999999), 'Nora');
  assert.notStrictEqual(P.nastaPerson('Alma', () => 0), 'Alma');
});
