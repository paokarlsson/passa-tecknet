// K6 (första delen, sprint 61): tecknarna varierar mer. En ny ålder, 'tonåring', med mått
// mellan barn och vuxen, en ny förvald tecknare som är tonåring (Sam), och en vuxen med en
// kroppstyp som ingen vuxen förvald tecknare hade förut (Jonas, rund). Den slumpade
// tecknaren (H11) kan bli tonåring. Sprint 62: den första tecknaren i rullstol (Nora), längst ned i filen.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const MOTOR = path.join(__dirname, '..', 'motor');
require(path.join(MOTOR, 'engine.js'));
require(path.join(MOTOR, 'signs.js'));
require(path.join(MOTOR, 'utseende.js'));
require(path.join(MOTOR, 'kontroll.js'));
const { Tecken: T, TeckenUtseende: U, TeckenKontroll: K } = globalThis;

const MATT = ['skala', 'huvud', 'axel', 'armL', 'armR', 'benL', 'oga', 'hand'];

test('K6: tonåring finns i VAL.alder och ALDER', () => {
  assert.ok(U.VAL.alder.includes('tonåring'));
  assert.ok(U.ALDER.tonåring, 'ALDER.tonåring');
  assert.strictEqual(U.ALDER.tonåring.rynkor, 0);
});

test('K6: tonåringens mått ligger mellan barn och vuxen', () => {
  const { barn, tonåring: t, vuxen } = U.ALDER;
  for (const k of MATT) {
    const lo = Math.min(barn[k], vuxen[k]), hi = Math.max(barn[k], vuxen[k]);
    assert.ok(t[k] > lo && t[k] < hi, `${k}: ${t[k]} ska ligga mellan ${lo} och ${hi}`);
  }
  // rörelsemåtten för samma kropp: barn < tonåring < vuxen
  const m = (alder) => U.los({ alder, kon: 'neutral', kropp: 'smal' }).matt;
  for (const k of ['axelbredd', 'armSkala']) assert.ok(m('barn')[k] < m('tonåring')[k] && m('tonåring')[k] < m('vuxen')[k], k);
});

test('K6: en ny förvald tonåring och en vuxen med en ny kroppstyp bland de vuxna', () => {
  const F = U.FORVAL.map((f) => Object.assign({}, U.STANDARD, f));
  const sam = F.find((f) => f.namn === 'Sam');
  assert.ok(sam && sam.alder === 'tonåring', 'Sam är tonåring');
  assert.ok(U.los(sam).handkontrast >= 2.6, 'händerna syns mot överdelen');
  // de tio första förvalen (K3, K5, H11) har kvar namn och ordning
  assert.deepStrictEqual(F.slice(0, 10).map((f) => f.namn), ['Alma', 'Samir', 'Ingrid', 'Kofi', 'Mei', 'Olle', 'Nour', 'Amara', 'Tage', 'Ravi']);
  const vuxnaFore = new Set(F.slice(0, 10).filter((f) => f.alder === 'vuxen').map((f) => f.kropp));
  const nya = F.slice(10).filter((f) => f.alder === 'vuxen' && !vuxnaFore.has(f.kropp));
  assert.ok(nya.length >= 1, 'minst en vuxen med en kroppstyp som ingen vuxen förvald hade');
});

test('K6: tonårsskägg blir högst stubb, och barnreglerna gäller inte tonåringar', () => {
  assert.strictEqual(U.los({ alder: 'tonåring', kon: 'man', skagg: 'skägg' }).ansikte.skagg, 'stubb');
  assert.strictEqual(U.los({ alder: 'tonåring', kon: 'man', skagg: 'inget' }).ansikte.skagg, 'inget');
  assert.strictEqual(U.los({ alder: 'barn', kon: 'man', skagg: 'skägg' }).ansikte.skagg, 'inget');
  assert.strictEqual(U.los({ alder: 'vuxen', kon: 'man', skagg: 'skägg' }).ansikte.skagg, 'skägg');
  const t = U.los({ alder: 'tonåring', kon: 'kvinna' });
  assert.ok(t.kropp.byst > 0, 'tonåringen ritas inte som barn');
});

test('K6: Sam och Jonas ger 0 fel i kontrolleraTecken för alla recept i data/tecken.json', () => {
  const data = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'tecken.json'), 'utf8'));
  const nya = U.FORVAL.filter((f) => f.namn === 'Sam' || f.namn === 'Jonas');
  assert.strictEqual(nya.length, 2);
  const fel = [];
  try {
    for (const u of nya) {
      T.sattFigur(U.los(u).matt);
      for (const [id, r] of Object.entries(data)) {
        for (const f of K.kontrolleraTecken(r).fel) fel.push(`${u.namn}/${id}: ${f.typ} ${f.text || f.varde}`);
      }
    }
  } finally {
    T.sattFigur();
  }
  assert.deepStrictEqual(fel, []);
});

