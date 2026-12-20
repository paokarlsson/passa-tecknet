// H1/G3/G5: spellogiken i app/spel.js.
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

require('../motor/engine.js');
require('../motor/validera.js');
require('../motor/signs.js');
const S = require('../app/spel.js');

const recept = async () => { await globalThis.TeckenLaddning; return globalThis.TeckenRecept; };

test('valjAlternativ ger fyra unika id:n ur recepten, med rätt svar', async () => {
  const r = await recept();
  for (const ratt of Object.keys(r)) {
    const alt = S.valjAlternativ(r, ratt, S.skapaSlump(7));
    assert.strictEqual(alt.length, 4);
    assert.strictEqual(new Set(alt).size, 4);
    assert.ok(alt.includes(ratt));
    for (const id of alt) assert.ok(id in r);
  }
});

test('samma frö ger samma resultat', async () => {
  const r = await recept();
  const a = S.valjAlternativ(r, 'bil', S.skapaSlump(42));
  const b = S.valjAlternativ(r, 'bil', S.skapaSlump(42));
  assert.deepStrictEqual(a, b);
  const x = S.skapaSlump(3), y = S.skapaSlump(3);
  for (let i = 0; i < 20; i++) { const v = x(); assert.strictEqual(v, y()); assert.ok(v >= 0 && v < 1); }
});

test('likhet är symmetrisk och bil liknar kaffe mer än hej', async () => {
  const r = await recept();
  for (const a of Object.keys(r)) for (const b of Object.keys(r)) {
    assert.strictEqual(S.likhet(r[a], r[b]), S.likhet(r[b], r[a]));
  }
  assert.ok(S.likhet(r.bil, r.kaffe) > S.likhet(r.bil, r.hej));
});

test('valjAlternativ tar med det mest lika felsvaret', async () => {
  const r = await recept();
  for (let f = 1; f < 20; f++) assert.ok(S.valjAlternativ(r, 'bil', S.skapaSlump(f)).includes('kaffe'));
});

test('hela spelet: tio rätta svar ger 10 poäng och klart, dubbelsvar räknas inte', async () => {
  const r = await recept();
  const spel = S.nyttSpel({ recept: r, slump: S.skapaSlump(1) });
  assert.deepStrictEqual([spel.runda, spel.poang, spel.svit, spel.rundor, spel.fraga, spel.klart], [0, 0, 0, 10, null, false]);
  for (let i = 0; i < 10; i++) {
    const f = S.nastaFraga(spel);
    assert.strictEqual(spel.klart, false);
    const res = S.svara(spel, f.tecken);
    assert.deepStrictEqual(res, { ratt: true, facit: f.tecken });
    assert.strictEqual(S.svara(spel, f.tecken), null);
  }
  assert.strictEqual(spel.poang, 10);
  assert.strictEqual(spel.svit, 10);
  assert.strictEqual(spel.runda, 10);
  assert.strictEqual(spel.klart, true);
});

test('fel svar nollar sviten utan poäng', async () => {
  const r = await recept();
  const spel = S.nyttSpel({ recept: r, slump: S.skapaSlump(5), rundor: 3 });
  S.svara(spel, S.nastaFraga(spel).tecken);
  const f = S.nastaFraga(spel);
  const fel = f.alternativ.find((id) => id !== f.tecken);
  assert.deepStrictEqual(S.svara(spel, fel), { ratt: false, facit: f.tecken });
  assert.strictEqual(spel.poang, 1);
  assert.strictEqual(spel.svit, 0);
});

test('två frågor i rad har aldrig samma tecken', async () => {
  const r = await recept();
  const spel = S.nyttSpel({ recept: r, slump: S.skapaSlump(9), rundor: 500 });
  let forra = null;
  for (let i = 0; i < 500; i++) {
    const f = S.nastaFraga(spel);
    assert.notStrictEqual(f.tecken, forra);
    forra = f.tecken;
    S.svara(spel, f.tecken);
  }
});

test('app/index.html finns och laddar render3d.js och spel.js', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'app', 'index.html'), 'utf8');
  assert.ok(html.includes('../motor/render3d.js'));
  assert.ok(html.includes('spel.js'));
});

test('spelet blir klart först efter sista svaret och ger sedan inga fler frågor', async () => {
  const r = await recept();
  const spel = S.nyttSpel({ recept: r, slump: S.skapaSlump(11), rundor: 2 });
  S.svara(spel, S.nastaFraga(spel).tecken);
  const f = S.nastaFraga(spel);
  assert.strictEqual(spel.klart, false);
  assert.strictEqual(S.nastaFraga(spel), null);
  S.svara(spel, f.tecken);
  assert.strictEqual(spel.klart, true);
  assert.strictEqual(S.nastaFraga(spel), null);
  assert.strictEqual(spel.runda, 2);
});

test('svara utan fråga ger null', () => {
  const spel = S.nyttSpel({ recept: { a: { form: 'flat' }, b: { form: 'flat' } } });
  assert.strictEqual(S.svara(spel, 'a'), null);
});

test('likhet: kontakt jämförs före läge, riktning och handform räknas', () => {
  const bas = { form: 'flat', rikt: 'upp', start: { kontakt: 'haka' } };
  assert.strictEqual(S.likhet(bas, bas), 4);
  assert.strictEqual(S.likhet(bas, { form: 'flat', rikt: 'upp', start: { lage: 'haka' } }), 3);
  assert.strictEqual(S.likhet({ form: 'o', rikt: 'upp', start: { lage: 'mage' } }, { form: 'x', rikt: 'fram', start: { lage: 'mage' } }), 1);
  assert.strictEqual(S.likhet({ form: 'o', rikt: 'upp' }, { form: 'x', rikt: 'fram' }), 0);
});

test('valjAlternativ med färre recept än fyra ger alla utan dubletter', () => {
  const r = { a: { form: 'flat' }, b: { form: 'o' }, c: { form: 'x' } };
  const alt = S.valjAlternativ(r, 'b', S.skapaSlump(1));
  assert.deepStrictEqual([...alt].sort(), ['a', 'b', 'c']);
});
