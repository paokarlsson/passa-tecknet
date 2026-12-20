// I2 (grunden): Pluggkort åt båda håll. Riktningsmodulen app/pluggriktning.js och kortvyn i app/plugg.html.
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const R = require('../app/pluggriktning.js');
const K = require('../app/kort.js');
const P = require('../app/plugg.js');

const ROT = path.join(__dirname, '..');
const las = (f) => fs.readFileSync(path.join(ROT, f), 'utf8');

/** Deterministisk slump (LCG) för upprepbara tester. */
function fro(start) {
  let s = start >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; };
}

test('riktningarna är tecken-ord och ord-tecken, och listan är fryst', () => {
  assert.deepStrictEqual([...R.RIKTNINGAR], ['tecken-ord', 'ord-tecken']);
  assert.ok(Object.isFrozen(R.RIKTNINGAR));
});

test('nyckel: tecken-ord ger bara id (bakåtkompatibelt), ord-tecken får riktningen', () => {
  assert.strictEqual(R.nyckel('hund', 'tecken-ord'), 'hund');
  assert.strictEqual(R.nyckel('hund', 'ord-tecken'), 'hund|ord-tecken');
  assert.notStrictEqual(R.nyckel('hund', 'tecken-ord'), R.nyckel('hund', 'ord-tecken'));
  assert.throws(() => R.nyckel('', 'tecken-ord'), TypeError);
});

test('nyckel och tolkaNyckel går fram och tillbaka', () => {
  for (const id of ['hund', 'katt-2', 'a_b', 'röd']) {
    for (const riktning of R.RIKTNINGAR) {
      assert.deepStrictEqual(R.tolkaNyckel(R.nyckel(id, riktning)), { id, riktning });
    }
  }
});

test('äldre sparade nycklar utan riktning räknas som tecken-ord', () => {
  assert.deepStrictEqual(R.tolkaNyckel('hund'), { id: 'hund', riktning: 'tecken-ord' });
  assert.deepStrictEqual(R.tolkaNyckel('hund|okand'), { id: 'hund|okand', riktning: 'tecken-ord' });
});

test('riktningFor växlar riktning varannat kort', () => {
  assert.deepStrictEqual([0, 1, 2, 3].map(R.riktningFor), ['tecken-ord', 'ord-tecken', 'tecken-ord', 'ord-tecken']);
});

test('frågan finns i klartext för båda riktningarna', () => {
  assert.strictEqual(R.fraga('tecken-ord'), 'Vilket ord är tecknet?');
  assert.strictEqual(R.fraga('ord-tecken'), 'Vilket tecken betyder ordet?');
});

const ALLA = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

test('fyraAlternativ ger 4 unika id med rätt svar inräknat', () => {
  for (let i = 0; i < 50; i++) {
    const alt = R.fyraAlternativ('c', ALLA, fro(i));
    assert.strictEqual(alt.length, 4);
    assert.strictEqual(new Set(alt).size, 4);
    assert.ok(alt.includes('c'));
    for (const x of alt) assert.ok(ALLA.includes(x));
  }
});

test('fyraAlternativ: samma slump ger samma ordning, och rätt svar hamnar på olika platser', () => {
  assert.deepStrictEqual(R.fyraAlternativ('c', ALLA, fro(7)), R.fyraAlternativ('c', ALLA, fro(7)));
  const platser = new Set();
  for (let i = 0; i < 40; i++) platser.add(R.fyraAlternativ('c', ALLA, fro(i)).indexOf('c'));
  assert.strictEqual(platser.size, 4);
});

test('fyraAlternativ klarar listor med färre än 4 tecken och dubbletter', () => {
  assert.deepStrictEqual(R.fyraAlternativ('a', ['a'], fro(1)), ['a']);
  assert.deepStrictEqual(R.fyraAlternativ('a', [], fro(1)), ['a']);
  const tre = R.fyraAlternativ('a', ['a', 'b', 'c', 'b'], fro(3));
  assert.deepStrictEqual([...tre].sort(), ['a', 'b', 'c']);
  // Rätt svar räknas med även när det saknas i listan.
  const fyra = R.fyraAlternativ('z', ALLA, fro(2));
  assert.strictEqual(fyra.length, 4);
  assert.ok(fyra.includes('z'));
});

test('lådorna hålls isär per riktning i lådschemat (I1)', () => {
  const nu = Date.UTC(2026, 11, 20, 12);
  let lador = [{ id: 'hund', lada: 3, nasta: nu + K.DAG_MS }]; // äldre sparat kort utan riktning
  const ny = K.svara(K.nyttKort(R.nyckel('hund', 'ord-tecken'), nu), false, nu);
  lador = P.uppdateraLador(lador, ny);
  assert.strictEqual(lador.length, 2);
  assert.strictEqual(lador.find((k) => k.id === 'hund').lada, 3);
  assert.strictEqual(lador.find((k) => k.id === 'hund|ord-tecken').lada, 0);
  // Det sparade överlever en tur genom lagringen.
  const tillbaka = P.tolkaSparat(P.sparatTillText({ valda: [], lador }));
  assert.strictEqual(tillbaka.lador.length, 2);
});

test('plugg.html laddar riktningsmodulen, visar frågan och har fyra alternativ för ord-tecken', () => {
  const html = las('app/plugg.html');
  const i = html.indexOf('src="./pluggriktning.js"');
  assert.ok(i > 0);
  assert.ok(i < html.indexOf('window.PluggRiktning'));
  assert.ok(html.includes('id="kortfraga"'));
  assert.ok(html.includes('id="alternativ"'));
  assert.ok(html.includes('R.fyraAlternativ('));
  assert.ok(html.includes('R.nyckel('));
  assert.ok(require('../app/sw.js').FILER.includes('./pluggriktning.js'));
});

test('fyraAlternativ tål slump utanför [0, 1) och utan slump, och ändrar inte indatalistan', () => {
  const lista = [...ALLA];
  for (const s of [() => 1, () => NaN, () => -3, undefined]) {
    const alt = R.fyraAlternativ('d', lista, s);
    assert.strictEqual(alt.length, 4);
    assert.strictEqual(new Set(alt).size, 4);
    assert.ok(alt.includes('d'));
  }
  assert.deepStrictEqual(lista, ALLA);
});

test('okänd riktning och udda index: nyckel och fråga faller tillbaka på tecken-ord', () => {
  assert.strictEqual(R.nyckel('hund', 'okand'), 'hund');
  assert.strictEqual(R.fraga(undefined), 'Vilket ord är tecknet?');
  assert.strictEqual(R.riktningFor(-1), 'ord-tecken');
  assert.strictEqual(R.riktningFor(1.5), 'tecken-ord');
});
