'use strict';
// L6: Pluggkort hämtar bara de valda och öppna ämnenas receptfiler och faller tillbaka på data/tecken.json.
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const P = require('../app/plugg.js');

const ROT = path.join(__dirname, '..');
const omfang = require('../data/omfang.json');
const tecken = require('../data/tecken.json');
const HTML = fs.readFileSync(path.join(ROT, 'app', 'plugg.html'), 'utf8');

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
const katFil = (k) => `../data/kategorier/${k.id}.json`;
const text = (valda, lador = []) => P.sparatTillText({ valda, lador });

test('L6-plugg: start med ett valt ämne hämtar bara omfang, granskning och ämnets fil', async () => {
  const { hamta, anrop } = falskHamta();
  const pl = await P.starta({ hamta, text: text([kat.id]) });
  assert.deepStrictEqual(anrop.slice().sort(), ['../data/granskning.json', '../data/omfang.json', katFil(kat)].sort());
  assert.ok(!anrop.some((u) => u.endsWith('tecken.json')));
  assert.deepStrictEqual(Object.keys(pl.recept).sort(), Object.keys(require(`../data/kategorier/${kat.id}.json`)).sort());
  assert.ok(pl.laddad(kat.id));
  assert.ok(!pl.laddad(kat2.id));
});

test('L6-plugg: ämneslistan byggs ur omfang.json och är samma som ur hela tecken.json', async () => {
  const { hamta } = falskHamta();
  const pl = await P.starta({ hamta, text: text([kat.id]) });
  assert.deepStrictEqual(pl.amnen, P.amnen(P.teckenMedNiva(tecken, omfang), omfang));
  const efterId = (l) => l.slice().sort((a, b) => (a.id < b.id ? -1 : 1));
  assert.deepStrictEqual(efterId(pl.tecken), efterId(P.teckenMedNiva(tecken, omfang)));
});

test('L6-plugg: ett valt men låst ämne hämtas inte vid start, bara valda och öppna', async () => {
  const { hamta, anrop } = falskHamta();
  // Utan lådor är bara det första ämnet öppet, även om alla är valda (första besöket).
  const pl = await P.starta({ hamta, text: null });
  assert.strictEqual(pl.forsta, true);
  assert.deepStrictEqual(pl.kategorier.filter((k) => pl.valda.has(k)), pl.kategorier);
  assert.deepStrictEqual([...pl.oppna], [pl.kategorier[0]]);
  assert.ok(anrop.includes(`../data/kategorier/${pl.kategorier[0]}.json`));
  assert.strictEqual(anrop.filter((u) => u.includes('kategorier/')).length, 1);
  assert.ok(!anrop.some((u) => u.endsWith('tecken.json')));
});

test('L6-plugg: ett nyvalt ämne hämtas när det väljs, en gång', async () => {
  const { hamta, anrop } = falskHamta();
  const pl = await P.starta({ hamta, text: text([kat.id]) });
  const fore = anrop.length;
  await pl.valj(kat2.id);
  assert.deepStrictEqual(anrop.slice(fore), [katFil(kat2)]);
  assert.ok(pl.laddad(kat2.id));
  for (const id of require(`../data/kategorier/${kat2.id}.json`) && Object.keys(require(`../data/kategorier/${kat2.id}.json`))) assert.ok(id in pl.recept, id);
  await pl.valj(kat2.id);
  assert.strictEqual(anrop.length, fore + 1, 'hämtas inte igen');
});

test('L6-plugg: ett ämne som öppnas av lådorna och är valt hämtas av laddaAktiva', async () => {
  const { hamta, anrop } = falskHamta();
  const forsta = P.starta({ hamta, text: text([kat.id, kat2.id]) });
  const pl = await forsta;
  assert.ok(!pl.laddad(kat2.id), 'andra ämnet är låst');
  // Fler än hälften av tecknen i första ämnet sitter (låda 2): andra ämnet öppnas.
  pl.sparat.lador = kat.tecken.map((id) => ({ id, lada: 2, nasta: 1 }));
  await pl.laddaAktiva();
  assert.ok(pl.laddad(kat2.id));
  assert.ok(anrop.includes(katFil(kat2)));
});

