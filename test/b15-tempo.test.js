// B15: tempo (lugn, snabb, betonad) och krympande upprepning i recept.
const { test } = require('node:test');
const assert = require('node:assert');
require('../motor/engine.js');
require('../motor/validera.js');

const { Tecken, ReceptValidering } = globalThis;
const FORM = Object.keys(Tecken.HANDFORM)[0];
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

const bas = (extra) => Object.assign({
  form: FORM, rikt: 'upp', vrid: 'fram',
  steg: [{ typ: 'för', hall: 'höger', langd: 0.1 }, { typ: 'håll', tid: 0.2 }, { typ: 'för', hall: 'ned' }],
}, extra || {});
const slag = (tl) => tl.slagSlut - tl.slagStart;

test('B15: lugn ger längre och snabb kortare tecken än utan tempo', () => {
  const utan = Tecken.kompilera(bas());
  const lugn = Tecken.kompilera(bas({ tempo: 'lugn' }));
  const snabb = Tecken.kompilera(bas({ tempo: 'snabb' }));
  assert.ok(lugn.total > utan.total && slag(lugn) > slag(utan));
  assert.ok(snabb.total < utan.total && slag(snabb) < slag(utan));
  assert.ok(Math.abs(slag(lugn) - 1.3 * slag(utan)) < 1e-9);
  assert.ok(Math.abs(slag(snabb) - 0.75 * slag(utan)) < 1e-9);
  // Samma rörelse: slutposen är densamma.
  const sist = (tl) => tl.H[tl.H.length - 3].W;
  assert.ok(dist(sist(lugn), sist(utan)) < 1e-9 && dist(sist(snabb), sist(utan)) < 1e-9);
});

test('B15: betonad ger paus i början, hårt stopp och längre hållning', () => {
  const utan = Tecken.kompilera(bas());
  const bet = Tecken.kompilera(bas({ tempo: 'betonad' }));
  assert.ok(bet.total > utan.total);
  assert.ok(slag(bet) > slag(utan));
  // Handen står still under pausen i början av slaget.
  const k0 = bet.H[2], k1 = bet.H[3];
  assert.ok(k1.t > k0.t && dist(k0.W, k1.W) < 1e-12);
  // Hårt stopp: easing 'in' in i sista slagnyckeln.
  const sistaSlag = bet.H.filter((k) => Math.abs(k.t - bet.slagSlut) < 1e-9)[0];
  assert.strictEqual(sistaSlag.mjuk, 'in');
  // Längre hållning efter slaget.
  const hall = (tl) => tl.total - tl.slagSlut;
  assert.ok(hall(bet) > hall(utan));
});

test('B15: krympande upprepning ger mindre utslag på sista varvet än på första', () => {
  const r = bas({ steg: [{ typ: 'upprepa', n: 3, krymp: 0.4, steg: [{ typ: 'för', hall: 'ned', langd: 0.1 }, { typ: 'för', hall: 'upp', langd: 0.1 }] }] });
  const H = Tecken.kompilera(r).H;
  // H[0], H[1] är vila; H[2] är startposen, därefter två nycklar per varv.
  const varv = [0, 1, 2].map((i) => dist(H[2 + 2 * i].W, H[3 + 2 * i].W));
  assert.ok(varv[2] < varv[0], `sista ${varv[2]} ska vara mindre än första ${varv[0]}`);
  assert.ok(varv[1] < varv[0] && varv[2] < varv[1]);
  // Utan krymp är varven lika stora.
  const H2 = Tecken.kompilera(bas({ steg: [{ typ: 'upprepa', n: 3, steg: r.steg[0].steg }] })).H;
  assert.ok(Math.abs(dist(H2[2].W, H2[3].W) - dist(H2[6].W, H2[7].W)) < 1e-9);
  // Tempo och krymp går att kombinera.
  const lugn = Tecken.kompilera(Object.assign({}, r, { tempo: 'lugn' }));
  assert.ok(slag(lugn) > slag(Tecken.kompilera(r)));
});

test('B15: recept utan tempo ger samma tidslinje som förut', () => {
  const r = bas();
  const a = Tecken.kompilera(r);
  assert.deepStrictEqual(Tecken.kompilera(Object.assign({}, r, { tempo: undefined })), a);
  // Tiderna är oförändrade: slaget är summan av stegtiderna (0,3 + 0,2 + 0,3) och
  // totalen paus + före + slag + håll + efter + paus.
  assert.ok(Math.abs(slag(a) - 0.8) < 1e-9);
  assert.ok(Math.abs(a.total - (0.22 + 0.44 + 0.8 + 0.34 + 0.5 + 0.22)) < 1e-9);
  // Inga tecken i data har tempofältet, så deras tidslinjer berörs inte.
  const data = require('../data/tecken.json');
  for (const id of Object.keys(data)) assert.strictEqual(data[id].tempo, undefined, id);
});

test('B15: validera godkänner tempo och krymp och underkänner okända tempon', () => {
  const { valideraRecept } = ReceptValidering;
  for (const tempo of ['lugn', 'snabb', 'betonad']) assert.deepStrictEqual(valideraRecept('x', bas({ tempo })), []);
  assert.deepStrictEqual(valideraRecept('x', bas({ tempo: 'lugn', steg: [{ typ: 'upprepa', n: 3, krymp: 0.4, steg: [{ typ: 'för', hall: 'ned' }] }] })), []);
  const fel = valideraRecept('x', bas({ tempo: 'långsam' }));
  assert.deepStrictEqual(fel, ["x: tempo: okänt tempo 'långsam' (tillåtna: lugn, snabb, betonad)"]);
  assert.strictEqual(valideraRecept('x', bas({ tempo: 2 })).length, 1);
  assert.throws(() => Tecken.kompilera(bas({ tempo: 'långsam' })), /Okänt tempo/);
});
