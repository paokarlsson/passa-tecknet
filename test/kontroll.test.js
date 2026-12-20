// Geometrispärren (B19): räckvidd med mellanprov i motor/kontroll.js.
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');

const MOTOR = path.join(__dirname, '..', 'motor');
require(path.join(MOTOR, 'engine.js'));
require(path.join(MOTOR, 'signs.js'));
require(path.join(MOTOR, 'utseende.js'));
require(path.join(MOTOR, 'kontroll.js'));
const { Tecken: T, TeckenRecept: R, TeckenUtseende: U, TeckenKontroll: K } = globalThis;

// Fixturen «för långt»: hej, men med ett extra steg som för handen 0,6 m framåt.
function forLangt() {
  const r = structuredClone(R.hej);
  r.steg.push({ typ: 'för', hall: 'fram', langd: 0.6, tid: 0.3 });
  return r;
}

test('kontroll.js exporterar rackvidd och GRANS', () => {
  assert.strictEqual(typeof K.rackvidd, 'function');
  assert.ok(K.GRANS && K.GRANS.dt > 0 && K.GRANS.dt <= 1 / 60);
});

test('alla recept × alla förvalda tecknare: 0 räckviddsfel, under 1 s', () => {
  const start = Date.now();
  const recept = Object.entries(R);
  assert.ok(recept.length >= 6, 'minst 6 recept');
  assert.ok(U.FORVAL.length >= 10, 'minst 10 tecknare');
  const fel = [];
  let antal = 0;
  try {
    for (const u of U.FORVAL) {
      T.sattFigur(U.los(u).matt);
      for (const [id, r] of recept) {
        const res = K.rackvidd(r);
        antal++;
        assert.ok(Number.isFinite(res.marginal), `${u.namn}/${id}: marginal är ett tal`);
        for (const f of res.fel) fel.push(`${u.namn}/${id}: ${f.hand} ${f.varde.toFixed(3)} m vid ${f.t.toFixed(3)} s`);
      }
    }
  } finally {
    T.sattFigur();
  }
  const ms = Date.now() - start;
  assert.strictEqual(antal, recept.length * U.FORVAL.length);
  assert.deepStrictEqual(fel, []);
  assert.ok(ms < 1000, `tog ${ms} ms`);
});

test('fixturen «för långt» ger fel med mätvärde i meter', () => {
  const res = K.rackvidd(forLangt());
  assert.ok(res.fel.length >= 1, 'minst ett fel');
  const f = res.fel[0];
  assert.strictEqual(f.typ, 'för långt');
  assert.strictEqual(f.hand, 'H');
  assert.strictEqual(typeof f.varde, 'number');
  assert.ok(Number.isFinite(f.varde) && f.varde < 0, `varde ${f.varde} ska vara negativt`);
  assert.ok(f.varde > -1, 'rimligt mätvärde i meter');
  assert.strictEqual(res.marginal, f.varde);
  // Ett fel per hand: det värsta provet.
  assert.strictEqual(res.fel.filter((x) => x.hand === 'H').length, 1);
});

test('mellanprov: felet hittas mitt i rörelsen och tid ligger inom tecknet', () => {
  const r = forLangt();
  const tl = T.kompilera(r);
  const res = K.rackvidd(r);
  const f = res.fel[0];
  assert.ok(f.t >= tl.slagStart && f.t <= tl.slagSlut, `t=${f.t} inom [${tl.slagStart}, ${tl.slagSlut}]`);
  // Grövre dt har färre prov (en delmängd av de fina) och kan bara missa det värsta.
  const grov = K.rackvidd(r, { dt: 1 / 30 });
  assert.ok(grov.marginal >= res.marginal - 1e-9);
  // Med generös marginal larmar den inte.
  assert.deepStrictEqual(K.rackvidd(r, { marg: 1 }).fel, []);
});

test('glidningen till och från vila larmar inte', () => {
  // Proven tas bara mellan slagStart och slagSlut, så vilan räknas aldrig.
  for (const [id, r] of Object.entries(R)) {
    const tl = T.kompilera(r);
    const res = K.rackvidd(r);
    assert.ok(res.t >= tl.slagStart && res.t <= tl.slagSlut, `${id}: t=${res.t}`);
    assert.deepStrictEqual(res.fel, [], id);
  }
  // Även en mycket sträng gräns (marg negativ = kräver 5 cm marginal) klarar vilan.
  for (const [id, r] of Object.entries(R)) {
    assert.deepStrictEqual(K.rackvidd(r, { marg: -0.05 }).fel, [], id);
  }
});

test('mellanprov: en kort topp mellan nycklarna hittas med standard-dt men missas med glesa prov', () => {
  // Handen förs 0,6 m fram och direkt tillbaka på 0,08 s: bara en kort stund utanför räckvidden.
  const r = structuredClone(R.hej);
  r.steg.push({ typ: 'för', hall: 'fram', langd: 0.6, tid: 0.04 }, { typ: 'för', hall: 'in', langd: 0.6, tid: 0.04 }, { typ: 'håll', tid: 0.5 });
  const fin = K.rackvidd(r);
  assert.strictEqual(fin.fel.length, 1, 'standard-dt ska hitta toppen');
  assert.ok(fin.fel[0].varde < -0.05, `varde ${fin.fel[0].varde}`);
  assert.deepStrictEqual(K.rackvidd(r, { dt: 0.1 }).fel, [], 'glesa prov missar toppen (därför mellanprov)');
});

test('vänsterhanden mäts när recept.hander är båda', () => {
  const r = structuredClone(R.hej);
  r.hander = 'båda';
  r.steg.push({ typ: 'för', hall: 'fram', langd: 0.6, tid: 0.3 });
  const res = K.rackvidd(r);
  const hander = res.fel.map((f) => f.hand).sort();
  assert.deepStrictEqual(hander, ['H', 'V'], 'båda händerna ska larma');
  for (const f of res.fel) assert.ok(f.varde < 0 && f.typ === 'för långt');
});
