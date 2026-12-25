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
  assert.deepStrictEqual([...P.INTERVALL_DAGAR], [0, 0, 1, 3, 7, 16, 35]);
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
  let nu = NU;
  for (let lada = 1; lada <= 6; lada++) {
    k = P.svara(k, true, nu);
    assert.strictEqual(k.lada, lada);
    assert.strictEqual(k.nasta, P.forfaller(lada, nu));
    const dagar = P.INTERVALL_DAGAR[lada];
    if (!dagar) assert.strictEqual(k.nasta, nu, 'låda 1 är på tur direkt: kortet kommer en gång till i omgången');
    else {
      const d = new Date(nu); d.setDate(d.getDate() + dagar); d.setHours(4, 0, 0, 0);
      assert.strictEqual(k.nasta, d.getTime(), 'på tur från morgonen');
    }
    nu = k.nasta; // nästa svar kommer när kortet är på tur
  }
  assert.strictEqual(k.id, IDN[0]);
});

test('taket är låda 6', () => {
  let k = { id: IDN[0], lada: 6, nasta: NU };
  k = P.svara(k, true, NU);
  assert.strictEqual(k.lada, 6);
  assert.strictEqual(k.nasta, P.forfaller(6, NU));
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
  // Rätt två gånger på alla utom det första: de hamnar i låda 2 och är inte på tur förrän i morgon.
  for (let n = 0; n < 2; n++) kort = kort.map((k, i) => P.svara(k, i !== 0, NU));
  const imorgon = P.forfaller(2, NU);
  assert.deepStrictEqual(P.paTur(kort, NU).map((k) => k.id), [IDN[0]]);
  assert.strictEqual(P.paTur(kort, imorgon - 1).length, 1);
  assert.strictEqual(P.paTur(kort, imorgon).length, IDN.length);
  assert.deepStrictEqual(P.lador(kort), [1, 0, IDN.length - 1, 0, 0, 0, 0]);
});

test('lador räknar korten per låda', () => {
  assert.deepStrictEqual(P.lador([]), [0, 0, 0, 0, 0, 0, 0]);
  const lista = [0, 6, 6, 3].map((lada, i) => ({ id: IDN[i % IDN.length], lada, nasta: NU }));
  assert.deepStrictEqual(P.lador(lista), [1, 0, 0, 1, 0, 0, 2]);
});

test('L6: rätt svar på ett kort som inte är på tur flyttar det inte, men fel svar nollställer det', () => {
  const k = { id: IDN[0], lada: 3, nasta: NU + DAG };
  let ut = k;
  for (let n = 0; n < 25; n++) ut = P.svara(ut, true, NU + n);
  assert.deepStrictEqual(ut, k);
  assert.deepStrictEqual(P.svara(k, false, NU), { id: IDN[0], lada: 0, nasta: NU });
});

test('L8: narText säger när kortet kommer igen, i hela dagar', () => {
  const kl = (dag, tim, min = 0) => new Date(2026, 11, dag, tim, min).getTime();
  const kvall = kl(20, 22, 30);
  const text = (lada, nu = kvall) => P.narText(P.forfaller(lada, nu), nu);
  assert.deepStrictEqual([0, 1, 2, 3, 4, 5, 6].map((l) => text(l)), ['snart igen', 'snart igen', 'igen i morgon', 'igen om 3 dagar', 'igen om en vecka', 'igen om 16 dagar', 'igen om 5 veckor']);
  // Den som övar på kvällen kan repetera redan på morgonen, och strax efter midnatt räknas till dagen innan.
  assert.strictEqual(P.forfaller(2, kvall), kl(21, 4));
  assert.strictEqual(P.forfaller(2, kl(21, 0, 30)), kl(21, 4));
  assert.strictEqual(P.narText(kl(20, 23), kvall), 'igen senare i dag');
});
