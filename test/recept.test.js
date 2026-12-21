// B3: recepten i data/tecken.json ger samma tidslinjer som originalrecepten.
const { test } = require('node:test');
const assert = require('node:assert');
const Tecken = require('../motor/engine.js');
const { Receptbok, laddaRecept } = require('../motor/ladda.js');
const TeckenRecept = require('./hjalp/data.js').recept;
require('./fixtur/recept-original.js');

const json = TeckenRecept;
const original = globalThis.TeckenReceptOriginal;
// B38: de 6 ursprungliga tecknen. Jämförelsen mot originalrecepten gäller bara dem;
// antalet tecken i övrigt läses ur data/tecken.json.
const URSPRUNGLIGA = ['hej', 'tack', 'bil', 'äta', 'dricka', 'kaffe'];
const ANTAL = Object.keys(require('../data/tecken.json')).length;
const STANDARD = Tecken.skapaFigur();   // standardtecknarens figur

test('recepten laddas ur data/tecken.json', async () => {
  const lasta = [];
  const bok = new Receptbok(async (namn) => { lasta.push(namn); return require('../data/' + namn + '.json'); });
  const recept = await bok.laddaAlla();
  assert.deepStrictEqual(lasta, ['tecken']);
  assert.strictEqual(recept, bok.recept);
  assert.deepStrictEqual(recept, require('../data/tecken.json'));
  assert.deepStrictEqual(bok.fel, []);
  assert.deepStrictEqual(json, require('../data/tecken.json'));
});

// Sprint 21: nyskrivna ansiktsfält (bryn, huvud, blick) läggs till i utkasten. Finns ett fält
// inte i originalet lämnas det utanför jämförelsen. Finns det i originalet jämförs det igen
// (testarens fynd från sprint 21). Allt annat ska vara identiskt.
const ANSIKTSFALT = ['bryn', 'huvud', 'blick'];
// Sprint 27 (B22): lex, receptets id i Svenskt teckenspråkslexikon, är också ett nytt fält.
const NYA_FALT = [...ANSIKTSFALT, 'lex'];
const jamforbar = (r, orig) => {
  const k = Object.assign({}, r);
  for (const f of NYA_FALT) if (!orig || !(f in orig)) delete k[f];
  return k;
};

test('JSON-recepten är identiska med originalrecepten', () => {
  assert.deepStrictEqual(Object.keys(original).sort(), [...URSPRUNGLIGA].sort());
  const utan = Object.fromEntries(URSPRUNGLIGA.map((id) => [id, jamforbar(json[id], original[id])]));
  assert.deepStrictEqual(JSON.parse(JSON.stringify(original)), utan);
});

test('ansiktsfält som finns i originalet jämförs mellan JSON och original', () => {
  const fejk = { a: { ord: 'a', bryn: ['lyft'], huvud: ['nick'], blick: ['upp'] } };
  // Kontroll av hjälpfunktionen: fält i originalet behålls, övriga tas bort.
  assert.deepStrictEqual(jamforbar(fejk.a, { bryn: ['lyft'] }), { ord: 'a', bryn: ['lyft'] });
  assert.deepStrictEqual(jamforbar(fejk.a, {}), { ord: 'a' });
  for (const id of URSPRUNGLIGA) {
    const orig = original[id];
    for (const f of ANSIKTSFALT) if (f in orig) assert.deepStrictEqual(json[id][f], orig[f], `${id}.${f}`);
  }
});

test('B22: alla recept har lex med fem siffror, direkt efter ord', () => {
  for (const [id, r] of Object.entries(json)) {
    assert.strictEqual(typeof r.lex, 'string', `${id} saknar lex`);
    assert.match(r.lex, /^\d{5}$/, `${id}.lex`);
    assert.deepStrictEqual(Object.keys(r).slice(0, 2), ['ord', 'lex'], `${id}: lex står inte efter ord`);
  }
  assert.deepStrictEqual(
    Object.fromEntries(URSPRUNGLIGA.map((id) => [id, json[id].lex])),
    { hej: '00032', tack: '03442', bil: '02158', äta: '01267', dricka: '01377', kaffe: '02042' });
  // lex jämförs inte mot originalet, som saknar fältet.
  assert.deepStrictEqual(jamforbar({ ord: 'a', lex: '00001' }, { ord: 'a' }), { ord: 'a' });
  assert.deepStrictEqual(jamforbar({ ord: 'a', lex: '00001' }, { ord: 'a', lex: '00001' }), { ord: 'a', lex: '00001' });
});