test('L6-plugg: kan ämnets fil inte hämtas används tecken.json utan fel', async () => {
  const { hamta, anrop } = falskHamta((u) => u.includes('kategorier/'));
  const pl = await P.starta({ hamta, text: text([kat.id]) });
  assert.deepStrictEqual(anrop.filter((u) => !u.includes('json') || u.includes('kategorier') || u.endsWith('tecken.json')), [katFil(kat), '../data/tecken.json']);
  assert.deepStrictEqual(Object.keys(pl.recept).sort(), Object.keys(tecken).sort());
  assert.ok(pl.laddad(kat2.id), 'allt är redan hämtat');
  const fore = anrop.length;
  await pl.valj(kat2.id);
  assert.strictEqual(anrop.length, fore, 'inga fler hämtningar');
});

test('L6-plugg: reservvägen används också för trasigt svar och ogiltigt id, och kastar bara när allt saknas', async () => {
  const bra = falskHamta();
  const l1 = P.skapaLaddare({ hamta: async (u) => (u.includes('kategorier/') ? 'inte ett objekt' : bra.hamta(u)) });
  await l1.laddaKategori(kat.id);
  assert.deepStrictEqual(Object.keys(l1.recept).sort(), Object.keys(tecken).sort());

  const { hamta, anrop } = falskHamta();
  const l2 = P.skapaLaddare({ hamta });
  await l2.laddaKategori('../tecken');
  assert.deepStrictEqual(anrop, ['../data/tecken.json']);

  let nere = true;
  const l3 = P.skapaLaddare({ hamta: async (u) => { if (nere) throw new Error('nere'); return hamta(u); } });
  await assert.rejects(l3.laddaKategori(kat.id), /nere/);
  nere = false;
  await l3.laddaKategori(kat.id);
  assert.ok(Object.keys(l3.recept).length > 0);
});

test('L6-plugg: utan kategorier i omfang.json hämtas tecken.json', async () => {
  const { hamta, anrop } = falskHamta((u) => u.endsWith('omfang.json'));
  const pl = await P.starta({ hamta, text: null });
  assert.ok(anrop.includes('../data/tecken.json'));
  assert.deepStrictEqual(pl.tecken.map((t) => t.id).sort(), Object.keys(tecken).sort());
  assert.ok(pl.amnen.length > 0);
});

test('L6-plugg: sparade lådor för tecken i ämnen som inte är laddade finns kvar oförändrade efter start', async () => {
  const { hamta } = falskHamta();
  const lador = [
    { id: kat2.tecken[0], lada: 3, nasta: 12345 },
    { id: kat2.tecken[1] + '|ord-tecken', lada: 1, nasta: 678 },
    { id: 'finns-inte-mer', lada: 2, nasta: 99 },
  ];
  const fore = JSON.parse(JSON.stringify(lador));
  const pl = await P.starta({ hamta, text: text([kat.id], lador) });
  assert.ok(!pl.laddad(kat2.id));
  assert.deepStrictEqual(pl.sparat.lador, fore);
  assert.deepStrictEqual(JSON.parse(P.sparatTillText(pl.sparat)).lador, fore);
});

test('L6-plugg: sidan hämtar inte tecken.json eller laddar signs.js, och anropar P.starta', () => {
  assert.doesNotMatch(HTML, /tecken\.json/);
  assert.doesNotMatch(HTML, /motor\/signs\.js/, 'signs.js hämtar hela tecken.json när den laddas');
  assert.match(HTML, /P\.starta\(/);
  assert.match(HTML, /laddaMer\(\)/);
  assert.match(HTML, /pl\.laddad\(/);
});
