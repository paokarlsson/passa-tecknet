// B3: recepten i data/tecken.json ger samma tidslinjer som originalrecepten.
const { test } = require('node:test');
const assert = require('node:assert');
require('../motor/engine.js');
require('../motor/signs.js');
require('./fixtur/recept-original.js');

const json = globalThis.TeckenRecept;
const original = globalThis.TeckenReceptOriginal;

test('recepten laddas ur data/tecken.json', async () => {
  assert.strictEqual(await globalThis.TeckenLaddning, json);
  assert.deepStrictEqual(json, require('../data/tecken.json'));
});

// Sprint 21: nyskrivna ansiktsfält (bryn, huvud) läggs till i utkasten. De finns inte i
// originalet, så de lämnas utanför jämförelsen. Allt annat ska vara identiskt.
const utanAnsikte = (r) => { const k = Object.assign({}, r); delete k.bryn; delete k.huvud; return k; };
const utanAnsikteTl = (tl) => Object.assign({}, tl, { bryn: undefined, huvud: undefined });

test('JSON-recepten är identiska med originalrecepten', () => {
  const utan = Object.fromEntries(Object.entries(json).map(([id, r]) => [id, utanAnsikte(r)]));
  assert.deepStrictEqual(JSON.parse(JSON.stringify(original)), utan);
});

test('sex tecken finns', () => {
  assert.strictEqual(Object.keys(json).length, 6);
  assert.deepStrictEqual(Object.keys(json).sort(), Object.keys(original).sort());
});

for (const id of Object.keys(original)) {
  test(`${id}: samma tidslinje från JSON som från originalet`, () => {
    globalThis.Tecken.sattFigur();
    assert.deepStrictEqual(utanAnsikteTl(globalThis.Tecken.kompilera(json[id])), utanAnsikteTl(globalThis.Tecken.kompilera(original[id])));
  });
}

// Testarens tillägg: ingen receptdata kvar i motor/, och webbläsarvägen i signs.js.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

test('ingen receptdata kvar i motor/', () => {
  const mapp = path.join(__dirname, '..', 'motor');
  for (const fil of fs.readdirSync(mapp)) {
    if (!fs.statSync(path.join(mapp, fil)).isFile()) continue;   // t.ex. vendor/
    const text = fs.readFileSync(path.join(mapp, fil), 'utf8');
    for (const id of Object.keys(json)) {
      assert.ok(!new RegExp(`\\b${id}\\s*:\\s*\\{\\s*ord\\s*:`).test(text), `${fil} innehåller receptet ${id}`);
    }
  }
});

test('signs.js i webbläsaren hämtar ../data/tecken.json relativt till skriptet', async () => {
  const kod = fs.readFileSync(path.join(__dirname, '..', 'motor', 'signs.js'), 'utf8');
  const hamtade = [];
  const fonster = {
    document: { currentScript: { src: 'https://exempel.se/passa/motor/signs.js' } },
    location: { href: 'https://exempel.se/passa/motor/index.html' },
    URL,
    fetch: async (u) => { hamtade.push(String(u)); return { ok: true, json: async () => JSON.parse(JSON.stringify(json)) }; },
  };
  fonster.window = fonster;
  vm.runInNewContext(kod, fonster);
  const r = await fonster.TeckenLaddning;
  assert.deepStrictEqual(hamtade, ['https://exempel.se/passa/data/tecken.json']);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(r)), json);
  assert.strictEqual(fonster.TeckenRecept, r);
});

test('signs.js i webbläsaren löser löftet med tomma recept och sätter TeckenFel när filen saknas', async () => {
  const kod = fs.readFileSync(path.join(__dirname, '..', 'motor', 'signs.js'), 'utf8');
  const fonster = {
    document: { currentScript: null },
    location: { href: 'https://exempel.se/motor/qa.html' },
    URL,
    fetch: async () => ({ ok: false, status: 404 }),
  };
  fonster.window = fonster;
  vm.runInNewContext(kod, fonster);
  const r = await fonster.TeckenLaddning;
  assert.deepStrictEqual(JSON.parse(JSON.stringify(r)), {});
  assert.strictEqual(fonster.TeckenFel.length, 1);
  assert.match(fonster.TeckenFel[0], /404/);
});
