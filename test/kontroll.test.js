// Geometrispärren (B19): räckvidd, handledsböjning och fart med mellanprov i motor/kontroll.js.
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const fs = require('fs');

const MOTOR = path.join(__dirname, '..', 'motor');
const Tecken = require('../motor/engine.js');
const TeckenRecept = require('./hjalp/data.js').recept;
const TeckenUtseende = require('../motor/utseende.js');
const TeckenKontroll = require('../motor/kontroll.js');
const R = TeckenRecept, U = TeckenUtseende;

// Utan angiven figur mäter testerna här på standardtecknarens figur. De sex kontrollerna och
// kompileringen får den som förval; tester som gäller en annan tecknare skickar val.figur.
const STANDARD = Tecken.skapaFigur();
const medStandard = (f) => (recept, val) => f(recept, Object.assign({ figur: STANDARD }, val));
const T = Object.assign({}, Tecken, { kompilera: medStandard(Tecken.kompilera) });
const K = Object.assign({}, TeckenKontroll);
for (const k of ['rackvidd', 'handled', 'fart', 'kollision', 'bild', 'kontaktfel', 'kontrolleraTecken']) K[k] = medStandard(TeckenKontroll[k]);
/** Figuren för en förvald tecknare. */
const figurFor = (u) => U.los(u).figur;
// En kopia av ett recept att ändra i, gjord som recepten laddas (ur JSON). structuredClone ger
// listor som V8 lagrar annorlunda, och efter ett enda sådant recept går vektorräkningen i hela
// testprocessen ungefär fyra gånger långsammare, vilket tidstestet nedan då mäter.
const kopia = (r) => JSON.parse(JSON.stringify(r));

// Fixturer: fristående JSON-recept, kopior av hej med ett extra steg.
const FIXTUR = path.join(__dirname, 'fixtur');
const fixtur = (namn) => JSON.parse(fs.readFileSync(path.join(FIXTUR, `kontroll-${namn}.json`), 'utf8'));
// «för långt»: handen förs 0,6 m framåt (långsamt, så att bara räckvidden larmar).
const forLangt = () => fixtur('for-langt');

test('kontroll.js exporterar rackvidd, handled, fart och GRANS', () => {
  for (const f of ['rackvidd', 'handled', 'fart']) assert.strictEqual(typeof K[f], 'function', f);
  assert.ok(K.GRANS && K.GRANS.dt > 0 && K.GRANS.dt <= 1 / 60);
  assert.ok(K.GRANS.handled > 0 && K.GRANS.handled <= 100, 'handled i grader, högst 100');
  assert.ok(K.GRANS.fart > 0 && K.GRANS.fart < 10, 'fart i m/s');
});

test('alla recept × alla förvalda tecknare: 0 fel på räckvidd, handled och fart, inom tidsgränsen per kombination', () => {
  const start = Date.now();
  const recept = Object.entries(R);
  assert.ok(recept.length >= 6, 'minst 6 recept');
  assert.ok(U.FORVAL.length >= 10, 'minst 10 tecknare');
  const fel = [];
  let antal = 0;
  for (const u of U.FORVAL) {
    const figur = figurFor(u);
    for (const [id, r] of recept) {
      for (const k of ['rackvidd', 'handled', 'fart']) {
        const res = K[k](r, { figur });
        assert.ok(Number.isFinite(res.varst), `${u.namn}/${id}/${k}: varst är ett tal`);
        for (const f of res.fel) fel.push(`${u.namn}/${id}: ${f.typ} ${f.hand} ${f.varde.toFixed(3)} vid ${f.t.toFixed(3)} s`);
      }
      antal++;
    }
  }
  const ms = Date.now() - start;
  assert.strictEqual(antal, recept.length * U.FORVAL.length);
  assert.deepStrictEqual(fel, []);
  // Gränsen växer med antalet kombinationer (recept × tecknare), så att fler tecken
  // inte gör testet rött på en långsammare CI-maskin: högst 10 ms per kombination, minst 3 s.
  const grans = Math.max(3000, antal * 10);
  assert.ok(ms < grans, `tog ${ms} ms för ${antal} kombinationer (gräns ${grans} ms)`);
});

