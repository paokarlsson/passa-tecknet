// C3 (sprint 22, del 1): ögonens blickspår. Blick mot händerna kommer i nästa del.
const { test } = require('node:test');
const assert = require('node:assert');
require('../motor/engine.js');
const { valideraRecept } = require('../motor/validera.js');
const recept = require('../data/tecken.json');
const { Tecken } = globalThis;

const bas = (extra) => Object.assign({ form: 'flat', rikt: 'upp', vrid: 'fram', start: { lage: 'neutral' }, steg: [{ typ: 'för', hall: 'höger', tid: 0.8 }] }, extra);

test('C3: BLICKLAGE och blickVid exporteras, lägena ligger i −1..1', () => {
  for (const k of ['betraktare', 'upp', 'ner', 'vanster', 'hoger', 'fram-vanster', 'fram-hoger']) {
    const p = Tecken.BLICKLAGE[k];
    assert.ok(p, k);
    assert.ok(Math.abs(p.x) <= 1 && Math.abs(p.y) <= 1, k);
  }
  assert.deepStrictEqual(Tecken.BLICKLAGE.betraktare, { x: 0, y: 0 });
});

test('C3: utan spår är blicken mot betraktaren', () => {
  assert.deepStrictEqual(Tecken.blickVid(undefined, 1), { x: 0, y: 0 });
  const tl = Tecken.kompilera(bas({}));
  assert.ok(tl.blick);
  assert.deepStrictEqual(Tecken.blickVid(tl.blick, (tl.slagStart + tl.slagSlut) / 2), { x: 0, y: 0 });
});

test('C3: [hoger] ger x > 0 mitt i slaget och 0 i början och slutet', () => {
  const tl = Tecken.kompilera(bas({ blick: ['hoger'] }));
  assert.ok(Tecken.blickVid(tl.blick, (tl.slagStart + tl.slagSlut) / 2).x > 0);
  assert.deepStrictEqual(Tecken.blickVid(tl.blick, 0), { x: 0, y: 0 });
  assert.deepStrictEqual(Tecken.blickVid(tl.blick, tl.total), { x: 0, y: 0 });
});

test('C3: forlopp går från upp till vänster', () => {
  const tl = Tecken.kompilera(bas({ blick: { forlopp: ['upp', 'vanster'] } }));
  const d = (tl.slagSlut - tl.slagStart) / 2;
  assert.ok(Tecken.blickVid(tl.blick, tl.slagStart + d * 0.5).y > 0.5);
  assert.ok(Tecken.blickVid(tl.blick, tl.slagStart + d * 1.6).x < -0.5);
});

test('C3: okänt blickläge kastar fel och underkänns av valideringen', () => {
  assert.throws(() => Tecken.kompilera(bas({ blick: ['snett'] })), /blickläge/);
  assert.deepStrictEqual(valideraRecept('x', bas({ blick: ['hoger', 'upp'] })), []);
  assert.deepStrictEqual(valideraRecept('x', bas({ blick: { forlopp: ['fram-vanster'] } })), []);
  assert.ok(valideraRecept('x', bas({ blick: ['snett'] })).length > 0);
  assert.ok(valideraRecept('x', bas({ blick: 'hoger' })).length > 0);
  assert.ok(valideraRecept('x', bas({ blick: [] })).length > 0);
});

test('C3: kompilera ger inga NaN i blicken för alla recept', () => {
  for (const [id, r] of Object.entries(recept)) {
    const tl = Tecken.kompilera(r);
    for (let t = 0; t <= tl.total; t += 0.05) {
      const b = Tecken.blickVid(tl.blick, t);
      assert.ok(Number.isFinite(b.x) && Number.isFinite(b.y), id);
    }
  }
});

// C3 (sprint 23, del 2): blick mot händerna.
const pose = (xH, xV, y = 0) => ({ H: { W: [xH, y, 0.27] }, V: { W: [xV, y, 0.27] } });

test('C3: handlägena finns och valideringen godkänner dem', () => {
  for (const k of ['hand-hoger', 'hand-vanster', 'hander']) assert.ok(Tecken.BLICKLAGE[k], k);
  assert.deepStrictEqual(valideraRecept('x', bas({ blick: ['hand-hoger'] })), []);
  assert.deepStrictEqual(valideraRecept('x', bas({ blick: { forlopp: ['hand-vanster', 'hander'] } })), []);
  const fel = valideraRecept('x', bas({ blick: ['hand'] }));
  assert.match(fel.join(' '), /okänt blickläge.*hand-hoger/);
});

