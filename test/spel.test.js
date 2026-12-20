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

test('hela spelet: tio rätta svar ger 20 poäng och klart, dubbelsvar räknas inte', async () => {
  const r = await recept();
  const spel = S.nyttSpel({ recept: r, slump: S.skapaSlump(1) });
  assert.deepStrictEqual([spel.runda, spel.poang, spel.svit, spel.rundor, spel.fraga, spel.klart], [0, 0, 0, 10, null, false]);
  for (let i = 0; i < 10; i++) {
    const f = S.nastaFraga(spel);
    assert.strictEqual(spel.klart, false);
    const res = S.svara(spel, f.tecken);
    assert.deepStrictEqual(res, { ratt: true, facit: f.tecken, poang: 2 });
    assert.strictEqual(S.svara(spel, f.tecken), null);
  }
  assert.strictEqual(spel.poang, 20);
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
  assert.deepStrictEqual(S.svara(spel, fel), { ratt: false, facit: f.tecken, poang: 0 });
  assert.strictEqual(spel.poang, 2);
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

// G3/G6/G5 sprint 5: sällskapsspel, se igen och likhet utan riktning.
const minirecept = { a: { form: 'flat' }, b: { form: 'o' }, c: { form: 'x' }, d: { form: 'v' } };

test('skapaSpelare: tomma namn tas bort, dubletter får suffix, högst 8', () => {
  assert.deepStrictEqual(S.skapaSpelare(['  Ada ', '', '   ', 'Bo']).map((s) => s.namn), ['Ada', 'Bo']);
  assert.deepStrictEqual(S.skapaSpelare(['Ada', 'Ada', 'Ada']).map((s) => s.namn), ['Ada', 'Ada 2', 'Ada 3']);
  assert.strictEqual(S.skapaSpelare(Array.from({ length: 12 }, (_, i) => 'S' + i)).length, 8);
  assert.deepStrictEqual(S.skapaSpelare([]), [{ namn: 'Spelare 1', poang: 0, svit: 0, ratt: 0 }]);
  assert.deepStrictEqual(S.skapaSpelare(['', ' ']).map((s) => s.namn), ['Spelare 1']);
});

test('turordning: 3 spelare med rundor 2 ger 6 frågor i ordningen 0,1,2,0,1,2', () => {
  const spel = S.nyttSpel({ recept: minirecept, slump: S.skapaSlump(2), rundor: 2, spelare: ['Ada', 'Bo', 'Cy'] });
  assert.strictEqual(spel.totalt, 6);
  const turer = [], namn = [];
  while (!spel.klart) {
    namn.push(S.nastaSpelare(spel));
    const f = S.nastaFraga(spel);
    turer.push(f.spelare);
    assert.strictEqual(S.aktuellSpelare(spel).namn, namn[namn.length - 1]);
    S.svara(spel, f.tecken);
  }
  assert.deepStrictEqual(turer, [0, 1, 2, 0, 1, 2]);
  assert.deepStrictEqual(namn, ['Ada', 'Bo', 'Cy', 'Ada', 'Bo', 'Cy']);
  assert.strictEqual(S.nastaSpelare(spel), null);
  assert.strictEqual(S.nastaFraga(spel), null);
  assert.deepStrictEqual(spel.spelare.map((s) => s.poang), [4, 4, 4]);
  assert.strictEqual(spel.poang, 12);
});

test('poäng och svit läggs på den spelare som svarar', () => {
  const spel = S.nyttSpel({ recept: minirecept, slump: S.skapaSlump(4), rundor: 1, spelare: ['Ada', 'Bo'] });
  S.svara(spel, S.nastaFraga(spel).tecken);
  const f = S.nastaFraga(spel);
  S.svara(spel, f.alternativ.find((id) => id !== f.tecken));
  assert.deepStrictEqual(spel.spelare.map((s) => [s.poang, s.svit, s.ratt]), [[2, 1, 1], [0, 0, 0]]);
  assert.strictEqual(spel.svit, 0);
  assert.strictEqual(spel.klart, true);
});

test('seIgen: bara en gång per fråga, ger 1 poäng vid rätt svar och null efter svar', () => {
  const spel = S.nyttSpel({ recept: minirecept, slump: S.skapaSlump(3), rundor: 3 });
  assert.strictEqual(S.seIgen(spel), null);
  const f = S.nastaFraga(spel);
  assert.strictEqual(f.seIgen, false);
  assert.deepStrictEqual(S.seIgen(spel), { fart: 0.5 });
  assert.strictEqual(f.seIgen, true);
  assert.strictEqual(S.seIgen(spel), null);
  assert.strictEqual(S.svara(spel, f.tecken).poang, 1);
  assert.strictEqual(spel.poang, 1);
  assert.strictEqual(S.seIgen(spel), null);
  const g = S.nastaFraga(spel);
  S.svara(spel, g.tecken);
  assert.strictEqual(S.seIgen(spel), null);
  assert.strictEqual(spel.poang, 3);
});

test('topplista: sorterad på poäng och rätt, lika resultat delar placering', () => {
  const spel = S.nyttSpel({ recept: minirecept, rundor: 1, spelare: ['A', 'B', 'C', 'D'] });
  const v = [[2, 1], [4, 2], [2, 1], [2, 2]];
  spel.spelare.forEach((s, i) => { s.poang = v[i][0]; s.ratt = v[i][1]; });
  const l = S.topplista(spel);
  assert.deepStrictEqual(l.map((s) => [s.namn, s.placering]), [['B', 1], ['D', 2], ['A', 3], ['C', 3]]);
  assert.strictEqual(spel.spelare[0].placering, undefined);
});

test('likhet ger inte +1 för riktning när båda recepten saknar rikt', () => {
  assert.strictEqual(S.likhet({ form: 'flat' }, { form: 'flat' }), 2);
  assert.strictEqual(S.likhet({ form: 'flat', rikt: 'upp' }, { form: 'flat', rikt: 'upp' }), 3);
});

test('index.html har laddningsfel, se igen och passa-vyn', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'app', 'index.html'), 'utf8');
  for (const s of ['laddfel', 'seIgen', 'passa', 'id="start"', 'topplista']) assert.ok(html.includes(s), s);
});