test('fixturen «för långt» ger fel med mätvärde i meter', () => {
  const res = K.rackvidd(forLangt());
  assert.ok(res.fel.length >= 1, 'minst ett fel');
  const f = res.fel[0];
  assert.strictEqual(f.typ, 'för långt');
  assert.strictEqual(f.hand, 'H');
  assert.strictEqual(typeof f.varde, 'number');
  assert.ok(Number.isFinite(f.varde) && f.varde < 0, `varde ${f.varde} ska vara negativt`);
  assert.ok(f.varde > -1, 'rimligt mätvärde i meter');
  assert.strictEqual(res.marginal, f.varde);
  // Ett fel per hand: det värsta provet.
  assert.strictEqual(res.fel.filter((x) => x.hand === 'H').length, 1);
});

test('mellanprov: felet hittas mitt i rörelsen och tid ligger inom tecknet', () => {
  const r = forLangt();
  const tl = T.kompilera(r);
  const res = K.rackvidd(r);
  const f = res.fel[0];
  assert.ok(f.t >= tl.slagStart && f.t <= tl.slagSlut, `t=${f.t} inom [${tl.slagStart}, ${tl.slagSlut}]`);
  // Grövre dt har färre prov (en delmängd av de fina) och kan bara missa det värsta.
  const grov = K.rackvidd(r, { dt: 1 / 30 });
  assert.ok(grov.marginal >= res.marginal - 1e-9);
  // Med generös marginal larmar den inte.
  assert.deepStrictEqual(K.rackvidd(r, { marg: 1 }).fel, []);
});

test('glidningen till och från vila larmar inte', () => {
  // Proven tas bara mellan slagStart och slagSlut, så vilan räknas aldrig.
  for (const [id, r] of Object.entries(R)) {
    const tl = T.kompilera(r);
    const res = K.rackvidd(r);
    assert.ok(res.t >= tl.slagStart && res.t <= tl.slagSlut, `${id}: t=${res.t}`);
    assert.deepStrictEqual(res.fel, [], id);
  }
  // Även en mycket sträng gräns (marg negativ = kräver 5 cm marginal) klarar vilan.
  for (const [id, r] of Object.entries(R)) {
    assert.deepStrictEqual(K.rackvidd(r, { marg: -0.05 }).fel, [], id);
  }
});

test('mellanprov: en kort topp mellan nycklarna hittas med standard-dt men missas med glesa prov', () => {
  // Handen förs 0,6 m fram och direkt tillbaka på 0,08 s: bara en kort stund utanför räckvidden.
  const r = kopia(R.hej);
  r.steg.push({ typ: 'för', hall: 'fram', langd: 0.6, tid: 0.04 }, { typ: 'för', hall: 'in', langd: 0.6, tid: 0.04 }, { typ: 'håll', tid: 0.5 });
  const fin = K.rackvidd(r);
  assert.strictEqual(fin.fel.length, 1, 'standard-dt ska hitta toppen');
  assert.ok(fin.fel[0].varde < -0.05, `varde ${fin.fel[0].varde}`);
  assert.deepStrictEqual(K.rackvidd(r, { dt: 0.1 }).fel, [], 'glesa prov missar toppen (därför mellanprov)');
});

test('vänsterhanden mäts när recept.hander är båda', () => {
  const r = kopia(R.hej);
  r.hander = 'båda';
  r.steg.push({ typ: 'för', hall: 'fram', langd: 0.6, tid: 0.3 });
  const res = K.rackvidd(r);
  const hander = res.fel.map((f) => f.hand).sort();
  assert.deepStrictEqual(hander, ['H', 'V'], 'båda händerna ska larma');
  for (const f of res.fel) assert.ok(f.varde < 0 && f.typ === 'för långt');
});

// Varje fixtur ska ge just sitt eget fel och inget annat.
const FALL = [
  { namn: 'for-langt', kontroll: 'rackvidd', typ: 'för långt', over: (v) => v < -K.GRANS.marg && v > -1 },
  { namn: 'bruten-handled', kontroll: 'handled', typ: 'bruten handled', over: (v) => v > K.GRANS.handled && v > 120 && v <= 180 },
  { namn: 'for-snabbt', kontroll: 'fart', typ: 'för snabbt', over: (v) => v > K.GRANS.fart },
];
// B20: kollisionsfixturerna (kopior av hej utan lex med ett extra kontaktsteg som lyfts 10 cm in).
const KOLLISION = [
  { namn: 'genom-huvudet', typ: 'genom huvudet' },
  { namn: 'genom-balen', typ: 'genom bålen' },
];
for (const { namn, kontroll, typ, over } of FALL) {
  test(`fixturen ${namn} ger «${typ}» med mätvärde och inga andra fel`, () => {
    const r = fixtur(namn);
    assert.strictEqual(r.lex, undefined, 'fixturen har inget lex');
    const tl = T.kompilera(r);
    const res = K[kontroll](r);
    assert.strictEqual(res.fel.length, 1, JSON.stringify(res.fel));
    const f = res.fel[0];
    assert.strictEqual(f.typ, typ);
    assert.strictEqual(f.hand, 'H');
    assert.ok(Number.isFinite(f.varde) && over(f.varde), `varde ${f.varde}`);
    assert.ok(f.t >= tl.slagStart && f.t <= tl.slagSlut, `t=${f.t} inom [${tl.slagStart}, ${tl.slagSlut}]`);
    assert.strictEqual(res.varst, f.varde);
    for (const k of ['rackvidd', 'handled', 'fart']) {
      if (k !== kontroll) assert.deepStrictEqual(K[k](r).fel, [], `${namn}: ${k} ska inte larma`);
    }
  });
}

