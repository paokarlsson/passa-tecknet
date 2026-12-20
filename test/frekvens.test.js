// Frekvenslistan (A2): verktyget verktyg/frekvens.mjs och formatet på data/frekvens.json.
// OBS: fixturen nedan är PÅHITTAD för test. Den är inte korpusdata och glosorna är inte riktiga.
const { test } = require('node:test');
const assert = require('node:assert');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const rot = join(__dirname, '..');
const ladda = () => import(join(rot, 'verktyg/frekvens.mjs'));

// Påhittad fixtur, inte korpusdata.
const pahittad = [
  { glosa: 'GLOSA-C', antal: 10 },
  { glosa: 'GLOSA-A', antal: 30 },
  { glosa: ' GLOSA-B ', antal: 20 },
  { glosa: 'GLOSA-B', antal: 10 },
  { glosa: 'GLOSA-E', antal: 10 },
  { glosa: 'GLOSA-D', antal: 20 },
];

test('slår ihop dubbletter, sorterar fallande och stabilt i bokstavsordning', async () => {
  const { byggFrekvenslista } = await ladda();
  const lista = byggFrekvenslista(pahittad);
  assert.deepStrictEqual(lista.map((x) => x.glosa), ['GLOSA-A', 'GLOSA-B', 'GLOSA-D', 'GLOSA-C', 'GLOSA-E']);
  assert.deepStrictEqual(lista.map((x) => x.antal), [30, 30, 20, 10, 10]);
  assert.deepStrictEqual(lista.map((x) => x.rang), [1, 2, 3, 4, 5]);
});

test('andel = antal/summa med 4 decimaler', async () => {
  const { byggFrekvenslista } = await ladda();
  const lista = byggFrekvenslista(pahittad);
  // summa = 100
  assert.deepStrictEqual(lista.map((x) => x.andel), [0.3, 0.3, 0.2, 0.1, 0.1]);
  const tredjedel = byggFrekvenslista([{ glosa: 'GLOSA-X', antal: 1 }, { glosa: 'GLOSA-Y', antal: 2 }]);
  assert.deepStrictEqual(tredjedel.map((x) => x.andel), [0.6667, 0.3333]);
});

test('klipper vid max men räknar andel mot hela summan', async () => {
  const { byggFrekvenslista } = await ladda();
  const lista = byggFrekvenslista(pahittad, { max: 2 });
  assert.strictEqual(lista.length, 2);
  assert.deepStrictEqual(lista.map((x) => x.andel), [0.3, 0.3]);
  const many = Array.from({ length: 400 }, (_, i) => ({ glosa: 'GLOSA-' + i, antal: i }));
  assert.strictEqual(byggFrekvenslista(many).length, 300);
});

test('kastar fel på negativa, icke-numeriska antal och tom glosa', async () => {
  const { byggFrekvenslista } = await ladda();
  assert.throws(() => byggFrekvenslista([{ glosa: 'GLOSA-A', antal: -1 }]));
  assert.throws(() => byggFrekvenslista([{ glosa: 'GLOSA-A', antal: 'många' }]));
  assert.throws(() => byggFrekvenslista([{ glosa: 'GLOSA-A', antal: NaN }]));
  assert.throws(() => byggFrekvenslista([{ glosa: 'GLOSA-A' }]));
  assert.throws(() => byggFrekvenslista([{ glosa: '  ', antal: 3 }]));
});

test('lasCsv hoppar över rubriken och läser glosa;antal', async () => {
  const { lasCsv, byggFrekvenslista } = await ladda();
  const rader = lasCsv('glosa;antal\nGLOSA-A;5\nGLOSA-B;7\n\n');
  assert.deepStrictEqual(rader, [{ glosa: 'GLOSA-A', antal: '5' }, { glosa: 'GLOSA-B', antal: '7' }]);
  assert.deepStrictEqual(byggFrekvenslista(rader).map((x) => x.glosa), ['GLOSA-B', 'GLOSA-A']);
});

test('data/frekvens.json väntar på källdata och har rätt format', () => {
  const f = JSON.parse(readFileSync(join(rot, 'data/frekvens.json'), 'utf8'));
  assert.strictEqual(f.status, 'väntar på källdata');
  assert.match(f.kalla, /Börstell m\.fl\. 2016/);
  assert.match(f.kalla, /korpusens öppna listor/);
  assert.match(f.anteckning, /människa/);
  assert.match(f.anteckning, /källa och licens/);
  assert.ok(Array.isArray(f.tecken));
  assert.strictEqual(f.tecken.length, 0, 'tecken ska vara tom tills källdata är verifierad');
});

test('skriptet skriver tecken till data/frekvens.json och behåller övriga fält (i en kopia)', () => {
  const { mkdtempSync, mkdirSync, copyFileSync, writeFileSync } = require('node:fs');
  const { tmpdir } = require('node:os');
  const { execFileSync } = require('node:child_process');
  // Kör en kopia av verktyget i en tillfällig mapp så att riktiga data/frekvens.json inte rörs.
  const tmp = mkdtempSync(join(tmpdir(), 'frekvens-'));
  mkdirSync(join(tmp, 'verktyg'));
  mkdirSync(join(tmp, 'data'));
  copyFileSync(join(rot, 'verktyg/frekvens.mjs'), join(tmp, 'verktyg/frekvens.mjs'));
  // frekvens.mjs importerar lexikon.mjs (B40: symbolfrekvens), så den kopieras med.
  copyFileSync(join(rot, 'verktyg/lexikon.mjs'), join(tmp, 'verktyg/lexikon.mjs'));
  copyFileSync(join(rot, 'data/frekvens.json'), join(tmp, 'data/frekvens.json'));
  // Påhittad CSV, inte korpusdata.
  const csv = join(tmp, 'pahittad.csv');
  writeFileSync(csv, 'glosa;antal\nGLOSA-A;3\nGLOSA-B;1\nGLOSA-A;1\nGLOSA-C;5\n');
  execFileSync(process.execPath, [join(tmp, 'verktyg/frekvens.mjs'), csv, '2'], { stdio: 'pipe' });
  const ut = JSON.parse(readFileSync(join(tmp, 'data/frekvens.json'), 'utf8'));
  assert.strictEqual(ut.status, 'väntar på källdata');
  assert.match(ut.kalla, /Börstell/);
  assert.deepStrictEqual(ut.tecken, [
    { rang: 1, glosa: 'GLOSA-C', antal: 5, andel: 0.5 },
    { rang: 2, glosa: 'GLOSA-A', antal: 4, andel: 0.4 },
  ]);
});