test('K6: den slumpade tecknaren kan bli tonåring, med och utan frö', () => {
  let medFro = 0;
  for (let i = 0; i < 300; i++) {
    const u = U.slumpa(i);
    if (u.alder === 'tonåring') {
      medFro++;
      assert.ok(['inget', 'stubb'].includes(u.skagg), `frö ${i}: skägg ${u.skagg}`);
      assert.notStrictEqual(u.har, 'flint');
    }
  }
  assert.ok(medFro >= 1, `${medFro} tonåringar av 300 frön`);
  const slump = U.mulberry32(61);
  let utanFro = 0;
  for (let i = 0; i < 300; i++) if (U.slumpa(slump).alder === 'tonåring') utanFro++;
  assert.ok(utanFro >= 1, `${utanFro} tonåringar av 300 slumpningar utan frö`);
});

// ---------------------------------------------------------------- K6 (sprint 62): rullstol
// Den första tecknaren i rullstol (Nora). Rullstolen ändrar inga mått för armarna, följer med
// vid tecknarbyten och ritas under och bakom händernas arbetsyta.

test('K6: den förvalda rullstolstecknaren finns och rullstol är false som standard', () => {
  assert.strictEqual(U.STANDARD.rullstol, false);
  const nora = U.FORVAL.find((f) => f.rullstol === true);
  assert.ok(nora, 'ett förval med rullstol: true');
  assert.strictEqual(nora.namn, 'Nora');
  assert.ok(['vuxen', 'äldre'].includes(Object.assign({}, U.STANDARD, nora).alder));
  const L = U.los(nora);
  assert.strictEqual(L.rullstol, true);
  assert.strictEqual(U.los(U.FORVAL[0]).rullstol, false);
  assert.ok(L.handkontrast >= 2.6, 'händerna syns mot överdelen');
});

test('K6: armmåtten är desamma med och utan rullstol', () => {
  for (const f of U.FORVAL) {
    const med = U.los(Object.assign({}, f, { rullstol: true })), utan = U.los(Object.assign({}, f, { rullstol: false }));
    assert.deepStrictEqual(med.matt, utan.matt, f.namn);
    assert.deepStrictEqual(med.kropp, utan.kropp, f.namn);
    assert.strictEqual(med.skala, utan.skala, f.namn);
  }
  for (let i = 0; i < 50; i++) {
    const u = U.slumpa(i);
    assert.deepStrictEqual(U.los(Object.assign({}, u, { rullstol: !u.rullstol })).matt, U.los(u).matt, `frö ${i}`);
  }
});

test('K6: nyckeln skiljer på rullstol, så att bytet aldrig ger samma tecknare med och utan', () => {
  const nora = U.FORVAL.find((f) => f.namn === 'Nora');
  assert.notStrictEqual(U.tecknarNyckel(nora), U.tecknarNyckel(Object.assign({}, nora, { rullstol: false })));
  assert.strictEqual(U.tecknarNyckel({}), U.tecknarNyckel({ rullstol: false }));
});

test('K6: slumpen kan ge rullstol, bara för vuxna och äldre, högst cirka 25 %', () => {
  let med = 0;
  for (let i = 0; i < 300; i++) {
    const u = U.slumpa(i);
    assert.strictEqual(typeof u.rullstol, 'boolean');
    if (u.rullstol) { med++; assert.ok(['vuxen', 'äldre'].includes(u.alder), `frö ${i}: ${u.alder}`); }
    assert.deepStrictEqual(U.slumpa(i), u, 'samma frö ger samma tecknare');
    assert.notStrictEqual(u.kroppsmall, 'Nora', 'rullstolsförvalet är ingen kroppsmall');
  }
  assert.ok(med >= 1 && med <= 75, `${med} av 300 frön gav rullstol`);
  const slump = U.mulberry32(62);
  let utan = 0;
  for (let i = 0; i < 300; i++) if (U.slumpa(slump).rullstol) utan++;
  assert.ok(utan >= 1 && utan <= 75, `${utan} av 300 utan frö`);
});

test('K6: rullstolen följer med vid tecknarbyte (nastaTecknare) i spelet och pluggläget', () => {
  let s = 11; const slump = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  let forra = null, nora = 0, slumpRullstol = 0;
  for (let i = 0; i < 400; i++) {
    const u = U.nastaTecknare(forra, slump);
    if (u.id === 'Nora') { nora++; assert.strictEqual(u.rullstol, true); assert.strictEqual(U.los(u).rullstol, true); }
    if (String(u.id).startsWith('slump-') && u.rullstol) slumpRullstol++;
    forra = u;
  }
  assert.ok(nora >= 1, `Nora valdes ${nora} gånger`);
  assert.ok(slumpRullstol >= 1, `${slumpRullstol} slumpade med rullstol`);
  // spelet och pluggläget skickar hela utseendeobjektet till scenen (fältet följer med)
  for (const fil of ['index.html', 'plugg.html']) {
    assert.match(fs.readFileSync(path.join(__dirname, '..', 'app', fil), 'utf8'), /scen\.utseende\(forraTecknare\)/, fil);
  }
});

