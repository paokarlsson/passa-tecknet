// Motorfacit: motorns tabeller (handformer, munformer, ansiktets lägen), handens geometri för
// varje handform, tecknarnas mått, slumpade tecknare, kontrollens mått per tecken och ritarens
// scen jämförs med test/fixtur/facit/. Se verktyg/facit.mjs.
// Är en ändring avsedd: kör npm run facit och granska diffen.
const { test } = require('node:test');
const assert = require('node:assert');

const verktyg = () => import('../verktyg/facit.mjs');
const TIPS = '\nÄr ändringen avsedd: kör npm run facit och granska diffen i test/fixtur/facit/.';

async function jamfor(namn, bygg) {
  const F = await verktyg();
  const M = F.laddaMotor();
  const fel = F.jamforVarde(F.lasFacit(namn), JSON.parse(JSON.stringify(await bygg(F, M))));
  assert.deepStrictEqual(fel, [], `\n${fel.length} avvikelser från facit (${namn}):\n  ${fel.slice(0, 20).join('\n  ')}${TIPS}`);
}

test('motorfacit: tabellerna, handformernas geometri, tecknarnas mått och slumpade tecknare är som i facit', () => jamfor('motor', (F, M) => F.byggMotor(M)));

test('motorfacit: kontrollens mått för varje tecken och provrecept är som i facit', () => jamfor('kontroll', (F, M) => F.byggKontroll(M)));

test('motorfacit: valideringen ger samma fel och varningar som i facit när provrecepten förstörs på alla sätt', () => jamfor('validering', (F, M) => F.byggValidering(M)));

test('motorfacit: ritaren bygger figurerna och ställer scenen som i facit', () => jamfor('scen', (F, M) => F.byggScen(M)));

test('motorfacit: varje teckens glosa, synonymer, lexikon-id, kategori och nivå är som i facit, och meningarnas svenska', () => jamfor('data', (F, M) => F.byggData(M)));

test('motorfacit: tecken med munKalla auto har just den munbild som Munbild.franOrd ger för glosan', async () => {
  const F = await verktyg();
  const M = F.laddaMotor();
  const auto = Object.entries(M.recept).filter(([, r]) => r.munKalla === 'auto');
  assert.ok(auto.length > 150, 'de flesta tecken har genererad munbild');
  for (const [id, r] of auto) assert.deepStrictEqual(r.mun, M.Munbild.franOrd(r.ord), `${id} (${r.ord})`);
});

test('motorfacit: facit täcker varje tecken, förval och munform som finns nu', async () => {
  const F = await verktyg();
  const M = F.laddaMotor();
  const motor = F.lasFacit('motor'), scen = F.lasFacit('scen'), kontroll = F.lasFacit('kontroll');
  const namn = ['standard', ...M.Utseende.FORVAL.map((f) => f.namn)];
  assert.deepStrictEqual(Object.keys(motor.tecknare), namn);
  assert.deepStrictEqual(Object.keys(scen.figurer).filter((k) => !k.includes(':')), namn);
  const val = M.Utseende.VAL, ritade = Object.keys(scen.figurer).map((k) => (k.startsWith('extra:') || k.startsWith('slump:') ? null : F.tecknarVal(M, k))).filter(Boolean);
  for (const falt of ['har', 'kon', 'alder', 'kropp', 'skagg', 'overdel', 'underdel']) {
    const sedda = new Set(ritade.map((u) => Object.assign({}, M.Utseende.STANDARD, u)[falt]));
    assert.deepStrictEqual(val[falt].filter((v) => !sedda.has(v)), [], `något förval ska ha varje val av ${falt}, annars behövs en extrafigur i verktyg/facit.mjs`);
  }
  assert.deepStrictEqual(Object.keys(scen.munnar), Object.keys(M.Tecken.MUNFORM));
  assert.deepStrictEqual(Object.keys(kontroll).filter((k) => !k.startsWith('prov:')), Object.keys(M.recept).sort());
});

// Självtest: jämförelsen ska skilja på avrundade mått (en enhet tolereras) och fasta värden (inget tolereras).
test('motorfacit: mått under ~ tål en enhet, fasta värden tål ingenting', async () => {
  const F = await verktyg();
  const facit = { '~matt': { a: [100, 200] }, antal: 3, farg: '#fff', skala: 0.86 };
  assert.deepStrictEqual(F.jamforVarde(facit, { '~matt': { a: [101, 199] }, antal: 3, farg: '#fff', skala: 0.86 }), []);
  assert.deepStrictEqual(F.jamforVarde(facit, { '~matt': { a: [102, 200] }, antal: 3, farg: '#fff', skala: 0.86 }), ['~matt.a[0]: facit 100, fick 102']);
  assert.deepStrictEqual(F.jamforVarde(facit, { '~matt': { a: [100, 200] }, antal: 4, farg: '#fff', skala: 0.86 }), ['antal: facit 3, fick 4']);
  assert.deepStrictEqual(F.jamforVarde(facit, { '~matt': { a: [100, 200] }, antal: 3, farg: '#ffe', skala: 0.87 }), ['farg: facit "#fff", fick "#ffe"', 'skala: facit 0.86, fick 0.87']);
  assert.deepStrictEqual(F.jamforVarde(facit, { '~matt': { a: [100] }, antal: 3, farg: '#fff' }), ['~matt.a: facit har 2 värden, fick 1', 'skala: facit 0.86, saknas nu']);
});

test('motorfacit: ritaren ställer armens och handens delar i just de punkter motorn räknar fram', async () => {
  const F = await verktyg();
  const M = F.laddaMotor();
  const { nyScen } = await F.laddaScen();
  const T = M.Tecken;
  for (const [prov, tecknare, spegel] of [['tva-stegv', 'standard', false], ['kropp', 'Jonas', false], ['kontakt-ansikte', 'Tage', true]]) {
    const s = nyScen(F.tecknarVal(M, tecknare));
    const tl = T.kompilera(M.prov[prov]);
    for (const andel of [0.3, 0.5, 0.7]) {
      const t = tl.total * andel;
      s.visa(tl, t, { spegel });
      const b = F.bildruta(M, tl, t, { spegel });
      for (const [h, ruta] of [[s.H, b.H], [s.Vh, b.V]]) {
        const fick = [...h.underarm.position.toArray(), ...h.flata.position.toArray()];
        fick.forEach((x, i) => assert.ok(Math.abs(x - ruta[i]) < 1e-9, `${prov} ${tecknare} vid ${t.toFixed(2)} s: värde ${i} är ${x}, motorn ger ${ruta[i]}`));
      }
      const hv = s.huvud.grupp.rotation;
      assert.ok(Math.abs(hv.x - b.huvud[0]) < 1e-9 && Math.abs(hv.y - b.huvud[1]) < 1e-9 && Math.abs(hv.z - b.huvud[2]) < 1e-9, `${prov}: huvudets vridning följer huvudspåret`);
    }
    s.stang();
  }
  F.sattTecknare(M, 'standard');
});
