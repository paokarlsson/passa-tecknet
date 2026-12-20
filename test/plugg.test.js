// I6 (första halvan): Pluggkortsskärmen. Räkningen i app/plugg.js och sidan app/plugg.html.
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

const K = require('../app/kort.js');
const P = require('../app/plugg.js');

const ROT = path.join(__dirname, '..');
const las = (f) => fs.readFileSync(path.join(ROT, f), 'utf8');
const NU = Date.UTC(2026, 11, 20, 12);
const DAG = K.DAG_MS;

// Tre påhittade tecken i två kategorier.
const TECKEN = [
  { id: 'aaa', kategori: 'djur' },
  { id: 'bbb', kategori: 'djur' },
  { id: 'ccc', kategori: 'farger' },
];

test('utan lådor är alla tecken nya', () => {
  assert.deepStrictEqual(P.raknaPerKategori(TECKEN, [], NU), {
    djur: { sitter: 0, paTur: 0, nya: 2 },
    farger: { sitter: 0, paTur: 0, nya: 1 },
  });
});

test('ett kort i låda 2 som inte förfallit sitter, ett nytt kort i låda 0 är på tur', () => {
  // aaa svarades rätt två gånger i går: låda 2, på tur om två dagar från i går.
  const aaa = { id: 'aaa', lada: 2, nasta: K.forfaller(2, NU - DAG) };
  const ccc = K.nyttKort('ccc', NU - 1000); // låda 0: på tur direkt
  const r = P.raknaPerKategori(TECKEN, [aaa, ccc], NU);
  assert.deepStrictEqual(r, {
    djur: { sitter: 1, paTur: 0, nya: 1 },
    farger: { sitter: 0, paTur: 1, nya: 0 },
  });
});

test('ett kort som förfaller just nu är på tur, och lådorna får vara en karta', () => {
  const kort = { id: 'bbb', lada: 3, nasta: NU };
  assert.deepStrictEqual(P.raknaPerKategori(TECKEN, { bbb: kort }, NU).djur, { sitter: 0, paTur: 1, nya: 1 });
  // En millisekund tidigare sitter det.
  assert.deepStrictEqual(P.raknaPerKategori(TECKEN, { bbb: kort }, NU - 1).djur, { sitter: 1, paTur: 0, nya: 1 });
});

test('kort för tecken som inte finns räknas inte, summan per kategori är antalet tecken', () => {
  const r = P.raknaPerKategori(TECKEN, [{ id: 'okant', lada: 1, nasta: NU + DAG }], NU);
  for (const [kat, v] of Object.entries(r)) {
    assert.strictEqual(v.sitter + v.paTur + v.nya, TECKEN.filter((t) => t.kategori === kat).length);
  }
});

test('kategoriEtikett ger texten Kategori – X sitter, Y på tur, Z nya', () => {
  assert.strictEqual(P.kategoriEtikett('Djur', { sitter: 1, paTur: 2, nya: 3 }), 'Djur – 1 sitter, 2 på tur, 3 nya');
});

test('teckenMedKategori tar kategorin ur omfang.json och ger övrigt annars', () => {
  const recept = require('../data/tecken.json');
  const omfang = require('../data/omfang.json');
  const t = P.teckenMedKategori(recept, omfang);
  assert.strictEqual(t.length, Object.keys(recept).length);
  for (const { id, kategori } of t) {
    const k = omfang.kategorier.find((x) => x.tecken.includes(id));
    assert.strictEqual(kategori, k ? k.id : P.OVRIGT, id);
  }
  assert.deepStrictEqual(P.teckenMedKategori({ x: {} }, {}), [{ id: 'x', kategori: 'ovrigt' }]);
});

test('sparat val: tolkas tåligt och går fram och tillbaka under nyckeln pluggkort-v1', () => {
  assert.strictEqual(P.NYCKEL, 'pluggkort-v1');
  assert.deepStrictEqual(P.tolkaSparat(null), { valda: [], lador: [] });
  assert.deepStrictEqual(P.tolkaSparat('{trasig'), { valda: [], lador: [] });
  const s = { valda: ['djur'], lador: [{ id: 'aaa', lada: 2, nasta: NU }] };
  assert.deepStrictEqual(P.tolkaSparat(P.sparatTillText(s)), s);
  // Ogiltiga kort (okänd låda, saknad tid) släpps.
  const trasig = JSON.stringify({ valda: ['djur', 3], lador: [{ id: 'a', lada: 9, nasta: 1 }, { id: 'b', lada: 1 }] });
  assert.deepStrictEqual(P.tolkaSparat(trasig), { valda: ['djur'], lador: [] });
});

test('plugg.html: rubrik, kategorifält, inaktiv Börja plugga, localStorage och skript', () => {
  const html = las('app/plugg.html');
  assert.match(html, /<h1>Pluggkort<\/h1>/);
  assert.match(html, /<fieldset id="kategorier">/);
  assert.match(html, /id="borja" disabled[^>]*>Börja plugga</);
  assert.match(html, /kommer snart/);
  assert.match(html, /localStorage\.setItem\(P\.NYCKEL/);
  assert.match(html, /localStorage\.getItem\(P\.NYCKEL\)/);
  for (const s of ['./kort.js', './spel.js', './plugg.js']) assert.ok(html.includes(`src="${s}"`), s);
  assert.match(html, /href="design\.css"/);
  assert.match(html, /fetch\(url\)/);
  assert.ok(html.includes("'../data/tecken.json'"));
});

test('index.html länkar till Pluggkort i sidfoten och sw.js precachar sidan', () => {
  const fot = las('app/index.html').match(/<footer class="sidfot">[\s\S]*?<\/footer>/)[0];
  assert.match(fot, /<a href="\.\/plugg\.html">Pluggkort – plugga själv<\/a>/);
  const { FILER } = require('../app/sw.js');
  assert.ok(FILER.includes('./plugg.html') && FILER.includes('./plugg.js'));
});

test('bygget tar med plugg.html och plugg.js med sökvägar till sajtens rot', async () => {
  const { bygg } = await import('../verktyg/bygg-sajt.mjs');
  const ut = fs.mkdtempSync(path.join(os.tmpdir(), 'plugg-bygg-'));
  try {
    bygg(ut, 'abc1234');
    assert.ok(fs.existsSync(path.join(ut, 'plugg.js')));
    const html = fs.readFileSync(path.join(ut, 'plugg.html'), 'utf8');
    assert.ok(html.includes("'./data/tecken.json'"));
    assert.ok(!/\.\.\/(motor|data|planering|docs)\//.test(html));
  } finally {
    fs.rmSync(ut, { recursive: true, force: true });
  }
});
