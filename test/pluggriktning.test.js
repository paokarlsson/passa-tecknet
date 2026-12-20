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
  // Lådnyckeln går via PluggSkarm.kortNyckel (I3), som lämnar tecken-ord/ord-tecken till R.nyckel.
  assert.ok(html.includes('P.kortNyckel(') || html.includes('R.nyckel('));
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

// --- I7: troliga felsvar. ---
// Påhittade recept: rätt tecken 'hund' i kategorin djur med handformen V.
const RECEPT = {
  hund: { kategori: 'djur', form: 'V' },
  katt: { kategori: 'djur', form: 'flat' },
  ko: { kategori: 'djur', form: 'pek' },
  bil: { kategori: 'fordon', form: 'V' },
  buss: { kategori: 'fordon', steg: [{ hand: 'V' }] },
  rod: { kategori: 'farger', form: 'A' },
  bla: { kategori: 'farger', form: 'S' },
  gron: { kategori: 'farger' },
};
const ALLA_I7 = Object.keys(RECEPT);

test('I7 handform: läser form, hand eller första stegets hand, annars null', () => {
  assert.strictEqual(R.handform({ form: 'V' }), 'V');
  assert.strictEqual(R.handform({ hand: 'pek' }), 'pek');
  assert.strictEqual(R.handform({ steg: [{ handform: 'S' }, { hand: 'A' }] }), 'S');
  assert.strictEqual(R.handform({ steg: [{ typ: 'håll' }] }), null);
  assert.strictEqual(R.handform(null), null);
  // Fältet i data/tecken.json heter form.
  const tecken = JSON.parse(las('data/tecken.json'));
  for (const id of Object.keys(tecken)) assert.ok(R.handform(tecken[id]), `${id} saknar handform`);
});

test('I7 liknande: 1 samma kategori, 2 samma handform, 3 annat', () => {
  assert.strictEqual(R.liknande('hund', 'katt', RECEPT), 1);
  assert.strictEqual(R.liknande('hund', 'bil', RECEPT), 2);
  assert.strictEqual(R.liknande('hund', 'buss', RECEPT), 2);
  assert.strictEqual(R.liknande('hund', 'rod', RECEPT), 3);
  assert.strictEqual(R.liknande('hund', 'okand', RECEPT), 3);
});

test('I7: samma kategori går före allt annat', () => {
  const recept = { ...RECEPT, mus: { kategori: 'djur', form: 'A' } };
  for (let f = 1; f <= 30; f++) {
    const alt = R.fyraAlternativ('hund', Object.keys(recept), fro(f), recept);
    assert.strictEqual(alt.length, 4);
    assert.ok(alt.includes('hund'));
    assert.deepStrictEqual(alt.filter((x) => x !== 'hund').sort(), ['katt', 'ko', 'mus']);
  }
});

test('I7: handform fyller på när kategorin har för få tecken', () => {
  for (let f = 1; f <= 30; f++) {
    const fel = R.fyraAlternativ('hund', ALLA_I7, fro(f), RECEPT).filter((x) => x !== 'hund');
    assert.ok(fel.includes('katt') && fel.includes('ko'), 'båda djuren först');
    assert.ok(['bil', 'buss'].includes(fel.find((x) => x !== 'katt' && x !== 'ko')), 'sedan samma handform');
  }
});

test('I7: reserven fyller upp till 4 när varken kategori eller handform räcker', () => {
  const recept = { hund: RECEPT.hund, rod: RECEPT.rod, bla: RECEPT.bla, gron: RECEPT.gron, bil: RECEPT.bil };
  const alt = R.fyraAlternativ('hund', Object.keys(recept), fro(3), recept);
  assert.strictEqual(alt.length, 4);
  assert.strictEqual(new Set(alt).size, 4);
  assert.ok(alt.includes('hund') && alt.includes('bil'));
  // Tecken utan recept räknas som övriga.
  const utan = R.fyraAlternativ('hund', ['hund', 'x', 'y', 'z'], fro(3), { hund: RECEPT.hund });
  assert.deepStrictEqual([...utan].sort(), ['hund', 'x', 'y', 'z']);
});

test('I7: samma slump ger samma alternativ, och rätt svar hamnar på olika platser', () => {
  const a = R.fyraAlternativ('hund', ALLA_I7, fro(42), RECEPT);
  const b = R.fyraAlternativ('hund', ALLA_I7, fro(42), RECEPT);
  assert.deepStrictEqual(a, b);
  const platser = new Set();
  for (let f = 1; f <= 40; f++) platser.add(R.fyraAlternativ('hund', ALLA_I7, fro(f * 7919), RECEPT).indexOf('hund'));
  assert.strictEqual(platser.size, 4);
});

test('I7: utan recept är resultatet exakt som förut (samma slump ger samma ordning)', () => {
  for (let f = 1; f <= 20; f++) {
    assert.deepStrictEqual(R.fyraAlternativ('hund', ALLA_I7, fro(f)), R.fyraAlternativ('hund', ALLA_I7, fro(f), undefined));
    assert.deepStrictEqual(R.fyraAlternativ('hund', ALLA_I7, fro(f)), R.fyraAlternativ('hund', ALLA_I7, fro(f), null));
  }
});

test('I7 (testaren): med riktiga data följer felsvaren nivåordningen kategori, handform, reserv för varje tecken', () => {
  const recept = JSON.parse(las('data/tecken.json'));
  const omfang = JSON.parse(las('data/omfang.json'));
  const mk = P.receptMedKategori(recept, omfang);
  const alla = Object.keys(mk);
  let fro = 7;
  const slump = () => { fro = (fro * 9301 + 49297) % 233280; return fro / 233280; };
  for (const id of alla) {
    const alt = R.fyraAlternativ(id, alla, slump, mk);
    assert.strictEqual(alt.length, Math.min(4, alla.length), id);
    assert.strictEqual(new Set(alt).size, alt.length, `${id}: dubbletter`);
    assert.ok(alt.includes(id), `${id}: rätt svar saknas`);
    const fel = alt.filter((x) => x !== id);
    const nivaer = fel.map((x) => R.liknande(id, x, mk));
    const sämsta = Math.max(...nivaer);
    // Varje bättre nivå än den sämsta som valts måste vara uttömd (alla dess kandidater valda).
    for (let n = 1; n < sämsta; n++) {
      const kandidater = alla.filter((x) => x !== id && R.liknande(id, x, mk) === n);
      for (const k of kandidater) assert.ok(fel.includes(k), `${id}: ${k} (nivå ${n}) borde gå före nivå ${sämsta}`);
    }
  }
});
