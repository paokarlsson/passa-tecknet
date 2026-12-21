// K8: tecken om resor ger situationen resa (perrong, resväska, keps); väder och natur ger ute-väder.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

require('../motor/utseende.js');
require('../motor/personer.js');
const U = globalThis.TeckenUtseende;
const P = globalThis.TeckenPersoner;
const omfang = require(path.join(__dirname, '..', 'data', 'omfang.json'));
const html = fs.readFileSync(path.join(__dirname, '..', 'app', 'plugg.html'), 'utf8');

const RESA = ['bil', 'resa', 'buss', 'tåg', 'cykel', 'väg', 'semester', 'biljett', 'hamn', 'tunnelbana', 'utomlands', 'bro', 'åka'];
const kategori = omfang.kategorier.find((k) => k.id === 'resa-vader');
const VADER = kategori.tecken.filter((t) => !RESA.includes(t));

test('K8: alla tecken om att resa ger situationen resa för alla sex personer', () => {
  for (const t of RESA) assert.ok(kategori.tecken.includes(t), t + ' finns i resa-vader');
  for (const namn of P.NAMN) {
    for (const t of RESA) {
      const u = P.personISituation(namn, 'resa-vader', t);
      assert.strictEqual(u.situation, 'resa', namn + ' / ' + t);
      assert.strictEqual(u.bakgrund.namn, 'perrong');
      assert.strictEqual(u.rekvisita.namn, 'resväska');
    }
  }
  assert.strictEqual(P.personISituation('Alma', 'resa-vader', 'tåg').situation, 'resa');
  assert.strictEqual(P.situationFor('resa-vader', 'åka'), 'resa');
});

test('K8: väder och natur inom resa-vader ger ute-väder', () => {
  assert.deepStrictEqual(VADER.slice(0, 2), ['regn', 'snö']);
  for (const namn of P.NAMN) {
    for (const t of VADER) {
      const u = P.personISituation(namn, 'resa-vader', t);
      assert.strictEqual(u.situation, 'ute-väder', namn + ' / ' + t);
      assert.strictEqual(u.rekvisita.namn, 'paraply');
    }
  }
  assert.strictEqual(P.personISituation('Kofi', 'resa-vader', 'snö').situation, 'ute-väder');
});

test('K8: utan tecken-id fungerar allt som förut, och tecken-id påverkar inte andra kategorier', () => {
  for (const namn of P.NAMN) {
    assert.deepStrictEqual(P.personISituation(namn, 'resa-vader'), P.personISituation(namn, 'resa-vader', undefined));
    assert.strictEqual(P.personISituation(namn, 'resa-vader').situation, 'ute-väder');
    assert.strictEqual(P.personISituation(namn, 'resa-vader', null).situation, 'ute-väder');
    assert.strictEqual(P.personISituation(namn, 'djur', 'tåg').situation, 'djur');
    assert.strictEqual(P.personISituation(namn, 'familj', 'tåg').situation, 'hemma');
    assert.strictEqual(P.personISituation(namn, 'resa', 'snö').situation, 'resa');
  }
  assert.strictEqual(P.situationFor('resa-vader'), 'ute-väder');
  assert.strictEqual(P.situationFor('finns-inte', 'tåg'), 'standard');
});

test('K8: kontrasten mellan händer och kläder håller i resa för alla sex personer', () => {
  for (const namn of P.NAMN) {
    const u = P.personISituation(namn, 'resa-vader', 'tåg');
    const hud = Object.assign({}, U.STANDARD, u).hud;
    assert.ok(U.TROJTYG.includes(u.overdelFarg), namn);
    assert.ok(U.los(u).handkontrast >= 2.6, namn + ': händerna mot tröjan');
    assert.ok(U.kontrast(U.TYG[u.overdelFarg], u.bakgrund.farg) >= 3, namn + ': tröjan mot bakgrunden');
    for (const duk of P.DUKAR) assert.ok(U.kontrast(U.TYG[u.overdelFarg], duk) >= 3, namn + ': tröjan mot duken');
    assert.ok(hud !== undefined);
  }
});

test('K8: plugg.html skickar kortets tecken-id till personISituation', () => {
  assert.match(html, /personISituation\(namn, kortKategori, kortTeckenId\)/);
  const visaKort = html.match(/function visaKort\(\) \{[\s\S]*?\n    \}/)[0];
  assert.ok(visaKort.includes('kortTeckenId = aktuellt.id'), 'visaKort sätter tecken-id');
  assert.ok(visaKort.indexOf('kortTeckenId = aktuellt.id') < visaKort.indexOf('bytTecknare()'), 'id sätts före bytet');
});
