// H1/G3/G5: spellogiken i app/spel.js.
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const Tecken = require('../motor/engine.js');
const TeckenRecept = require('./hjalp/data.js').recept;
const S = require('../app/spel.js');

const recept = async () => { await globalThis.TeckenLaddning; return TeckenRecept; };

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
  // Regelbaserat: mängden mest lika räknas fram ur receptet, så att nya tecken inte fäller testet.
  const andra = Object.keys(r).filter((x) => x !== 'bil');
  const maxLikhet = Math.max(...andra.map((x) => S.likhet(r.bil, r[x])));
  const mestLika = andra.filter((x) => S.likhet(r.bil, r[x]) === maxLikhet);
  assert.ok(mestLika.length > 0);
  for (let f = 1; f < 20; f++) {
    const alt = S.valjAlternativ(r, 'bil', S.skapaSlump(f));
    assert.ok(alt.some((x) => mestLika.includes(x)), `frö ${f}: ${alt} saknar något av ${mestLika}`);
  }
});

test('utan bomb: tio frågor ger tio rätt och klart, dubbelsvar räknas inte', async () => {
  const r = await recept();
  const spel = S.nyttSpel({ recept: r, slump: S.skapaSlump(1), bomb: false });
  assert.deepStrictEqual([spel.runda, spel.svit, spel.rundor, spel.fraga, spel.klart], [0, 0, 10, null, false]);
  for (let i = 0; i < 10; i++) {
    const f = S.nastaFraga(spel);
    assert.strictEqual(spel.klart, false);
    assert.deepStrictEqual(S.svara(spel, f.tecken), { ratt: true, facit: f.tecken });
    assert.strictEqual(S.svara(spel, f.tecken), null);
  }
  assert.strictEqual(spel.spelare[0].ratt, 10);
  assert.strictEqual(spel.svit, 10);
  assert.strictEqual(spel.runda, 10);
  assert.strictEqual(spel.klart, true);
});

test('fel svar nollar sviten och räknas inte som rätt', async () => {
  const r = await recept();
  const spel = S.nyttSpel({ recept: r, slump: S.skapaSlump(5), rundor: 3 });
  S.svara(spel, S.nastaFraga(spel).tecken);
  const f = S.nastaFraga(spel);
  const fel = f.alternativ.find((id) => id !== f.tecken);
  assert.deepStrictEqual(S.svara(spel, fel), { ratt: false, facit: f.tecken });
  assert.strictEqual(spel.spelare[0].ratt, 1);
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

test('spelet blir klart först efter sista svaret och ger sedan inga fler frågor', async () => {
  const r = await recept();
  const spel = S.nyttSpel({ recept: r, slump: S.skapaSlump(11), rundor: 2, bomb: false });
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
  assert.deepStrictEqual(S.skapaSpelare([]), [{ namn: 'Spelare 1', svit: 0, ratt: 0 }]);
  assert.deepStrictEqual(S.skapaSpelare(['', ' ']).map((s) => s.namn), ['Spelare 1']);
});

test('turordning utan bomb: alla får en tur per varv i slumpad ordning, och ingen två i rad', () => {
  const ordningar = new Set();
  for (let fro = 1; fro <= 30; fro++) {
    const spel = S.nyttSpel({ recept: minirecept, slump: S.skapaSlump(fro), rundor: 2, spelare: ['Ada', 'Bo', 'Cy'], bomb: false });
    assert.strictEqual(spel.totalt, 6);
    const turer = [];
    while (!spel.klart) {
      const namn = S.nastaSpelare(spel);
      const f = S.nastaFraga(spel);
      turer.push(f.spelare);
      assert.strictEqual(S.aktuellSpelare(spel).namn, namn);
      S.svara(spel, f.tecken);
    }
    assert.deepStrictEqual([turer.slice(0, 3).sort(), turer.slice(3).sort()], [[0, 1, 2], [0, 1, 2]]);
    for (let i = 1; i < 6; i++) assert.notStrictEqual(turer[i], turer[i - 1]);
    ordningar.add(turer.slice(0, 3).join(''));
    assert.strictEqual(S.nastaSpelare(spel), null);
    assert.strictEqual(S.nastaFraga(spel), null);
    assert.deepStrictEqual(spel.spelare.map((s) => s.ratt), [2, 2, 2]);
  }
  assert.ok(ordningar.size >= 4, `bara ${ordningar.size} ordningar`);
});

test('rätt och svit läggs på den spelare som svarar', () => {
  const spel = S.nyttSpel({ recept: minirecept, slump: S.skapaSlump(4), rundor: 1, spelare: ['Ada', 'Bo'], bomb: false });
  const forst = S.nastaFraga(spel);
  S.svara(spel, forst.tecken);
  const f = S.nastaFraga(spel);
  S.svara(spel, f.alternativ.find((id) => id !== f.tecken));
  const { svit, ratt } = spel.spelare[forst.spelare], andra = spel.spelare[f.spelare];
  assert.deepStrictEqual([svit, ratt, andra.svit, andra.ratt], [1, 1, 0, 0]);
  assert.strictEqual(spel.svit, 0);
  assert.strictEqual(spel.klart, true);
});

test('seIgen: bara en gång per fråga, gratis (S7) och null efter svar', () => {
  const spel = S.nyttSpel({ recept: minirecept, slump: S.skapaSlump(3), rundor: 3 });
  assert.strictEqual(S.seIgen(spel), null);
  const f = S.nastaFraga(spel);
  assert.strictEqual(f.seIgen, false);
  assert.deepStrictEqual(S.seIgen(spel), { fart: 0.5 });
  assert.strictEqual(f.seIgen, true);
  assert.strictEqual(S.seIgen(spel), null);
  assert.strictEqual(S.svara(spel, f.tecken).ratt, true);
  assert.strictEqual(spel.spelare[0].ratt, 1);
  assert.strictEqual(S.seIgen(spel), null);
  const g = S.nastaFraga(spel);
  S.svara(spel, g.tecken);
  assert.strictEqual(S.seIgen(spel), null);
});

test('topplista utan bomb: sorterad på antal rätt, lika resultat delar placering', () => {
  const spel = S.nyttSpel({ recept: minirecept, rundor: 1, spelare: ['A', 'B', 'C', 'D'], bomb: false });
  [1, 3, 1, 2].forEach((ratt, i) => { spel.spelare[i].ratt = ratt; });
  const l = S.topplista(spel);
  assert.deepStrictEqual(l.map((s) => [s.namn, s.placering]), [['B', 1], ['D', 2], ['A', 3], ['C', 3]]);
  assert.strictEqual(spel.spelare[0].placering, undefined);
});

test('R3: topplisteRader märker plats 1 med text och visar delad placering', () => {
  const spel = S.nyttSpel({ recept: minirecept, rundor: 1, spelare: ['A', 'B', 'C', 'D'], bomb: false });
  [2, 2, 1, 1].forEach((ratt, i) => { spel.spelare[i].ratt = ratt; });
  const r = S.topplisteRader(S.topplista(spel));
  assert.deepStrictEqual(r.map((x) => [x.namn, x.placering, x.forst, x.delad]),
    [['A', 1, true, true], ['B', 1, true, true], ['C', 3, false, true], ['D', 3, false, true]]);
  assert.match(r[0].markering, /Vinnare \(delad\)/);
  assert.strictEqual(r[2].markering, 'Delad placering');
  assert.strictEqual(r[0].platsText, 'Plats 1 (delad)');
  const ensam = S.nyttSpel({ recept: minirecept, rundor: 1, spelare: ['A', 'B'], bomb: false });
  ensam.spelare[0].ratt = 1;
  const e = S.topplisteRader(S.topplista(ensam));
  assert.strictEqual(e[0].markering, 'Vinnare');
  assert.strictEqual(e[1].forst, false);
  assert.strictEqual(e[1].markering, '');
});

test('likhet ger inte +1 för riktning när båda recepten saknar rikt', () => {
  assert.strictEqual(S.likhet({ form: 'flat' }, { form: 'flat' }), 2);
  assert.strictEqual(S.likhet({ form: 'flat', rikt: 'upp' }, { form: 'flat', rikt: 'upp' }), 3);
});

// Testarens tillägg sprint 5.
test('likhet: riktning bara på ena sidan ger inte +1, och är symmetrisk', () => {
  const a = { form: 'flat', rikt: 'upp' }, b = { form: 'flat' };
  assert.strictEqual(S.likhet(a, b), 2);
  assert.strictEqual(S.likhet(b, a), 2);
});

test('seIgen följt av fel svar nollställer svit för rätt spelare, och går att använda igen på nästa fråga', () => {
  const spel = S.nyttSpel({ recept: minirecept, slump: S.skapaSlump(9), rundor: 2, spelare: ['Ada', 'Bo'], bomb: false });
  const forst = S.nastaFraga(spel).spelare;
  S.svara(spel, spel.fraga.tecken);
  const f = S.nastaFraga(spel);
  assert.strictEqual(f.spelare, 1 - forst);
  assert.deepStrictEqual(S.seIgen(spel), { fart: 0.5 });
  assert.strictEqual(S.svara(spel, f.alternativ.find((id) => id !== f.tecken)).ratt, false);
  const g = S.nastaFraga(spel);
  assert.strictEqual(g.spelare, forst);
  assert.strictEqual(spel.svit, 1);
  assert.deepStrictEqual(S.seIgen(spel), { fart: 0.5 });
  assert.strictEqual(S.svara(spel, g.tecken).ratt, true);
  assert.deepStrictEqual([spel.spelare[forst].ratt, spel.spelare[1 - forst].ratt], [2, 0]);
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
// E16 (sprint 53): regeln i stället för ett fast antal tecken. Med riktiga kategorier är felsvaren för
// hej alltid de mest lika tecknen: inget tecken utanför felsvaren är mer likt hej än något felsvar.
test('G5: med riktiga kategorier är felsvaren för hej alltid de mest lika tecknen', async () => {
  const r = await recept();
  const k = S.kategoriKarta(omfang());
  const p = (id) => S.likhet(r.hej, r[id], k.hej, k[id]);
  for (let f = 1; f <= 30; f++) {
    const fel = S.valjAlternativ(r, 'hej', S.skapaSlump(f), 4, k).filter((id) => id !== 'hej');
    assert.strictEqual(fel.length, Math.min(3, Object.keys(r).length - 1), `frö ${f}`);
    const minFel = Math.min(...fel.map(p));
    const ovriga = Object.keys(r).filter((id) => id !== 'hej' && !fel.includes(id));
    for (const id of ovriga) assert.ok(p(id) <= minFel, `frö ${f}: ${id} är mer likt hej än felsvaren`);
  }
});

test('G3: två tecken växlar alltid, även över nya kortlekar', () => {
  const spel = S.nyttSpel({ recept: { a: { form: 'a' }, b: { form: 'b' } }, slump: S.skapaSlump(7), rundor: 40, bomb: false });
  let forra = null;
  for (let i = 0; i < 40; i++) {
    const f = S.nastaFraga(spel);
    assert.notStrictEqual(f.tecken, forra, `upprepning vid ${i}`);
    forra = f.tecken; S.svara(spel, 'a');
  }
  assert.strictEqual(S.nastaFraga(spel), null);
});

// J1: nivåer ur data/omfang.json.
const omfangJ1 = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'omfang.json'), 'utf8'));
const teckenIdn = Object.keys(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'tecken.json'), 'utf8')));

