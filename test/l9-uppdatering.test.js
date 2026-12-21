// L9: pluggkortens lådor överlever en ny version av data/tecken.json.
const { test } = require('node:test');
const assert = require('node:assert');

const K = require('../app/kort.js');
const P = require('../app/plugg.js');

const NU = Date.UTC(2026, 11, 21, 12);
const DAG = K.DAG_MS;

const OMFANG = { kategorier: [{ id: 'djur', namn: 'Djur', ordning: 1, tecken: ['katt', 'hund', 'ko'] }] };
const GAMMALT = { katt: { ord: 'katt', v: 1 }, hund: { ord: 'hund' }, ko: { ord: 'ko' } };

test('L9: ett kort med ändrat recept men samma id behåller låda och nästa tid', () => {
  const katt = { id: 'katt', lada: 3, nasta: NU + 2 * DAG };
  const text = P.sparatTillText({ valda: ['djur'], lador: [katt] });
  const nyttRecept = { ...GAMMALT, katt: { ord: 'katt', v: 2, handform: 'annan' } };
  const sparat = P.tolkaSparat(text);
  const tecken = P.teckenMedKategori(nyttRecept, OMFANG);
  const kort = P.kortForTecken(tecken, sparat.lador, NU).find((k) => k.id === 'katt');
  assert.strictEqual(kort.lada, 3);
  assert.strictEqual(kort.nasta, NU + 2 * DAG);
  assert.deepStrictEqual(P.raknaPerKategori(tecken, sparat.lador, NU), { djur: { sitter: 1, paTur: 0, nya: 2 } });
  assert.deepStrictEqual(P.kandaKort(sparat.lador, nyttRecept), [katt]);
});

test('L9: kort för tecken som saknas räknas inte men överlever uppdateraLador och sparning', () => {
  const ko = { id: 'ko', lada: 4, nasta: NU - DAG }; // på tur, men tecknet ko saknas i nya datat
  const koOT = { id: 'ko|ord-tecken', lada: 2, nasta: NU + DAG };
  const hund = { id: 'hund', lada: 1, nasta: NU + DAG };
  let sparat = P.tolkaSparat(P.sparatTillText({ valda: ['djur'], lador: [ko, koOT, hund] }));
  assert.deepStrictEqual(sparat.lador, [ko, koOT, hund], 'tolkaSparat raderar inte okända kort');

  const utanKo = { katt: GAMMALT.katt, hund: GAMMALT.hund };
  const tecken = P.teckenMedKategori(utanKo, OMFANG);
  assert.deepStrictEqual(P.raknaPerKategori(tecken, sparat.lador, NU), { djur: { sitter: 1, paTur: 0, nya: 1 } });
  assert.deepStrictEqual(P.vilandeKort(sparat.lador, utanKo), [ko, koOT]);
  assert.deepStrictEqual(P.kandaKort(sparat.lador, tecken), [hund]);
  const kort = P.kortForTecken(tecken, sparat.lador, NU);
  assert.deepStrictEqual(kort.map((k) => k.id), ['katt', 'hund']);
  assert.ok(P.omgang(kort, NU, ['djur']).every((k) => k.id !== 'ko'));

  // En övning: katt svaras rätt och sparas.
  const svar = K.svara(kort[0], true, NU);
  sparat.lador = P.uppdateraLador(sparat.lador, svar);
  sparat = P.tolkaSparat(P.sparatTillText(sparat));
  assert.deepStrictEqual(sparat.lador.find((k) => k.id === 'ko'), ko);
  assert.deepStrictEqual(sparat.lador.find((k) => k.id === 'ko|ord-tecken'), koOT);
  assert.strictEqual(sparat.lador.length, 4);

  // Tecknet kommer tillbaka: samma låda och tid som innan.
  const medKo = P.teckenMedKategori(GAMMALT, OMFANG);
  const tillbaka = P.kortForTecken(medKo, sparat.lador, NU).find((k) => k.id === 'ko');
  assert.strictEqual(tillbaka.lada, 4);
  assert.strictEqual(tillbaka.nasta, NU - DAG);
  assert.deepStrictEqual(P.raknaPerKategori(medKo, sparat.lador, NU), { djur: { sitter: 2, paTur: 1, nya: 0 } });
  assert.deepStrictEqual(P.vilandeKort(sparat.lador, medKo), []);
});
