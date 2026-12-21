// L6: recepten i en fil per kategori (data/kategorier/<kategori>.json).
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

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

const signsSokvag = require.resolve('../motor/signs.js');
function nyttSigns() {
  delete require.cache[signsSokvag];
  require('../motor/signs.js');
  return globalThis.Signs;
}

test('laddaKategori i Node lägger in kategorins recept och läser bara den filen', async () => {
  const Signs = nyttSigns();
  const id = omfang.kategorier[0].id;
  const fil = lasFil(id);
  const ladda = Object.keys(require.cache).filter((p) => p.includes(path.join('data', 'kategorier')));
  ladda.forEach((p) => delete require.cache[p]);
  delete globalThis.TeckenRecept[Object.keys(fil)[0]];
  const ut = await Signs.laddaKategori(id);
  assert.deepStrictEqual(Object.keys(ut).sort(), Object.keys(fil).sort());
  for (const [k, r] of Object.entries(fil)) assert.deepStrictEqual(globalThis.TeckenRecept[k], r);
  const lasta = Object.keys(require.cache).filter((p) => p.includes(path.join('data', 'kategorier')));
  assert.deepStrictEqual(lasta.map((p) => path.basename(p)), [id + '.json']);
});

test('laddaKategori avvisar okänd kategori och ogiltigt namn', async () => {
  const Signs = nyttSigns();
  await assert.rejects(Signs.laddaKategori('finns-inte'));
  await assert.rejects(Signs.laddaKategori('../tecken'));
  await assert.rejects(Signs.laddaKategori(undefined));
});

test('laddaKategori i webbläsaren hämtar bara den kategorins fil med fetch', async () => {
  const id = omfang.kategorier[1].id;
  const hamtade = [];
  const fonster = {
    document: { currentScript: { src: 'https://exempel.se/motor/signs.js' } },
    location: { href: 'https://exempel.se/app/index.html' },
    URL, Promise, console,
    fetch: async (u) => {
      const sida = String(u);
      hamtade.push(sida);
      const m = /\/data\/(.+)$/.exec(sida);
      const f = path.join(rot, 'data', m[1]);
      return { ok: true, status: 200, json: async () => JSON.parse(fs.readFileSync(f, 'utf8')) };
    },
  };
  fonster.window = fonster;
  vm.createContext(fonster);
  vm.runInContext(fs.readFileSync(path.join(rot, 'motor', 'signs.js'), 'utf8'), fonster);
  await fonster.TeckenLaddning;
  hamtade.length = 0;
  fonster.TeckenRecept = {};
  const ut = await fonster.Signs.laddaKategori(id);
  assert.deepStrictEqual(hamtade, ['https://exempel.se/data/kategorier/' + id + '.json']);
  assert.deepStrictEqual(Object.keys(fonster.TeckenRecept).sort(), Object.keys(lasFil(id)).sort());
  assert.deepStrictEqual(Object.keys(ut).sort(), Object.keys(lasFil(id)).sort());
});