test('J1: hej och tack ligger på nivå 1', () => {
  const lagsta = Math.min(...omfangJ1.nivaer.map((n) => n.niva));
  for (const id of ['hej', 'tack']) {
    const n = S.nivaForTecken(omfangJ1, id);
    assert.ok(n, id);
    assert.strictEqual(n.niva, 1);
    assert.strictEqual(n.niva, lagsta);
    assert.strictEqual(typeof n.kategori, 'string');
  }
  assert.match(S.nivaText(omfangJ1, 'hej'), /^Nivå 1 · /);
});

test('J1: varje tecken i data/tecken.json får en nivå eller null utan krasch', () => {
  const nivaer = new Set(omfangJ1.nivaer.map((n) => n.niva));
  for (const id of teckenIdn) {
    const n = S.nivaForTecken(omfangJ1, id);
    if (n === null) assert.strictEqual(S.nivaText(omfangJ1, id), 'Nivå saknas');
    else assert.ok(nivaer.has(n.niva), id);
  }
  assert.strictEqual(S.nivaForTecken(omfangJ1, 'finns-inte'), null);
  assert.strictEqual(S.nivaForTecken(omfangJ1, 'toString'), null);
  assert.strictEqual(S.nivaForTecken(null, 'hej'), null);
  assert.strictEqual(S.nivaForTecken({}, 'hej'), null);
  assert.strictEqual(S.nivaText(null, 'hej'), 'Nivå saknas');
});

test('J1: sorteringen på nivå är stabil och lägger tecken utan nivå sist', () => {
  const o = {
    kategorier: [{ id: 'a', namn: 'A', tecken: ['x', 'y'] }, { id: 'b', namn: 'B', tecken: ['z'] }],
    nivaer: [{ niva: 2, kategorier: ['b'] }, { niva: 1, kategorier: ['a'] }],
  };
  assert.deepStrictEqual(S.sorteraPaNiva(o, ['q', 'z', 'y', 'x']), ['y', 'x', 'z', 'q']);
  assert.deepStrictEqual(S.sorteraPaNiva(o, ['x', 'q', 'z', 'y']), ['x', 'y', 'z', 'q']);
  const lek = S.sorteraPaNiva(omfangJ1, teckenIdn);
  const nv = lek.map((id) => { const n = S.nivaForTecken(omfangJ1, id); return n ? n.niva : Infinity; });
  for (let i = 1; i < nv.length; i++) assert.ok(nv[i - 1] <= nv[i]);
});