test('kontrollerna ändrar varken recepten eller fixturerna', () => {
  // Testarens skärpning i sprint 27: jämför hela recepten, inte bara antalet steg.
  const data = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'tecken.json'), 'utf8'));
  const fall = [...Object.entries(R), ...[...FALL.map(({ namn }) => namn), ...KOLLISION.map(({ namn }) => namn)].map((namn) => [namn, fixtur(namn)])];
  for (const [id, r] of fall) {
    const fore = structuredClone(r);
    for (const k of ['rackvidd', 'handled', 'fart', 'kollision']) K[k](r);
    assert.deepStrictEqual(r, fore, `${id} ändrades av kontrollerna`);
  }
  for (const id of Object.keys(data)) assert.deepStrictEqual(structuredClone(R[id]), data[id], `${id}: TeckenRecept skiljer sig från data/tecken.json`);
  // Fixturerna är kopior av hej utan lex: samma ord, form och start som hej.
  for (const { namn } of [...FALL, ...KOLLISION]) {
    const f = fixtur(namn);
    assert.strictEqual(f.ord, 'hej', namn);
    assert.deepStrictEqual(f.start, data.hej.start, `${namn}: start`);
    assert.strictEqual(f.form, data.hej.form, `${namn}: form`);
  }
});

test('handled och fart: gränsen kan ändras via val och dt påverkar inte enheten', () => {
  const bh = fixtur('bruten-handled');
  assert.deepStrictEqual(K.handled(bh, { handled: 179 }).fel, []);
  const fs2 = fixtur('for-snabbt');
  assert.deepStrictEqual(K.fart(fs2, { fart: 1000 }).fel, []);
  // Farten är i m/s: ett jämnt prov på hej ger samma storleksordning med grövre dt.
  const fin = K.fart(R.hej).varst, grov = K.fart(R.hej, { dt: 1 / 30 }).varst;
  assert.ok(grov > 0 && grov <= fin * 1.5 + 0.1, `fin ${fin}, grov ${grov}`);
});

// Sprint 28 (B19 klar): vilan utanför slaget larmar inte, men samma avvikelse inne i slaget gör det.
test('glidningen till och från vila: vila långt ut och snabb glidning larmar inte utanför slaget', () => {
  const { V } = T;
  // vilaX i meter: vilan dras så långt ut som armen når (motorn klämmer den till
  // räckvidden), så glidningen till och från vila blir mycket snabb.
  const LANGT_UT = 1.0;
  const r = kopia(R.hej);
  for (const u of U.FORVAL) {
    const FIG = T.skapaFigur(Object.assign({}, U.los(u).matt, { vilaX: LANGT_UT }));
    const tl = T.kompilera(r, { figur: FIG });
    const arm = FIG.overarm + FIG.underarm;
    // Kontroll av att avvikelsen finns: utanför [slagStart, slagSlut] går handleden
    // ut till räckviddens kant och fingertoppen är snabbare än gränsen.
    let langst = -Infinity, snabbast = 0, forra = null;
    const dt = K.GRANS.dt, L = FIG.handlangd || 0.18;
    for (let t = 0; t <= tl.total + 1e-9; t += dt) {
      const p = T.poseVid(tl.H, t);
      const P = V.add(p.W, V.mul(p.d, L));
      const ute = t < tl.slagStart - 1e-9 || t > tl.slagSlut + 1e-9;
      if (ute) langst = Math.max(langst, V.len(V.sub(p.W, FIG.axel.H)) - arm);
      if (ute && forra) snabbast = Math.max(snabbast, V.len(V.sub(P, forra)) / dt);
      forra = P;
    }
    assert.ok(langst > -0.02, `${u.namn}: vilan ska ligga vid räckviddens kant (${langst.toFixed(3)} m)`);
    assert.ok(snabbast > 1.5 * K.GRANS.fart, `${u.namn}: glidningen ska vara snabbare än gränsen (${snabbast.toFixed(2)} m/s)`);
    // ... men kontrollerna tittar bara på själva slaget.
    const res = K.kontrolleraTecken(r, { figur: FIG });
    assert.deepStrictEqual(res.fel, [], `${u.namn}: ${JSON.stringify(res.fel)}`);
    for (const k of ['rackvidd', 'handled', 'fart']) {
      assert.ok(res[k].t >= tl.slagStart && res[k].t <= tl.slagSlut, `${u.namn}/${k}: t=${res[k].t}`);
    }
  }
  assert.deepStrictEqual(r, R.hej, 'receptet ändrades inte');
});

