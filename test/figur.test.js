// Figuren är ett värde som ingen ändrar. Objekten i den är frysta, men vektorerna är vanliga
// listor (se motor/karna/figur.js). Här körs motorn därför med helt frysta figurer: modulerna
// körs i strikt läge, så den funktion som försöker ändra en vektor kastar ett fel.
const test = require('node:test');
const assert = require('node:assert');
const Tecken = require('../motor/engine.js');
const Kontroll = require('../motor/kontroll.js');
const { recept } = require('./hjalp/data.js');

function djupfrys(o) {
  for (const v of Object.values(o)) if (v && typeof v === 'object') djupfrys(v);
  return Object.freeze(o);
}

test('figurens mått och lägen går inte att byta ut', () => {
  for (const figur of [Tecken.GRUNDFIGUR, Tecken.skapaFigur(), Tecken.skapaFigur({ axelbredd: 0.2 })]) {
    for (const o of [figur, figur.axel, figur.lage]) assert.ok(Object.isFrozen(o));
  }
});

test('motorn ändrar inte figurens vektorer: alla recept kompileras och kontrolleras med en helt fryst figur', () => {
  const vanlig = Tecken.skapaFigur(), fryst = djupfrys(Tecken.skapaFigur());
  assert.ok(Object.isFrozen(fryst.axel.H) && !Object.isFrozen(vanlig.axel.H));
  for (const [id, r] of Object.entries(recept)) {
    const tl = Tecken.kompilera(r, { figur: fryst });
    assert.deepStrictEqual(tl, Tecken.kompilera(r, { figur: vanlig }), id);
    for (const t of [0, tl.slagStart, (tl.slagStart + tl.slagSlut) / 2, tl.total]) {
      Tecken.bildruta(tl, t);
      Tecken.axelVid(tl, 'H', t);
      Tecken.axelVid(tl, 'V', t);
    }
    Kontroll.kontrolleraTecken(r, { tl });
  }
});

test('en kedja av tecken ändrar inte heller figurens vektorer', () => {
  const fryst = djupfrys(Tecken.skapaFigur());
  const lista = Object.values(recept).slice(0, 12);
  const tl = Tecken.kedja(lista, { figur: fryst });
  assert.ok(tl.total > 0);
  Tecken.bildruta(tl, tl.total / 2);
});
