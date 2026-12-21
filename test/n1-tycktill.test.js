// N1: kärnan i formuläret Tyck till (app/tycktill.js), utan UI.
const test = require('node:test');
const assert = require('node:assert/strict');
const T = require('../app/tycktill.js');

const NU = Date.UTC(2026, 11, 21, 9, 0, 0);

function fejkLagring(start) {
  const data = new Map(start ? Object.entries(start) : []);
  return {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => data.set(k, String(v)),
    data,
  };
}

const GILTIGT = { forstaelse: 4, tecknare: 5, svarighet: 'lagom', kommentar: '  Kul spel!  ' };

test('modulen exporterar FRAGOR, validera, spara, las och delningstext', () => {
  for (const n of ['validera', 'spara', 'las', 'delningstext']) assert.equal(typeof T[n], 'function');
  assert.ok(Object.isFrozen(T.FRAGOR));
  assert.deepEqual(T.FRAGOR.map((f) => f.id), ['forstaelse', 'tecknare', 'svarighet', 'kommentar']);
  assert.deepEqual(T.FRAGOR[2].val, ['for-latt', 'lagom', 'for-svar']);
  for (const f of T.FRAGOR) assert.equal(typeof f.text, 'string');
});

test('giltiga svar godkänns och städas', () => {
  const r = T.validera(GILTIGT);
  assert.equal(r.ok, true);
  assert.deepEqual(r.fel, []);
  assert.deepEqual(r.svar, { forstaelse: 4, tecknare: 5, svarighet: 'lagom', kommentar: 'Kul spel!' });
  const utan = T.validera({ forstaelse: '1', tecknare: 3, svarighet: 'for-svar' });
  assert.equal(utan.ok, true);
  assert.equal(utan.svar.forstaelse, 1);
  assert.equal(utan.svar.kommentar, '');
  const lang = T.validera({ ...GILTIGT, kommentar: 'x'.repeat(T.MAX_KOMMENTAR + 50) });
  assert.equal(lang.svar.kommentar.length, T.MAX_KOMMENTAR);
});

test('ogiltiga svar underkänns med fel per fråga', () => {
  for (const dåligt of [null, undefined, 'text', [], 5]) assert.equal(T.validera(dåligt).ok, false);
  const fall = [
    { forstaelse: 0 },
    { forstaelse: 6 },
    { forstaelse: 2.5 },
    { forstaelse: undefined },
    { tecknare: 'fem' },
    { tecknare: null },
    { svarighet: 'svår' },
    { svarighet: undefined },
    { kommentar: 42 },
  ];
  for (const ändring of fall) {
    const r = T.validera({ ...GILTIGT, ...ändring });
    assert.equal(r.ok, false, JSON.stringify(ändring));
    assert.equal(r.svar, null);
    assert.equal(r.fel.length, 1);
    assert.ok(r.fel[0].startsWith(Object.keys(ändring)[0]));
  }
  assert.equal(T.validera({}).fel.length, 3);
});

test('sparade svar går att läsa tillbaka', () => {
  const lagring = fejkLagring();
  assert.deepEqual(T.las(lagring), []);
  const lista = T.spara(lagring, GILTIGT, NU);
  assert.equal(lista.length, 1);
  T.spara(lagring, { forstaelse: 2, tecknare: 3, svarighet: 'for-latt' }, NU);
  const last = T.las(lagring);
  assert.equal(last.length, 2);
  assert.deepEqual(last[0], { forstaelse: 4, tecknare: 5, svarighet: 'lagom', kommentar: 'Kul spel!', tid: '2026-12-21T09:00:00.000Z' });
  assert.equal(last[1].svarighet, 'for-latt');
  assert.ok(lagring.data.has(T.NYCKEL));
});

test('spara kastar vid ogiltigt svar och lämnar lagringen orörd', () => {
  const lagring = fejkLagring();
  assert.throws(() => T.spara(lagring, { ...GILTIGT, forstaelse: 9 }, NU), TypeError);
  assert.equal(lagring.data.size, 0);
});

test('las tål saknad lagring, trasig JSON och skräpposter', () => {
  assert.deepEqual(T.las(null), []);
  assert.deepEqual(T.las(fejkLagring({ [T.NYCKEL]: '{trasig' })), []);
  assert.deepEqual(T.las(fejkLagring({ [T.NYCKEL]: '{"a":1}' })), []);
  const blandat = JSON.stringify([{ forstaelse: 3, tecknare: 3, svarighet: 'lagom', kommentar: '' }, { skräp: true }, null]);
  assert.equal(T.las(fejkLagring({ [T.NYCKEL]: blandat })).length, 1);
  const kastar = { getItem: () => { throw new Error('nej'); } };
  assert.deepEqual(T.las(kastar), []);
});

test('delningstext innehåller sparade svar i läsbar form', () => {
  const lagring = fejkLagring();
  T.spara(lagring, GILTIGT, NU);
  T.spara(lagring, { forstaelse: 1, tecknare: 2, svarighet: 'for-svar' }, NU);
  const text = T.delningstext(T.las(lagring));
  assert.match(text, /Antal svar: 2/);
  assert.match(text, /Hur lätt var tecknen att förstå\? 4\/5/);
  assert.match(text, /tydlig och trevlig\? 5\/5/);
  assert.match(text, /Lagom/);
  assert.match(text, /För svår/);
  assert.match(text, /Kommentar: Kul spel!/);
  assert.match(text, /2026-12-21T09:00:00.000Z/);
  assert.match(T.delningstext([]), /Antal svar: 0/);
  assert.match(T.delningstext(null), /Antal svar: 0/);
});
