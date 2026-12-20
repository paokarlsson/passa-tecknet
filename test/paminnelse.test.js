// I5: startskärmens påminnelse om pluggkort på tur, beräknad lokalt från 'pluggkort-v1'.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const P = require('../app/paminnelse.js');
const Pluggkort = require('../app/kort.js');
const PluggSkarm = require('../app/plugg.js');

const NU = Date.UTC(2026, 11, 20, 12);
const DAG = Pluggkort.DAG_MS;
const sparat = (lador, valda = []) => JSON.stringify({ valda, lador });

test('nyckeln är samma som Pluggkort sparar under', () => {
  assert.strictEqual(P.NYCKEL, 'pluggkort-v1');
  assert.strictEqual(PluggSkarm.NYCKEL, 'pluggkort-v1');
});

test('tomt eller inget sparat ger 0', () => {
  assert.strictEqual(P.antalPaTur(null, NU), 0);
  assert.strictEqual(P.antalPaTur(undefined, NU), 0);
  assert.strictEqual(P.antalPaTur('', NU), 0);
  assert.strictEqual(P.antalPaTur(sparat([]), NU), 0);
  assert.strictEqual(P.antalPaTur('{}', NU), 0);
});

test('trasigt sparat värde ger 0 och kastar inte', () => {
  for (const t of ['{inte json', 'null', '42', '"text"', '[]', '{"lador":"x"}', '{"lador":[null,1,"a"]}']) {
    assert.strictEqual(P.antalPaTur(t, NU), 0, t);
  }
  // Ogiltiga kort räknas inte, som i PluggSkarm.tolkaSparat.
  const ogiltiga = sparat([
    { id: 1, lada: 0, nasta: NU },
    { id: 'a', lada: 9, nasta: NU },
    { id: 'b', lada: 0, nasta: 'igår' },
    { id: 'c', lada: 0 },
  ]);
  assert.strictEqual(P.antalPaTur(ogiltiga, NU), 0);
  assert.strictEqual(P.antalPaTur(sparat([{ id: 'a', lada: 0, nasta: NU }]), NaN), 0);
});

test('ett kort på tur räknas, även när tiden är exakt nu', () => {
  assert.strictEqual(P.antalPaTur(sparat([{ id: 'hund', lada: 0, nasta: NU }]), NU), 1);
  assert.strictEqual(P.antalPaTur(sparat([{ id: 'hund', lada: 2, nasta: NU - DAG }]), NU), 1);
});

test('ett kort i framtiden är inte på tur', () => {
  assert.strictEqual(P.antalPaTur(sparat([{ id: 'hund', lada: 1, nasta: NU + 1 }]), NU), 0);
  const blandat = sparat([
    { id: 'hund', lada: 1, nasta: NU - 1 },
    { id: 'katt', lada: 3, nasta: NU + 4 * DAG },
  ]);
  assert.strictEqual(P.antalPaTur(blandat, NU), 1);
});

test('riktningskort räknas inte: kön i Pluggkort byggs av grundkorten', () => {
  const lador = sparat([
    { id: 'häst|ord-tecken', lada: 0, nasta: NU - DAG },
    { id: 'häst|teckna', lada: 0, nasta: NU - DAG },
    { id: 'hund', lada: 1, nasta: NU - 1 },
  ]);
  assert.strictEqual(P.antalPaTur(lador, NU), 1);
});

test('samma regel som Pluggkort.paTur på det som tolkaSparat läser', () => {
  const lador = [
    { id: 'a', lada: 0, nasta: NU - 5 },
    { id: 'b', lada: 6, nasta: NU + 5 },
    { id: 'c', lada: 3, nasta: NU },
    { id: 'd', lada: 7, nasta: NU },
  ];
  const text = sparat(lador, ['djur']);
  const forvantat = Pluggkort.paTur(PluggSkarm.tolkaSparat(text).lador, NU).length;
  assert.strictEqual(P.antalPaTur(text, NU), forvantat);
  assert.strictEqual(forvantat, 2);
});

test('etiketten', () => {
  assert.strictEqual(P.etikett(0), '');
  assert.strictEqual(P.etikett(1), '1 kort på tur');
  assert.strictEqual(P.etikett(3), '3 kort på tur');
  assert.strictEqual(P.etikett(-1), '');
  assert.strictEqual(P.etikett(NaN), '');
});

test('startskärmen visar märket vid länken till Pluggkort', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'app', 'index.html'), 'utf8');
  assert.match(html, /<a href="\.\/plugg\.html" aria-describedby="plugg-pa-tur">Pluggkort – plugga själv<\/a>\s*<span id="plugg-pa-tur" class="markering" hidden><\/span>/);
  assert.match(html, /<script src="\.\/paminnelse\.js"><\/script>/);
  assert.ok(!/fetch\(/.test(fs.readFileSync(path.join(__dirname, '..', 'app', 'paminnelse.js'), 'utf8')), 'inget nätverk');
});

test('I10: gamla Teckna själv-kort (id|teckna) räknas aldrig, inte ens ensamma eller på tur', () => {
  const bara = sparat([
    { id: 'häst|teckna', lada: 0, nasta: NU - DAG },
    { id: 'hund|teckna', lada: 3, nasta: NU - 1 },
  ]);
  assert.doesNotThrow(() => P.antalPaTur(bara, NU));
  assert.strictEqual(P.antalPaTur(bara, NU), 0);
  assert.strictEqual(P.etikett(P.antalPaTur(bara, NU)), '');
  // Samma som Pluggkort: tolkaSparat tar bort dem, så båda räknar lika.
  const blandat = sparat([
    { id: 'häst|teckna', lada: 0, nasta: NU - DAG },
    { id: 'häst', lada: 0, nasta: NU - DAG },
  ]);
  assert.strictEqual(P.antalPaTur(blandat, NU), 1);
  assert.deepStrictEqual(PluggSkarm.tolkaSparat(blandat).lador.map((k) => k.id), ['häst']);
});
