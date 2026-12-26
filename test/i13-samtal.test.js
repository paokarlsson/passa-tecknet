'use strict';
// I13: Samtal (app/samtal.js, data/samtal.json) och B11: Bokstäver (app/bokstavslage.js), utan webbläsare.
const { test } = require('node:test');
const assert = require('node:assert');
const S = require('../app/samtal.js');
const B = require('../app/bokstavslage.js');
const Personer = require('../motor/personer.js');
const { valideraMening, tidslinje } = require('../motor/mening.js');
const recept = require('../data/tecken.json');
const alfabet = require('../data/handalfabet.json');
const { samtal, anmarkning } = require('../data/samtal.json');
const { personer: berattelser } = require('../data/berattelser.json');

function slumpAv(fro) { let x = fro; return () => { x = (x * 1103515245 + 12345) % 2147483648; return x / 2147483648; }; }
function lager(start) {
  const m = new Map(start ? Object.entries(start) : []);
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); } };
}

test('I13: tre samtal med unika id som klarar granskningen, märkta som utkast', () => {
  assert.strictEqual(samtal.length, 3);
  assert.strictEqual(new Set(samtal.map((s) => s.id)).size, 3);
  assert.match(anmarkning, /[Oo]granskade utkast/);
  for (const s of samtal) assert.deepStrictEqual(S.granska(s, Personer.NAMN), []);
});

test('I13: varje replik är en giltig mening som går att teckna, med unikt id', () => {
  const idn = samtal.flatMap((s) => s.repliker.map((r) => r.id));
  assert.strictEqual(new Set(idn).size, idn.length);
  for (const s of samtal) for (const r of s.repliker) {
    const svar = valideraMening(S.mening(r), { recept, alfabet });
    assert.deepStrictEqual(Array.isArray(svar) ? svar : svar.fel, [], r.id);
    assert.ok(tidslinje(S.mening(r), { recept, alfabet }).total > 0.5, r.id);
  }
});

test('I13: den som säger sitt namn eller sin ort är rätt person', () => {
  for (const s of samtal) for (const r of s.repliker) {
    const namn = s.personer[r.vem], stavat = r.tecken.find((t) => t.bokstavera);
    if (!stavat || r.tecken.indexOf('jag') < 0) continue;
    if (r.tecken.includes('namn')) assert.strictEqual(stavat.bokstavera, namn.toUpperCase(), r.svenska);
    if (r.tecken.includes('bo')) {
      const hemma = berattelser[namn].find((m) => m.tecken.includes('bo'));
      assert.strictEqual(r.svenska, hemma.svenska, `${namn} bor på samma ort som i Möt tecknarna`);
    }
  }
});

test('I13: frågor på svenska som slutar med frågetecken har frågeansikte', () => {
  for (const s of samtal) for (const r of s.repliker) {
    const fraga = r.svenska.endsWith('?');
    assert.strictEqual(Boolean(r.ansikte), fraga, r.svenska);
    if (fraga) assert.strictEqual(r.ansikte[0].lage, r.tecken.some((t) => ['vad', 'var'].includes(t)) ? 'sank+ihop' : 'lyft', r.svenska);
  }
});

test('I13: granskningen hittar fel', () => {
  const kopia = () => structuredClone(samtal[0]);
  const med = (andra) => { const s = kopia(); andra(s); return S.granska(s, Personer.NAMN).length; };
  assert.ok(med((s) => { s.personer = ['Alma', 'Alma']; }));
  assert.ok(med((s) => { s.personer = ['Alma', 'Ola']; }));
  assert.ok(med((s) => { s.repliker[0].vem = 2; }));
  assert.ok(med((s) => { s.fragor[0].replik = 99; }));
  assert.ok(med((s) => { s.fragor[0].svar = ['Lund', 'Lund']; }));
  assert.ok(med((s) => { s.fragor = []; }));
  assert.ok(S.granska({}, Personer.NAMN).length);
});

