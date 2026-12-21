// C1 och C2 (sprint 21): ögonbrynen i data och huvudets eget spår.
const { test } = require('node:test');
const assert = require('node:assert');
const Tecken = require('../motor/engine.js');
const STANDARD = Tecken.skapaFigur();   // figuren med standardmåtten (de sista testerna tecknar med den)
const { valideraRecept, valideraAlla } = require('../motor/validera.js');
const recept = require('../data/tecken.json');

const bas = (extra) => Object.assign({ form: 'flat', rikt: 'upp', vrid: 'fram', start: { lage: 'neutral' }, steg: [{ typ: 'för', hall: 'höger', tid: 0.8 }] }, extra);
const NEUTRAL = { nick: 0, vrid: 0, luta: 0, fram: 0 };

test('C1: brynVid ger lyft mitt i ett tecken med [lyft] och neutralt före och efter', () => {
  const tl = Tecken.kompilera(bas({ bryn: ['lyft'] }));
  assert.ok(Tecken.brynVid(tl.bryn, (tl.slagStart + tl.slagSlut) / 2).lyft > 0);
  assert.deepStrictEqual(Tecken.brynVid(tl.bryn, 0), { lyft: 0, ihop: 0 });
  assert.deepStrictEqual(Tecken.brynVid(tl.bryn, tl.total), { lyft: 0, ihop: 0 });
});

test('C1: minst ett utkastrecept i data har ett bryn-fält och klarar valideringen', () => {
  const med = Object.keys(recept).filter((id) => recept[id].bryn);
  assert.ok(med.length >= 1);
  med.forEach((id) => assert.deepStrictEqual(valideraRecept(id, recept[id]), []));
  assert.deepStrictEqual(valideraAlla(recept), []);
});

test('C2: HUVUDLAGE och huvudVid exporteras, utan spår är huvudet neutralt', () => {
  for (const k of ['neutral', 'nick', 'skaka', 'luta-vanster', 'luta-hoger', 'fram', 'bak']) assert.ok(Tecken.HUVUDLAGE[k], k);
  assert.deepStrictEqual(Tecken.huvudVid(undefined, 1), NEUTRAL);
  const tl = Tecken.kompilera(bas({}));
  assert.deepStrictEqual(Tecken.huvudVid(tl.huvud, (tl.slagStart + tl.slagSlut) / 2), NEUTRAL);
});

test('C2: nick ger nick-vinkel mitt i tecknet och är neutralt vid t=0 och efter slutet', () => {
  const tl = Tecken.kompilera(bas({ huvud: ['nick'] }));
  const mitt = Tecken.huvudVid(tl.huvud, (tl.slagStart + tl.slagSlut) / 2);
  assert.ok(Math.abs(mitt.nick) > 0.1, JSON.stringify(mitt));
  assert.ok(mitt.nick <= 25 * Math.PI / 180);
  assert.deepStrictEqual(Tecken.huvudVid(tl.huvud, 0), NEUTRAL);
  assert.deepStrictEqual(Tecken.huvudVid(tl.huvud, tl.total), NEUTRAL);
  assert.deepStrictEqual(Tecken.huvudVid(tl.huvud, tl.total + 1), NEUTRAL);
});

test('C2: skaka växlar tecken på vrid under slaget', () => {
  const tl = Tecken.kompilera(bas({ huvud: ['skaka'] }));
  let plus = false, minus = false;
  for (let t = tl.slagStart; t <= tl.slagSlut; t += 0.01) {
    const v = Tecken.huvudVid(tl.huvud, t).vrid;
    assert.ok(Number.isFinite(v));
    if (v > 0.1) plus = true;
    if (v < -0.1) minus = true;
  }
  assert.ok(plus && minus);
});

test('C2: forlopp med luta och fram ger lutning och framskjutning', () => {
  const tl = Tecken.kompilera(bas({ huvud: { forlopp: ['luta-hoger', 'fram'] } }));
  const d = (tl.slagSlut - tl.slagStart) / 2;
  assert.ok(Tecken.huvudVid(tl.huvud, tl.slagStart + d * 0.5).luta < -0.1);
  assert.ok(Tecken.huvudVid(tl.huvud, tl.slagStart + d * 1.6).fram > 0.01);
  assert.throws(() => Tecken.kompilera(bas({ huvud: ['snurra'] })), /huvudläge/);
});

test('C2: huvud ändrar inte händernas nycklar', () => {
  const utan = Tecken.kompilera(bas({})), med = Tecken.kompilera(bas({ huvud: ['skaka'] }));
  assert.deepStrictEqual(med.H, utan.H);
  assert.deepStrictEqual(med.V, utan.V);
  assert.deepStrictEqual(med.bryn, utan.bryn);
});

