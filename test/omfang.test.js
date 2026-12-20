// Omfånget per nivå (A1) och kategorilistan (A5) i data/omfang.json.
// Filen är ett AI-utkast som produktägaren ska bekräfta.
const { test } = require('node:test');
const assert = require('node:assert');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const rot = join(__dirname, '..');
const omfang = JSON.parse(readFileSync(join(rot, 'data/omfang.json'), 'utf8'));
const tecken = JSON.parse(readFileSync(join(rot, 'data/tecken.json'), 'utf8'));

const vantadeId = [
  'raddning', 'pekningar-personer', 'fragor', 'ja-nej', 'kanslor', 'familj', 'mat-fika',
  'tid', 'siffror', 'farger', 'djur', 'hemma-skola-jobb', 'resa-vader', 'vardagsverb', 'beskrivande',
];
const vantadeNamn = [
  'Räddning', 'Pekningar och personer', 'Frågor', 'Ja och nej', 'Känslor', 'Familj',
  'Mat och fika', 'Tid', 'Siffror', 'Färger', 'Djur', 'Hemma, skola och jobb',
  'Resa och väder', 'Vardagsverb', 'Beskrivande ord',
];

test('omfang.json är ett utkast med anteckning om produktägaren', () => {
  assert.strictEqual(omfang.status, 'utkast');
  assert.strictEqual(typeof omfang.anteckning, 'string');
  assert.match(omfang.anteckning, /[Pp]roduktägaren/);
});

test('exakt 15 kategorier i rätt ordning med unika id och ordning 1–15', () => {
  const k = omfang.kategorier;
  assert.ok(Array.isArray(k));
  assert.strictEqual(k.length, 15);
  assert.deepStrictEqual(k.map((x) => x.id), vantadeId);
  assert.deepStrictEqual(k.map((x) => x.namn), vantadeNamn);
  assert.deepStrictEqual(k.map((x) => x.ordning), vantadeId.map((_, i) => i + 1));
  assert.strictEqual(new Set(k.map((x) => x.id)).size, 15);
  for (const x of k) assert.ok(Array.isArray(x.tecken), x.id + ' saknar listan tecken');
});

test('varje tecken i tecken.json ligger i exakt en kategori och inga okända id finns', () => {
  const kanda = new Set(Object.keys(tecken));
  const antal = new Map();
  for (const k of omfang.kategorier) {
    for (const id of k.tecken) {
      assert.ok(kanda.has(id), `okänt tecken-id '${id}' i kategorin ${k.id}`);
      antal.set(id, (antal.get(id) || 0) + 1);
    }
  }
  for (const id of kanda) {
    assert.strictEqual(antal.get(id) || 0, 1, `'${id}' ska ligga i exakt en kategori`);
  }
});

test('nivå 1–10 med mål för tecken och meningar inom ramarna', () => {
  const n = omfang.nivaer;
  assert.ok(Array.isArray(n));
  assert.deepStrictEqual(n.map((x) => x.niva), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  for (const x of n) {
    assert.ok(Number.isInteger(x.tecken) && x.tecken > 0, `nivå ${x.niva}: tecken`);
    assert.ok(Number.isInteger(x.meningar) && x.meningar >= 0, `nivå ${x.niva}: meningar`);
    assert.ok(Array.isArray(x.kategorier), `nivå ${x.niva}: kategorier`);
  }
  const summaTecken = n.reduce((s, x) => s + x.tecken, 0);
  const summaMeningar = n.reduce((s, x) => s + x.meningar, 0);
  assert.ok(summaTecken >= 280 && summaTecken <= 320, 'summa tecken ' + summaTecken);
  assert.ok(summaMeningar >= 55 && summaMeningar <= 65, 'summa meningar ' + summaMeningar);
});

test('nivåerna pekar på kategorier som finns och varje kategori införs på exakt en nivå', () => {
  const ids = new Set(omfang.kategorier.map((k) => k.id));
  const inford = new Map();
  for (const x of omfang.nivaer) {
    for (const id of x.kategorier) {
      assert.ok(ids.has(id), `nivå ${x.niva} pekar på okänd kategori '${id}'`);
      inford.set(id, (inford.get(id) || 0) + 1);
    }
  }
  for (const id of ids) assert.strictEqual(inford.get(id) || 0, 1, `${id} ska införas på exakt en nivå`);
});

test('omfang.json publiceras: bygget kopierar data/ och filen är giltig JSON utan dubbla tecken i en kategori', () => {
  const bygg = readFileSync(join(rot, 'verktyg/bygg-sajt.mjs'), 'utf8');
  assert.match(bygg, /MAPPAR\s*=\s*\[[^\]]*'data'/, "bygg-sajt.mjs kopierar inte mappen 'data'");
  for (const k of omfang.kategorier) {
    assert.strictEqual(new Set(k.tecken).size, k.tecken.length, `dubbla tecken i ${k.id}`);
    assert.strictEqual(typeof k.namn, 'string');
    assert.ok(k.namn.trim().length > 0, `${k.id} saknar namn`);
  }
});

// A6: räddningspaketet. Ogranskat utkast som ligger först i trappan.
const paketOrd = ['igen', 'långsamt', 'förstår inte', 'vad betyder', 'bokstavera', 'tack', 'förlåt'];

test('räddningspaketet har exakt sju ord i rätt ordning utan dubbletter', () => {
  const p = omfang.raddningspaket;
  assert.ok(Array.isArray(p), 'raddningspaket saknas');
  assert.strictEqual(p.length, 7);
  assert.deepStrictEqual(p.map((x) => x.ord), paketOrd);
  assert.strictEqual(new Set(p.map((x) => x.id)).size, 7, 'dubbla id i räddningspaketet');
  assert.strictEqual(new Set(p.map((x) => x.ord)).size, 7, 'dubbla ord i räddningspaketet');
  for (const x of p) {
    assert.strictEqual(typeof x.id, 'string');
    assert.ok(x.id.trim().length > 0, `${x.ord} saknar id`);
    assert.strictEqual(typeof x.recept, 'boolean', `${x.ord}: recept ska vara true/false`);
  }
});

test('räddningspaketets recept stämmer mot tecken.json', () => {
  for (const x of omfang.raddningspaket) {
    const finns = Object.prototype.hasOwnProperty.call(tecken, x.id);
    assert.strictEqual(x.recept, finns, `${x.id}: recept ska vara ${finns}`);
  }
});

test('poster med recept ligger i kategorin raddning', () => {
  const raddning = omfang.kategorier.find((k) => k.id === 'raddning');
  assert.ok(raddning, 'kategorin raddning saknas');
  for (const x of omfang.raddningspaket.filter((p) => p.recept)) {
    assert.ok(raddning.tecken.includes(x.id), `${x.id} ska ligga i kategorin raddning`);
  }
});

test('räddningspaketet ligger först i trappan och är märkt som ogranskat utkast', () => {
  const raddning = omfang.kategorier.find((k) => k.id === 'raddning');
  assert.strictEqual(raddning.ordning, 1);
  assert.strictEqual(omfang.nivaer[0].niva, 1);
  assert.ok(omfang.nivaer[0].kategorier.includes('raddning'), 'raddning ska införas på nivå 1');
  assert.match(omfang.anteckning, /[Rr]äddningspaketet är ett ogranskat utkast/);
});