test('J1: teckenTillNiva respekterar gränsen', () => {
  const alla = S.teckenTillNiva(omfangJ1, teckenIdn, Infinity);
  for (const id of alla) assert.ok(S.nivaForTecken(omfangJ1, id));
  const n1 = S.teckenTillNiva(omfangJ1, teckenIdn, 1);
  assert.ok(n1.includes('hej') && n1.includes('tack'));
  for (const id of n1) assert.ok(S.nivaForTecken(omfangJ1, id).niva <= 1);
  assert.deepStrictEqual(S.teckenTillNiva(omfangJ1, teckenIdn, 0), []);
  for (const max of omfangJ1.nivaer.map((n) => n.niva)) {
    for (const id of S.teckenTillNiva(omfangJ1, teckenIdn, max)) assert.ok(S.nivaForTecken(omfangJ1, id).niva <= max);
  }
});

test('J1: varje kategori i nivaer finns i kategorier', () => {
  const ids = new Set(omfangJ1.kategorier.map((k) => k.id));
  assert.ok(omfangJ1.nivaer.length > 0);
  for (const n of omfangJ1.nivaer) for (const k of n.kategorier) assert.ok(ids.has(k), `nivå ${n.niva}: ${k}`);
});

test('J1: Förstå delar ut lägsta nivåerna först och visar alla innan upprepning', async () => {
  const r = await recept();
  const idn = Object.keys(r);
  const niva = (id) => { const n = S.nivaForTecken(omfangJ1, id); return n ? n.niva : Infinity; };
  for (const fro of [1, 2, 3, 99]) {
    const spel = S.nyttSpel({ recept: r, slump: S.skapaSlump(fro), rundor: idn.length * 3, spelare: ['A'], omfang: omfangJ1 });
    const sedda = [];
    for (let i = 0; i < idn.length * 3; i++) { const f = S.nastaFraga(spel); sedda.push(f.tecken); S.svara(spel, f.tecken); }
    for (let v = 0; v < 3; v++) {
      const varv = sedda.slice(v * idn.length, (v + 1) * idn.length);
      assert.strictEqual(new Set(varv).size, idn.length);
    }
    const forsta = sedda.slice(0, idn.length).map(niva);
    for (let i = 1; i < forsta.length; i++) assert.ok(forsta[i - 1] <= forsta[i], `frö ${fro}`);
    for (let i = 1; i < sedda.length; i++) assert.notStrictEqual(sedda[i], sedda[i - 1]);
  }
});

test('J1: inget tecken märks som granskat av nivåerna', () => {
  assert.notStrictEqual(omfangJ1.status, 'granskad');
  const n = S.nivaForTecken(omfangJ1, 'hej');
  assert.ok(!('granskad' in n));
});

test('J1 (testare): tecken på samma nivå blandas, nivåordningen ligger fast', async () => {
  const r = await recept();
  const ordningar = new Set();
  // E16 (sprint 53): regeln i stället för ett fast antal. De första frågorna är exakt nivå 1:s
  // tecken (i någon ordning), och ordningen varierar mellan fröna.
  const niva1 = Object.keys(r).filter((id) => (S.nivaForTecken(omfangJ1, id) || {}).niva === 1).sort();
  assert.ok(niva1.length >= 2 && niva1.includes('hej') && niva1.includes('tack'));
  for (let fro = 1; fro <= 30; fro++) {
    const spel = S.nyttSpel({ recept: r, slump: S.skapaSlump(fro), rundor: niva1.length, spelare: ['A'], omfang: omfangJ1 });
    const sedda = [];
    for (let i = 0; i < niva1.length; i++) { const t = S.nastaFraga(spel).tecken; sedda.push(t); S.svara(spel, t); }
    assert.deepStrictEqual(sedda.slice().sort(), niva1, `frö ${fro}`);
    ordningar.add(sedda.join(','));
  }
  assert.ok(ordningar.size > 1, 'nivå 1:s tecken ska komma i olika ordningar');
});

test('J1 (testare): nyttSpel utan omfang fungerar som förut', async () => {
  const r = await recept();
  const spel = S.nyttSpel({ recept: r, slump: S.skapaSlump(5), rundor: 3, spelare: ['A'] });
  assert.strictEqual(spel.omfang, null);
  const f = S.nastaFraga(spel);
  assert.ok(Object.prototype.hasOwnProperty.call(r, f.tecken));
});

// J2: nivåväljare och svårighet.
const omfangJ2 = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'omfang.json'), 'utf8'));
const nivaerJ2 = omfangJ2.nivaer.map((n) => n.niva).sort((a, b) => a - b);

test('J2: SVARIGHET har en rad per nivå i omfang.json, sorterad, med fart, vinkel, tecknare och likhet', () => {
  assert.deepStrictEqual(S.SVARIGHET.map((r) => r.niva), nivaerJ2);
  for (const niva of nivaerJ2) {
    const s = S.svarighetForNiva(niva, omfangJ2);
    assert.ok(Object.isFrozen(s));
    assert.ok(Number.isFinite(s.fart) && s.fart > 0, `fart ${niva}`);
    assert.ok(Number.isFinite(s.vinkel), `vinkel ${niva}`);
    assert.ok(['fast', 'blandad'].includes(s.tecknare), `tecknare ${niva}`);
    assert.ok(s.likhet >= 0 && s.likhet <= 1, `likhet ${niva}`);
    assert.deepStrictEqual(s, S.svarighetForNiva(niva));
  }
});

test('J2: fart, vinkel och likhet går mot svårare när nivån stiger; tecknaren är blandad på alla nivåer (K3)', () => {
  const rader = nivaerJ2.map((n) => S.svarighetForNiva(n, omfangJ2));
  for (let i = 1; i < rader.length; i++) {
    assert.ok(rader[i].fart >= rader[i - 1].fart, 'fart');
    assert.ok(rader[i].vinkel >= rader[i - 1].vinkel, 'vinkel');
    assert.ok(rader[i].likhet >= rader[i - 1].likhet, 'likhet');
  }
  const forsta = rader[0], sista = rader[rader.length - 1];
  assert.ok(sista.fart > forsta.fart && sista.likhet > forsta.likhet && sista.vinkel > forsta.vinkel);
  for (const r of rader) assert.strictEqual(r.tecknare, 'blandad', `tecknare nivå ${r.niva}`);
  assert.strictEqual(forsta.likhet, 0);
  assert.strictEqual(sista.likhet, 1);
});