test('I13: en runda blandar svaren, räknar rätt och sparar det bästa resultatet', () => {
  const runda = S.nyRunda(samtal[0], slumpAv(3));
  assert.deepStrictEqual(runda.fragor.map((f) => [...f.alternativ].sort()), samtal[0].fragor.map((f) => [...f.svar].sort()));
  assert.ok(Array.from({ length: 20 }, (_, i) => S.nyRunda(samtal[0], slumpAv(i + 1)).fragor[0].alternativ[0]).some((x) => x !== 'Umeå'));
  assert.strictEqual(S.svara(runda, runda.fragor[0].facit).ratt, true);
  const fel = S.svara(runda, runda.fragor[1].alternativ.find((a) => a !== runda.fragor[1].facit));
  assert.deepStrictEqual([fel.ratt, fel.klar], [false, false]);
  assert.strictEqual(S.svara(runda, runda.fragor[2].facit).klar, true);
  assert.strictEqual(S.svara(runda, 'x'), null);
  assert.strictEqual(S.antalRatt(runda), 2);
  const l = lager();
  S.spara(l, 'fika', 2);
  S.spara(l, 'fika', 1);
  assert.deepStrictEqual(S.las(l), { fika: 2 });
  assert.deepStrictEqual(S.las(lager({ [S.NYCKEL]: 'skräp' })), {});
  assert.deepStrictEqual(S.las(null), {});
  assert.doesNotThrow(() => S.spara(null, 'fika', 1));
});

test('B11: ett eget ord blir bokstäver A till Ö, med accenter och skräptecken borttagna', () => {
  assert.strictEqual(B.ord('Åsa-Märta'), 'ÅSAMÄRTA');
  assert.strictEqual(B.ord('José Müller'), 'JOSEMULLER');
  assert.strictEqual(B.ord('A\u030Asa'), 'ÅSA'); // Å skrivet som A och ring
  assert.strictEqual(B.ord(' 123 !'), '');
  assert.strictEqual(B.ord(null), '');
  assert.strictEqual(B.ord('a'.repeat(50)).length, B.MAX_ORD);
  assert.deepStrictEqual([...B.ALLA].sort(), Object.keys(alfabet.bokstaver).sort());
});

test('B11: passet har tio olika bokstäver och de missade kommer oftast', () => {
  const steg = Object.fromEntries(B.ALLA.map((b) => [b, 3]));
  steg.K = 0;
  let k = 0, a = 0;
  for (let i = 1; i <= 200; i++) {
    const pass = B.skapaPass(steg, slumpAv(i * 7919));
    assert.strictEqual(new Set(pass).size, B.ANTAL);
    if (pass.includes('K')) k++;
    if (pass.includes('A')) a++;
  }
  assert.ok(k > a * 1.5, `K ${k} gånger, A ${a}`);
  assert.strictEqual(B.skapaPass(undefined, () => 0.999999).length, B.ANTAL);
});

test('B11: fyra olika svar, det rätta med och minst ett som liknar', () => {
  for (const b of B.ALLA) for (let i = 1; i < 15; i++) {
    const alt = B.alternativ(b, slumpAv(i));
    assert.strictEqual(alt.length, 4);
    assert.strictEqual(new Set(alt).size, 4);
    assert.ok(alt.includes(b));
    assert.ok(B.lika(b).length >= 1, `${b} har ingen som liknar`);
    assert.ok(alt.some((x) => B.lika(b).includes(x)), b);
  }
});

test('B11: rätt svar höjer steget, fel svar nollar det, och trasig lagring ger tomt', () => {
  const l = lager();
  for (let i = 0; i < 5; i++) B.spara(l, 'Ö', true);
  B.spara(l, 'A', true);
  assert.deepStrictEqual(B.las(l), { A: 1, Ö: B.MAX_STEG });
  assert.strictEqual(B.antalKan(B.las(l)), 1);
  B.spara(l, 'Ö', false);
  assert.strictEqual(B.las(l).Ö, 0);
  B.spara(l, '#', true);
  assert.deepStrictEqual(B.las(l), { A: 1, Ö: 0 });
  assert.deepStrictEqual(B.las(lager({ [B.NYCKEL]: '{"A":9,"B":"x","C":2}' })), { C: 2 });
  assert.deepStrictEqual(B.las(null), {});
});
