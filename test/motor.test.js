// Motortester: recepten kompilerar på alla förvalda tecknare utan NaN och inom räckhåll.
const { test } = require('node:test');
const assert = require('node:assert');
const Motor = require('../motor/engine.js');
const TeckenRecept = require('./hjalp/data.js').recept;
const TeckenUtseende = require('../motor/utseende.js');
const TeckenKontroll = require('../motor/kontroll.js');

// Utan angiven figur kompilerar testerna här för standardtecknarens figur (FIG).
const FIG = Motor.skapaFigur();
const Tecken = Object.assign({}, Motor, { kompilera: (recept, val) => Motor.kompilera(recept, Object.assign({ figur: FIG }, val)) });
const { V } = Tecken;
const MARGINAL = 0.005;
// B38: antalet tecken läses ur data/tecken.json; B8-jämförelsen gäller de 6 ursprungliga.
const URSPRUNGLIGA = ['hej', 'tack', 'bil', 'äta', 'dricka', 'kaffe'];
const ANTAL = Object.keys(require('../data/tecken.json')).length;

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

test('motorn och recepten laddar', () => {
  assert.ok(Tecken && typeof Tecken.kompilera === 'function');
  assert.ok(TeckenRecept && Object.keys(TeckenRecept).length > 0);
});

test('arAndlig hittar NaN och Infinity med sökväg', () => {
  assert.throws(() => arAndlig({ H: [{ W: [0, NaN, 0] }] }, 'x'), /x\.H\[0\]\.W\[1\]/);
  assert.throws(() => arAndlig({ a: Infinity }, 'y'), /y\.a/);
  assert.doesNotThrow(() => arAndlig({ a: [1, 2, { b: 'text' }] }, 'z'));
});

test('minst tio förvalda tecknare finns', () => {
  assert.ok(TeckenUtseende.FORVAL.length >= 10); // K6: Sam och Jonas tillkom i sprint 61
});

for (const u of TeckenUtseende.FORVAL) {
  test(`tecknare ${u.namn}`, () => {
    const figur = TeckenUtseende.los(u).figur;
    const arm = figur.overarm + figur.underarm + MARGINAL;
    for (const [id, r] of Object.entries(TeckenRecept)) {
      const namn = `${u.namn}/${id}`;
      const tl = Tecken.kompilera(r, { figur });
      arAndlig(tl, namn);
      assert.ok(tl.total > 0, `${namn}: total ska vara > 0 (${tl.total})`);
      assert.ok(tl.slagSlut > tl.slagStart, `${namn}: slagSlut (${tl.slagSlut}) ska vara > slagStart (${tl.slagStart})`);
      assert.ok(Array.isArray(tl.H) && tl.H.length > 0, `${namn}: H är tom`);
      assert.ok(Array.isArray(tl.V) && tl.V.length > 0, `${namn}: V är tom`);
      for (const sida of ['H', 'V']) {
        tl[sida].forEach((k, i) => {
          const d = V.len(V.sub(k.W, figur.axel[sida]));
          assert.ok(d <= arm, `${namn}: handled utanför räckvidd (${d.toFixed(3)} > ${arm.toFixed(3)}) i ${sida}[${i}]`);
        });
      }
      for (let i = 0; i < 20; i++) {
        const t = (tl.total * i) / 19;
        arAndlig(Tecken.poseVid(tl.H, t), `${namn}/poseVid(H, ${t.toFixed(3)})`);
        arAndlig(Tecken.poseVid(tl.V, t), `${namn}/poseVid(V, ${t.toFixed(3)})`);
        arAndlig(Tecken.munVid(tl.mun, t), `${namn}/munVid(${t.toFixed(3)})`);
      }
    }
  });
}