test('C3: en hand till höger ger x > 0, till vänster x < 0, begränsat till −1..1', () => {
  const tl = Tecken.kompilera(bas({ blick: ['hand-hoger'] }));
  const t = (tl.slagStart + tl.slagSlut) / 2;
  const b = Tecken.blickVid(tl.blick, t, pose(0.2, -0.2, 0.3));
  assert.ok(b.x > 0, 'x > 0 för hand till höger');
  assert.ok(Tecken.blickVid(tl.blick, t, pose(-0.2, 0.2, 0.3)).x < 0);
  const l = Tecken.blickVid(tl.blick, t, pose(5, 5, -5));
  assert.strictEqual(l.x, 1); assert.strictEqual(l.y, -1);
  // hander: mitten av båda.
  const tl2 = Tecken.kompilera(bas({ blick: ['hander'] }));
  assert.ok(Math.abs(Tecken.blickVid(tl2.blick, t, pose(0.2, -0.2, 0.3)).x) < 1e-9);
});

test('C3: en hand som rör sig ger ändrad blick i en riktig tidslinje', () => {
  const tl = Tecken.kompilera(bas({ blick: ['hand-hoger'] }));
  const vid = (t) => Tecken.blickVid(tl.blick, t, { H: Tecken.poseVid(tl.H, t), V: Tecken.poseVid(tl.V, t) });
  const a = vid(tl.slagStart + 0.05), b = vid(tl.slagSlut - 0.05);
  assert.ok(Math.abs(a.x - b.x) > 0.01, 'blicken följer handen');
  for (let t = 0; t <= tl.total; t += 0.05) {
    const p = vid(t);
    assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y) && Math.abs(p.x) <= 1 && Math.abs(p.y) <= 1);
  }
});

test('C3: utan pose faller handlägena tillbaka till fasta värden, och gamla recept är oförändrade', () => {
  const tl = Tecken.kompilera(bas({ blick: ['hand-hoger'] }));
  const t = (tl.slagStart + tl.slagSlut) / 2;
  assert.deepStrictEqual(Tecken.blickVid(tl.blick, t), { x: Tecken.BLICKLAGE['hand-hoger'].x, y: Tecken.BLICKLAGE['hand-hoger'].y });
  const gammal = Tecken.kompilera(bas({ blick: ['hoger'] }));
  assert.deepStrictEqual(Tecken.blickVid(gammal.blick, t, pose(0.2, -0.2)), Tecken.blickVid(gammal.blick, t));
});

// Testaren, sprint 23: huvudets koordinater och reservfall.
test('C3: ett huvud som redan vänts mot handen ger mindre pupillförskjutning (huvudets koordinater)', () => {
  const tl = Tecken.kompilera(bas({ blick: ['hand-hoger'] }));
  const t = (tl.slagStart + tl.slagSlut) / 2;
  const p = pose(0.15, -0.15, 0.385);
  p.H.W = [0.15, 0.385, 0.35];
  const rakt = Tecken.blickVid(tl.blick, t, p);
  // Hitta en vridning som för ögonen mot handen: den som ger minst |x|.
  let minst = Infinity;
  for (const vrid of [-0.6, -0.3, 0.3, 0.6]) minst = Math.min(minst, Math.abs(Tecken.blickVid(tl.blick, t, Object.assign({}, p, { huvud: { nick: 0, vrid, luta: 0, fram: 0 } })).x));
  assert.ok(rakt.x > 0.3, 'utan vridning tittar ögonen åt handen');
  assert.ok(minst < rakt.x - 0.2, 'med huvudet vänt mot handen behövs mindre förskjutning');
  // Neutralt huvud ger samma blick som inget huvud.
  const neutral = Tecken.blickVid(tl.blick, t, Object.assign({}, p, { huvud: { nick: 0, vrid: 0, luta: 0, fram: 0 } }));
  assert.ok(Math.abs(neutral.x - rakt.x) < 1e-9 && Math.abs(neutral.y - rakt.y) < 1e-9);
});

test('C3: hander faller tillbaka på den hand som finns, och en hand utan W ger reservvärdet', () => {
  const tl = Tecken.kompilera(bas({ blick: ['hander'] }));
  const t = (tl.slagStart + tl.slagSlut) / 2;
  const enHand = Tecken.blickVid(tl.blick, t, { H: { W: [0.2, 0.385, 0.27] } });
  assert.ok(enHand.x > 0, 'bara högra handen: blicken följer den');
  const tl2 = Tecken.kompilera(bas({ blick: ['hand-vanster'] }));
  assert.deepStrictEqual(Tecken.blickVid(tl2.blick, t, { H: { W: [0, 0, 0] } }), { x: Tecken.BLICKLAGE['hand-vanster'].x, y: Tecken.BLICKLAGE['hand-vanster'].y });
});