test('antalet tecken läses ur data/tecken.json och de ursprungliga finns kvar', () => {
  assert.strictEqual(Object.keys(json).length, ANTAL);
  assert.ok(ANTAL >= URSPRUNGLIGA.length, `minst ${URSPRUNGLIGA.length} tecken (${ANTAL})`);
  for (const id of URSPRUNGLIGA) assert.ok(id in json, `${id} saknas i data/tecken.json`);
});

for (const id of URSPRUNGLIGA) {
  test(`${id}: samma tidslinje från JSON som från originalet`, () => {
    // Utan de nya ansiktsfälten (som kan flytta händer i ansiktet) ska tidslinjen vara identisk.
    const tl = (r) => { const t = Tecken.kompilera(r, { figur: STANDARD }); const ut = Object.assign({}, t); for (const f of NYA_FALT) if (!(f in original[id])) delete ut[f]; return ut; };
    assert.deepStrictEqual(tl(jamforbar(json[id], original[id])), tl(original[id]));
  });
}

// Testarens tillägg: hämtningen med fetch (motor/ladda.js), som i webbläsaren.
const path = require('node:path');
const { pathToFileURL } = require('node:url');

/** Kör fn med globalThis.fetch utbytt mot en låtsas som svarar med svar(adress). */
async function medFetch(svar, fn) {
  const riktig = globalThis.fetch, hamtade = [];
  globalThis.fetch = async (u) => { hamtade.push(String(u)); return svar(String(u)); };
  try { return await fn(hamtade); } finally { globalThis.fetch = riktig; }
}

test('laddaRecept hämtar ../data/tecken.json relativt till motorn', async () => {
  const svar = () => ({ ok: true, json: async () => JSON.parse(JSON.stringify(json)) });
  await medFetch(svar, async (hamtade) => {
    const bok = await laddaRecept();
    const ladda = pathToFileURL(path.join(__dirname, '..', 'motor', 'ladda.js'));
    assert.deepStrictEqual(hamtade, [new URL('../data/tecken.json', ladda).href]);
    assert.ok(hamtade[0].endsWith('/data/tecken.json'));
    assert.deepStrictEqual(JSON.parse(JSON.stringify(bok.recept)), json);
  });
  // En annan bas (adressen till data/) ger filen under den.
  await medFetch(svar, async (hamtade) => {
    await laddaRecept(new URL('https://exempel.se/passa/data/'));
    assert.deepStrictEqual(hamtade, ['https://exempel.se/passa/data/tecken.json']);
  });
});

test('laddaRecept ger tomma recept och ett fel när filen saknas', async () => {
  await medFetch(() => ({ ok: false, status: 404 }), async () => {
    const bok = await laddaRecept();
    assert.deepStrictEqual(JSON.parse(JSON.stringify(bok.recept)), {});
    assert.strictEqual(bok.fel.length, 1);
    assert.match(bok.fel[0], /404/);
  });
});

// B24 (sprint 33): kaffe har lexikonets attityd (02042), teamets val 2026-12-20, kan ändras av
// produktägaren. Framåtriktade knutna händer, aktiv vänstervänd, passiv högervänd (V speglas,
// så högervänd skrivs vrid 'vänster'). Händerna centrerade mitt framför bröstet.
test('B24: kaffe har lexikonets attityd och händerna centrerade', () => {
  const k = json.kaffe;
  assert.strictEqual(k.rikt, 'fram');
  assert.strictEqual(k.vrid, 'vänster');
  assert.strictEqual(k.V.rikt, 'fram');
  assert.strictEqual(k.V.vrid, 'vänster');
  assert.deepStrictEqual(k.steg.map((s) => [s.typ, s.u, s.w]), [['cirkel', 'fram', 'vänster']]);
  const tl = Tecken.kompilera(k, { figur: STANDARD });
  // Nyckel 2 är första nyckeln efter vilan. Mittpunkten mellan händerna ligger nära mittlinjen.
  const mitt = (tl.H[2].W[0] + tl.V[2].W[0]) / 2;
  assert.ok(Math.abs(mitt) < 0.02, `händernas mitt x=${mitt.toFixed(3)} m`);
});