// B19 (sprint 28): räckviddstestet ovan kontrollerar bara nycklarna. Här kontrolleras
// också marginalen med mellanprov (dt 1/120) över hela slaget via kontroll.js.
test('räckvidd med mellanprov: alla recept × alla tecknare har marginal ≥ 0 (kontroll.js)', () => {
  const K = TeckenKontroll;
  const fel = [];
  let antal = 0, minst = Infinity, varst = '';
  for (const u of TeckenUtseende.FORVAL) {
    const figur = TeckenUtseende.los(u).figur;
    for (const [id, r] of Object.entries(TeckenRecept)) {
      const res = K.rackvidd(r, { figur });
      assert.ok(Number.isFinite(res.marginal), `${u.namn}/${id}: marginal är inte ett tal`);
      if (res.marginal < minst) { minst = res.marginal; varst = `${u.namn}/${id}`; }
      for (const f of res.fel) fel.push(`${u.namn}/${id}: ${f.typ} ${f.hand} ${f.varde.toFixed(3)} m vid ${f.t.toFixed(3)} s`);
      antal++;
    }
  }
  assert.strictEqual(antal, ANTAL * TeckenUtseende.FORVAL.length, `${ANTAL} recept × ${TeckenUtseende.FORVAL.length} tecknare`);
  assert.ok(ANTAL >= URSPRUNGLIGA.length && TeckenUtseende.FORVAL.length >= 10, `minst ${URSPRUNGLIGA.length} recept × 10 tecknare (${antal})`);
  assert.deepStrictEqual(fel, [], `0 räckviddsfel (minsta marginal ${minst.toFixed(3)} m, ${varst})`);
  assert.ok(minst >= K.GRANS.marg);
});

// B8 (sprint 19): nya rörelsesteg sicksack, spiral och upprepa med krymp.
const crypto = require('node:crypto');
const bas = (steg) => ({ form: 'flat', rikt: 'upp', vrid: 'fram', start: { lage: 'neutral' }, steg });
// Nycklarna börjar med två vilonycklar och slutar med håll + två vilonycklar.
const nycklarH = (steg) => Tecken.kompilera(bas(steg)).H.slice(2, -3);
const avstand = (a, b) => V.len(V.sub(a, b));
const inomArm = (tl) => {
  const arm = FIG.overarm + FIG.underarm + MARGINAL;
  for (const sida of ['H', 'V']) for (const k of tl[sida]) assert.ok(V.len(V.sub(k.W, FIG.axel[sida])) <= arm, `utanför räckvidd i ${sida}`);
};

test('B8: befintliga recept ger identiska nycklar som före de nya stegen', () => {
  const fore = require('./fixtur/nycklar-fore-b8.json');
  for (const id of URSPRUNGLIGA) {
    const r = TeckenRecept[id];
    assert.ok(r, `${id} saknas`);
    const h = crypto.createHash('sha1').update(JSON.stringify(Object.assign(Tecken.kompilera(r), { bryn: undefined, huvud: undefined, blick: undefined, figur: undefined }))).digest('hex');
    assert.strictEqual(h, fore[id], `${id} har ändrade nycklar`);
  }
  assert.deepStrictEqual(Object.keys(fore).sort(), [...URSPRUNGLIGA].sort());
});

test('B8: sicksack ger en nyckel per hörn och växlar sida', () => {
  const k = nycklarH([{ typ: 'sicksack', hall: 'höger', 'tvär': 'upp', antal: 5, langd: 0.12, bredd: 0.04, tid: 0.5 }]);
  assert.strictEqual(k.length, 1 + 5);
  const y0 = k[0].W[1];
  const sidor = k.slice(1, -1).map((x) => Math.sign(Math.round((x.W[1] - y0) * 1e6)));
  assert.deepStrictEqual(sidor, [1, -1, 1, -1]);
  // Framåt längs hall hela tiden, och sista nyckeln landar på linjen.
  const xs = k.map((x) => x.W[0]);
  for (let i = 1; i < xs.length; i++) assert.ok(Math.abs(xs[i] - xs[i - 1]) > 0.01);
  assert.ok(Math.abs(k[5].W[1] - y0) < 1e-9);
  assert.ok(Math.abs(avstand(k[5].W, k[0].W) - 0.12) < 1e-9);
  assert.ok(k.slice(1).every((x) => x.mjuk === 'lin'));
});

