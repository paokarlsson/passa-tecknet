'use strict';
// K7: spelarens egen tecknare (app/egentecknare.js).
const test = require('node:test');
const assert = require('node:assert');

const TeckenUtseende = require('../motor/utseende.js');
const TeckenPersoner = require('../motor/personer.js');
const E = require('../app/egentecknare.js');
const U = TeckenUtseende, P = TeckenPersoner;

function minneslagring() {
  const d = new Map();
  return {
    getItem: (k) => (d.has(k) ? d.get(k) : null),
    setItem: (k, v) => { d.set(k, String(v)); },
    removeItem: (k) => { d.delete(k); },
    data: d,
  };
}

test('exporterar skapa, validera, spara, läsa och välja för tur', () => {
  for (const f of ['skapa', 'validera', 'spara', 'las', 'forTur']) assert.strictEqual(typeof E[f], 'function', f);
  assert.strictEqual(globalThis.EgenTecknare, E);
});

test('urvalet kommer ur motor/utseende.js och tröj- och hårfärger når 3:1 mot duken', () => {
  assert.deepStrictEqual(E.URVAL.hud, U.VAL.hud);
  assert.deepStrictEqual(E.URVAL.har, U.VAL.har);
  assert.deepStrictEqual(E.URVAL.kropp, U.VAL.kropp);
  assert.ok(E.URVAL.overdelFarg.length >= 5);
  for (const t of E.URVAL.overdelFarg) {
    assert.ok(U.TROJTYG.includes(t), t);
    for (const d of P.DUKAR) assert.ok(U.kontrast(U.TYG[t], d) >= 3, t + ' mot ' + d);
  }
  assert.ok(!E.URVAL.overdelFarg.includes('vit'));
  assert.ok(E.URVAL.harfarg.length >= 5);
  for (const h of E.URVAL.harfarg) for (const d of P.DUKAR) assert.ok(U.kontrast(U.HARFARG[h], d) >= 3, h);
});

test('skapa ger ett giltigt utseende som motorn kan rita', () => {
  const u = E.skapa({ hud: 4, har: 'afro', harfarg: 'svart', overdelFarg: 'grön', kropp: 'kraftig' });
  assert.deepStrictEqual(u, { hud: 4, har: 'afro', harfarg: 'svart', overdelFarg: 'grön', kropp: 'kraftig' });
  const r = U.los(u);
  assert.strictEqual(r.overdelNamn, 'grön');
  assert.strictEqual(r.farg.har, U.HARFARG.svart);
  const tom = E.skapa();
  assert.ok(E.validera(tom).giltig);
});

test('validera avvisar ogiltiga värden och ersätter dem med giltiga', () => {
  const ok = E.validera({ hud: 2, har: 'page', harfarg: 'röd', overdelFarg: 'marin', kropp: 'smal' });
  assert.strictEqual(ok.giltig, true);
  assert.deepStrictEqual(ok.fel, []);

  const fel = E.validera({ hud: 9, har: 'tupé', harfarg: 'grön', overdelFarg: 'vit', kropp: 'jätte' });
  assert.strictEqual(fel.giltig, false);
  assert.deepStrictEqual(fel.fel.sort(), ['har', 'harfarg', 'hud', 'kropp', 'overdelFarg']);
  for (const f of E.FALT) assert.ok(E.URVAL[f].includes(fel.utseende[f]), f + ' ersatt med giltigt värde');

  assert.strictEqual(E.validera(null).giltig, false);
  assert.strictEqual(E.validera({ hud: '2', har: 'page', harfarg: 'röd', overdelFarg: 'marin', kropp: 'smal' }).giltig, false);
  // okända fält följer inte med
  assert.ok(!('elak' in E.skapa({ elak: '<script>' })));
});

test('spara och läsa per spelare under en egen nyckel', () => {
  const l = minneslagring();
  assert.strictEqual(E.las('Anna', l), null);
  const sparat = E.spara('Anna', { hud: 5, har: 'knut', harfarg: 'brun', overdelFarg: 'vinröd', kropp: 'rund' }, l);
  E.spara('Bo', { hud: 0, har: 'kort', harfarg: 'blond', overdelFarg: 'jeans', kropp: 'medel' }, l);
  assert.deepStrictEqual(E.las('Anna', l), sparat);
  assert.strictEqual(E.las('Bo', l).overdelFarg, 'jeans');
  assert.deepStrictEqual([...l.data.keys()], [E.NYCKEL]);
  assert.deepStrictEqual(Object.keys(JSON.parse(l.data.get(E.NYCKEL))).sort(), ['Anna', 'Bo']);

  // ogiltigt värde sparas lagat
  assert.strictEqual(E.spara('Cia', { overdelFarg: 'vit' }, l).overdelFarg !== 'vit', true);
  // ett manipulerat sparat värde lagas vid läsning
  const alla = JSON.parse(l.data.get(E.NYCKEL));
  alla.Bo.harfarg = 'neon';
  l.setItem(E.NYCKEL, JSON.stringify(alla));
  assert.ok(E.URVAL.harfarg.includes(E.las('Bo', l).harfarg));
  // trasig JSON ger inget sparat
  l.setItem(E.NYCKEL, '{trasig');
  assert.strictEqual(E.las('Anna', l), null);

  E.spara('Anna', sparat, l);
  E.radera('Anna', l);
  assert.strictEqual(E.las('Anna', l), null);
});

test('välj spelaren som har turen: egen figur om den finns', () => {
  const l = minneslagring();
  E.spara('Bo', { hud: 3, har: 'lockigt', harfarg: 'svart', overdelFarg: 'grafit', kropp: 'smal' }, l);
  const u = E.forTur(['Anna', 'Bo'], 1, { lagring: l });
  assert.strictEqual(u.egen, true);
  assert.strictEqual(u.spelare, 'Bo');
  assert.strictEqual(u.har, 'lockigt');
  assert.strictEqual(u.overdelFarg, 'grafit');
  assert.strictEqual(U.los(u).overdelNamn, 'grafit');
  // turen räknas runt
  assert.strictEqual(E.forTur(['Anna', 'Bo'], 3, { lagring: l }).spelare, 'Bo');
});

test('fallback till en av de sex personerna när spelaren saknar figur', () => {
  const l = minneslagring();
  const u = E.forTur(['Anna', 'Bo'], 0, { lagring: l });
  assert.strictEqual(u.egen, false);
  assert.strictEqual(u.spelare, 'Anna');
  assert.strictEqual(P.NAMN.length, 6);
  assert.ok(P.NAMN.includes(u.id), u.id);
  // samma spelare får samma person varje gång
  assert.strictEqual(E.forTur(['Anna', 'Bo'], 0, { lagring: l }).id, u.id);
  // kategorin ger personens situation
  assert.strictEqual(E.forTur(['Anna'], 0, { lagring: l, kategori: 'djur' }).situation, 'djur');
  // många namn sprids över flera personer
  const anvanda = new Set(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l'].map((n) => E.personFor(n)));
  assert.ok(anvanda.size >= 3);
  // utan lagring alls blir det också en person
  const utan = E.forTur(['Anna'], 0, { lagring: { getItem() { throw new Error('nej'); } } });
  assert.ok(P.NAMN.includes(utan.id));
});
