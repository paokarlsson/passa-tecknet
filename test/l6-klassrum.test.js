'use strict';
// L6: Klassrum hämtar bara den valda kategorins receptfil och faller tillbaka på data/tecken.json.
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const K = require('../app/klassrum.js');

const ROT = path.join(__dirname, '..');
const omfang = require('../data/omfang.json');
const tecken = require('../data/tecken.json');
const HTML = fs.readFileSync(path.join(ROT, 'app', 'klassrum.html'), 'utf8');

// Efterliknar fetch mot data/: läser filerna på disk. `saknas` avgör vilka adresser som misslyckas.
function falskHamta(saknas = () => false) {
  const anrop = [];
  const hamta = async (url) => {
    anrop.push(url);
    if (saknas(url)) throw new Error('offline: ' + url);
    const rel = url.replace(/^\.\.\/data\//, '');
    return JSON.parse(fs.readFileSync(path.join(ROT, 'data', rel), 'utf8'));
  };
  return { hamta, anrop };
}

const kat = omfang.kategorier[0];
const kat2 = omfang.kategorier[1];

test('L6-klassrum: kategoriFil ger kategorins fil, ogiltiga id ger null', () => {
  assert.strictEqual(K.kategoriFil('familj'), 'kategorier/familj.json');
  for (const dalig of ['../tecken', 'a/b', '', 'Familj', undefined, null, 5]) assert.strictEqual(K.kategoriFil(dalig), null, String(dalig));
});

test('L6-klassrum: en vald kategori hämtar bara den kategorins fil, inte tecken.json', async () => {
  const { hamta, anrop } = falskHamta();
  const l = K.skapaLaddare({ hamta });
  assert.deepStrictEqual(anrop, [], 'inget hämtas innan en kategori väljs');
  await l.laddaKategori(kat.id);
  assert.deepStrictEqual(anrop, [`../data/kategorier/${kat.id}.json`]);
  const fil = require(`../data/kategorier/${kat.id}.json`);
  assert.deepStrictEqual(Object.keys(l.recept).sort(), Object.keys(fil).sort());
});

test('L6-klassrum: varje kategori hämtas en gång och recepten läggs ihop', async () => {
  const { hamta, anrop } = falskHamta();
  const l = K.skapaLaddare({ hamta });
  await l.laddaValda([kat.id, kat2.id]);
  await l.laddaKategori(kat.id);
  await l.laddaValda([kat2.id]);
  assert.deepStrictEqual(anrop.slice().sort(), [`../data/kategorier/${kat.id}.json`, `../data/kategorier/${kat2.id}.json`].sort());
  const forvantat = new Set([...Object.keys(require(`../data/kategorier/${kat.id}.json`)), ...Object.keys(require(`../data/kategorier/${kat2.id}.json`))]);
  assert.deepStrictEqual(new Set(Object.keys(l.recept)), forvantat);
});

test('L6-klassrum: listan byggs av kategorins recept som av hela tecken.json', async () => {
  const { hamta } = falskHamta();
  const l = K.skapaLaddare({ hamta });
  await l.laddaValda([kat.id]);
  const granskning = { tecken: Object.fromEntries(Object.keys(tecken).map((id) => [id, { status: 'granskat' }])) };
  const val = { omfang, granskning, valda: [kat.id] };
  const fran = K.byggLista({ ...val, recept: l.recept });
  assert.ok(fran.length > 0);
  assert.deepStrictEqual(fran, K.byggLista({ ...val, recept: tecken }));
});

test('L6-klassrum: kan kategorifilen inte hämtas används data/tecken.json', async () => {
  const { hamta, anrop } = falskHamta((u) => u.includes('kategorier/'));
  const l = K.skapaLaddare({ hamta });
  await l.laddaKategori(kat.id);
  assert.deepStrictEqual(anrop, [`../data/kategorier/${kat.id}.json`, '../data/tecken.json']);
  assert.deepStrictEqual(Object.keys(l.recept).sort(), Object.keys(tecken).sort());
  // Allt är redan hämtat: inga fler anrop för andra kategorier.
  await l.laddaValda([kat2.id]);
  assert.strictEqual(anrop.length, 2);
});

test('L6-klassrum: reservvägen används också för trasigt svar och ogiltigt id', async () => {
  const trasig = falskHamta();
  const hamtaTrasig = async (u) => (u.includes('kategorier/') ? 'inte ett objekt' : trasig.hamta(u));
  const l1 = K.skapaLaddare({ hamta: hamtaTrasig });
  await l1.laddaKategori(kat.id);
  assert.deepStrictEqual(Object.keys(l1.recept).sort(), Object.keys(tecken).sort());

  const { hamta, anrop } = falskHamta();
  const l2 = K.skapaLaddare({ hamta });
  await l2.laddaKategori('../tecken');
  assert.deepStrictEqual(anrop, ['../data/tecken.json']);
});

test('L6-klassrum: kastar bara när även tecken.json saknas, och prövar om nästa gång', async () => {
  let nere = true;
  const { hamta } = falskHamta();
  const l = K.skapaLaddare({ hamta: async (u) => { if (nere) throw new Error('nere'); return hamta(u); } });
  await assert.rejects(l.laddaKategori(kat.id), /nere/);
  nere = false;
  await l.laddaKategori(kat.id);
  assert.ok(Object.keys(l.recept).length > 0);
});

test('L6-klassrum: sidan hämtar inte tecken.json vid start och laddar inte signs.js', () => {
  assert.doesNotMatch(HTML, /data\/tecken\.json/);
  assert.doesNotMatch(HTML, /motor\/signs\.js/, 'signs.js hämtar hela tecken.json när den laddas');
  assert.match(HTML, /K\.skapaLaddare\(/);
  assert.match(HTML, /laddare\.laddaValda\(/);
  assert.match(HTML, /laddare\.laddaKategori\(k\.id\)/, 'en nyvald kategori hämtas när den väljs');
});