test('B8: spiralens radie ändras monotont mot slutradien', () => {
  const r0 = 0.05, r1 = 0.01;
  const k = nycklarH([{ typ: 'spiral', u: 'höger', w: 'upp', varv: 2, radie: r0, slutradie: r1, tid: 1 }]);
  assert.strictEqual(k.length, 1 + 20);
  const mitt = V.sub(k[0].W, V.mul(Tecken.hall('höger'), r0));
  const radier = k.map((x) => avstand(x.W, mitt));
  assert.ok(Math.abs(radier[0] - r0) < 1e-9);
  assert.ok(Math.abs(radier[20] - r1) < 1e-9);
  for (let i = 1; i < radier.length; i++) assert.ok(radier[i] < radier[i - 1], `radien ska krympa vid ${i}`);
  // Växande spiral åt andra hållet.
  const v = nycklarH([{ typ: 'spiral', u: 'höger', w: 'upp', radie: 0.01, slutradie: 0.04 }]);
  const m2 = V.sub(v[0].W, V.mul(Tecken.hall('höger'), 0.01));
  const rv = v.map((x) => avstand(x.W, m2));
  for (let i = 1; i < rv.length; i++) assert.ok(rv[i] > rv[i - 1]);
});

test('B8: upprepa med krymp gör varje upprepning kortare, utan krymp som förut', () => {
  const steg = [{ typ: 'för', hall: 'höger', langd: 0.08, tid: 0.2 }, { typ: 'för', hall: 'vänster', langd: 0.08, tid: 0.2 }];
  const utan = nycklarH([{ typ: 'upprepa', n: 3, steg }]);
  const forr = nycklarH([...steg, ...steg, ...steg]);
  assert.deepStrictEqual(utan.map((x) => x.W), forr.map((x) => x.W));
  const k = nycklarH([{ typ: 'upprepa', n: 3, krymp: 0.5, steg }]);
  const langder = [1, 3, 5].map((i) => avstand(k[i].W, k[i - 1].W));
  assert.ok(Math.abs(langder[0] - 0.08) < 1e-9);
  assert.ok(Math.abs(langder[1] - 0.04) < 1e-9);
  assert.ok(Math.abs(langder[2] - 0.02) < 1e-9);
  // Krymp verkar också på cirkelns radie och på standardlängder.
  const c = nycklarH([{ typ: 'upprepa', n: 2, krymp: 0.5, steg: [{ typ: 'cirkel', u: 'höger', w: 'upp' }] }]);
  const halv = (i) => avstand(c[i].W, c[i + 5].W); // diameter efter ett halvt varv
  assert.ok(Math.abs(halv(0) - 0.06) < 1e-9 && Math.abs(halv(10) - 0.03) < 1e-9);
});

test('B8: de nya stegen håller händerna inom armlängd utan NaN', () => {
  const r = bas([
    { typ: 'sicksack', hall: 'ned', 'tvär': 'höger', antal: 4, langd: 0.15, bredd: 0.05 },
    { typ: 'spiral', u: 'höger', w: 'upp', varv: 1.5, radie: 0.02, slutradie: 0.06, fram: 'fram', langd: 0.05 },
    { typ: 'upprepa', n: 3, krymp: 0.3, steg: [{ typ: 'sicksack', hall: 'upp', 'tvär': 'höger', antal: 3, langd: 0.06, bredd: 0.03 }] },
  ]);
  const tl = Tecken.kompilera(r);
  arAndlig(tl, 'b8');
  inomArm(tl);
});

test('B8 (testare): krymp skalar sicksackens standardlängd och bredd, och krymp 0 är som utan', () => {
  const steg = [{ typ: 'sicksack', hall: 'höger', 'tvär': 'upp', antal: 2 }];
  const k = nycklarH([{ typ: 'upprepa', n: 2, krymp: 0.5, steg }]);
  // Varv 1: 0,1 m framåt; varv 2: 0,05 m. Hörnens utslag: 0,015 och 0,0075.
  assert.strictEqual(k.length, 1 + 4);
  assert.ok(Math.abs(avstand(k[2].W, k[0].W) - 0.1) < 1e-9);
  assert.ok(Math.abs(avstand(k[4].W, k[2].W) - 0.05) < 1e-9);
  assert.ok(Math.abs(Math.abs(k[1].W[1] - k[0].W[1]) - 0.015) < 1e-9);
  assert.ok(Math.abs(Math.abs(k[3].W[1] - k[2].W[1]) - 0.0075) < 1e-9);
  assert.deepStrictEqual(nycklarH([{ typ: 'upprepa', n: 2, krymp: 0, steg }]).map((x) => x.W),
    nycklarH([{ typ: 'upprepa', n: 2, steg }]).map((x) => x.W));
});

