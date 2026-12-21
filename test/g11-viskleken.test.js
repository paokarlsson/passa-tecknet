'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const V = require('../app/viskleken.js');

function seedad(fro) {
  let s = fro >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; };
}

const TECKEN = [
  { id: 'hund', kategori: 'djur' }, { id: 'katt', kategori: 'djur' }, { id: 'hast', kategori: 'djur' },
  { id: 'ko', kategori: 'djur' }, { id: 'gris', kategori: 'djur' },
  { id: 'rod', kategori: 'farger' }, { id: 'bla', kategori: 'farger' }, { id: 'gron', kategori: 'farger' },
  { id: 'mamma', kategori: 'familj' },
];

test('exporterar start, nästa spelare, alternativ och slutresultat', () => {
  for (const f of ['start', 'nastaSpelare', 'alternativ', 'slutresultat', 'svara']) assert.equal(typeof V[f], 'function', f);
});

test('turordningen för 2–8 spelare', () => {
  for (let n = 2; n <= 8; n++) {
    const namn = Array.from({ length: n }, (_, i) => 'S' + i);
    let t = V.start(namn, 'hund');
    assert.equal(t.fas, 'kedja');
    assert.deepEqual(V.serPa(t), { typ: 'mobil' }, 'bara första spelaren ser mobilen');
    const sett = [];
    for (let i = 0; i < n; i++) {
      assert.equal(V.aktuell(t), namn[i]);
      sett.push(V.aktuell(t));
      if (i > 0) assert.deepEqual(V.serPa(t), { typ: 'spelare', namn: namn[i - 1] });
      assert.equal(V.tecknarFor(t), i < n - 1 ? namn[i + 1] : null);
      if (i < n - 1) {
        assert.equal(t.fas, 'kedja');
        const fore = t;
        t = V.nastaSpelare(t);
        assert.equal(fore.tur, i, 'tillståndet ändras inte');
      }
    }
    assert.deepEqual(sett, namn);
    assert.equal(t.fas, 'gissa', `sista spelaren gissar (${n} spelare)`);
    assert.throws(() => V.nastaSpelare(t));
  }
});

test('start kräver 2–8 unika spelare och ett tecken', () => {
  assert.throws(() => V.start(['a'], 'hund'));
  assert.throws(() => V.start(Array.from({ length: 9 }, (_, i) => 'S' + i), 'hund'));
  assert.throws(() => V.start(['a', 'a'], 'hund'));
  assert.throws(() => V.start(['a', 'b']));
});

test('alternativen: fyra, unika, rätt svar finns med, felsvar ur samma kategori först', () => {
  for (let fro = 1; fro <= 50; fro++) {
    for (const facit of TECKEN) {
      const alt = V.alternativ(facit.id, TECKEN, seedad(fro));
      assert.equal(alt.length, 4);
      assert.equal(new Set(alt).size, 4);
      assert.ok(alt.includes(facit.id));
      const samma = TECKEN.filter((x) => x.kategori === facit.kategori && x.id !== facit.id).length;
      const iSamma = alt.filter((id) => id !== facit.id && TECKEN.find((x) => x.id === id).kategori === facit.kategori).length;
      assert.equal(iSamma, Math.min(3, samma), `troliga felsvar för ${facit.id}`);
    }
  }
});

test('alternativen med få tecken och med tecknet som objekt', () => {
  const alt = V.alternativ({ id: 'rod', kategori: 'farger' }, [{ id: 'bla', kategori: 'farger' }], seedad(3));
  assert.deepEqual(alt.slice().sort(), ['bla', 'rod']);
  assert.ok(V.alternativ('x', [], seedad(1)).includes('x'));
});

function spelaTill(n, tecken) {
  let t = V.start(Array.from({ length: n }, (_, i) => 'S' + i), tecken);
  while (t.fas === 'kedja') t = V.nastaSpelare(t);
  return t;
}

test('slutresultat: sällskapet lyckas vid rätt svar', () => {
  const t = V.svara(spelaTill(4, 'hund'), 'Hund ');
  assert.deepEqual(V.slutresultat(t), { lyckades: true, facit: 'hund', svar: 'Hund ', gissare: 'S3', kedja: ['S0', 'S1', 'S2', 'S3'] });
});

test('slutresultat: sällskapet misslyckas vid fel svar', () => {
  const t = V.svara(spelaTill(3, { id: 'hund', kategori: 'djur' }), 'katt');
  const r = V.slutresultat(t);
  assert.equal(r.lyckades, false);
  assert.equal(r.facit, 'hund');
  assert.equal(r.gissare, 'S2');
});

test('svar och slutresultat bara i rätt fas', () => {
  const t = V.start(['a', 'b', 'c'], 'hund');
  assert.throws(() => V.svara(t, 'hund'));
  assert.throws(() => V.slutresultat(t));
  assert.throws(() => V.slutresultat(spelaTill(2, 'hund')));
});