test('C2: validera ger fel för okända huvudlägen, tom lista och fel typ', () => {
  const r = (huvud) => ({ form: 'flat', rikt: 'upp', vrid: 'fram', steg: [], huvud });
  assert.deepStrictEqual(valideraRecept('x', r(['nick'])), []);
  assert.deepStrictEqual(valideraRecept('x', r({ forlopp: ['luta-vanster', 'bak'] })), []);
  assert.ok(valideraRecept('x', r(['nicka'])).some((x) => x.includes("huvud[0]: okänt huvudläge 'nicka'") && x.includes('tillåtna')));
  assert.ok(valideraRecept('x', r([])).some((x) => x.includes('minst ett huvudläge')));
  assert.ok(valideraRecept('x', r('nick')).some((x) => x.startsWith('x: huvud: måste vara')));
  assert.ok(valideraRecept('x', r({ forlopp: 3 })).some((x) => x.includes('huvud.forlopp: måste vara en lista')));
});

// Testaren, sprint 21: gränser och kantfall.
test('C2: alla huvudlägen håller sig inom ca 25 grader och 4 cm och är ändliga', () => {
  const max = 25 * Math.PI / 180;
  for (const namn of Object.keys(Tecken.HUVUDLAGE)) {
    const tl = Tecken.kompilera(bas({ huvud: { forlopp: [namn, 'skaka', namn] } }));
    for (let t = 0; t <= tl.total + 0.2; t += 0.01) {
      const v = Tecken.huvudVid(tl.huvud, t);
      for (const k of ['nick', 'vrid', 'luta']) assert.ok(Number.isFinite(v[k]) && Math.abs(v[k]) <= max, `${namn} ${k}=${v[k]} vid ${t}`);
      assert.ok(Math.abs(v.fram) <= 0.04, `${namn} fram=${v.fram}`);
    }
  }
});

test('C2: nick rör sig bara nedåt, och validera avvisar null och icke-strängar', () => {
  const tl = Tecken.kompilera(bas({ huvud: ['nick'] }));
  for (let t = 0; t <= tl.total; t += 0.01) assert.ok(Tecken.huvudVid(tl.huvud, t).nick >= 0);
  const r = (huvud) => ({ form: 'flat', rikt: 'upp', vrid: 'fram', steg: [], huvud });
  assert.ok(valideraRecept('x', r(null)).some((x) => x.includes('huvud: måste vara')));
  assert.ok(valideraRecept('x', r([3])).some((x) => x.includes('okänt huvudläge')));
  assert.ok(valideraRecept('x', r({ forlopp: [] })).some((x) => x.includes('minst ett huvudläge')));
});

// C2 (sprint 22): händer i ansiktet följer huvudet.
const munRecept = (extra) => bas(Object.assign({ start: { lage: 'mun' }, steg: [{ typ: 'för', hall: 'fram', tid: 0.8 }] }, extra));
const mittPos = (tl) => Tecken.poseVid(tl.H, (tl.slagStart + tl.slagSlut) / 2).W;
const avst = (a, b) => Tecken.V.len(Tecken.V.sub(a, b));

for (const huvud of [['fram'], ['luta-hoger']]) {
  test(`C2: hand som startar i mun följer huvudet med ${huvud[0]}`, () => {
    const utan = mittPos(Tecken.kompilera(munRecept({})));
    const med = mittPos(Tecken.kompilera(munRecept({ huvud })));
    med.forEach((x) => assert.ok(Number.isFinite(x)));
    const d = avst(utan, med);
    assert.ok(d > 0.002, 'handen flyttas inte: ' + d);
    assert.ok(d <= 0.05, 'handen flyttas för mycket: ' + d);
  });
}

test('C2: fram flyttar handen framåt och luta-hoger åt samma håll som huvudets ansikte', () => {
  const utan = mittPos(Tecken.kompilera(munRecept({})));
  assert.ok(mittPos(Tecken.kompilera(munRecept({ huvud: ['fram'] })))[2] > utan[2]);
  // Punkten under/framför nacken: foljHuvud ska ge samma förskjutning som en vridning kring nacken.
  const F = Tecken.GRUNDFIGUR, N = [F.huvud[0], F.huvud[1] - F.huvudR[1] * (F.huvudSkala || 1), F.huvud[2]];
  const p = F.lage.mun;
  assert.ok(avst(Tecken.foljHuvud(p, { nick: 0.3, vrid: 0.2, luta: -0.2, fram: 0 }), N) - avst(p, N) < 1e-12);
  assert.deepStrictEqual(Tecken.foljHuvud(p, { nick: 0, vrid: 0, luta: 0, fram: 0 }).map((x) => +x.toFixed(12)), p.map((x) => +x.toFixed(12)));
  // nick + (nedåt) sänker munnen.
  assert.ok(Tecken.foljHuvud(p, { nick: 0.2, vrid: 0, luta: 0, fram: 0 })[1] < p[1]);
});

