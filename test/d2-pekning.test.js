// D2: pekhanden siktar på platsen i rummet (motor/engine.js och motor/mening.js).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const T = require('../motor/engine.js');
const Mening = require('./hjalp/mening.js');
const data = require('../data/meningar.json');

const nara = (a, b, eps = 1e-9) => a.every((x, i) => Math.abs(x - b[i]) < eps);
const handVid = (tl, i) => T.poseVid(tl.H, tl.delar[i].slagSlut).W;

const mening = () => ({
  id: 'peka-test', svenska: 'Kaffet där och hunden där. Kaffet.',
  tecken: [
    { id: 'där', stall: 'kaffet', plats: 'vanster' }, 'kaffe',
    { id: 'där', stall: 'hunden', plats: 'hoger' }, 'hund',
    { id: 'där', referent: 'kaffet' }, { id: 'du', referent: 'kaffet' },
  ],
});

test('två pekningar på samma referent ger samma handposition i poseVid', () => {
  const tl = Mening.tidslinje(mening());
  const a = handVid(tl, 0), b = handVid(tl, 4), c = handVid(tl, 5);
  assert.ok(nara(a, b), `${a} ≠ ${b}`);
  assert.ok(nara(a, c), `${a} ≠ ${c} (annat tecken, samma referent)`);
  assert.ok(nara(a, T.platsPunkt(Mening.PLATSER.vanster)));
  assert.deepEqual(tl.platser[0].punkt, tl.platser[2].punkt);
});

test('pekningar på olika platser hamnar till vänster och höger om kroppen', () => {
  const tl = Mening.tidslinje(mening());
  const v = handVid(tl, 0), h = handVid(tl, 2);
  // Tecknarens vänster är +x, höger −x (som LAGE och PLATSER).
  assert.ok(v[0] > 0.15, `vänster x = ${v[0]}`);
  assert.ok(h[0] < -0.15, `höger x = ${h[0]}`);
  assert.ok(!nara(v, h, 1e-3));
  // Fingrarna pekar ut mot platsen.
  const d = T.poseVid(tl.H, tl.delar[0].slagSlut).d;
  assert.ok(d[0] > 0.5, `riktning ${d}`);
});

test('platsPunkt ligger framför kroppen och utgår från LAGE', () => {
  const fram = T.platsPunkt(Mening.PLATSER.fram);
  assert.ok(fram[2] > T.GRUNDFIGUR.lage.bröst[2] + 0.2);
  assert.equal(fram[1], T.GRUNDFIGUR.lage.neutralmitt[1]);
  for (const r of Object.values(Mening.PLATSER)) assert.ok(T.platsPunkt(r)[2] >= T.GRUNDFIGUR.lage.bröst[2] - 1e-9);
});

test('kedja utan platser är oförändrad', () => {
  const r = require('../data/tecken.json');
  const a = T.kedja([r['där'], r.kaffe]), b = T.kedja([r['där'], r.kaffe], { platser: {} });
  assert.deepEqual(a.H.map((n) => n.W), b.H.map((n) => n.W));
});

test('exempelmeningen med platser i data/meningar.json klarar valideraMening', () => {
  const med = data.meningar.filter((m) => m.tecken.some((t) => t && typeof t === 'object' && t.stall));
  assert.ok(med.length >= 1);
  for (const m of med) {
    assert.deepEqual(Mening.valideraMening(m), []);
    const tl = Mening.tidslinje(m);
    const ref = tl.platser.filter((p) => p.referent === tl.platser[0].referent);
    assert.ok(ref.length >= 2);
    assert.ok(nara(handVid(tl, ref[0].index), handVid(tl, ref[1].index)));
  }
});