test('glidningen till och från vila: samma avvikelse inne i slaget larmar (testet kan falla)', () => {
  // Handen förs snabbt 0,8 m fram och tillbaka inne i slaget: utom räckhåll och för snabbt.
  const r = kopia(R.hej);
  r.steg.push({ typ: 'för', hall: 'fram', langd: 0.8, tid: 0.15 }, { typ: 'för', hall: 'in', langd: 0.8, tid: 0.15 }, { typ: 'håll', tid: 0.1 });
  const res = K.kontrolleraTecken(r);
  const typer = res.fel.map((f) => f.typ);
  assert.ok(typer.includes('för långt'), JSON.stringify(res.fel));
  assert.ok(typer.includes('för snabbt'), JSON.stringify(res.fel));
  const tl = T.kompilera(r);
  for (const f of res.fel) assert.ok(f.t >= tl.slagStart && f.t <= tl.slagSlut, `t=${f.t}`);
});

test('kontrolleraTecken samlar alla tre kontrollerna och ger samma svar som var för sig', () => {
  for (const namn of ['for-langt', 'bruten-handled', 'for-snabbt']) {
    const r = fixtur(namn);
    const res = K.kontrolleraTecken(r);
    for (const k of ['rackvidd', 'handled', 'fart']) assert.deepStrictEqual(res[k], K[k](r), `${namn}/${k}`);
    assert.strictEqual(res.fel.length, 1, namn);
  }
});

// Tidstest: gränsen är satt för långsamma, delade CI-maskiner (sprint 53 blev
// falskt rött i CI med 1000 ms trots att det gick långt under en sekund
// lokalt). Testet ska fånga när kontrollen blir en storleksordning för
// långsam (t.ex. en O(n²)-regression), inte jitter på maskinen. Därför körs
// först ett uppvärmningsvarv (JIT och cachar), sedan mäts hela slingan
// 3 gånger och den snabbaste tiden används.
test('tidstest: alla recept × 10 tecknare kontrolleras inom tidsgränsen (10 ms per kontroll, minst 3000 ms, bästa av 3)', () => {
  const { performance } = require('node:perf_hooks');
  const recept = Object.values(R);
  const tecknare = U.FORVAL;
  assert.ok(recept.length >= 6 && tecknare.length >= 10);
  // Gränsen följer antalet kontroller så att fler tecken inte gör testet rött (sprint 64: 65 recept).
  const GRANS_MS = Math.max(3000, 10 * recept.length * tecknare.length);
  const VARV = 3;
  const tider = [];
  // Uppvärmning: en tecknare × alla recept, räknas inte in i tiden.
  for (const r of recept) K.kontrolleraTecken(r, { figur: figurFor(tecknare[0]) });
  for (let v = 0; v < VARV; v++) {
    let antal = 0, fel = 0;
    const t0 = performance.now();
    for (const u of tecknare) {
      const figur = figurFor(u);
      for (const r of recept) { fel += K.kontrolleraTecken(r, { figur }).fel.length; antal++; }
    }
    tider.push(performance.now() - t0);
    assert.strictEqual(antal, recept.length * tecknare.length);
    assert.strictEqual(fel, 0);
  }
  const ms = Math.min(...tider);
  assert.ok(ms < GRANS_MS, `bästa av ${VARV} tog ${ms.toFixed(0)} ms (alla: ${tider.map((t) => t.toFixed(0)).join(', ')})`);
});

