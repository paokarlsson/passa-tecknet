// I11: Pluggkort i riktningen ord-tecken ('Vilket tecken betyder ordet?') visar alla fyra alternativen
// samtidigt som fyra figurer i ett 2x2-rutnät (TeckenRutnat, en WebGL-duk), märkta A–D som svarsknapparna.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const rot = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(rot, 'app', 'plugg.html'), 'utf8');
const P = require(path.join(rot, 'app', 'plugg.js'));
const R = require(path.join(rot, 'app', 'pluggriktning.js'));

/** Texten i funktionen namn (från 'function namn(' till nästa funktion på samma nivå). */
function funktion(namn) {
  const i = html.indexOf(`function ${namn}(`);
  assert.ok(i >= 0, `${namn}() finns`);
  const j = html.indexOf('\n    function ', i + 1);
  return html.slice(i, j > i ? j : undefined);
}

test('I11: frågan i ord-tecken är Vilket tecken betyder ordet?', () => {
  assert.match(R.fraga(R.ORD_TECKEN), /Vilket tecken betyder ordet\?/);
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
  assert.deepStrictEqual(lista.map((x) => x.t), [1, 1.5, 1.5, 1.5]);
  // ett tecken utan tidslinje lämnar sin ruta tom men flyttar inte de andra
  const glapp = P.rutnatsLista(['a', 'x', 'c'], (id) => tl[id] || null, 0, { zoom: 1 });
  assert.deepStrictEqual(glapp.map((x) => x && x.tl), [tl.a, null, tl.c]);
  assert.deepStrictEqual(glapp[0].val, { zoom: 1 });
});

test('I11: plugg.html skapar ett TeckenRutnat på en egen duk för ord-tecken', () => {
  assert.match(html, /import \{ TeckenRutnat \} from '\.\.\/motor\/render3d\.js'/);
  assert.match(html, /<div id="plugg-rutnat" hidden>\s*<canvas id="rutnat-duk" role="img" aria-label="[^"]+"><\/canvas>/);
  const skapa = funktion('skapaRutnat');
  assert.match(skapa, /new TeckenRutnat\(rutnatDuk, \{ utseenden: \[u, u, u, u\] \}\)/, 'fyra figurer');
  assert.strictEqual((html.match(/new TeckenRutnat\(/g) || []).length, 1, 'ett rutnät, en WebGL-kontext');
  assert.match(skapa, /if \(rutnat \|\| !scen\) return rutnat;/, 'skapas en gång och bara med WebGL');
  // Ritslingan ritar alla fyra i loop med rutnatsLista.
  assert.match(html, /rutnat\.visa\(P\.rutnatsLista\(rutnatAlt, tidslinje, rutnatTid, rutnatVal\)\)/);
  assert.match(html, /requestAnimationFrame\(rutnatSlinga\)/);
  // Tecknaren byts i alla fyra rutorna.
  assert.match(funktion('bytTecknare'), /for \(let i = 0; i < 4; i\+\+\) rutnat\.utseende\(i, forraTecknare\)/);
});

test('I11: ord-tecken visar alternativen i rutnätet i stället för en uppspelning per knapp', () => {
  const kort = funktion('visaKort');
  const ord = kort.slice(kort.indexOf('if (ordTecken) {'), kort.indexOf('} else if (teckenOrd) {'));
  assert.ok(ord.length > 0, 'ord-tecken-grenen finns');
  assert.match(ord, /const iRutnat = visaRutnat\(alternativ\);/);
  // Knappen spelar bara upp en egen figur när rutnätet saknas.
  assert.match(ord, /if \(iRutnat\) markeraRuta\(i\); else spela\(id\);/);
  assert.doesNotMatch(ord.replace('else spela(id);', ''), /spela\(id\)/);
  // Tecken-ord och Sluta plugga döljer rutnätet.
  const tOrd = kort.slice(kort.indexOf('} else if (teckenOrd) {'));
  assert.match(tOrd, /visaRutnat\(null\)/);
  assert.match(funktion('sluta'), /visaRutnat\(null\)/);
  assert.match(funktion('visaRutnat'), /\$\('plugg-rutnat'\)\.hidden = !rutnatAlt/);
});

test('I11: rutorna är märkta A–D i rutnatsRutors ordning och märkningen matchar svarsknapparna', () => {
  const marken = [...html.matchAll(/<span class="rutmarke" data-ruta="(\d)">([A-D])<\/span>/g)].map((m) => [Number(m[1]), m[2]]);
  assert.deepStrictEqual(marken, [[0, 'A'], [1, 'B'], [2, 'C'], [3, 'D']]);
  assert.deepStrictEqual(marken.map((m) => m[1]), [...P.RUTNAT_BOKSTAVER]);
  // 2x2: två kolumner och två rader, så ruta 0 uppe vänster ... 3 nere höger som i rutnatsRutor.
  assert.match(html, /\.rutmarken\{[^}]*grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr/);
  // Knapp i heter Tecken ABCD[i] och hör till ruta i.
  const ord = funktion('visaKort');
  assert.ok(ord.includes("b.textContent = 'Tecken ' + 'ABCD'[i];"));
  assert.ok(ord.includes('b.dataset.ruta = String(i);'));
  // Den valda knappens ruta markeras.
  assert.match(funktion('markeraRuta'), /classList\.toggle\('vald', Number\(m\.dataset\.ruta\) === i\)/);
});
