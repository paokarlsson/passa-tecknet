// D4: minst tio frågemeningar med rätt frågeansikte (data/meningar.json).
const { test } = require('node:test');
const assert = require('node:assert/strict');
require('../motor/engine.js');
const Mening = require('../motor/mening.js');
const recept = require('../data/tecken.json');
const data = require('../data/meningar.json');

const FRAGEORD = ['vad', 'var', 'vem'];
const fragor = data.meningar.filter((m) => /\?\s*$/.test(m.svenska));
const arFrageord = (m) => m.tecken.some((id) => FRAGEORD.includes(id));

test('D4: minst tio frågor och alla klarar valideraMening', () => {
  assert.ok(fragor.length >= 10, `bara ${fragor.length} frågor`);
  for (const m of fragor) assert.deepEqual(Mening.valideraMening(m, { recept }), [], m.id);
  assert.deepEqual(Mening.valideraAlla(data, { recept }), []);
});

test('D4: alla tecken i frågorna finns i tecken.json', () => {
  for (const m of fragor) {
    for (const id of m.tecken) assert.ok(Object.prototype.hasOwnProperty.call(recept, id), `${m.id}: ${id}`);
  }
});

test('D4: varje fråga har ett frågeansikte över hela frågan', () => {
  let frageord = 0, janej = 0;
  for (const m of fragor) {
    const vantat = arFrageord(m) ? 'sank+ihop' : 'lyft';
    if (arFrageord(m)) frageord++; else janej++;
    const sista = m.tecken.length - 1;
    const tacker = (m.ansikte || []).some((s) => s.lage === vantat && s.fran === 0 && s.till === sista);
    assert.ok(tacker, `${m.id}: saknar ${vantat} över 0–${sista}`);
    assert.ok(Array.isArray(m.huvud) && m.huvud.length, `${m.id}: saknar huvud`);
    assert.ok(Array.isArray(m.blick) && m.blick.length, `${m.id}: saknar blick`);
    if (arFrageord(m)) {
      const i = m.tecken.findIndex((id) => FRAGEORD.includes(id));
      assert.ok(m.huvud.some((s) => s.lage === 'fram' && s.fran <= i && i <= s.till), `${m.id}: huvud fram på frågeordet`);
    } else {
      assert.ok(m.huvud.some((s) => s.lage === 'fram-nick'), `${m.id}: huvud fram-nick`);
    }
  }
  assert.ok(frageord >= 3 && janej >= 3, `frågeord ${frageord}, ja/nej ${janej}`);
});

test('D4: varje fråga ger en tidslinje', () => {
  for (const m of fragor) {
    const tl = Mening.tidslinje(m, { recept });
    assert.equal(tl.mening, m.id);
  }
});
