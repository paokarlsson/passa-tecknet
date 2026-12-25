// I11: Pluggkort i riktningen ord-tecken ('Vem säger ordet?') visar alla fyra alternativen
// samtidigt som fyra figurer i ett 2x2-rutnät (TeckenRutnat, en WebGL-duk), märkta A–D som svarsknapparna.
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');

const rot = path.join(__dirname, '..');
const P = require(path.join(rot, 'app', 'plugg.js'));
const R = require(path.join(rot, 'app', 'pluggriktning.js'));

test('I11: ordet står i frågan i ord-tecken, men aldrig i tecken-ord', () => {
  assert.strictEqual(R.fraga(R.ORD_TECKEN, 'förstå'), 'Vem säger ”förstå”?');
  assert.strictEqual(R.fraga(R.ORD_TECKEN), 'Vem säger ordet?');
  assert.strictEqual(R.fraga(R.TECKEN_ORD, 'förstå'), 'Vilket ord är tecknet?', 'svaret avslöjas inte');
});

test('I11: rutnatsAlternativ knyter alternativ i till ruta i, bokstav ABCD[i] och knappen Tecken ABCD[i]', () => {
  assert.deepStrictEqual([...P.RUTNAT_BOKSTAVER], ['A', 'B', 'C', 'D']);
  const r = P.rutnatsAlternativ(['hej', 'tack', 'katt', 'hund']);
  assert.deepStrictEqual(r, [
    { id: 'hej', ruta: 0, bokstav: 'A', etikett: 'Tecken A' },
    { id: 'tack', ruta: 1, bokstav: 'B', etikett: 'Tecken B' },
    { id: 'katt', ruta: 2, bokstav: 'C', etikett: 'Tecken C' },
    { id: 'hund', ruta: 3, bokstav: 'D', etikett: 'Tecken D' },
  ]);
  assert.strictEqual(P.rutnatsAlternativ(['a', 'b', 'c', 'd', 'e']).length, 4, 'högst fyra rutor');
  assert.deepStrictEqual(P.rutnatsAlternativ(null), []);
});

test('I11: loopTid spelar tecknet om och om igen med en kort paus', () => {
  assert.strictEqual(P.loopTid(0, 2), 0);
  assert.strictEqual(P.loopTid(1, 2), 1);
  assert.strictEqual(P.loopTid(2.3, 2, 0.6), 2, 'står still i slutet under pausen');
  assert.ok(Math.abs(P.loopTid(2.6 + 0.5, 2, 0.6) - 0.5) < 1e-9, 'börjar om efter pausen');
  assert.ok(Math.abs(P.loopTid(3 * 2.6 + 1.2, 2, 0.6) - 1.2) < 1e-9);
  assert.strictEqual(P.loopTid(5, 0, 0), 0);
  assert.strictEqual(P.loopTid(NaN, 2), 0);
});

test('I11: rutnatsLista ger fyra figurer till TeckenRutnat.visa, i alternativens ordning', () => {
  const tl = { a: { total: 1 }, b: { total: 2 }, c: { total: 3 }, d: { total: 4 } };
  const lista = P.rutnatsLista(['a', 'b', 'c', 'd'], (id) => tl[id], 1.5, (id) => ({ zoom: 0.96, id }));
  assert.strictEqual(lista.length, 4);
  assert.deepStrictEqual(lista.map((x) => x.tl), [tl.a, tl.b, tl.c, tl.d]);
  assert.deepStrictEqual(lista.map((x) => x.val.id), ['a', 'b', 'c', 'd']);
  // Förskjuten start: varje ruta ligger RUTNAT_FORSKJUTNING sekunder efter den förra.
  const f = P.RUTNAT_FORSKJUTNING;
  assert.ok(f >= 0.3 && f <= 1, `märkbar men kort förskjutning (${f})`);
  const vid = (t) => P.rutnatsLista(['a', 'b', 'c', 'd'], (id) => ({ total: 4 }), t, {}).map((x) => x.t);
  assert.deepStrictEqual(vid(0), [0, 0, 0, 0]);
  assert.deepStrictEqual(vid(f / 2), [f / 2, 0, 0, 0], 'bara A har börjat');
  vid(3).forEach((t, i) => assert.ok(Math.abs(t - (3 - i * f)) < 1e-9, `ruta ${i}: ${t}`));
  // ett tecken utan tidslinje lämnar sin ruta tom men flyttar inte de andra
  const glapp = P.rutnatsLista(['a', 'x', 'c'], (id) => tl[id] || null, 0, { zoom: 1 });
  assert.deepStrictEqual(glapp.map((x) => x && x.tl), [tl.a, null, tl.c]);
  assert.deepStrictEqual(glapp[0].val, { zoom: 1 });
});
