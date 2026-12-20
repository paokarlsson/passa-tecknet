// I1: Pluggkorts lådschema 0–6 (app/kort.js), kört mot tecken-id:n ur data/tecken.json.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const P = require('../app/kort.js');
const data = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'tecken.json'), 'utf8'));
const IDN = Object.keys(data);
const NU = Date.UTC(2026, 11, 20, 12, 0, 0);
const DAG = 24 * 60 * 60 * 1000;

test('modulen sätter globalThis.Pluggkort och exporterar lådor och intervall', () => {
  assert.strictEqual(globalThis.Pluggkort, P);
  assert.deepStrictEqual([...P.LADOR], [0, 1, 2, 3, 4, 5, 6]);
  assert.deepStrictEqual([...P.INTERVALL_DAGAR], [0, 1, 2, 4, 8, 16, 32]);
  assert.strictEqual(P.DAG_MS, DAG);
});

test('nyttKort: varje tecken-id ger ett kort i låda 0 som är på tur direkt', () => {
  assert.ok(IDN.length >= 2, 'minst två tecken i data/tecken.json');
  for (const id of IDN) assert.deepStrictEqual(P.nyttKort(id, NU), { id, lada: 0, nasta: NU });
  assert.throws(() => P.nyttKort('', NU));
  assert.throws(() => P.nyttKort(IDN[0]));
});

test('rätt svar flyttar upp en låda och sätter förfallodatum efter lådans intervall', () => {
  let k = P.nyttKort(IDN[0], NU);
  for (let lada = 1; lada <= 6; lada++) {
    k = P.svara(k, true, NU);
    assert.strictEqual(k.lada, lada);
    assert.strictEqual(k.nasta, NU + P.INTERVALL_DAGAR[lada] * DAG);
    assert.strictEqual(k.nasta, P.forfaller(lada, NU));
  }
  assert.strictEqual(k.id, IDN[0]);
});

test('taket är låda 6', () => {
  let k = { id: IDN[0], lada: 6, nasta: NU };
  k = P.svara(k, true, NU);
  assert.strictEqual(k.lada, 6);
  assert.strictEqual(k.nasta, NU + 32 * DAG);
});

test('fel svar flyttar till låda 0, som är på tur igen direkt', () => {
  for (const lada of P.LADOR) {
    const k = P.svara({ id: IDN[1], lada, nasta: NU - DAG }, false, NU);
    assert.deepStrictEqual(k, { id: IDN[1], lada: 0, nasta: NU });
  }
});

test('svara är ren: indatakortet ändras inte', () => {
  const k = Object.freeze({ id: IDN[0], lada: 2, nasta: NU });
  const ny = P.svara(k, true, NU);
  assert.notStrictEqual(ny, k);
  assert.deepStrictEqual(k, { id: IDN[0], lada: 2, nasta: NU });
  assert.throws(() => P.svara({ id: IDN[0], lada: 7, nasta: NU }, true, NU));
  assert.throws(() => P.forfaller(7, NU));
});

test('paTur: bara förfallna kort, sorterade efter låda och sedan förfallodatum', () => {
  const [a, b, c, d, e] = [0, 1, 2, 3, 4].map((i) => IDN[i % IDN.length]);
  const lista = [
    { id: a, lada: 3, nasta: NU - 1 * DAG },
    { id: b, lada: 1, nasta: NU - 1 },
    { id: c, lada: 1, nasta: NU - 2 * DAG },
    { id: d, lada: 0, nasta: NU },
    { id: e, lada: 0, nasta: NU + 1 }, // inte på tur än
  ];
  const kopia = JSON.parse(JSON.stringify(lista));
  const tur = P.paTur(lista, NU);
  assert.deepStrictEqual(tur.map((k) => [k.lada, k.nasta]), [[0, NU], [1, NU - 2 * DAG], [1, NU - 1], [3, NU - DAG]]);
  assert.deepStrictEqual(lista, kopia, 'listan ändras inte');
  assert.deepStrictEqual(P.paTur([], NU), []);
});

test('ett helt pass över alla tecken: förfallodatum styr vad som är på tur', () => {
  let kort = IDN.map((id) => P.nyttKort(id, NU));
  assert.strictEqual(P.paTur(kort, NU).length, IDN.length);
  // Rätt på alla utom det första: de hamnar i låda 1 och är inte på tur förrän om en dag.
  kort = kort.map((k, i) => P.svara(k, i !== 0, NU));
  assert.deepStrictEqual(P.paTur(kort, NU).map((k) => k.id), [IDN[0]]);
  assert.strictEqual(P.paTur(kort, NU + DAG - 1).length, 1);
  assert.strictEqual(P.paTur(kort, NU + DAG).length, IDN.length);
  assert.deepStrictEqual(P.lador(kort), [1, IDN.length - 1, 0, 0, 0, 0, 0]);
});

test('lador räknar korten per låda', () => {
  assert.deepStrictEqual(P.lador([]), [0, 0, 0, 0, 0, 0, 0]);
  const lista = [0, 6, 6, 3].map((lada, i) => ({ id: IDN[i % IDN.length], lada, nasta: NU }));
  assert.deepStrictEqual(P.lador(lista), [1, 0, 0, 1, 0, 0, 2]);
});

test('sw.js förcachar kort.js', () => {
  const { FILER } = require('../app/sw.js');
  assert.ok(FILER.includes('./kort.js'));
});