test('J2: svarighetForNiva faller tillbaka på närmaste nivå, och ogiltig nivå ger lägsta', () => {
  const lag = nivaerJ2[0], hog = nivaerJ2[nivaerJ2.length - 1];
  assert.strictEqual(S.svarighetForNiva(hog + 50, omfangJ2).niva, hog);
  assert.strictEqual(S.svarighetForNiva(lag - 3, omfangJ2).niva, lag);
  assert.strictEqual(S.svarighetForNiva(2.2, omfangJ2).niva, 2);
  for (const fel of [null, undefined, 'abc', NaN, {}]) assert.strictEqual(S.svarighetForNiva(fel, omfangJ2).niva, lag);
  const gles = { nivaer: [{ niva: 1, kategorier: [] }, { niva: 5, kategorier: [] }] };
  assert.strictEqual(S.svarighetForNiva(4, gles).niva, 5);
  assert.strictEqual(S.svarighetForNiva(2, gles).niva, 1);
  assert.strictEqual(S.svarighetForNiva(5, gles).tecknare, 'blandad');
});

test('J2: valjAlternativ med likhet=1 är som förut, och högre likhet ger mer lika felsvar med samma frö', async () => {
  const r = await recept();
  const kat = S.kategoriKarta(omfangJ2);
  let lagSumma = 0, hogSumma = 0;
  for (const ratt of Object.keys(r)) {
    for (let f = 1; f < 15; f++) {
      assert.deepStrictEqual(S.valjAlternativ(r, ratt, S.skapaSlump(f), 4, kat, 1), S.valjAlternativ(r, ratt, S.skapaSlump(f), 4, kat));
      const summa = (alt) => alt.filter((id) => id !== ratt)
        .reduce((s, id) => s + S.likhet(r[ratt], r[id], kat[ratt] || null, kat[id] || null), 0);
      const lag = S.valjAlternativ(r, ratt, S.skapaSlump(f), 4, kat, 0);
      const hog = S.valjAlternativ(r, ratt, S.skapaSlump(f), 4, kat, 1);
      assert.strictEqual(lag.length, 4);
      assert.strictEqual(new Set(lag).size, 4);
      assert.ok(lag.includes(ratt));
      assert.ok(summa(hog) >= summa(lag), `${ratt} frö ${f}`);
      lagSumma += summa(lag); hogSumma += summa(hog);
    }
  }
  assert.ok(hogSumma > lagSumma, 'hög nivå ska ge mer lika felsvar totalt');
  // Det mest lika felsvaret till bil (kaffe) kommer inte med när likhet är 0.
  assert.ok(!S.valjAlternativ(r, 'bil', S.skapaSlump(3), 4, null, 0).includes('kaffe'));
});

test('J2: nyttSpel med niva filtrerar leken och varje fråga bär sin svårighet', async () => {
  const r = await recept();
  const niva = 6;
  const tillatna = S.teckenTillNiva(omfangJ2, Object.keys(r), niva);
  assert.ok(tillatna.length >= 4 && tillatna.length < Object.keys(r).length, 'testet förutsätter ett filter som tar bort något');
  const spel = S.nyttSpel({ recept: r, slump: S.skapaSlump(4), rundor: 30, omfang: omfangJ2, kategorier: S.kategoriKarta(omfangJ2), niva });
  assert.strictEqual(spel.niva, niva);
  const sv = S.svarighetForNiva(niva, omfangJ2);
  for (let i = 0; i < 30; i++) {
    const f = S.nastaFraga(spel);
    assert.ok(tillatna.includes(f.tecken), f.tecken);
    assert.deepStrictEqual(f.svarighet, sv);
    assert.strictEqual(f.alternativ.length, 4);
    S.svara(spel, f.tecken);
  }
});

test('J2: leken faller tillbaka på alla tecken om färre än 4 matchar nivån', async () => {
  const r = await recept();
  // E16 (sprint 53): regeln i stället för ett fast antal tecken. En kopia av omfånget där lägsta
  // nivåns kategorier har högst ett tecken var, så att färre än 4 tecken matchar nivån.
  const lag = nivaerJ2[0];
  const lagKat = new Set(omfangJ2.nivaer.find((n) => n.niva === lag).kategorier);
  const omfangLag = { ...omfangJ2, kategorier: omfangJ2.kategorier.map((k) => (lagKat.has(k.id) ? { ...k, tecken: k.tecken.slice(0, 1) } : k)) };
  assert.ok(S.teckenTillNiva(omfangLag, Object.keys(r), lag).length < 4);
  const spel = S.nyttSpel({ recept: r, slump: S.skapaSlump(8), rundor: Object.keys(r).length, omfang: omfangLag, niva: lag });
  const sedda = new Set();
  for (let i = 0; i < Object.keys(r).length; i++) { const f = S.nastaFraga(spel); sedda.add(f.tecken); S.svara(spel, f.tecken); }
  assert.deepStrictEqual([...sedda].sort(), Object.keys(r).sort());
  // Utan niva är frågans svårighet null och leken som förut.
  const utan = S.nyttSpel({ recept: r, slump: S.skapaSlump(8) });
  assert.strictEqual(S.nastaFraga(utan).svarighet, null);
});

test('J2 (testare): med samma slumpfrö ger hög nivå i nyttSpel mer lika felsvar än låg nivå', async () => {
  const r = await recept();
  const kat = S.kategoriKarta(omfangJ2);
  const lagN = nivaerJ2[0], hogN = nivaerJ2[nivaerJ2.length - 1];
  let lagSumma = 0, hogSumma = 0;
  for (let fro = 1; fro <= 10; fro++) {
    // Utan omfang filtreras inte leken, så båda spelen får samma tecken i samma ordning.
    const lag = S.nyttSpel({ recept: r, slump: S.skapaSlump(fro), rundor: 6, kategorier: kat, niva: lagN });
    const hog = S.nyttSpel({ recept: r, slump: S.skapaSlump(fro), rundor: 6, kategorier: kat, niva: hogN });
    for (let i = 0; i < 6; i++) {
      const a = S.nastaFraga(lag), b = S.nastaFraga(hog);
      assert.strictEqual(a.tecken, b.tecken);
      assert.strictEqual(a.svarighet.likhet, 0);
      assert.strictEqual(b.svarighet.likhet, 1);
      const summa = (f) => f.alternativ.filter((id) => id !== f.tecken)
        .reduce((s, id) => s + S.likhet(r[f.tecken], r[id], kat[f.tecken] || null, kat[id] || null), 0);
      assert.ok(summa(b) >= summa(a), `frö ${fro} fråga ${i}`);
      lagSumma += summa(a); hogSumma += summa(b);
      S.svara(lag, a.tecken); S.svara(hog, b.tecken);
    }
  }
  assert.ok(hogSumma > lagSumma);
});

