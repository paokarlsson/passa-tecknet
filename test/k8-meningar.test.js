// K8: personernas namn bokstaveras i meningar. Ett element { bokstavera: "ALMA" } i tecken byggs
// med motor/bokstavera.js och data/handalfabet.json (docs/meningsformat.md).
const { test } = require('node:test');
const assert = require('node:assert/strict');
require('../motor/engine.js');
require('../motor/utseende.js');
require('../motor/personer.js');
const Mening = require('../motor/mening.js');
const Bokstavera = require('../motor/bokstavera.js');
const alfabet = require('../data/handalfabet.json');
const data = require('../data/meningar.json');

const NAMN = globalThis.TeckenPersoner.NAMN;
const arBokstaverad = (t) => !!t && typeof t === 'object' && 'bokstavera' in t;

test('K8: de sex namnen är Alma, Samir, Ingrid, Kofi, Tage och Nora, och alla kan bokstaveras', () => {
  assert.deepEqual(NAMN, ['Alma', 'Samir', 'Ingrid', 'Kofi', 'Tage', 'Nora']);
  for (const n of NAMN) assert.deepEqual(Bokstavera.bokstaverSomSaknas(n, alfabet), [], n);
});

test('K8: en mening med en bokstaverad del kompileras utan fel, bokstäverna i ordning', () => {
  const m = { id: 'jag-namn-alma', svenska: 'Jag heter Alma.', tecken: ['jag', 'namn', { bokstavera: 'ALMA' }],
    ansikte: [{ lage: 'lyft', fran: 1, till: 2 }] };
  assert.deepEqual(Mening.valideraMening(m), []);
  const tl = Mening.tidslinje(m);
  assert.equal(tl.delar.length, 3, 'en del per element i tecken');
  const del = tl.delar[2];
  assert.deepEqual(del.bokstaver, ['A', 'L', 'M', 'A']);
  assert.equal(del.bokstavDelar.length, 4);
  // Bokstäverna kommer i ordning i tiden, efter tecknet före.
  assert.ok(del.slagStart > tl.delar[1].slagSlut);
  for (let i = 1; i < 4; i++) assert.ok(del.bokstavDelar[i].slagStart > del.bokstavDelar[i - 1].slagSlut);
  assert.equal(del.slagStart, del.bokstavDelar[0].slagStart);
  assert.equal(del.slagSlut, del.bokstavDelar[3].slagSlut);
  assert.ok(del.slagSlut <= tl.total);
  assert.deepEqual(tl.bokstaverade, [{ index: 2, ord: 'ALMA', bokstaver: ['A', 'L', 'M', 'A'] }]);
  // Delen har samma bokstäver som bokstavera.js ger för ordet, och handformerna ur alfabetet.
  const recept = Bokstavera.bokstavsRecept('ALMA', alfabet);
  assert.deepEqual(recept.map((r) => r.ord), del.bokstaver);
  assert.deepEqual(recept.map((r) => r.form), del.bokstaver.map((b) => alfabet.bokstaver[b].form));
  // Spannet över den bokstaverade delen gäller hela ordet.
  assert.equal(tl.spann.ansikte[0].b, del.slagSlut);
});

test('K8: en bokstaverad del först i meningen och med pauser fungerar', () => {
  const m = { id: 'nora', svenska: 'Nora förstår teckenspråk.', tecken: [{ bokstavera: 'Nora' }, 'teckenspråk', 'förstå'],
    paus: [{ fore: 1, tid: 0.3 }] };
  const tl = Mening.tidslinje(m);
  assert.deepEqual(tl.delar[0].bokstaver, ['N', 'O', 'R', 'A']);
  assert.ok(tl.delar[1].start - tl.delar[0].bokstavDelar[3].slagSlut >= 0.3 - 1e-9);
});

test('K8: ogiltiga bokstaverade delar ger fel', () => {
  const fel = (t) => Mening.valideraMening({ id: 'x', svenska: 'x', tecken: ['jag', t] });
  assert.match(fel({ bokstavera: '' }).join('\n'), /tecken\[1\]\.bokstavera: måste vara en icke-tom text/);
  assert.match(fel({ bokstavera: 42 }).join('\n'), /bokstavera: måste vara en icke-tom text/);
  assert.match(fel({ bokstavera: 'AL1' }).join('\n'), /handform saknas för 1/);
  assert.match(fel({ bokstavera: 'ALMA', id: 'jag' }).join('\n'), /tecken\[1\]\.id: okänt fält/);
  assert.throws(() => Mening.tidslinje({ id: 'x', svenska: 'x', tecken: [{ bokstavera: '' }] }), /Ogiltig mening/);
});

test('K8: minst fyra meningar i data/meningar.json har ett av de sex namnen, och alla kompileras', () => {
  const medNamn = data.meningar.filter((m) => m.tecken.some((t) => arBokstaverad(t) &&
    NAMN.some((n) => n.toUpperCase() === t.bokstavera.toUpperCase())));
  assert.ok(medNamn.length >= 4, `fick ${medNamn.length}`);
  for (const m of medNamn) {
    assert.deepEqual(Mening.valideraMening(m), [], m.id);
    const tl = Mening.tidslinje(m);
    assert.equal(tl.delar.length, m.tecken.length, m.id);
    const namn = m.tecken.find(arBokstaverad).bokstavera;
    assert.ok(m.svenska.includes(namn[0] + namn.slice(1).toLowerCase()), `${m.id}: svenska nämner ${namn}`);
  }
  const anvanda = new Set(medNamn.flatMap((m) => m.tecken.filter(arBokstaverad).map((t) => t.bokstavera.toUpperCase())));
  assert.ok(anvanda.size >= 4, `olika namn: ${[...anvanda].join(', ')}`);
});