// B8 (sprint 20): bågen och krymp av standardvärden.
test('B8: bågen slutar på målet och buktar ut ungefär hojd mitt på banan', () => {
  const hojd = 0.05, langd = 0.12;
  const k = nycklarH([{ typ: 'båge', hall: 'höger', bukt: 'upp', langd, hojd, tid: 0.3 }]);
  assert.strictEqual(k.length, 1 + 6);
  const p0 = k[0].W, mal = V.add(p0, V.mul(Tecken.hall('höger'), langd));
  assert.ok(avstand(k[6].W, mal) < 1e-9, 'bågen ska sluta på målet');
  // Avvikelse från den raka linjen: största mitt på banan och ungefär hojd.
  const h = Tecken.hall('höger');
  const avv = k.map((x) => { const d = V.sub(x.W, p0); return V.len(V.sub(d, V.mul(h, V.dot(d, h)))); });
  const storst = avv.indexOf(Math.max(...avv));
  assert.strictEqual(storst, 3);
  assert.ok(Math.abs(avv[3] - hojd) < 1e-6, `avvikelse ${avv[3]}`);
  assert.ok(k[3].W[1] > p0[1], 'bågen ska bukta uppåt');
  // Standardvärden: langd 0,1 och hojd 0,04.
  const s = nycklarH([{ typ: 'båge', hall: 'höger', bukt: 'upp' }]);
  assert.ok(Math.abs(avstand(s[6].W, s[0].W) - 0.1) < 1e-9);
  assert.ok(Math.abs(s[3].W[1] - s[0].W[1] - 0.04) < 1e-9);
});

test('B8: bågen kan gå till ett läge och håller sig inom armlängd utan NaN', () => {
  const tl = Tecken.kompilera(bas([{ typ: 'båge', hall: 'höger', bukt: 'fram', till: 'haka' }]));
  arAndlig(tl, 'båge');
  inomArm(tl);
});

test('B8 (sprint 20): upprepa med krymp skalar standardlängder, varv 2 är hälften av varv 1', () => {
  const k = nycklarH([{ typ: 'upprepa', n: 2, krymp: 0.5, steg: [{ typ: 'för', hall: 'höger' }] }]);
  const v1 = avstand(k[1].W, k[0].W), v2 = avstand(k[2].W, k[1].W);
  assert.ok(Math.abs(v2 / v1 - 0.5) < 1e-9, `kvot ${v2 / v1}`);
  // Bågens standardlängd och höjd krymper också.
  const b = nycklarH([{ typ: 'upprepa', n: 2, krymp: 0.5, steg: [{ typ: 'båge', hall: 'höger', bukt: 'upp' }] }]);
  assert.ok(Math.abs(avstand(b[12].W, b[6].W) / avstand(b[6].W, b[0].W) - 0.5) < 1e-9);
  assert.ok(Math.abs((b[9].W[1] - b[6].W[1]) - 0.02) < 1e-9);
  // Spiralens standardlängd framåt krymper.
  const sp = nycklarH([{ typ: 'upprepa', n: 2, krymp: 0.5, steg: [{ typ: 'spiral', u: 'höger', w: 'upp', radie: 0.02, slutradie: 0.02, fram: 'fram' }] }]);
  const fr1 = sp[10].W[2] - sp[0].W[2], fr2 = sp[20].W[2] - sp[10].W[2];
  assert.ok(Math.abs(fr2 / fr1 - 0.5) < 1e-9, `fram ${fr1} ${fr2}`);
});