test('J2 (testare): ogiltig niva i nyttSpel ger spel utan nivå, och svarighetForNiva ger samma värden som SVARIGHET', () => {
  for (const fel of [null, undefined, '', 'x']) {
    const spel = S.nyttSpel({ recept: { a: {}, b: {} }, niva: fel });
    assert.strictEqual(spel.niva, null);
    assert.strictEqual(spel.svarighet, null);
  }
  for (const rad of S.SVARIGHET) {
    const s = S.svarighetForNiva(rad.niva);
    for (const k of ['fart', 'vinkel', 'tecknare', 'likhet']) assert.strictEqual(s[k], rad[k]);
  }
  assert.ok(Object.isFrozen(S.SVARIGHET));
});

// R2: förklaringen under nivåvalet.
test('R2: nivaHint förklarar nivån och har en reservtext', () => {
  const omfang = require('../data/omfang.json');
  const h1 = S.nivaHint(1, omfang);
  assert.match(h1, /^Nivå 1: /);
  assert.match(h1, /fart/);
  assert.match(S.nivaHint(10, omfang), /ny tecknare för varje tecken/);
  assert.match(h1, /ny tecknare för varje tecken/);
  assert.strictEqual(typeof S.nivaHint('x', null), 'string');
  assert.ok(S.nivaHint(null, null).length > 5);
});

// G1: bomben. Fixerade frön och simulerad tid (nu i ms).
test('G1, S1: första stubinen är 2–4 minuter oavsett nivå och är deterministisk med frö', () => {
  assert.deepStrictEqual({ ...S.STUBIN }, { min: 120000, max: 240000, minst: 30000 });
  for (const niva of [1, S.SVARIGHET[S.SVARIGHET.length - 1].niva]) {
    for (let fro = 1; fro < 30; fro++) {
      const a = S.nyttSpel({ recept: minirecept, slump: S.skapaSlump(fro), niva });
      const b = S.nyttSpel({ recept: minirecept, slump: S.skapaSlump(fro), niva });
      S.startaBomb(a, 0); S.startaBomb(b, 0);
      assert.ok(a.bomb.stubin >= S.STUBIN.min && a.bomb.stubin <= S.STUBIN.max, `frö ${fro}`);
      assert.strictEqual(a.bomb.stubin, b.bomb.stubin);
    }
  }
});

test('G1: bomben tickar vidare när mobilen passas, pausen räknas inte, och den nollställs efter smäll', () => {
  const spel = S.nyttSpel({ recept: minirecept, slump: S.skapaSlump(5), rundor: 5, spelare: ['Ada', 'Bo', 'Cy'] });
  assert.deepStrictEqual(spel.spelare.map((s) => s.liv), [3, 3, 3]);
  const forst = S.nastaFraga(spel).spelare;
  S.startaBomb(spel, 1000);
  const stubin = spel.bomb.stubin;
  S.svara(spel, spel.fraga.tecken);
  const tar = S.passa(spel);
  assert.notStrictEqual(tar, forst);
  assert.strictEqual(S.passa(spel), tar, 'ett andra anrop skickar inte vidare igen');
  assert.strictEqual(S.tickaBomb(spel, 1000 + stubin - 1), null);
  S.pausaBomb(spel, 1000 + stubin - 10);
  assert.strictEqual(S.tickaBomb(spel, 1000 + stubin * 5), null, 'pausad bomb smäller inte');
  S.startaBomb(spel, 50000000);
  assert.strictEqual(spel.bomb.stubin, stubin, 'samma stubin efter paus');
  const { namn } = spel.spelare[tar];
  const res = S.tickaBomb(spel, 50000000 + 10);
  assert.deepStrictEqual(res, { small: true, spelare: tar, namn, livKvar: 2, ute: false, klart: false, overlamnas: true, borjar: namn });
  assert.deepStrictEqual(spel.bomb, { stubin: null, startad: null, kvar: null });
  assert.strictEqual(S.tickaBomb(spel, 99999999), null, 'ingen ny smäll innan en ny stubin startas');
});

test('G1: smällen drar liv från den som har frågan, avbryter den, och samma spelare börjar nästa runda', () => {
  const spel = S.nyttSpel({ recept: minirecept, slump: S.skapaSlump(7), rundor: 3, spelare: ['Ada', 'Bo'] });
  const f = S.nastaFraga(spel);
  S.startaBomb(spel, 0);
  const res = S.tickaBomb(spel, spel.bomb.stubin);
  assert.strictEqual(res.spelare, f.spelare);
  assert.strictEqual(res.overlamnas, false);
  assert.deepStrictEqual([spel.spelare[f.spelare].liv, spel.spelare[1 - f.spelare].liv], [2, 3]);
  assert.strictEqual(f.small, true);
  assert.strictEqual(S.svara(spel, f.tecken), null, 'avbruten fråga går inte att svara på');
  assert.strictEqual(S.nastaSpelare(spel), res.namn);
  assert.strictEqual(res.borjar, res.namn);
});

test('G1, S2: utslagna hoppas över i turordningen, och spelet slutar först när en är kvar', () => {
  for (let fro = 1; fro <= 20; fro++) {
    const spel = S.nyttSpel({ recept: minirecept, slump: S.skapaSlump(fro), rundor: 1, spelare: ['Ada', 'Bo', 'Cy'], liv: 1 });
    S.nastaFraga(spel);
    S.startaBomb(spel, 0);
    let nu = spel.bomb.stubin;
    const res = S.tickaBomb(spel, nu), ute = res.spelare;
    assert.deepStrictEqual([res.ute, res.klart], [true, false]);
    assert.strictEqual(S.livText(spel.spelare[ute]), 'ute');
    assert.notStrictEqual(res.borjar, res.namn, 'någon annan börjar när förloraren är ute');
    const turer = [];
    for (let i = 0; i < 8; i++) { const g = S.nastaFraga(spel); turer.push(g.spelare); S.svara(spel, g.tecken); }
    assert.ok(!turer.includes(ute));
    for (let i = 1; i < turer.length; i++) assert.notStrictEqual(turer[i], turer[i - 1], 'två kvar turas om');
    S.nastaFraga(spel);
    S.startaBomb(spel, nu);
    nu += spel.bomb.stubin;
    const sista = S.tickaBomb(spel, nu);
    assert.strictEqual(sista.klart, true);
    assert.ok(S.arSlut(spel));
    assert.strictEqual(S.nastaFraga(spel), null);
    assert.strictEqual(S.nastaSpelare(spel), null);
    const l = S.topplista(spel);
    assert.deepStrictEqual(l.map((s) => spel.spelare.findIndex((x) => x.namn === s.namn)), [3 - ute - sista.spelare, sista.spelare, ute], 'sist ute kommer tvåa');
    assert.strictEqual(S.topplisteRader(l)[0].livText, '1 liv');
  }
});

