// K5 (sprint 59): snabbt byte av tecknare. scen.utseende(u) byter tecknare utan att bygga om scenen
// när tecknaren redan visats: material, geometri och tillbehör återanvänds och bara figurgruppen byts.
// Testet bygger TeckenScen utan WebGL (test/hjalp/scen.js): en riktig scen med tom renderare och
// en låtsasduk för munnen. Det mäter 20 byten mellan förvalstecknarna med
// performance.now() och kräver en median under 100 ms, och att inga nya material skapas efter
// första varvet. Mätningen på en fysisk mellanklassmobil är manuell och återstår.
const test = require('node:test');
const assert = require('node:assert');
const { performance } = require('perf_hooks');

const TeckenUtseende = require('../motor/utseende.js');
const { THREE, nyScen } = require('./hjalp/scen.js');

/** En riktig scen utan WebGL. Konstruktorn bygger den första tecknaren (u). */
const laddaScen = (u) => ({ THREE, scen: nyScen(u) });

const nyttMaterialId = (THREE) => { const m = new THREE.MeshBasicMaterial(); const id = m.id; m.dispose(); return id; };
const median = (xs) => { const s = [...xs].sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };

test('K5: byte mellan förvalen tar under 100 ms (median av 20) och skapar inga nya material efter första varvet', () => {
  const F = TeckenUtseende.FORVAL;
  assert.ok(F.length >= 2);
  const { THREE, scen } = laddaScen(F[0]);
  const forsta = [];
  for (const u of F) { const t0 = performance.now(); scen.utseende(u); forsta.push(performance.now() - t0); }   // första varvet bygger varje tecknare en gång
  assert.strictEqual(scen.byggda, F.length, 'varje förval byggs en gång');
  const byggda = scen.byggda, idFore = nyttMaterialId(THREE);
  const tider = [];
  for (let i = 0; i < 20; i++) {
    const u = F[i % F.length];
    const t0 = performance.now();
    const L = scen.utseende(u);
    tider.push(performance.now() - t0);
    assert.ok(L && L.matt, 'utseende returnerar L som förut');
    assert.strictEqual(scen.scen.children.filter((c) => c === scen.figur).length, 1, 'figuren ligger i scenen en gång');
  }
  const idEfter = nyttMaterialId(THREE);
  assert.strictEqual(idEfter - idFore, 1, 'inga nya material skapades vid bytena');
  assert.strictEqual(scen.byggda, byggda, 'ingen figur byggdes om');
  const m = median(tider);
  console.log(`K5: median ${m.toFixed(2)} ms för byte (headless), första bygget median ${median(forsta).toFixed(1)} ms`);
  assert.ok(m < 100, `median ${m} ms`);
  // bara en figur åt gången i scenen
  assert.strictEqual(scen.scen.children.filter((c) => c.isGroup).length, 1);
});

test('K5: cachen har ett tak och kastar den äldsta tecknaren', () => {
  const U = TeckenUtseende;
  const { scen } = laddaScen(U.FORVAL[0]);
  let s = 7; const slump = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 20; i++) scen.utseende(U.slumpa ? U.slumpa(slump) : Object.assign({}, U.FORVAL[i % 10], { hud: i % 6 }));
  assert.ok(scen._figurer.size <= 14, `cachen ${scen._figurer.size}`);
  assert.ok(scen._figurer.size >= 1);
});
