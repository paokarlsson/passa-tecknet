// B13: tecken i följd glider ihop utan vila emellan (Tecken.kedja).
const { test } = require('node:test');
const assert = require('node:assert/strict');
require('../motor/engine.js');
require('../motor/signs.js');

const { Tecken, TeckenRecept } = globalThis;
const { V } = Tecken;

function andlig(x, vag) {
  if (typeof x === 'number') assert.ok(Number.isFinite(x), `${vag}: ${x}`);
  else if (Array.isArray(x)) x.forEach((y, i) => andlig(y, `${vag}[${i}]`));
  else if (x && typeof x === 'object') for (const k of Object.keys(x)) andlig(x[k], `${vag}.${k}`);
}

const PAR = [['hej', 'tack'], ['bil', 'äta'], ['dricka', 'kaffe'], ['tack', 'bil']];

test('Tecken.kedja finns och exporteras', () => {
  assert.equal(typeof Tecken.kedja, 'function');
});

test('mitt i en övergång är handleden långt från vila och nära tecknens poser', () => {
  for (const [a, b] of PAR) {
    const k = Tecken.kedja([TeckenRecept[a], TeckenRecept[b]]);
    assert.equal(k.delar.length, 2);
    const ov = k.overgang;
    assert.ok(ov >= 0.15 && ov <= 0.25, `övergången ${ov} s`);
    const vila = Tecken.poseVid(k.H, 0).W;
    const slutA = Tecken.poseVid(k.H, k.delar[1].start - ov).W;
    const startB = Tecken.poseVid(k.H, k.delar[1].start).W;
    const mitt = Tecken.poseVid(k.H, k.delar[1].start - ov / 2).W;
    const tillVila = V.len(V.sub(mitt, vila));
    const tillTecken = V.len(V.sub(mitt, V.lerp(slutA, startB, 0.5)));
    assert.ok(tillVila > 0.08, `${a}→${b}: handleden går mot vila (${tillVila.toFixed(3)})`);
    assert.ok(tillTecken < tillVila / 3, `${a}→${b}: ${tillTecken.toFixed(3)} mot vila ${tillVila.toFixed(3)}`);
    // Ingen pose i övergången är NaN, och ingen ligger i vila.
    for (let i = 0; i <= 10; i++) {
      const t = k.delar[1].start - ov + (ov * i) / 10;
      for (const hand of ['H', 'V']) andlig(Tecken.poseVid(k[hand], t), `${a}→${b} ${hand} t=${t}`);
      assert.ok(V.len(V.sub(Tecken.poseVid(k.H, t).W, vila)) > 0.05, `${a}→${b}: vila vid t=${t}`);
    }
    // Vila i början och slutet.
    assert.ok(V.len(V.sub(Tecken.poseVid(k.H, k.total).W, vila)) < 1e-6);
  }
});

test('hela kedjan är ändlig och tiderna ökar', () => {
  const k = Tecken.kedja(['hej', 'tack', 'bil'].map((id) => TeckenRecept[id]));
  for (const f of ['H', 'V', 'mun', 'bryn', 'huvud', 'blick']) {
    for (let i = 1; i < k[f].length; i++) assert.ok(k[f][i].t >= k[f][i - 1].t, `${f}[${i}]`);
  }
  for (let t = 0; t <= k.total; t += 0.05) {
    andlig(Tecken.poseVid(k.H, t), `H t=${t}`);
    andlig(Tecken.poseVid(k.V, t), `V t=${t}`);
  }
});

test('ett enskilt recept ger samma pose via kedja som via kompilera', () => {
  for (const [id, r] of Object.entries(TeckenRecept).slice(0, 40)) {
    const a = Tecken.kompilera(r), b = Tecken.kedja([r]);
    assert.ok(Math.abs(a.total - b.total) < 1e-9, id);
    for (let t = 0; t <= a.total; t += 0.05) {
      for (const hand of ['H', 'V']) {
        const p = Tecken.poseVid(a[hand], t), q = Tecken.poseVid(b[hand], t);
        assert.ok(V.len(V.sub(p.W, q.W)) < 1e-6, `${id} ${hand} t=${t}`);
        assert.ok(V.len(V.sub(p.d, q.d)) < 1e-6, `${id} ${hand} d t=${t}`);
      }
    }
  }
});
