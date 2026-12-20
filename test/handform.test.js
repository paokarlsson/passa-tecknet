// Handformstester (B31): de nya handformerna ger ändliga leder och fingertoppar inom räckhåll från handleden.
const { test } = require('node:test');
const assert = require('node:assert');
require('../motor/engine.js');

const { Tecken } = globalThis;
const { V } = Tecken;
const NYA = ['dubbelkrok', 'storNyp', 'fyra'];
const MAX_AVSTAND = 0.25;   // meter, motorns enhet

/** Går rekursivt genom x och kastar ett fel med sökvägen vid NaN eller Infinity. */
function arAndlig(x, vag) {
  if (typeof x === 'number') {
    if (!Number.isFinite(x)) throw new Error(`${vag}: ${x}`);
  } else if (Array.isArray(x)) {
    x.forEach((y, i) => arAndlig(y, `${vag}[${i}]`));
  } else if (x && typeof x === 'object') {
    for (const k of Object.keys(x)) arAndlig(x[k], `${vag}.${k}`);
  }
}

test('de nya handformerna finns i HANDFORM med samma format som de andra', () => {
  for (const namn of NYA) {
    const h = Tecken.HANDFORM[namn];
    assert.ok(h, `saknas: ${namn}`);
    assert.strictEqual(h.f.length, 4, `${namn}: fyra fingrar`);
    for (const f of h.f) {
      assert.strictEqual(f.length, 4, `${namn}: fyra värden per finger`);
      arAndlig(f, namn + '.f');
    }
    assert.strictEqual(h.t.length, 4, `${namn}: fyra tumvärden`);
    arAndlig(h.t, namn + '.t');
    assert.doesNotThrow(() => Tecken.handform(namn));
  }
});

test('handGeom ger ändliga tal och fingertoppar inom 25 cm för båda sidorna', () => {
  const d = [0, 1, 0], n = [0, 0, 1];     // standardriktningar: handen uppåt, flatan framåt
  for (const namn of NYA) {
    for (const sida of [1, -1]) {
      const g = Tecken.handGeom([0, 0, 0], d, n, sida, Tecken.handform(namn));
      const vag = `${namn} sida ${sida}`;
      arAndlig(g, vag);
      const toppar = [...g.fingrar.map((f) => f.pts[3]), g.tumme.pts[3]];
      toppar.forEach((p, i) => {
        const avst = V.len(V.sub(p, g.W));
        assert.ok(avst <= MAX_AVSTAND, `${vag}: topp ${i} ligger ${avst.toFixed(3)} m från handleden`);
      });
    }
  }
});

test('storNyp har större glipa mellan tumtopp och pektopp än nyp, och de nya formerna är inte kopior av gamla', () => {
  const d = [0, 1, 0], n = [0, 0, 1];
  const glipa = (namn) => {
    const g = Tecken.handGeom([0, 0, 0], d, n, 1, Tecken.handform(namn));
    return V.len(V.sub(g.tumme.pts[3], g.fingrar[0].pts[3]));
  };
  assert.ok(glipa('storNyp') > glipa('nyp') + 0.01, `storNyp ${glipa('storNyp').toFixed(3)} m mot nyp ${glipa('nyp').toFixed(3)} m`);
  for (const namn of NYA) {
    const s = JSON.stringify(Tecken.HANDFORM[namn]);
    for (const [annan, h] of Object.entries(Tecken.HANDFORM)) {
      if (annan !== namn) assert.notStrictEqual(JSON.stringify(h), s, `${namn} är samma som ${annan}`);
    }
  }
});
