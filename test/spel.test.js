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

// G5: felsvaren räknas också på kategori.
const omfang = () => JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'omfang.json'), 'utf8'));

test('G5: likhet med samma kategori ger 1 poäng mer, utan kategori som förut', async () => {
  const r = await recept();
  for (const a of Object.keys(r)) for (const b of Object.keys(r)) {
    const utan = S.likhet(r[a], r[b]);
    assert.strictEqual(S.likhet(r[a], r[b], 'x', 'x'), utan + 1);
    assert.strictEqual(S.likhet(r[a], r[b], 'x', 'y'), utan);
    assert.strictEqual(S.likhet(r[a], r[b], null, null), utan);
    assert.strictEqual(S.likhet(r[a], r[b], 'x', 'x'), S.likhet(r[b], r[a], 'x', 'x'));
  }
});

test('G5: kategoriKarta byggs ur riktiga omfang.json och saknar toString', async () => {
  const k = S.kategoriKarta(omfang());
  assert.strictEqual(k.hej, 'raddning');
  assert.strictEqual(k.tack, 'raddning');
  assert.strictEqual(k.kaffe, 'mat-fika');
  assert.strictEqual(k.toString, undefined);
  assert.ok(!('toString' in k));
  assert.deepStrictEqual({ ...S.kategoriKarta(null) }, {});
  const r = await recept();
  assert.strictEqual(S.likhet(r.hej, r.tack, k.hej, k.tack), S.likhet(r.hej, r.tack) + 1);
});

test('G5: med kategorier blir hej och tack mer lika, och felsvaren sorteras sjunkande efter likhet', async () => {
  const r = await recept();
  const k = S.kategoriKarta(omfang());
  for (let f = 1; f < 10; f++) {
    const l = S.rangordnaFelsvar(r, 'hej', S.skapaSlump(f), k);
    for (let i = 1; i < l.length; i++) assert.ok(l[i - 1].l >= l[i].l, `ordning bruten vid ${i}`);
    assert.strictEqual(l.find((x) => x.id === 'tack').l, S.likhet(r.hej, r.tack) + 1);
    const alt = S.valjAlternativ(r, 'hej', S.skapaSlump(f), 4, k);
    assert.ok(alt.includes('hej') && new Set(alt).size === alt.length);
    const valda = new Set(alt.filter((id) => id !== 'hej'));
    const lMin = Math.min(...l.filter((x) => valda.has(x.id)).map((x) => x.l));
    for (const x of l) if (!valda.has(x.id)) assert.ok(x.l <= lMin, 'ett mer likt felsvar valdes bort');
  }
  // Utan karta blir rangordningen samma som förut.
  const a = S.rangordnaFelsvar(r, 'bil', S.skapaSlump(5));
  const b = S.rangordnaFelsvar(r, 'bil', S.skapaSlump(5), null);
  assert.deepStrictEqual(a, b);
  const spel = S.nyttSpel({ recept: r, slump: S.skapaSlump(1), kategorier: k });
  assert.strictEqual(spel.kategorier, k);
});

// G3: kortlek i läget Förstå.
test('G3: 6 tecken ger 6 olika i de första 6 frågorna och ingen direkt upprepning på 30, med 1 och 3 spelare', () => {
  const sex = {};
  for (const id of ['a', 'b', 'c', 'd', 'e', 'f']) sex[id] = { form: id, start: { lage: id } };
  for (const antal of [1, 3]) for (let fro = 1; fro <= 20; fro++) {
    const spelare = Array.from({ length: antal }, (_, i) => `S${i + 1}`);
    const spel = S.nyttSpel({ recept: sex, slump: S.skapaSlump(fro), rundor: Math.ceil(30 / antal), spelare });
    assert.deepStrictEqual(spel.lek, []);
    const sedda = [];
    for (let i = 0; i < 30; i++) {
      const f = S.nastaFraga(spel);
      assert.ok(f, `fråga ${i} saknas`);
      sedda.push(f.tecken);
      S.svara(spel, f.tecken);
    }
    for (let i = 0; i < 30; i += 6) assert.strictEqual(new Set(sedda.slice(i, i + 6)).size, 6, `lek ${i / 6} är inte hel`);
    for (let i = 1; i < 30; i++) assert.notStrictEqual(sedda[i], sedda[i - 1], `upprepning vid ${i}`);
  }
});

test('G3: ett enda tecken fungerar fortfarande', () => {
  const spel = S.nyttSpel({ recept: { a: { form: 'a' } }, slump: S.skapaSlump(2), rundor: 3 });
  for (let i = 0; i < 3; i++) { const f = S.nastaFraga(spel); assert.strictEqual(f.tecken, 'a'); S.svara(spel, 'a'); }
});

// Testaren (sprint 13): extra kantfall.
test('G5: med riktiga kategorier kommer tack alltid med bland felsvaren för hej', async () => {
  const r = await recept();
  const k = S.kategoriKarta(omfang());
  for (let f = 1; f <= 30; f++) assert.ok(S.valjAlternativ(r, 'hej', S.skapaSlump(f), 4, k).includes('tack'), `frö ${f}`);
});

test('G3: två tecken växlar alltid, även över nya kortlekar', () => {
  const spel = S.nyttSpel({ recept: { a: { form: 'a' }, b: { form: 'b' } }, slump: S.skapaSlump(7), rundor: 40 });
  let forra = null;
  for (let i = 0; i < 40; i++) {
    const f = S.nastaFraga(spel);
    assert.notStrictEqual(f.tecken, forra, `upprepning vid ${i}`);
    forra = f.tecken; S.svara(spel, 'a');
  }
  assert.strictEqual(S.nastaFraga(spel), null);
});