test('C2: hand utanför ansiktet påverkas inte av huvudspåret', () => {
  const utan = Tecken.kompilera(bas({}));
  const med = Tecken.kompilera(bas({ huvud: ['luta-hoger'] }));
  assert.deepStrictEqual(med.H, utan.H);
  assert.deepStrictEqual(med.V, utan.V);
});

test('C2: alla befintliga recept ger poser utan NaN och samma poser som utan huvudfält', () => {
  for (const [id, r] of Object.entries(recept)) {
    const tl = Tecken.kompilera(r);
    for (const k of tl.H.concat(tl.V)) k.W.forEach((x) => assert.ok(Number.isFinite(x), id));
    if (!r.huvud) {
      const utan = Object.assign({}, r); delete utan.bryn;
      assert.deepStrictEqual(Tecken.kompilera(utan).H, tl.H, id);
    }
  }
});

// Testaren, sprint 22: motorns foljHuvud ska stämma med hur render3d vrider huvudgruppen
// (three.js Euler XYZ kring nacken plus fram i z), annars glider handen i förhållande till ansiktet.
test('C2: foljHuvud stämmer med three.js Euler XYZ kring nacken', async () => {
  const THREE = await import('three');
  const F = STANDARD, N = [F.huvud[0], F.huvud[1] - F.huvudR[1] * (F.huvudSkala || 1), F.huvud[2]];
  const hl = { nick: 0.25, vrid: -0.3, luta: 0.2, fram: 0.03 };
  for (const namn of ['mun', 'haka', 'panna', 'kind', 'öra']) {
    const p = F.lage[namn];
    const v = new THREE.Vector3(p[0] - N[0], p[1] - N[1], p[2] - N[2]).applyEuler(new THREE.Euler(hl.nick, hl.vrid, hl.luta, 'XYZ'));
    const forvantad = [v.x + N[0], v.y + N[1], v.z + N[2] + hl.fram];
    const fh = Tecken.foljHuvud(p, hl, F);
    fh.forEach((x, i) => assert.ok(Math.abs(x - forvantad[i]) < 1e-9, namn + ' axel ' + i));
  }
});

test('C2: spegling av foljHuvud motsvarar vrid och luta med omvänt tecken (som render3d gör)', () => {
  const hl = { nick: 0.2, vrid: 0.3, luta: -0.25, fram: 0.02 };
  const sp = (w) => Tecken.speglaPose({ W: w, d: [0, 0, 1], n: [0, 1, 0] }).W;
  const p = STANDARD.lage.kind;
  const a = sp(Tecken.foljHuvud(p, hl, STANDARD));
  const b = Tecken.foljHuvud(sp(p), { nick: hl.nick, vrid: -hl.vrid, luta: -hl.luta, fram: hl.fram }, STANDARD);
  a.forEach((x, i) => assert.ok(Math.abs(x - b[i]) < 1e-9, 'axel ' + i));
});

// Pannan ligger längre från nacken än munnen, så samma lutning flyttar handen i hej mer (ca 0,06 m).
test('C2: riktiga recept med kontakt i ansiktet (hej, äta, dricka) följer huvudet, högst cirka 0,08 m', () => {
  for (const id of ['hej', 'äta', 'dricka']) {
    const r = recept[id];
    const utan = Object.assign({}, r); delete utan.huvud;
    const a = Tecken.kompilera(utan, { figur: STANDARD }), b = Tecken.kompilera(Object.assign({}, utan, { huvud: ['luta-hoger'] }), { figur: STANDARD });
    const t = (a.slagStart + a.slagSlut) / 2;
    const d = avst(Tecken.poseVid(a.H, t).W, Tecken.poseVid(b.H, t).W);
    assert.ok(Number.isFinite(d) && d > 0.001 && d <= 0.08, id + ': ' + d);
    // Före och efter tecknet är huvudet neutralt och handen orörd.
    assert.ok(avst(Tecken.poseVid(a.H, 0.05).W, Tecken.poseVid(b.H, 0.05).W) < 1e-12, id + ' vila');
  }
  // tack startar inte i ansiktet: oförändrad.
  const tack = Object.assign({}, recept.tack); delete tack.huvud;
  assert.deepStrictEqual(Tecken.kompilera(Object.assign({}, tack, { huvud: ['nick'] }), { figur: STANDARD }).H, Tecken.kompilera(tack, { figur: STANDARD }).H);
});
