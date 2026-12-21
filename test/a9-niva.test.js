// A9: varje mening har en nivå, och inget tecken i meningen ligger på en högre nivå än meningen.
// Ett tecknets nivå är nivån för kategorin det ligger i (data/kategorier/<kategori>.json,
// nivaer i data/omfang.json).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Tecken = require('../motor/engine.js');
const Mening = require('./hjalp/mening.js');
const omfang = require('../data/omfang.json');
const data = require('../data/meningar.json');

const KATEGORIER = path.join(__dirname, '..', 'data', 'kategorier');

// Tecken i kategorin ovrigt har ingen nivå. Meningar som använder dem listas här med skäl.
// Listan är tom: inga befintliga meningar använder tecken ur ovrigt.
// Format: { 'mening-id': ['tecken-id', …] }
const UNDANTAG = {};

/** Nivå per tecken-id ur kategorifilerna. Tecken i ovrigt får nivå 'ovrigt'. */
function teckenNivaer(kategoriNivaer) {
  const niva = {};
  for (const fil of fs.readdirSync(KATEGORIER).filter((f) => f.endsWith('.json'))) {
    const kategori = fil.replace(/\.json$/, '');
    const n = kategori === 'ovrigt' ? 'ovrigt' : kategoriNivaer[kategori];
    for (const id of Object.keys(JSON.parse(fs.readFileSync(path.join(KATEGORIER, fil), 'utf8')))) {
      if (!(id in niva) || (typeof n === 'number' && (typeof niva[id] !== 'number' || n < niva[id]))) niva[id] = n;
    }
  }
  return niva;
}
const kategoriNivaer = {};
for (const n of omfang.nivaer) for (const k of n.kategorier) kategoriNivaer[k] = n.niva;
const NIVA = teckenNivaer(kategoriNivaer);

/** K8: en bokstaverad del ({ bokstavera: "ALMA" }) är inget tecken och räknas inte i nivån. */
const arBokstaverad = (t) => !!t && typeof t === 'object' && 'bokstavera' in t;

/** Returnerar fel för meningarna: tecken utan nivå, tecken över meningens nivå, saknad nivå. */
function kontrolleraNivaer(meningar, tecknens, undantag = {}) {
  const fel = [];
  for (const m of meningar) {
    if (!Number.isInteger(m.niva) || m.niva < 1 || m.niva > 10) {
      fel.push(`${m.id}: saknar giltig niva (heltal 1–10), fick ${m.niva}`);
      continue;
    }
    for (const t of m.tecken) {
      if (arBokstaverad(t)) continue; // K8: bokstaverade namn har ingen nivå och är alltid tillåtna
      const id = t && typeof t === 'object' ? t.id : t;
      if ((undantag[m.id] || []).includes(id)) continue;
      const n = tecknens[id];
      if (n === undefined) fel.push(`${m.id}: tecknet "${id}" finns inte i någon kategori (meningens nivå är ${m.niva})`);
      else if (n === 'ovrigt') fel.push(`${m.id}: tecknet "${id}" ligger i ovrigt och saknar nivå (meningens nivå är ${m.niva})`);
      else if (n > m.niva) fel.push(`${m.id}: tecknet "${id}" har nivå ${n}, högre än meningens nivå ${m.niva}`);
    }
  }
  return fel;
}

test('A9: varje mening har en nivå och mening.js godtar fältet', () => {
  for (const m of data.meningar) {
    assert.ok(Number.isInteger(m.niva) && m.niva >= 1 && m.niva <= 10, `${m.id}: niva ${m.niva}`);
  }
  assert.deepEqual(Mening.valideraAlla(data), []);
});

test('A9: nivåerna i data är konsekventa med tecknens kategorier', () => {
  assert.deepEqual(kontrolleraNivaer(data.meningar, NIVA, UNDANTAG), []);
});

test('A9: nivån är den högsta bland tecknen, så ingen mening är satt för högt', () => {
  const hogsta = (m) => Math.max(...m.tecken.filter((t) => !arBokstaverad(t)).map((t) => NIVA[t && typeof t === 'object' ? t.id : t]));
  for (const m of data.meningar) {
    if (Object.keys(UNDANTAG).includes(m.id)) continue;
    assert.equal(m.niva, hogsta(m), `${m.id}: niva ${m.niva}, tecknens högsta nivå ${hogsta(m)}`);
  }
});

test('A9: undantagslistan innehåller bara meningar och tecken som finns', () => {
  for (const [id, tecken] of Object.entries(UNDANTAG)) {
    const m = data.meningar.find((x) => x.id === id);
    assert.ok(m, `undantag för okänd mening ${id}`);
    for (const t of tecken) assert.equal(NIVA[t], 'ovrigt', `${id}: ${t} ligger inte i ovrigt`);
  }
});

test('A9: larmar för en mening med ett tecken från en högre nivå', () => {
  const m = { id: 'konstruerad', svenska: 'Är hunden rädd?', niva: 3, tecken: ['hund', 'rädd'] };
  const fel = kontrolleraNivaer([m], NIVA);
  assert.equal(fel.length, 1);
  assert.match(fel[0], /konstruerad/);
  assert.match(fel[0], /"hund"/);
  assert.match(fel[0], /nivå 8/);
  assert.match(fel[0], /meningens nivå 3/);
});

test('A9: larmar för ett tecken som inte finns i någon kategori', () => {
  const m = { id: 'okand', svenska: 'x', niva: 10, tecken: ['jag', 'finnsinte'] };
  const fel = kontrolleraNivaer([m], NIVA);
  assert.equal(fel.length, 1);
  assert.match(fel[0], /okand.*"finnsinte".*inte i någon kategori/);
});

test('A9: larmar för ett tecken i ovrigt, men inte när meningen är undantagen', () => {
  const nivaer = Object.assign({}, NIVA, { udda: 'ovrigt' });
  const m = { id: 'udda-mening', svenska: 'x', niva: 10, tecken: ['jag', 'udda'] };
  assert.equal(kontrolleraNivaer([m], nivaer).length, 1);
  assert.deepEqual(kontrolleraNivaer([m], nivaer, { 'udda-mening': ['udda'] }), []);
});

test('A9: larmar för en mening utan nivå', () => {
  const fel = kontrolleraNivaer([{ id: 'utan', svenska: 'x', tecken: ['jag'] }], NIVA);
  assert.equal(fel.length, 1);
  assert.match(fel[0], /utan.*niva/);
});

test('K8: ett bokstaverat namn räknas som tillåtet, inte som ett tecken som saknas', () => {
  const m = { id: 'namn', svenska: 'Jag heter Alma.', niva: 2, tecken: ['jag', 'namn', { bokstavera: 'ALMA' }] };
  assert.deepEqual(kontrolleraNivaer([m], NIVA), []);
  const namnmeningar = data.meningar.filter((x) => x.tecken.some(arBokstaverad));
  assert.ok(namnmeningar.length >= 4, `fick ${namnmeningar.length} meningar med namn`);
  assert.deepEqual(kontrolleraNivaer(namnmeningar, NIVA), []);
});

test('A9: data/meningar.json har minst 32 meningar', () => {
  assert.ok(data.meningar.length >= 32, `fick ${data.meningar.length}`);
});
