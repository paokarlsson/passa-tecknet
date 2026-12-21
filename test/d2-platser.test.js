// D2: platser i rummet och referenter i meningsformatet (motor/mening.js).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('../motor/engine.js');
const Mening = require('../motor/mening.js');

const mening = () => ({
  id: 'kaffet-dar', svenska: 'Kaffet där, det dricker jag inte.',
  tecken: [{ id: 'du', stall: 'kaffet', plats: 'fram-hoger' }, 'kaffe', 'jag', 'dricka',
    { id: 'du', referent: 'kaffet' }, 'inte'],
});

test('en referent som ställs på en plats och senare pekas på är giltig', () => {
  assert.deepEqual(Mening.valideraMening(mening()), []);
});

test('pekning på okänd referent ger fel', () => {
  const m = mening();
  m.tecken[4] = { id: 'du', referent: 'lisa' };
  const fel = Mening.valideraMening(m);
  assert.ok(fel.some((f) => /tecken\[4\]\.referent: okänd referent "lisa"/.test(f)), fel.join('\n'));
  assert.throws(() => Mening.tidslinje(m), /okänd referent/);
});

test('pekning före ställningen räknas som okänd referent', () => {
  const m = mening();
  m.tecken = [{ id: 'du', referent: 'kaffet' }, { id: 'du', stall: 'kaffet', plats: 'vanster' }];
  assert.ok(Mening.valideraMening(m).some((f) => /tecken\[0\]\.referent: okänd referent/.test(f)));
});

test('okänd plats, saknad referent, blandade fält och okända fält ger fel', () => {
  const m = mening();
  m.tecken[0] = { id: 'du', stall: 'kaffet', plats: 'bakom' };
  assert.ok(Mening.valideraMening(m).some((f) => /tecken\[0\]\.plats: okänd plats "bakom"/.test(f)));
  m.tecken[0] = { id: 'du', plats: 'vanster' };
  assert.ok(Mening.valideraMening(m).some((f) => /tecken\[0\]\.stall/.test(f)));
  m.tecken[0] = { id: 'du', stall: 'kaffet', plats: 'vanster', referent: 'kaffet' };
  assert.ok(Mening.valideraMening(m).some((f) => /inte båda/.test(f)));
  m.tecken[0] = { id: 'du', stall: 'kaffet', plats: 'vanster', farg: 'rod' };
  assert.ok(Mening.valideraMening(m).some((f) => /tecken\[0\]\.farg: okänt fält/.test(f)));
  m.tecken[0] = { id: 'finns-inte', stall: 'kaffet', plats: 'vanster' };
  assert.ok(Mening.valideraMening(m).some((f) => /okänt tecken-id "finns-inte"/.test(f)));
});

test('tidslinje ger den senare pekningen samma plats som den första', () => {
  const tl = Mening.tidslinje(mening());
  assert.equal(tl.platser.length, 2);
  const [forsta, senare] = tl.platser;
  assert.equal(forsta.index, 0);
  assert.equal(senare.index, 4);
  assert.equal(senare.referent, 'kaffet');
  assert.equal(forsta.plats, 'fram-hoger');
  assert.equal(senare.plats, forsta.plats);
  assert.deepEqual(senare.riktning, forsta.riktning);
  assert.deepEqual(forsta.riktning, Mening.PLATSER['fram-hoger']);
  assert.deepEqual(tl.delar[4].plats.riktning, tl.delar[0].plats.riktning);
  assert.equal(tl.delar[4].plats.plats, 'fram-hoger');
  assert.equal(tl.delar.length, 6);
});

test('en referent som ställs om får den nya platsen', () => {
  const m = mening();
  m.tecken.push({ id: 'du', stall: 'kaffet', plats: 'vanster' }, { id: 'du', referent: 'kaffet' });
  const tl = Mening.tidslinje(m);
  assert.equal(tl.platser[1].plats, 'fram-hoger');
  assert.equal(tl.platser[3].plats, 'vanster');
  assert.deepEqual(tl.platser[3].riktning, [1, 0, 0]);
});

test('meningar utan platser fungerar som förut', () => {
  const tl = Mening.tidslinje({ id: 'x', svenska: 'Vad heter du?', tecken: ['namn', 'du', 'vad'] });
  assert.deepEqual(tl.platser, []);
});

test('docs/meningsformat.md beskriver platser och referenter', () => {
  const doc = fs.readFileSync(path.join(__dirname, '..', 'docs', 'meningsformat.md'), 'utf8');
  assert.match(doc, /## Platser och referenter/);
  for (const ord of ['stall', 'referent', 'plats', 'riktning', ...Object.keys(Mening.PLATSER)]) {
    assert.ok(doc.includes('`' + ord + '`'), 'saknar ' + ord);
  }
});