// C1 (sprint 20): ögonbrynens eget spår.
const brynMitt = (bryn) => {
  const tl = Tecken.kompilera(Object.assign(bas([{ typ: 'för', hall: 'höger', tid: 0.5 }]), bryn === undefined ? {} : { bryn }));
  return { tl, b: Tecken.brynVid(tl.bryn, (tl.slagStart + tl.slagSlut) / 2) };
};
test('C1: brynVid ger lyft, sänkning och ihop mitt i slaget', () => {
  assert.ok(brynMitt(['lyft']).b.lyft > 0.9);
  assert.ok(brynMitt(['sank']).b.lyft < -0.9);
  assert.ok(brynMitt(['ihop']).b.ihop > 0.9);
  assert.ok(brynMitt({ forlopp: ['lyft+ihop'] }).b.ihop > 0.5);
  const utan = brynMitt(undefined).b;
  assert.strictEqual(utan.lyft, 0); assert.strictEqual(utan.ihop, 0);
  assert.deepStrictEqual(Tecken.brynVid(undefined, 1), { lyft: 0, ihop: 0 });
});

test('C1: brynen är neutrala före och efter slaget och övergår mjukt', () => {
  const { tl } = brynMitt(['lyft', 'sank']);
  assert.deepStrictEqual(Tecken.brynVid(tl.bryn, 0), { lyft: 0, ihop: 0 });
  assert.deepStrictEqual(Tecken.brynVid(tl.bryn, tl.total), { lyft: 0, ihop: 0 });
  let forra = 0;
  for (let t = 0; t <= tl.total; t += 0.01) {
    const b = Tecken.brynVid(tl.bryn, t);
    arAndlig(b, 'bryn');
    assert.ok(Math.abs(b.lyft - forra) < 0.5, `hopp vid ${t}`);
    forra = b.lyft;
  }
  assert.ok(Tecken.brynVid(tl.bryn, tl.slagStart + 0.1).lyft > 0.5);
  assert.ok(Tecken.brynVid(tl.bryn, tl.slagSlut - 0.05).lyft < -0.5);
});

// Testare (sprint 20): fall som saknades.
test('C1 (testare): bryn ändrar inte händernas nycklar, och okänt läge ger fel i kompilera', () => {
  const r = bas([{ typ: 'för', hall: 'höger', tid: 0.4 }]);
  const utan = Tecken.kompilera(r), med = Tecken.kompilera(Object.assign({}, r, { bryn: ['lyft', 'ihop'] }));
  assert.deepStrictEqual(JSON.stringify(med.H), JSON.stringify(utan.H));
  assert.deepStrictEqual(JSON.stringify(med.V), JSON.stringify(utan.V));
  assert.strictEqual(med.total, utan.total);
  assert.throws(() => Tecken.kompilera(Object.assign({}, r, { bryn: ['lyfta'] })), /brynläge/);
  // Brynspåret följer slaget: neutralt strax före slaget, lyft strax efter att det börjat.
  assert.ok(Math.abs(Tecken.brynVid(med.bryn, med.slagStart - 0.13).lyft) < 1e-9);
  assert.ok(Tecken.brynVid(med.bryn, med.slagStart + 0.01).lyft > 0.9);
  assert.ok(Tecken.brynVid(med.bryn, med.slagSlut - 0.02).ihop > 0.9);
});

test('B8 (testare): krymp skalar även utskriven hojd i bågen och standardradien i cirkeln', () => {
  const b = nycklarH([{ typ: 'upprepa', n: 2, krymp: 0.5, steg: [{ typ: 'båge', hall: 'höger', bukt: 'upp', langd: 0.1, hojd: 0.06 }] }]);
  assert.ok(Math.abs((b[3].W[1] - b[0].W[1]) - 0.06) < 1e-9);
  assert.ok(Math.abs((b[9].W[1] - b[6].W[1]) - 0.03) < 1e-9);
  const c1 = nycklarH([{ typ: 'cirkel', u: 'höger', w: 'upp' }]);
  const c2 = nycklarH([{ typ: 'upprepa', n: 2, krymp: 0.5, steg: [{ typ: 'cirkel', u: 'höger', w: 'upp' }] }]);
  const ut = (k) => Math.max(...k.map((x) => avstand(x.W, k[0].W)));
  const n = c1.length - 1;
  assert.ok(Math.abs(ut(c2.slice(n, 2 * n + 1)) / ut(c1) - 0.5) < 1e-6, 'andra varvets radie ska vara hälften');
});
