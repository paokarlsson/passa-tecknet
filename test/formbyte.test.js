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

// Sprint 40 (B7): formbytet under båge, och under för och cirkel i vänsterhandens stegV.
test('B7: båge med form byter från flat till pek under bågen', () => {
  kontrolleraFormbyte('båge',
    { typ: 'båge', hall: 'höger', bukt: 'upp', langd: 0.12, tid: TID },
    { typ: 'båge', hall: 'höger', bukt: 'upp', langd: 0.12, tid: TID, form: 'pek' });
});

/** Tvåhandsrecept: högerhanden står still, vänsterhanden gör stegV. */
const tvaHand = (stegV) => ({
  hander: 'båda', form: 'flat', rikt: 'upp', vrid: 'fram', start: { lage: 'neutral' },
  steg: [{ typ: 'håll', tid: TID }], stegV: [stegV],
});

/** Samma kontroll som kontrolleraFormbyte, men mot vänsterhanden (tl.V). */
function kontrolleraFormbyteV(namn, utan, med) {
  const a = Tecken.kompilera(tvaHand(utan)), b = Tecken.kompilera(tvaHand(med));
  const vidA = (x) => Tecken.poseVid(a.V, a.slagStart + x * TID), vidB = (x) => Tecken.poseVid(b.V, b.slagStart + x * TID);
  const flat = varden(HANDFORM.flat), pek = varden(HANDFORM.pek);

  assert.deepStrictEqual(varden(vidB(0).form), flat, `${namn}: start ska vara flat`);
  const mitt = varden(vidB(0.5).form);
  mitt.forEach((x, i) => {
    assert.ok(Number.isFinite(x), `${namn}: NaN i mitten (${i})`);
    if (flat[i] === pek[i]) assert.strictEqual(x, flat[i]);
    else assert.ok(x > Math.min(flat[i], pek[i]) && x < Math.max(flat[i], pek[i]), `${namn}: värde ${i} = ${x} ligger inte mellan ${flat[i]} och ${pek[i]}`);
  });
  assert.deepStrictEqual(varden(vidB(1).form), pek, `${namn}: slut ska vara pek`);

  for (let i = 0; i <= 20; i++) {
    const x = i / 20, pa = vidA(x), pb = vidB(x);
    for (const v of varden(pb.form).concat(pb.W, pb.d, pb.n)) assert.ok(Number.isFinite(v), `${namn}: NaN vid ${x}`);
    assert.deepStrictEqual(pb.W, pa.W, `${namn}: banan ändras vid ${x}`);
  }
  for (let i = 0; i <= 10; i++) assert.deepStrictEqual(varden(vidA(i / 10).form), flat);
  // Vänsterhanden rör sig verkligen (annars testas inte stegV).
  assert.notDeepStrictEqual(vidB(0).W, vidB(1).W, `${namn}: vänsterhanden ska röra sig`);
  // Högerhanden påverkas inte av vänsterhandens formbyte.
  for (let i = 0; i <= 10; i++) assert.deepStrictEqual(Tecken.poseVid(b.H, b.slagStart + (i / 10) * TID), Tecken.poseVid(a.H, a.slagStart + (i / 10) * TID));
}

test('B7: för med form i stegV byter vänsterhandens form från flat till pek', () => {
  kontrolleraFormbyteV('stegV för',
    { typ: 'för', hall: 'vänster', langd: 0.12, tid: TID },
    { typ: 'för', hall: 'vänster', langd: 0.12, tid: TID, form: 'pek' });
});

test('B7: cirkel med form i stegV byter vänsterhandens form från flat till pek', () => {
  kontrolleraFormbyteV('stegV cirkel',
    { typ: 'cirkel', u: 'upp', w: 'vänster', radie: 0.04, tid: TID },
    { typ: 'cirkel', u: 'upp', w: 'vänster', radie: 0.04, tid: TID, form: 'pek' });
});

test('B7: båge med form i stegV byter vänsterhandens form från flat till pek', () => {
  kontrolleraFormbyteV('stegV båge',
    { typ: 'båge', hall: 'vänster', bukt: 'upp', langd: 0.12, tid: TID },
    { typ: 'båge', hall: 'vänster', bukt: 'upp', langd: 0.12, tid: TID, form: 'pek' });
});

// B34: handintern rörelse under förflyttning (fingrar: 'spela' | 'strö' | 'vinka', takt standard 3).
const ARTER = ['spela', 'strö', 'vinka'];
const STEGMALL = {
  'för': { typ: 'för', hall: 'höger', langd: 0.12, tid: TID },
  'för med båge': { typ: 'för', hall: 'höger', langd: 0.12, bage: 'upp', tid: TID },
  'båge': { typ: 'båge', hall: 'höger', bukt: 'upp', langd: 0.12, tid: TID },
  'cirkel': { typ: 'cirkel', u: 'upp', w: 'höger', radie: 0.04, tid: TID },
};
for (const [typnamn, mall] of Object.entries(STEGMALL)) {
  for (const art of ARTER) {
    test(`B34: ${typnamn} med fingrar '${art}' rör fingrarna utan NaN och slutar i målformen`, () => {
      const med = sampla(Object.assign({}, mall, { fingrar: art, form: 'pek' }));
      const utan = sampla(Object.assign({}, mall, { form: 'pek' }));
      for (let i = 0; i <= 40; i++) {
        const p = med.vid(i / 40);
        for (const x of varden(p.form).concat(p.W, p.d, p.n)) assert.ok(Number.isFinite(x), `${typnamn}/${art}: NaN vid ${i / 40}`);
      }
      // Start: lika med startformen (flat). Slut: lika med målformen (pek).
      assert.deepStrictEqual(varden(med.vid(0).form), varden(HANDFORM.flat));
      assert.deepStrictEqual(varden(med.vid(1).form), varden(HANDFORM.pek), `${typnamn}/${art}: slutformen ska vara målformen`);
      // Fingerböjningen skiljer sig mellan provpunkterna och från formbytet utan fingrar.
      const a = varden(med.vid(0.25).form), b = varden(med.vid(0.5).form);
      assert.ok(a.some((x, i) => Math.abs(x - b[i]) > 1), `${typnamn}/${art}: ingen skillnad mellan u=0,25 och u=0,5`);
      assert.ok(a.some((x, i) => Math.abs(x - varden(utan.vid(0.25).form)[i]) > 1), `${typnamn}/${art}: fingrarna rör sig inte`);
      // Handleden hamnar på samma slutpunkt som utan fingrar.
      med.vid(1).W.forEach((x, i) => assert.ok(Math.abs(x - utan.vid(1).W[i]) < 1e-9, `${typnamn}/${art}: slutpunkten ändras`));
    });
  }
}