// ------------------------------------------------------------------ B20: kollision
test('Tecken.kontaktNycklar innehåller alla nycklar i LAGE plus andra och är fryst', () => {
  assert.ok(Array.isArray(T.kontaktNycklar));
  assert.ok(Object.isFrozen(T.kontaktNycklar));
  for (const k of Object.keys(STANDARD.lage)) assert.ok(T.kontaktNycklar.includes(k), k);
  assert.ok(T.kontaktNycklar.includes('andra'));
  assert.strictEqual(T.kontaktNycklar.length, Object.keys(STANDARD.lage).length + 1);
});

for (const { namn, typ } of KOLLISION) {
  test(`fixturen ${namn} ger «${typ}» med mätvärde i mm och inga andra fel`, () => {
    const r = fixtur(namn);
    assert.strictEqual(r.lex, undefined, 'fixturen har inget lex');
    const tl = T.kompilera(r);
    const res = K.kollision(r);
    assert.strictEqual(res.fel.length, 1, JSON.stringify(res.fel));
    const f = res.fel[0];
    assert.strictEqual(f.typ, typ);
    assert.strictEqual(f.hand, 'H');
    // Mätvärdet är i mm och klart över kontakttoleransen (fixturen får inte passera).
    assert.ok(Number.isFinite(f.varde) && f.varde > 2 * K.GRANS.kontaktMm && f.varde < 300, `varde ${f.varde}`);
    assert.ok(f.t >= tl.slagStart && f.t <= tl.slagSlut, `t=${f.t}`);
    assert.match(f.text, new RegExp(`handen går \\d+ mm in i ${typ.split(' ')[1]}`));
    assert.strictEqual(res.varst, f.varde);
    // Bara kollisionen larmar, och kontrolleraTecken tar med den.
    const alla = K.kontrolleraTecken(r);
    assert.deepStrictEqual(alla.fel.map((x) => x.typ), [typ]);
    assert.deepStrictEqual(alla.kollision, res);
    // Även med dubbel tolerans larmar fixturen fortfarande.
    assert.strictEqual(K.kollision(r, { kontaktMm: 2 * K.GRANS.kontaktMm }).fel.length, 1);
  });
}

test('kollision: 6 recept × 10 tecknare ger 0 fel', () => {
  const recept = Object.entries(R);
  assert.ok(recept.length >= 6 && U.FORVAL.length >= 10);
  const fel = [];
  let antal = 0;
  for (const u of U.FORVAL) {
    const figur = figurFor(u);
    for (const [id, r] of recept) {
      const res = K.kollision(r, { figur });
      assert.ok(Number.isFinite(res.varst), `${u.namn}/${id}: varst`);
      for (const f of res.fel) fel.push(`${u.namn}/${id}: ${f.text}`);
      antal++;
    }
  }
  assert.strictEqual(antal, recept.length * U.FORVAL.length);
  assert.deepStrictEqual(fel, []);
});

test('kollision: ett kontaktsteg mot bröstet ger inget fel, men samma steg 10 cm in gör det', () => {
  const steg = { typ: 'kontakt', kontakt: 'bröst', del: 'flata', tid: 1.0, rikt: ['upp', 'vänster'], vrid: 'in' };
  const r = kopia(R.hej);
  r.steg.push(steg, { typ: 'håll', tid: 0.1 });
  const res = K.kollision(r);
  assert.deepStrictEqual(res.fel, []);
  assert.ok(res.kontakt.includes('bålen') && res.kontakt.includes('huvudet'));
  const inne = kopia(R.hej);
  inne.steg.push(Object.assign({}, steg, { lyft: 0.1, lyftHall: 'in' }), { typ: 'håll', tid: 0.1 });
  assert.deepStrictEqual(K.kollision(inne).fel.map((f) => f.typ), ['genom bålen']);
});

test('kollision: glidningen till och från vila larmar inte (proven ligger inom slaget)', () => {
  for (const [id, r] of Object.entries(R)) {
    const tl = T.kompilera(r);
    const res = K.kollision(r);
    assert.ok(res.t >= tl.slagStart && res.t <= tl.slagSlut, `${id}: t=${res.t}`);
  }
});