// Testarens tillägg sprint 5.
test('likhet: riktning bara på ena sidan ger inte +1, och är symmetrisk', () => {
  const a = { form: 'flat', rikt: 'upp' }, b = { form: 'flat' };
  assert.strictEqual(S.likhet(a, b), 2);
  assert.strictEqual(S.likhet(b, a), 2);
});

test('seIgen följt av fel svar ger 0 poäng och nollställer svit för rätt spelare', () => {
  const spel = S.nyttSpel({ recept: minirecept, slump: S.skapaSlump(9), rundor: 2, spelare: ['Ada', 'Bo'] });
  S.svara(spel, S.nastaFraga(spel).tecken); // Ada rätt: 2 p
  const f = S.nastaFraga(spel); // Bo
  assert.deepStrictEqual(S.seIgen(spel), { fart: 0.5 });
  const res = S.svara(spel, f.alternativ.find((id) => id !== f.tecken));
  assert.deepStrictEqual([res.ratt, res.poang], [false, 0]);
  const g = S.nastaFraga(spel); // Ada igen, ny fråga: seIgen ska gå att använda igen
  assert.strictEqual(g.spelare, 0);
  assert.strictEqual(spel.svit, 1);
  assert.deepStrictEqual(S.seIgen(spel), { fart: 0.5 });
  assert.strictEqual(S.svara(spel, g.tecken).poang, 1);
  assert.deepStrictEqual(spel.spelare.map((s) => s.poang), [3, 0]);
});

test('nyttSpel utan spelare ger en spelare och totalt = rundor', () => {
  const spel = S.nyttSpel({ recept: minirecept, rundor: 5 });
  assert.strictEqual(spel.spelare.length, 1);
  assert.strictEqual(spel.totalt, 5);
});