test('G1: solospel slutar när liven är slut, även med rundor kvar', () => {
  const spel = S.nyttSpel({ recept: minirecept, slump: S.skapaSlump(3), rundor: 20, liv: 2 });
  let nu = 0;
  for (let i = 0; i < 2; i++) {
    assert.strictEqual(S.arSlut(spel), false);
    S.nastaFraga(spel);
    S.startaBomb(spel, nu);
    nu += spel.bomb.stubin;
    S.tickaBomb(spel, nu);
  }
  assert.strictEqual(spel.spelare[0].liv, 0);
  assert.strictEqual(spel.klart, true);
  assert.strictEqual(S.nastaFraga(spel), null);
  assert.strictEqual(S.startaBomb(spel, nu), null);
});

test('S2: topplistan med bomb går på liv och sedan på vem som åkte ut sist, inte på antal rätt', () => {
  const spel = S.nyttSpel({ recept: minirecept, rundor: 1, spelare: ['A', 'B', 'C', 'D'] });
  [[0, 9, 2], [0, 1, 5], [1, 0], [0, 4, 3]].forEach(([liv, ratt, uteRunda], i) => { Object.assign(spel.spelare[i], { liv, ratt, ute: !liv, ...(uteRunda ? { uteRunda } : {}) }); });
  const l = S.topplista(spel);
  assert.deepStrictEqual(l.map((s) => [s.namn, s.placering]), [['C', 1], ['B', 2], ['D', 3], ['A', 4]]);
  assert.strictEqual(S.topplisteRader(l)[3].livText, 'ute');
});

test('G1: bomb false ger spelet utan liv och utan bomb', () => {
  const spel = S.nyttSpel({ recept: minirecept, slump: S.skapaSlump(2), rundor: 2, spelare: ['Ada', 'Bo'], bomb: false });
  assert.strictEqual(spel.bomb, null);
  assert.strictEqual(spel.spelare[0].liv, undefined);
  assert.strictEqual(S.startaBomb(spel, 0), null);
  assert.strictEqual(S.tickaBomb(spel, 1e9), null);
  assert.strictEqual(S.livText(spel.spelare[0]), '');
});

// Testaren (sprint 24): fler G1-fall.

test('S1: smäll medan mobilen skickas drar liv från mottagaren, som börjar nästa runda', () => {
  const spel = S.nyttSpel({ recept: minirecept, slump: S.skapaSlump(9), rundor: 5, spelare: ['Ada', 'Bo', 'Cy'] });
  const forst = S.nastaFraga(spel).spelare;
  S.startaBomb(spel, 0);
  S.svara(spel, spel.fraga.tecken);
  // Smällen räknas på mottagaren även om sidan inte har hunnit visa överlämningen.
  const res = S.tickaBomb(spel, spel.bomb.stubin);
  assert.notStrictEqual(res.spelare, forst);
  assert.strictEqual(res.overlamnas, true);
  assert.deepStrictEqual(spel.spelare.map((s) => s.liv), [0, 1, 2].map((i) => (i === res.spelare ? 2 : 3)));
  assert.strictEqual(spel.fraga.small, undefined, 'den besvarade frågan rörs inte');
  assert.strictEqual(S.nastaSpelare(spel), res.namn);
  assert.strictEqual(S.nastaFraga(spel).spelare, res.spelare);
  assert.strictEqual(spel.bomb.stubin, null, 'ny stubin lottas först när bomben startas igen');
});

test('G1: en bomb i ett avslutat spel smäller inte och kan inte startas', () => {
  const spel = S.nyttSpel({ recept: minirecept, slump: S.skapaSlump(3), rundor: 1, spelare: ['Ada'] });
  S.nastaFraga(spel);
  S.startaBomb(spel, 0);
  spel.klart = true;
  assert.ok(S.arSlut(spel));
  assert.strictEqual(S.tickaBomb(spel, 10 ** 9), null);
  assert.strictEqual(spel.spelare[0].liv, 3);
  assert.strictEqual(S.startaBomb(spel, 10 ** 9), null);
  assert.strictEqual(S.livText({ liv: 0, ute: true }), 'ute');
  assert.strictEqual(S.livText({ namn: 'X' }), '');
});

// G1: frikort och sparad match.
const lillaRecept = () => ({
  a: { ord: 'A', form: 'f1' }, b: { ord: 'B', form: 'f2' }, c: { ord: 'C', form: 'f3' },
  d: { ord: 'D', form: 'f4' }, e: { ord: 'E', form: 'f5' },
});

test('S8: ett frikort skickar bomben vidare utan att röra svit eller rätt, och går inte att använda två gånger', () => {
  const spel = S.nyttSpel({ recept: lillaRecept(), slump: S.skapaSlump(3), rundor: 5, spelare: ['Ada', 'Bo', 'Cy'] });
  spel.frikortChans = 1;
  assert.strictEqual(S.anvandFrikort(spel), false, 'inget frikort än');
  const f = S.nastaFraga(spel);
  S.startaBomb(spel, 1000);
  S.svara(spel, f.tecken);
  const har = S.passa(spel), { stubin } = spel.bomb, fore = spel.spelare.map((s) => [s.svit, s.ratt]);
  assert.strictEqual(S.provaFrikort(spel), true);
  assert.strictEqual(S.anvandFrikort(spel), true);
  assert.notStrictEqual(spel.haller, har);
  assert.deepStrictEqual(spel.spelare.map((s) => [s.svit, s.ratt]), fore);
  assert.strictEqual(spel.runda, 1, 'frikortet är ingen fråga');
  assert.strictEqual(spel.bomb.stubin, stubin, 'stubinen nollställs inte');
  assert.notStrictEqual(spel.bomb.startad, null, 'bomben tickar vidare');
  assert.strictEqual(S.provaFrikort(spel), false, 'aldrig två i rad');
  assert.strictEqual(S.anvandFrikort(spel), false);
});

test('S8: ungefär var tionde fråga är ett frikort, aldrig den första och aldrig utan bomb', () => {
  const spel = S.nyttSpel({ recept: lillaRecept(), slump: S.skapaSlump(12), spelare: ['Ada', 'Bo'] });
  let antal = 0;
  const n = 5000;
  assert.strictEqual(S.provaFrikort(Object.assign(S.nyttSpel({ recept: lillaRecept(), spelare: ['Ada', 'Bo'] }), { frikortChans: 1 })), false);
  for (let i = 0; i < n; i++) {
    if (S.provaFrikort(spel)) { antal += 1; S.anvandFrikort(spel); } else S.svara(spel, S.nastaFraga(spel).tecken);
  }
  assert.ok(antal / n > 0.07 && antal / n < 0.12, `${antal} av ${n}`);
  const utan = S.nyttSpel({ recept: lillaRecept(), spelare: ['Ada', 'Bo'], bomb: false });
  utan.frikortChans = 1;
  S.svara(utan, S.nastaFraga(utan).tecken);
  assert.strictEqual(S.provaFrikort(utan), false);
});