// ------------------------------------------------------------------ B20: utanför bild
test('bild: fixturen «utanför bild» ger fel med mätvärde i mm och svensk text, och inga andra fel', () => {
  const r = fixtur('utanfor-bild');
  assert.strictEqual(r.lex, undefined, 'fixturen har inget lex');
  assert.strictEqual(r.ord, 'hej');
  const tl = T.kompilera(r);
  const res = K.bild(r);
  assert.strictEqual(res.fel.length, 1, JSON.stringify(res.fel));
  const f = res.fel[0];
  assert.strictEqual(f.typ, 'utanför bild');
  assert.strictEqual(f.hand, 'H');
  assert.ok(Number.isFinite(f.varde) && f.varde > 0 && f.varde < 1000, `varde ${f.varde} i mm`);
  assert.ok(f.t >= tl.slagStart && f.t <= tl.slagSlut, `t=${f.t}`);
  assert.match(f.text, /^hej vid \d+\.\d\d s: handen är \d+ mm utanför bild$/);
  assert.strictEqual(res.varst, f.varde);
  // Inom räckvidd: bara bildkontrollen larmar, och kontrolleraTecken tar med den.
  const alla = K.kontrolleraTecken(r);
  assert.deepStrictEqual(alla.fel.map((x) => x.typ), ['utanför bild']);
  assert.deepStrictEqual(alla.bild, res);
  // En större ruta via val släpper igenom fixturen.
  assert.deepStrictEqual(K.bild(r, { bild: { upp: 2 } }).fel, []);
});

test('bild: GRANS.bild ligger innanför kamerans utsnitt i render3d.js', () => {
  const b = K.GRANS.bild;
  assert.deepStrictEqual([b.x, b.upp, b.ned], [0.5, 0.45, -0.45]);
  // fov 21°, avstånd 3,3 m, zoom 1,22 × 0,96 (appens kvadratiska duk).
  const halv = 3.3 * Math.tan(10.5 * Math.PI / 180) / (1.22 * 0.96);
  assert.ok(b.x < halv && b.upp < halv && -b.ned < halv, `halva utsnittet ${halv.toFixed(3)} m`);
});

test('bild: 6 recept × 10 tecknare ger 0 fel i bild och i kontrolleraTecken', () => {
  const recept = Object.entries(R);
  assert.ok(recept.length >= 6 && U.FORVAL.length >= 10);
  const fel = [];
  let antal = 0;
  for (const u of U.FORVAL) {
    const figur = figurFor(u);
    for (const [id, r] of recept) {
      const res = K.bild(r, { figur });
      assert.ok(Number.isFinite(res.varst) && res.varst < 0, `${u.namn}/${id}: varst ${res.varst}`);
      for (const f of res.fel) fel.push(`${u.namn}/${id}: ${f.text}`);
      for (const f of K.kontrolleraTecken(r, { figur }).fel) fel.push(`${u.namn}/${id} (alla): ${f.typ} ${f.text || f.varde}`);
      antal++;
    }
  }
  assert.strictEqual(antal, recept.length * U.FORVAL.length);
  assert.deepStrictEqual(fel, []);
});

test('bild: kontrollerna ändrar inte fixturen eller recepten', () => {
  const fall = [['utanfor-bild', fixtur('utanfor-bild')], ...Object.entries(R)];
  for (const [id, r] of fall) {
    const fore = structuredClone(r);
    K.bild(r);
    K.kontrolleraTecken(r);
    assert.deepStrictEqual(r, fore, `${id} ändrades`);
  }
  assert.deepStrictEqual(fixtur('utanfor-bild'), fall[0][1]);
});

// ------------------------------------------------------------------ B20: kontakt och kontaktfel
test('kollision: fixturen «kontakt mot bröstet» ger inga fel i kontrolleraTecken', () => {
  const r = fixtur('kontakt-brost');
  const steg = r.steg.find((s) => s.typ === 'kontakt');
  assert.ok(steg && T.kontaktNycklar.includes(steg.kontakt) && steg.kontakt === 'bröst', 'ett kontaktsteg mot bröstet');
  const res = K.kontrolleraTecken(r);
  assert.ok(res.kollision.kontakt.includes('bålen'));
  assert.deepStrictEqual(res.fel, []);
  // Kontaktsteget mäts av kontaktfel och träffar bröstet.
  assert.ok(res.kontaktfel.matt.some((m) => m.steg === r.steg.indexOf(steg)), 'kontaktsteget mäts');
});

test('kaffe: kontakt mot andra handen ger 0 fel i kontrolleraTecken för standardtecknaren', () => {
  const tecken = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'tecken.json'), 'utf8'));
  const kaffe = Array.isArray(tecken) ? tecken.find((t) => t.ord === 'kaffe') : (tecken.kaffe || Object.values(tecken).find((t) => t.ord === 'kaffe'));
  assert.ok(kaffe, 'kaffe finns i data/tecken.json');
  assert.strictEqual(kaffe.start.kontakt, 'andra');
  const res = K.kontrolleraTecken(kaffe);
  assert.deepStrictEqual(res.fel.map((f) => f.text || f.typ), []);
  assert.ok(res.kontaktfel.matt.length >= 1, 'kontakten mot andra handen mäts');
});