test('K6: Nora ger 0 fel i kontrolleraTecken för alla recept i data/tecken.json', () => {
  const data = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'tecken.json'), 'utf8'));
  const nora = U.FORVAL.find((f) => f.namn === 'Nora');
  const fel = [];
  try {
    T.sattFigur(U.los(nora).matt);
    for (const [id, r] of Object.entries(data)) for (const f of K.kontrolleraTecken(r).fel) fel.push(`${id}: ${f.typ} ${f.text || f.varde}`);
  } finally {
    T.sattFigur();
  }
  assert.deepStrictEqual(fel, []);
});

test('K6: render3d ritar rullstolen under och bakom händernas arbetsyta, och bytet behåller den', async () => {
  const os = require('os');
  const { pathToFileURL } = require('url');
  const threeUrl = pathToFileURL(path.join(__dirname, '..', 'node_modules', 'three', 'build', 'three.module.js')).href;
  const kalla = fs.readFileSync(path.join(MOTOR, 'render3d.js'), 'utf8').replace('./vendor/three.module.min.js', threeUrl);
  const fil = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'k6-')), 'render3d.mjs');
  fs.writeFileSync(fil, kalla);
  const ctx = new Proxy({}, { get: (o, k) => (k in o ? o[k] : () => ({ addColorStop() {} })), set: (o, k, v) => { o[k] = v; return true; } });
  globalThis.window = globalThis;
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, addEventListener() {} }) };
  const THREE = await import(threeUrl);
  const { TeckenScen } = await import(pathToFileURL(fil).href);
  const scen = Object.create(TeckenScen.prototype);
  scen.scen = new THREE.Scene();
  const nora = Object.assign({ id: 'Nora' }, U.FORVAL.find((f) => f.namn === 'Nora'));
  const alma = Object.assign({ id: 'Alma' }, U.FORVAL[0]);

  scen.utseende(alma);
  assert.strictEqual(scen.kropp.rullstol, null, 'Alma står');
  const almaGolv = scen.kropp.golv;
  const L = scen.utseende(nora);
  const stol = scen.kropp.rullstol;
  assert.ok(stol && stol.name === 'rullstol', 'Nora har en rullstol i figuren');
  assert.ok(scen.figur.getObjectByName('rullstol'), 'rullstolen sitter i figurgruppen');
  assert.ok(scen.kropp.golv > almaGolv - 0.2, 'golvet ligger kvar ungefär där (sittande)');
  // händernas arbetsyta: framför bålen (z > 0) och ovanför höften, samt viloläget vid sidan
  scen.figur.updateMatrixWorld(true);
  const vilaX = L.matt.vilaX * L.skala, s = L.skala;
  let delar = 0;
  stol.traverse((o) => {
    if (!o.isMesh) return;
    const b = new THREE.Box3().setFromObject(o);
    delar++;
    // ovanför höften finns bara ryggstödet och handtagen, bakom ryggen
    assert.ok(b.max.y < -0.25 * s || b.max.z < -0.12 * s, `rullstolsdel ovanför höften framför ryggen (y ${b.max.y.toFixed(3)}, z ${b.max.z.toFixed(3)})`);
    // allt som når över sitsen (låren ligger ovanpå den) står bakom händernas viloläge eller utanför det i sidled
    if (b.max.y > -0.5 * s) assert.ok(b.max.z < 0.07 * s || Math.min(Math.abs(b.min.x), Math.abs(b.max.x)) > vilaX + 0.02 * s,
      `rullstolsdel i händernas arbetsyta: x ${b.min.x.toFixed(3)}…${b.max.x.toFixed(3)} y ${b.min.y.toFixed(3)}…${b.max.y.toFixed(3)} z ${b.min.z.toFixed(3)}…${b.max.z.toFixed(3)}`);
  });
  assert.ok(delar >= 10, `${delar} delar`);
  // bytet tillbaka och fram igen: rullstolen följer med tecknaren, måtten är Almas
  assert.deepStrictEqual(L.matt, U.los(alma).matt);
  scen.utseende(alma);
  assert.strictEqual(scen.kropp.rullstol, null);
  assert.ok(!scen.figur.getObjectByName('rullstol'));
  scen.utseende(nora);
  assert.strictEqual(scen.kropp.rullstol, stol, 'samma byggda rullstol återanvänds (K5-cachen)');
});