test('S8: frikortet hoppar över spelare som är ute', () => {
  for (let fro = 1; fro <= 20; fro++) {
    const spel = S.nyttSpel({ recept: lillaRecept(), slump: S.skapaSlump(fro), rundor: 5, spelare: ['A', 'B', 'C'] });
    spel.frikortChans = 1;
    const forst = S.nastaFraga(spel).spelare, ute = (forst + 1) % 3;
    Object.assign(spel.spelare[ute], { liv: 0, ute: true });
    S.svara(spel, spel.fraga.tecken);
    S.passa(spel);
    S.provaFrikort(spel); S.anvandFrikort(spel);
    assert.strictEqual(spel.haller, forst);
  }
});

test('G1: sparaSpel tål JSON och laddaSpel fortsätter lika med bombens tid bevarad', () => {
  const r = lillaRecept();
  const spel = S.nyttSpel({ recept: r, slump: S.skapaSlump(9), rundor: 4, spelare: ['Ada', 'Bo', 'Cy'] });
  S.nastaFraga(spel);
  S.startaBomb(spel, 0);
  S.svara(spel, spel.fraga.tecken);
  const har = S.nastaFraga(spel).spelare, ute = (har + 1) % 3;
  Object.assign(spel.spelare[ute], { liv: 0, ute: true, uteRunda: 1 });
  const kvarFore = S.bombKvar(spel, 5000);
  const data = S.sparaSpel(spel, 5000);
  assert.strictEqual(data.version, S.SPARVERSION);
  assert.strictEqual(data.bomb.startad, null);
  assert.strictEqual(data.bomb.kvar, kvarFore);
  assert.ok(!('recept' in data) && !('slump' in data) && !('kategorier' in data));
  const kopia = JSON.parse(JSON.stringify(data));
  assert.deepStrictEqual(kopia, data);
  const laddat = S.laddaSpel(kopia, { recept: r, slump: S.skapaSlump(2) });
  assert.ok(laddat);
  const rena = (sp) => sp.spelare.map((s) => ({ ute: false, ...s }));
  assert.deepStrictEqual(rena(laddat), rena(spel));
  for (const k of ['tur', 'haller', 'runda', 'totalt', 'niva', 'varv', 'varvKlara', 'skaPassa']) assert.deepStrictEqual(laddat[k], spel[k], k);
  assert.strictEqual(laddat.fraga.tecken, spel.fraga.tecken);
  assert.deepStrictEqual(laddat.fraga.alternativ, spel.fraga.alternativ);
  assert.strictEqual(laddat.bomb.startad, null, 'bomben är pausad');
  assert.strictEqual(S.bombKvar(laddat, 999999), kvarFore, 'pausad bomb tappar ingen tid');
  assert.deepStrictEqual(S.sparaSpel(laddat, 0), data, 'en ny sparning ger samma data');
  // Fortsätter: bomben tickar från den sparade tiden, och turen hoppar över den som är ute.
  S.startaBomb(laddat, 100);
  assert.strictEqual(S.bombKvar(laddat, 100), kvarFore);
  S.svara(laddat, laddat.fraga.tecken);
  const nasta = S.nastaFraga(laddat);
  assert.strictEqual(nasta.spelare, 3 - har - ute);
  assert.ok(r[nasta.tecken]);
});

test('G1: laddaSpel ger null för trasig data, fel version och saknade tecken', () => {
  const r = lillaRecept();
  const spel = S.nyttSpel({ recept: r, slump: S.skapaSlump(4), rundor: 3, spelare: ['Ada', 'Bo'] });
  S.nastaFraga(spel);
  const data = S.sparaSpel(spel, 0);
  const ctx = { recept: r, slump: S.skapaSlump(1) };
  assert.ok(S.laddaSpel(data, ctx));
  const andrad = (fn) => { const d = JSON.parse(JSON.stringify(data)); fn(d); return d; };
  assert.strictEqual(S.laddaSpel(andrad((d) => { d.version = 99; }), ctx), null);
  assert.strictEqual(S.laddaSpel(null, ctx), null);
  assert.strictEqual(S.laddaSpel('trasig', ctx), null);
  assert.strictEqual(S.laddaSpel(andrad((d) => { d.spelare = []; }), ctx), null);
  assert.strictEqual(S.laddaSpel(andrad((d) => { d.tur = 7; }), ctx), null);
  assert.strictEqual(S.laddaSpel(andrad((d) => { d.spelare[0].ratt = 'x'; }), ctx), null);
  // K-0119: en okänd fråga släpps i stället för att hela matchen förkastas.
  assert.strictEqual(S.laddaSpel(andrad((d) => { d.fraga.tecken = 'finns-inte'; }), ctx).fraga, null);
  assert.strictEqual(S.laddaSpel(andrad((d) => { d.fraga.alternativ[0] = 'finns-inte'; }), ctx).fraga, null);
  assert.strictEqual(S.laddaSpel(andrad((d) => { d.bomb = { stubin: -1, kvar: 3 }; }), ctx), null);
  assert.strictEqual(S.laddaSpel(data, {}), null);
});

test('S1: en match som sparas direkt efter ett rätt svar fortsätter hos mottagaren med tickande stubin', () => {
  const r = lillaRecept();
  const spel = S.nyttSpel({ recept: r, slump: S.skapaSlump(4), rundor: 3, spelare: ['Ada', 'Bo', 'Cy'] });
  S.nastaFraga(spel);
  S.startaBomb(spel, 0);
  S.svara(spel, spel.fraga.tecken);
  const tar = S.passa(spel);
  const laddat = S.laddaSpel(JSON.parse(JSON.stringify(S.sparaSpel(spel, 2000))), { recept: r, slump: S.skapaSlump(5) });
  assert.ok(laddat);
  assert.strictEqual(laddat.haller, tar);
  assert.strictEqual(S.bombKvar(laddat, 0), S.bombKvar(spel, 2000));
  assert.strictEqual(S.nastaFraga(laddat).spelare, tar);
});

// G7: nivå per spelare (Lätt/Medel/Svår) från startskärmen.
test('G7: två spelare med olika grupper får olika nivåer på sina turer', async () => {
  const r = await recept();
  const om = omfang();
  const spel = S.nyttSpel({ recept: r, slump: S.skapaSlump(5), rundor: 3, spelare: ['Ada', 'Bo'], omfang: om, nivaPerSpelare: ['Lätt', 'Svår'], bomb: false });
  const latt = S.nivaForGrupp('Lätt', om.nivaer).start;
  const svar = S.nivaForGrupp('Svår', om.nivaer).start;
  assert.notStrictEqual(latt, svar);
  const sett = { 0: new Set(), 1: new Set() };
  for (let i = 0; i < 6; i++) {
    const f = S.nastaFraga(spel);
    assert.ok(f, 'fråga finns');
    sett[f.spelare].add(spel.niva);
    assert.ok(spel.svarighet, 'svårigheten följer nivån');
    S.svara(spel, f.tecken);
  }
  assert.deepStrictEqual([...sett[0]], [latt]);
  assert.deepStrictEqual([...sett[1]], [svar]);
});