test('kontaktfel: exporteras och de 6 recepten × 10 tecknare missar högst GRANS.kontaktMm (10 mm)', () => {
  assert.strictEqual(typeof K.kontaktfel, 'function');
  assert.strictEqual(K.GRANS.kontaktMm, 10);
  const recept = Object.entries(R);
  assert.ok(recept.length >= 6 && U.FORVAL.length >= 10);
  const over = [];
  let mattAntal = 0;
  for (const u of U.FORVAL) {
    const figur = figurFor(u);
    for (const [id, r] of recept) {
      const res = K.kontaktfel(r, { figur });
      assert.ok(Number.isFinite(res.varst), `${u.namn}/${id}: varst`);
      mattAntal += res.matt.length;
      if (res.varst > K.GRANS.kontaktMm) over.push(`${u.namn}/${id}: ${res.varst.toFixed(1)} mm (${res.fel.map((f) => f.text).join('; ')})`);
    }
  }
  assert.ok(mattAntal >= 4 * U.FORVAL.length, 'kontakterna i hej, äta, dricka och kaffe mäts');
  assert.deepStrictEqual(over, [], 'recept med kontaktfel över 10 mm');
});

test('kontaktfel: en hand som inte når målet ger fel «kontaktfel» med mm och svensk text', () => {
  // Tidslinjen kommer från ett recept där starten ligger 3 cm längre fram än receptets mål.
  const r = kopia(R.hej);
  const flyttad = kopia(R.hej);
  flyttad.start.flytt = [flyttad.start.flytt[0], flyttad.start.flytt[1], flyttad.start.flytt[2] + 0.03];
  const res = K.kontaktfel(r, { tl: T.kompilera(flyttad) });
  assert.strictEqual(res.fel.length, 1);
  const f = res.fel[0];
  assert.strictEqual(f.typ, 'kontaktfel');
  assert.ok(Math.abs(f.varde - 30) < 1, `cirka 30 mm, fick ${f.varde}`);
  assert.match(f.text, /^hej vid 0\.00 s: kontakten \(start\) missar målet med 30 mm$/);
  // Under gränsen: 5 mm ger inget fel, men mäts.
  flyttad.start.flytt[2] = R.hej.start.flytt[2] + 0.005;
  const liten = K.kontaktfel(r, { tl: T.kompilera(flyttad) });
  assert.deepStrictEqual(liten.fel, []);
  assert.ok(liten.varst > 4 && liten.varst < 6);
  assert.deepStrictEqual(r, R.hej, 'receptet ändras inte');
});

// B14: kapslar för hår och huvudbonad (geometri; kopplingen till kollision testas längst ned).
test('tillbehorKapslar: hatt ger kulle och brätte, hattkullen ger positivt djup och pannan inte', () => {
  const kapslar = U.tillbehorKapslar({ huvudbonad: 'hatt', har: 'kort' });
  const namn = kapslar.map((k) => k.namn);
  assert.ok(namn.includes('hattkulle') && namn.some((n) => n.startsWith('brätte')), namn.join(', '));
  const kulle = kapslar.find((k) => k.namn === 'hattkulle');
  const c = STANDARD.huvud, R = STANDARD.huvudR;
  const iKullen = [c[0], c[1] + R[1] * 1.05, c[2] - 0.005];
  assert.ok(Math.max(...kapslar.map((k) => K.djupKapsel(iKullen, k))) > 0, 'punkt i hattkullen');
  assert.ok(K.djupKapsel(iKullen, kulle) > 0);
  const pannan = [c[0], c[1] + R[1] * 0.2, c[2] + R[2] * 1.05];   // avsiktlig kontakt mot pannan
  for (const k of kapslar) assert.ok(K.djupKapsel(pannan, k) <= 0, `${k.namn}: ${K.djupKapsel(pannan, k)}`);
});

test('djupKapsel följer huvudets position', () => {
  const [kulle] = U.tillbehorKapslar({ huvudbonad: 'hatt', har: 'kort' });
  const c = STANDARD.huvud, R = STANDARD.huvudR, flytt = [0.05, -0.03, 0.04];
  const P = [c[0], c[1] + R[1] * 1.05, c[2]];
  const P2 = [P[0] + flytt[0], P[1] + flytt[1], P[2] + flytt[2]];
  const nytt = [c[0] + flytt[0], c[1] + flytt[1], c[2] + flytt[2]];
  assert.ok(Math.abs(K.djupKapsel(P, kulle) - K.djupKapsel(P2, kulle, nytt)) < 1e-9);
  assert.ok(K.djupKapsel(P2, kulle) < K.djupKapsel(P2, kulle, nytt));
});

