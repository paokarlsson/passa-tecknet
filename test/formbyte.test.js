// B7: handformen kan bytas under en cirkel- eller bågrörelse (fältet form på stegen cirkel och för).
// Fingervinklarna går från starthandformen till målformen under stegets tid, utan NaN,
// och positionsbanan är densamma som utan form.
const { test, after } = require('node:test');
const assert = require('node:assert');
const crypto = require('node:crypto');
require('../motor/engine.js');
require('../motor/signs.js');

const { Tecken, TeckenRecept } = globalThis;
const { HANDFORM } = Tecken;
after(() => Tecken.sattFigur());

const TID = 0.5;
const bas = (steg) => ({ form: 'flat', rikt: 'upp', vrid: 'fram', start: { lage: 'neutral' }, steg: [steg] });
const varden = (f) => f.f.flat().concat(f.t);

/** Samplar högerhanden över steget: form och handled vid andelen x av stegets tid. */
function sampla(steg) {
  const tl = Tecken.kompilera(bas(steg));
  const vid = (x) => Tecken.poseVid(tl.H, tl.slagStart + x * TID);
  return { tl, vid };
}

function kontrolleraFormbyte(namn, utan, med) {
  const a = sampla(utan), b = sampla(med);
  const flat = varden(HANDFORM.flat), pek = varden(HANDFORM.pek);
  assert.ok(flat.some((x, i) => x !== pek[i]), 'flat och pek ska skilja sig');

  // Start: lika med flat.
  assert.deepStrictEqual(varden(b.vid(0).form), flat, `${namn}: start ska vara flat`);
  // Mitten: strikt mellan flat och pek där de skiljer sig, annars lika.
  const mitt = varden(b.vid(0.5).form);
  mitt.forEach((x, i) => {
    assert.ok(Number.isFinite(x), `${namn}: NaN i mitten (${i})`);
    if (flat[i] === pek[i]) assert.strictEqual(x, flat[i]);
    else assert.ok(x > Math.min(flat[i], pek[i]) && x < Math.max(flat[i], pek[i]), `${namn}: värde ${i} = ${x} ligger inte mellan ${flat[i]} och ${pek[i]}`);
  });
  // Slut: lika med pek.
  assert.deepStrictEqual(varden(b.vid(1).form), pek, `${namn}: slut ska vara pek`);

  // Inget NaN någonstans, och samma bana som utan form.
  for (let i = 0; i <= 20; i++) {
    const x = i / 20, pa = a.vid(x), pb = b.vid(x);
    for (const v of varden(pb.form).concat(pb.W, pb.d, pb.n)) assert.ok(Number.isFinite(v), `${namn}: NaN vid ${x}`);
    assert.deepStrictEqual(pb.W, pa.W, `${namn}: banan ändras vid ${x}`);
  }
  // Utan form står handformen still på flat genom hela steget.
  for (let i = 0; i <= 10; i++) assert.deepStrictEqual(varden(a.vid(i / 10).form), flat);
}

test('B7: cirkel med form byter från flat till pek under varvet', () => {
  kontrolleraFormbyte('cirkel',
    { typ: 'cirkel', u: 'upp', w: 'höger', radie: 0.04, tid: TID },
    { typ: 'cirkel', u: 'upp', w: 'höger', radie: 0.04, tid: TID, form: 'pek' });
});

test('B7: cirkel med två varv byter form över hela steget', () => {
  const steg = { typ: 'cirkel', u: 'upp', w: 'höger', varv: 2, tid: TID, form: 'pek' };
  const tl = Tecken.kompilera(bas(steg));
  // Två varv tar 2 * TID; efter första varvet är formen halvvägs, inte framme.
  const halv = varden(Tecken.poseVid(tl.H, tl.slagStart + TID).form);
  assert.notDeepStrictEqual(halv, varden(HANDFORM.pek));
  assert.notDeepStrictEqual(halv, varden(HANDFORM.flat));
  assert.deepStrictEqual(varden(Tecken.poseVid(tl.H, tl.slagStart + 2 * TID).form), varden(HANDFORM.pek));
});

test('B7: för med båge och form byter från flat till pek under bågen', () => {
  kontrolleraFormbyte('för med båge',
    { typ: 'för', hall: 'höger', langd: 0.12, bage: 'upp', tid: TID },
    { typ: 'för', hall: 'höger', langd: 0.12, bage: 'upp', tid: TID, form: 'pek' });
});

test('B7: för utan båge och med form byter form under rörelsen', () => {
  kontrolleraFormbyte('för',
    { typ: 'för', hall: 'höger', langd: 0.12, tid: TID },
    { typ: 'för', hall: 'höger', langd: 0.12, tid: TID, form: 'pek' });
});

test('B7: befintliga recept ger samma nycklar som före formbytet', () => {
  // Fixturen från B8 täcker de ursprungliga recepten. Steg utan form går samma kodväg som förut.
  const fore = require('./fixtur/nycklar-fore-b8.json');
  for (const id of Object.keys(fore)) {
    const h = crypto.createHash('sha1').update(JSON.stringify(Object.assign(Tecken.kompilera(TeckenRecept[id]), { bryn: undefined, huvud: undefined, blick: undefined }))).digest('hex');
    assert.strictEqual(h, fore[id], id);
  }
});

// Testaren (sprint 39): formbytet fungerar åt andra hållet också (pek till flat) och slutar exakt på målet.
test('testaren: cirkel med form flat från pek slutar på flat utan NaN', () => {
  const r = { form: 'pek', rikt: 'upp', vrid: 'fram', start: { lage: 'neutral' }, steg: [{ typ: 'cirkel', u: 'upp', w: 'höger', tid: TID, form: 'flat' }] };
  const tl = Tecken.kompilera(r);
  for (let i = 0; i <= 10; i++) {
    for (const v of varden(Tecken.poseVid(tl.H, tl.slagStart + (i / 10) * TID).form)) assert.ok(Number.isFinite(v));
  }
  assert.deepStrictEqual(varden(Tecken.poseVid(tl.H, tl.slagStart).form), varden(HANDFORM.pek));
  assert.deepStrictEqual(varden(Tecken.poseVid(tl.H, tl.slagStart + TID).form), varden(HANDFORM.flat));
});