test('G7: okänd grupp ger Medel, och utan nivaPerSpelare gäller gemensam nivå', async () => {
  const r = await recept();
  const om = omfang();
  const spel = S.nyttSpel({ recept: r, slump: S.skapaSlump(2), spelare: ['Ada'], omfang: om, nivaPerSpelare: ['Påhittad'] });
  assert.strictEqual(spel.spelare[0].grupp, 'Medel');
  S.nastaFraga(spel);
  assert.strictEqual(spel.niva, S.nivaForGrupp('Medel', om.nivaer).start);
  const gammal = S.nyttSpel({ recept: r, slump: S.skapaSlump(2), spelare: ['Ada', 'Bo'], omfang: om, niva: 2 });
  S.nastaFraga(gammal); S.nastaFraga(gammal);
  assert.strictEqual(gammal.niva, 2);
  assert.strictEqual(gammal.spelare[0].grupp, undefined);
});

test('G7: grupperna följer med när matchen sparas och laddas', async () => {
  const r = await recept();
  const om = omfang();
  const spel = S.nyttSpel({ recept: r, slump: S.skapaSlump(9), spelare: ['Ada', 'Bo'], omfang: om, nivaPerSpelare: ['Svår', 'Lätt'] });
  S.nastaFraga(spel);
  const data = JSON.parse(JSON.stringify(S.sparaSpel(spel, 0)));
  const igen = S.laddaSpel(data, { recept: r, omfang: om });
  assert.ok(igen);
  assert.deepStrictEqual(igen.spelare.map((s) => s.grupp), ['Svår', 'Lätt']);
  assert.strictEqual(igen.niva, S.nivaForGrupp(igen.spelare[igen.haller].grupp, om.nivaer).start);
});

test('G7: sparaGrupp/laddaGrupp mot en låtsaslagring', () => {
  const minne = {};
  const lagring = { setItem: (k, v) => { minne[k] = String(v); }, getItem: (k) => (k in minne ? minne[k] : null) };
  assert.strictEqual(S.laddaGrupp(lagring, 'Ada'), 'Medel');
  assert.ok(S.sparaGrupp(lagring, 'Ada', 'Svår'));
  assert.strictEqual(minne[S.NIVANYCKEL + 'Ada'], 'Svår');
  assert.strictEqual(S.laddaGrupp(lagring, 'Ada'), 'Svår');
  S.sparaGrupp(lagring, 'Bo', 'Konstig');
  assert.strictEqual(S.laddaGrupp(lagring, 'Bo'), 'Medel');
  const trasig = { setItem: () => { throw new Error('full'); }, getItem: () => { throw new Error('nej'); } };
  assert.strictEqual(S.sparaGrupp(trasig, 'Ada', 'Lätt'), false);
  assert.strictEqual(S.laddaGrupp(trasig, 'Ada'), 'Medel');
});

test('rensaAldrar tar bort åldrar från äldre versioner och låter allt annat vara', () => {
  const minne = new Map([['passa-tecknet-alder:Ada', '9'], [S.NIVANYCKEL + 'Ada', 'Lätt'], ['passa-tecknet-alder:Bo', '40'], ['annat', 'x']]);
  const lagring = { get length() { return minne.size; }, key: (i) => [...minne.keys()][i], removeItem: (k) => { minne.delete(k); } };
  S.rensaAldrar(lagring);
  assert.deepStrictEqual([...minne.keys()], [S.NIVANYCKEL + 'Ada', 'annat']);
  assert.doesNotThrow(() => S.rensaAldrar(null));
});

test('G2: pulsIntervall går från 1000 ms till 400 ms när andelen ökar, och aldrig under 400', () => {
  assert.deepStrictEqual([0, 0.5, 1, 1.5, -1, NaN, undefined].map((a) => S.pulsIntervall(a)), [1000, 700, 400, 400, 1000, 1000, 1000]);
  let forra = Infinity;
  for (let a = 0; a <= 1; a += 0.02) { const v = S.pulsIntervall(a); assert.ok(v <= forra); forra = v; }
});

test('G2: vibrera anropar navigator.vibrate om den finns och hoppar över utan fel annars', () => {
  const anrop = [];
  assert.strictEqual(S.vibrera({ vibrate: (ms) => anrop.push(ms) }, 40), true);
  assert.deepStrictEqual(anrop, [40]);
  assert.strictEqual(S.vibrera({}, 40), false);
  assert.strictEqual(S.vibrera(undefined), false);
  assert.strictEqual(S.vibrera({ vibrate: () => { throw new Error('nej'); } }), false);
});

// L4: felsvaren ska inte gå att sålla bort genom att ana vad tecknet handlar om.
test('L4: minst två felsvar kommer ur samma kategori som rätt svar, på alla nivåer', async () => {
  const r = await recept();
  const kat = S.kategoriKarta(omfang());
  for (const rad of Object.values(S.SVARIGHET)) for (const ratt of Object.keys(r)) {
    const finns = S.rangordnaFelsvar(r, ratt, S.skapaSlump(1), kat).filter((x) => kat[x.id] === kat[ratt]).length;
    for (let fro = 1; fro <= 3; fro++) {
      const alt = S.valjAlternativ(r, ratt, S.skapaSlump(fro), 4, kat, rad.likhet);
      assert.strictEqual(new Set(alt).size, 4);
      assert.ok(alt.includes(ratt));
      const samma = alt.filter((id) => id !== ratt && kat[id] === kat[ratt]).length;
      assert.ok(samma >= Math.min(2, finns), `${ratt}, nivå ${rad.niva}: ${alt.join(', ')}`);
    }
  }
});

test('L4: på de högre nivåerna liknar något felsvar också tecknets utseende', async () => {
  const r = await recept();
  const kat = S.kategoriKarta(omfang());
  const bast = (id, x) => S.likhet(r[id], r[x]);
  for (const ratt of Object.keys(r)) {
    const alt = S.valjAlternativ(r, ratt, S.skapaSlump(4), 4, kat, 0.6).filter((id) => id !== ratt);
    assert.ok(Math.max(...alt.map((x) => bast(ratt, x))) >= 1, `${ratt}: ${alt.join(', ')}`);
  }
});

test('L4: samma tecken får olika felsvar i olika matcher', async () => {
  const r = await recept();
  const kat = S.kategoriKarta(omfang());
  for (const grad of [0, 0.333, 0.667]) {
    const olika = new Set();
    for (let fro = 1; fro <= 30; fro++) for (const x of S.valjAlternativ(r, 'hund', S.skapaSlump(fro), 4, kat, grad)) olika.add(x);
    assert.ok(olika.size >= 8, `likhet ${grad}: bara ${olika.size} ord`);
  }
});
