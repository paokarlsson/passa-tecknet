'use strict';
// K8 (femte delen): situationens rekvisita som liten inline-SVG.
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');

const rot = path.join(__dirname, '..');
require(path.join(rot, 'motor/utseende.js'));
require(path.join(rot, 'motor/personer.js'));
const P = globalThis.TeckenPersoner;

test('K8: varje situation utom standard ger en egen, säker inline-SVG', () => {
  const strangar = [];
  for (const [sit, s] of Object.entries(P.SITUATIONER)) {
    if (s.rekvisita.namn === 'ingen') continue;
    const svg = P.rekvisitaSvg(s.rekvisita.namn);
    assert.ok(svg.startsWith('<svg'), `${sit}: börjar med <svg`);
    assert.ok(svg.endsWith('</svg>'), `${sit}: slutar med </svg>`);
    assert.match(svg, /aria-hidden="true"/);
    assert.match(svg, /focusable="false"/);
    assert.match(svg, /viewBox="0 0 48 48"/);
    assert.ok(!/<script/i.test(svg), `${sit}: inget skript`);
    assert.ok(!/http/i.test(svg), `${sit}: inga externa resurser`);
    assert.ok(!/\bon[a-z]+=/i.test(svg), `${sit}: inga händelseattribut`);
    const former = (svg.match(/<(rect|circle|ellipse|path|polygon|line)\b/g) || []).length;
    assert.ok(former >= 2 && former <= 4, `${sit}: 2–4 former (fick ${former})`);
    strangar.push(svg);
  }
  assert.strictEqual(strangar.length, 6);
  assert.strictEqual(new Set(strangar).size, strangar.length, 'alla rekvisita ser olika ut');
});

test("K8: 'ingen' och okända namn ger tom sträng", () => {
  assert.strictEqual(P.rekvisitaSvg('ingen'), '');
  assert.strictEqual(P.rekvisitaSvg('rymdskepp'), '');
  assert.strictEqual(P.rekvisitaSvg(undefined), '');
  assert.strictEqual(P.rekvisitaSvg('toString'), '');
});

test('K8: varje person i varje situation har rekvisita som finns i kartan', () => {
  for (const namn of P.NAMN) {
    for (const sit of Object.keys(P.SITUATIONER)) {
      const r = P.personISituation(namn, sit).rekvisita.namn;
      assert.ok(r === 'ingen' || Object.prototype.hasOwnProperty.call(P.REKVISITA_SVG, r), `${namn}/${sit}: ${r}`);
    }
  }
  assert.strictEqual(P.rekvisitaSvg(P.personISituation(P.NAMN[0], 'standard').rekvisita.namn), '');
});
