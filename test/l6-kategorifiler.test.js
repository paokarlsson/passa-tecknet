// L6: recepten i en fil per kategori (data/kategorier/<kategori>.json).
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const rot = path.join(__dirname, '..');
const tecken = require('../data/tecken.json');
const omfang = require('../data/omfang.json');
const mapp = path.join(rot, 'data', 'kategorier');
const filNamn = () => fs.readdirSync(mapp).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).sort();
const lasFil = (n) => JSON.parse(fs.readFileSync(path.join(mapp, n + '.json'), 'utf8'));

test('en fil per kategori, plus ovrigt', () => {
  const vantat = omfang.kategorier.map((k) => k.id).concat('ovrigt').sort();
  assert.deepStrictEqual(filNamn(), vantat);
});

test('filerna innehåller exakt samma recept som tecken.json, utan dubbletter', () => {
  const samlat = {};
  for (const n of filNamn()) {
    for (const [id, r] of Object.entries(lasFil(n))) {
      assert.ok(!(id in samlat), id + ' ligger i mer än en fil');
      samlat[id] = r;
    }
  }
  assert.deepStrictEqual(Object.keys(samlat).sort(), Object.keys(tecken).sort());
  assert.deepStrictEqual(samlat, tecken);
});

test('varje kategorifil har kategorins tecken, och ovrigt resten', () => {
  const iKategori = new Set();
  for (const k of omfang.kategorier) {
    const fil = lasFil(k.id);
    assert.deepStrictEqual(Object.keys(fil).sort(), k.tecken.filter((id) => id in tecken).sort(), k.id);
    k.tecken.forEach((id) => iKategori.add(id));
  }
  const ovriga = Object.keys(tecken).filter((id) => !iKategori.has(id)).sort();
  assert.deepStrictEqual(Object.keys(lasFil('ovrigt')).sort(), ovriga);
});

test('verktyget delar tecken utan kategori till ovrigt', async () => {
  const { dela } = await import('../verktyg/dela-tecken.mjs');
  const ut = dela({ a: { x: 1 }, b: { x: 2 }, c: { x: 3 } }, { kategorier: [{ id: 'k', tecken: ['b', 'saknas'] }] });
  assert.deepStrictEqual(ut, { k: { b: { x: 2 } }, ovrigt: { a: { x: 1 }, c: { x: 3 } } });
});

// Receptboken (motor/ladda.js) läser en kategori i taget med laddaKategori.
const { Receptbok, hamtaFran } = require('../motor/ladda.js');
/** En receptbok som läser data/<namn>.json från disk. lasta får namnen som hämtas. */
function nyBok(lasta = []) {
  return new Receptbok(async (namn) => { lasta.push(namn); return JSON.parse(fs.readFileSync(path.join(rot, 'data', namn + '.json'), 'utf8')); });
}

test('laddaKategori lägger in kategorins recept och läser bara den filen', async () => {
  const lasta = [];
  const bok = nyBok(lasta);
  const id = omfang.kategorier[0].id;
  const fil = lasFil(id);
  const ut = await bok.laddaKategori(id);
  assert.deepStrictEqual(Object.keys(ut).sort(), Object.keys(fil).sort());
  for (const [k, r] of Object.entries(fil)) assert.deepStrictEqual(bok.recept[k], r);
  assert.deepStrictEqual(Object.keys(bok.recept).sort(), Object.keys(fil).sort(), 'inga andra recept laddades');
  assert.deepStrictEqual(lasta, ['kategorier/' + id]);
  // En kategori som redan är laddad hämtas inte igen.
  assert.strictEqual(await bok.laddaKategori(id), ut);
  assert.deepStrictEqual(lasta, ['kategorier/' + id]);
});

test('laddaKategori avvisar okänd kategori och ogiltigt namn', async () => {
  const lasta = [];
  const bok = nyBok(lasta);
  await assert.rejects(bok.laddaKategori('finns-inte'));
  lasta.length = 0;
  await assert.rejects(bok.laddaKategori('../tecken'), /Ogiltigt kategorinamn/);
  await assert.rejects(bok.laddaKategori(undefined), /Ogiltigt kategorinamn/);
  assert.deepStrictEqual(lasta, [], 'ogiltiga namn hämtas aldrig');
});

test('laddaKategori i webbläsaren hämtar bara den kategorins fil med fetch', async () => {
  const id = omfang.kategorier[1].id;
  const hamtade = [];
  const riktig = globalThis.fetch;
  globalThis.fetch = async (u) => {
    const sida = String(u);
    hamtade.push(sida);
    const f = path.join(rot, 'data', /\/data\/(.+)$/.exec(sida)[1]);
    if (!fs.existsSync(f)) return { ok: false, status: 404 };
    return { ok: true, status: 200, json: async () => JSON.parse(fs.readFileSync(f, 'utf8')) };
  };
  try {
    const bok = new Receptbok(hamtaFran(new URL('https://exempel.se/data/')));
    const ut = await bok.laddaKategori(id);
    assert.deepStrictEqual(hamtade, ['https://exempel.se/data/kategorier/' + id + '.json']);
    assert.deepStrictEqual(Object.keys(bok.recept).sort(), Object.keys(lasFil(id)).sort());
    assert.deepStrictEqual(Object.keys(ut).sort(), Object.keys(lasFil(id)).sort());
    await assert.rejects(bok.laddaKategori('finns-inte'), /Kunde inte läsa kategorin finns-inte: 404/);
  } finally {
    globalThis.fetch = riktig;
  }
});
