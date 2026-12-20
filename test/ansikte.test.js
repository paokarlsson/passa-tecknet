// C7 (sprint 23, AI-delen): frågeansikten byggda av bryn- och huvudspåren. Ogranskade utkast.
const { test } = require('node:test');
const assert = require('node:assert');
require('../motor/engine.js');
const { valideraRecept } = require('../motor/validera.js');
const { Tecken } = globalThis;

const bas = (extra) => Object.assign({ form: 'flat', rikt: 'upp', vrid: 'fram', start: { lage: 'neutral' }, steg: [{ typ: 'för', hall: 'höger', tid: 0.8 }] }, extra);
const mitt = (tl) => (tl.slagStart + tl.slagSlut) / 2;

test('C7: ANSIKTE exporteras med fraga-jn och fraga-ord', () => {
  assert.deepStrictEqual(Object.keys(Tecken.ANSIKTE).sort(), ['fraga-jn', 'fraga-ord']);
});

test('C7: fraga-jn lyfter brynen och för huvudet fram med en nick framåt', () => {
  const tl = Tecken.kompilera(bas({ ansikte: 'fraga-jn' }));
  const b = Tecken.brynVid(tl.bryn, mitt(tl)), h = Tecken.huvudVid(tl.huvud, mitt(tl));
  assert.ok(b.lyft > 0.5, 'bryn lyft');
  assert.ok(h.fram > 0.01, 'huvud fram');
  assert.ok(h.nick > Tecken.HUVUDLAGE.fram.nick, 'lätt nick framåt');
  assert.deepStrictEqual(Tecken.brynVid(tl.bryn, 0), Tecken.brynVid(Tecken.kompilera(bas({})).bryn, 0));
});

test('C7: fraga-ord sänker och drar ihop brynen och för huvudet fram', () => {
  const tl = Tecken.kompilera(bas({ ansikte: 'fraga-ord' }));
  const b = Tecken.brynVid(tl.bryn, mitt(tl)), h = Tecken.huvudVid(tl.huvud, mitt(tl));
  assert.ok(b.lyft < -0.5, 'bryn sänkta');
  assert.ok(b.ihop > 0.5, 'bryn ihop');
  assert.ok(h.fram > 0.01, 'huvud fram');
});

test('C7: egna bryn och huvud går före ansiktet', () => {
  const tl = Tecken.kompilera(bas({ ansikte: 'fraga-jn', bryn: ['sank'], huvud: ['bak'] }));
  assert.ok(Tecken.brynVid(tl.bryn, mitt(tl)).lyft < -0.5);
  assert.ok(Tecken.huvudVid(tl.huvud, mitt(tl)).fram < 0);
  // Bara egna bryn: huvudet kommer från ansiktet.
  const tl2 = Tecken.kompilera(bas({ ansikte: 'fraga-ord', bryn: ['lyft'] }));
  assert.ok(Tecken.brynVid(tl2.bryn, mitt(tl2)).lyft > 0.5);
  assert.ok(Tecken.huvudVid(tl2.huvud, mitt(tl2)).fram > 0.01);
});

test('C7: forlopp ger båda ansiktena i tur och ordning', () => {
  const tl = Tecken.kompilera(bas({ ansikte: { forlopp: ['fraga-jn', 'fraga-ord'] } }));
  const d = (tl.slagSlut - tl.slagStart) / 2;
  assert.ok(Tecken.brynVid(tl.bryn, tl.slagStart + d * 0.5).lyft > 0.5);
  assert.ok(Tecken.brynVid(tl.bryn, tl.slagStart + d * 1.6).lyft < -0.5);
});

test('C7: recept utan ansikte ger samma tidslinje som förut', () => {
  const r = bas({ bryn: ['ihop'] });
  assert.deepStrictEqual(JSON.stringify(Tecken.kompilera(r)), JSON.stringify(Tecken.kompilera(Object.assign({}, r))));
  assert.strictEqual(r.ansikte, undefined);
});

test('C7: valideringen godkänner förvalen och avvisar okända namn med tydlig text', () => {
  assert.deepStrictEqual(valideraRecept('x', bas({ ansikte: 'fraga-jn' })), []);
  assert.deepStrictEqual(valideraRecept('x', bas({ ansikte: { forlopp: ['fraga-ord'] } })), []);
  const fel = valideraRecept('x', bas({ ansikte: 'undran' }));
  assert.ok(fel.length > 0);
  assert.match(fel.join(' '), /okänt frågeansikte/);
  assert.match(fel.join(' '), /fraga-jn/);
  assert.ok(valideraRecept('x', bas({ ansikte: ['fraga-jn'] })).length > 0);
  assert.ok(valideraRecept('x', bas({ ansikte: { forlopp: [] } })).length > 0);
  assert.throws(() => Tecken.kompilera(bas({ ansikte: 'undran' })), /frågeansikte/);
});