test('B34: fingerSving är oförändrad i start och slut och följer arten', () => {
  const { fingerSving } = Tecken;
  const flat = HANDFORM.flat;
  for (const art of ARTER) {
    assert.deepStrictEqual(fingerSving('flat', art, 0, 3), flat);
    assert.deepStrictEqual(fingerSving('flat', art, 1, 3), flat);
    const m = fingerSving('flat', art, 0.3, 3);
    assert.notStrictEqual(m, flat);
    assert.ok(varden(m).every(Number.isFinite));
  }
  // vinka: alla fyra fingrar böjs lika i grundleden, tummen orörd.
  const v = fingerSving('flat', 'vinka', 0.1, 3);
  const dv = v.f.map((fi, i) => fi[0] - flat.f[i][0]);
  assert.ok(Math.abs(dv[0]) > 1 && dv.every((x) => Math.abs(x - dv[0]) < 1e-9));
  assert.deepStrictEqual(v.t, flat.t);
  // spela: fasförskjutning per finger ger olika böjning.
  const s = fingerSving('flat', 'spela', 0.1, 3);
  const ds = s.f.map((fi, i) => fi[0] - flat.f[i][0]);
  assert.ok(new Set(ds.map((x) => x.toFixed(3))).size === 4);
  // strö: öppen och spretad mellan, sluten med tummen mot topparna vid nollställena.
  const oppen = fingerSving('knuten', 'strö', 0.5 / 3, 3), sluten = fingerSving('knuten', 'strö', 1 / 3, 3);
  assert.ok(oppen.f[0][0] < sluten.f[0][0], 'strö ska öppna fingrarna');
  assert.ok(oppen.f[3][3] < sluten.f[3][3], 'strö ska spreta lillfingret');
  // Handformen i HANDFORM ändras inte.
  assert.deepStrictEqual(HANDFORM.flat.f[0], [0, 0, 0, 1]);
  assert.throws(() => fingerSving('flat', 'trumma', 0.5, 3), /Okänd fingerrörelse/);
});

// Testaren (sprint 41): fingrar utan form slutar i startformen, och fingrar i upprepa och stegV ger inga NaN.
test('testaren B34: för med fingrar utan form slutar i startformen, och tidslinjen är lika lång', () => {
  for (const art of ARTER) {
    const steg = { typ: 'för', hall: 'höger', langd: 0.12, tid: TID, fingrar: art, takt: 2 };
    const med = sampla(steg), utan = sampla({ typ: 'för', hall: 'höger', langd: 0.12, tid: TID });
    assert.deepStrictEqual(varden(med.vid(1).form), varden(HANDFORM.flat), `${art}: slutformen ska vara startformen`);
    assert.ok(Math.abs(med.tl.total - utan.tl.total) < 1e-9 && Math.abs(med.tl.slagSlut - utan.tl.slagSlut) < 1e-9, `${art}: stegets tid ska inte ändras`);
    assert.ok(varden(med.vid(0.3).form).some((x, i) => Math.abs(x - varden(HANDFORM.flat)[i]) > 1), `${art}: fingrarna ska röra sig`);
  }
});

test('testaren B34: fingrar i upprepa och i stegV ger poser utan NaN', () => {
  const r = { hander: 'båda', form: 'flat', rikt: 'upp', vrid: 'fram', start: { lage: 'neutral' },
    steg: [{ typ: 'upprepa', n: 2, steg: [{ typ: 'båge', hall: 'höger', bukt: 'upp', langd: 0.1, tid: 0.4, fingrar: 'vinka', takt: 2 }] }],
    stegV: [{ typ: 'cirkel', u: 'upp', w: 'vänster', radie: 0.03, tid: 0.8, fingrar: 'strö' }] };
  assert.deepStrictEqual(require('../motor/validera.js').valideraRecept('prov', r), []);
  const tl = Tecken.kompilera(r);
  for (const spar of [tl.H, tl.V].filter(Boolean)) {
    const forms = [];
    for (let i = 0; i <= 60; i++) {
      const p = Tecken.poseVid(spar, tl.slagStart + i * 0.0133);
      for (const x of varden(p.form).concat(p.W)) assert.ok(Number.isFinite(x), 'NaN i posen');
      forms.push(varden(p.form).join(','));
    }
    assert.ok(new Set(forms).size > 5, 'handformen ska ändras under rörelsen');
  }
});