test('tillbehorKapslar: inga kapslar utan huvudbonad och med kort hår', () => {
  for (const har of ['kort', 'snagg', 'flint', 'page']) assert.deepStrictEqual(U.tillbehorKapslar({ huvudbonad: 'ingen', har }), [], har);
  for (const b of ['hatt', 'keps', 'mössa', 'turban', 'sjal']) assert.ok(U.tillbehorKapslar({ huvudbonad: b, har: 'kort' }).length > 0, b);
  for (const h of ['långt', 'knut', 'hästsvans', 'afro', 'lockigt']) assert.ok(U.tillbehorKapslar({ huvudbonad: 'ingen', har: h }).length > 0, h);
});

test('tillbehorKapslar: alla förvalda tecknare (minst 10) ger ändliga kapslar', () => {
  assert.ok(U.FORVAL.length >= 10, 'minst 10 förval'); // K6: Sam och Jonas tillkom i sprint 61
  for (const u of U.FORVAL) {
    for (const k of U.tillbehorKapslar(u)) {
      assert.ok([...k.a, ...k.b, k.r].every(Number.isFinite), `${u.namn}: ${k.namn}`);
      assert.ok(k.r > 0 && k.r < 0.2, `${u.namn}: ${k.namn} r=${k.r}`);
    }
  }
});

// B14: kollisionen tar med tillbehörskapslarna när tecknaren har huvudbonad.
const hattFixtur = () => fixtur('hatt');
const HATT = { utseende: { huvudbonad: 'hatt' } };

test('kollision med hatt: handen genom hattkullen ger «genom hatten» med varde i mm', () => {
  const r = hattFixtur().genom;
  const tl = T.kompilera(r);
  const res = K.kollision(r, HATT);
  const fel = res.fel.filter((f) => f.typ === 'genom hatten');
  assert.ok(fel.length >= 1, JSON.stringify(res.fel));
  for (const f of fel) {
    assert.ok(Number.isFinite(f.varde) && f.varde > 0, `varde ${f.varde}`);
    assert.strictEqual(f.hand, 'H');
    assert.ok(f.t >= tl.slagStart && f.t <= tl.slagSlut, `t=${f.t}`);
    assert.match(f.text, /handen går \d+ mm in i hatten/);
  }
  assert.deepStrictEqual(res.fel.filter((f) => f.typ !== 'genom hatten'), [], 'inga andra kollisionsfel');
  assert.ok(res.varst >= Math.max(...fel.map((f) => f.varde)));
  // samma via kontrolleraTecken
  assert.ok(K.kontrolleraTecken(r, HATT).fel.some((f) => f.typ === 'genom hatten'));
});

test('kollision utan hatt: samma recept ger inget «genom hatten» och samma svar som förut', () => {
  const r = hattFixtur().genom;
  const utan = K.kollision(r);
  assert.deepStrictEqual(utan.fel, []);
  assert.deepStrictEqual(K.kontrolleraTecken(r).fel, []);
  // utan huvudbonad eller utan utseende: exakt samma resultat
  assert.deepStrictEqual(K.kollision(r, { utseende: { huvudbonad: 'ingen', har: 'långt' } }), utan);
  assert.deepStrictEqual(K.kollision(r, {}), utan);
  // befintliga kollisionsfixturer ger samma svar med standardtecknaren utan hatt
  for (const { namn } of KOLLISION) {
    const f = fixtur(namn);
    assert.deepStrictEqual(K.kollision(f, { utseende: { huvudbonad: 'ingen' } }), K.kollision(f), namn);
  }
});

test('kollision med hatt: kontakt mot pannan ger inga kollisionsfel', () => {
  const { panna, genom } = hattFixtur();
  const res = K.kollision(panna, HATT);
  assert.deepStrictEqual(res.fel, []);
  assert.ok(res.kontakt.includes('huvudet'));
  assert.deepStrictEqual(K.kontrolleraTecken(panna, HATT).fel, []);
  // receptet läses också ur recept.utseende
  const medUtseende = Object.assign(kopia(genom), HATT);
  assert.ok(K.kollision(medUtseende).fel.some((f) => f.typ === 'genom hatten'));
  // kontrollerna ändrar inte fixturen
  const fore = structuredClone(panna);
  K.kollision(panna, HATT);
  assert.deepStrictEqual(panna, fore);
});
