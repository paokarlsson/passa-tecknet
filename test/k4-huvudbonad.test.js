// K4: tecken vid pannan och huvudet utan att handen går genom hatt, keps, sjal eller långt hår.
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const fs = require('fs');

const MOTOR = path.join(__dirname, '..', 'motor');
const TeckenUtseende = require('../motor/utseende.js');
const TeckenKontroll = require('../motor/kontroll.js');
const U = TeckenUtseende, K = TeckenKontroll;

const data = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'tecken.json'), 'utf8'));
const FIGURER = {
  hatt: { huvudbonad: 'hatt', har: 'kort' },
  keps: { huvudbonad: 'keps', har: 'kort' },
  sjal: { huvudbonad: 'sjal', har: 'långt' },
  'långt hår under hatt': { huvudbonad: 'hatt', har: 'långt' },
  'page under keps': { huvudbonad: 'keps', har: 'page' },
};
const huvudTecken = Object.entries(data).filter(([, r]) => K.kollision(r).kontakt.includes('huvudet'));

test('figurerna använder giltiga val ur utseende.js och ger kapslar', () => {
  for (const [namn, u] of Object.entries(FIGURER)) {
    assert.ok(U.VAL.huvudbonad.includes(u.huvudbonad) && U.VAL.har.includes(u.har), namn);
    assert.ok(U.tillbehorKapslar(u).length > 0, namn);
  }
});

test('alla tecken med kontakt vid huvudet: 0 mm in i hatten och håret, för alla figurer', () => {
  assert.ok(huvudTecken.length >= 1, 'minst ett tecken vid huvudet');
  const marg = K.GRANS.kontaktMm;
  const fel = [];
  for (const [id, r] of huvudTecken) {
    for (const [namn, u] of Object.entries(FIGURER)) {
      const res = K.kollision(r, { utseende: u });
      for (const f of res.fel) if (/hatten|håret/.test(f.typ)) fel.push(`${id}/${namn}: ${f.text}`);
      assert.ok(K.kontrolleraTecken(r, { utseende: u }).fel.every((f) => !/hatten|håret/.test(f.typ) || f.varde <= marg), `${id}/${namn}`);
    }
  }
  assert.deepStrictEqual(fel, []);
});

test('huvudUndan: ren funktion, undan vid huvudet och orörd annars', () => {
  assert.deepStrictEqual(K.huvudUndan(new Set(['huvudet'])), { bratte: 0, skarm: 'upp', harBak: 0.02 });
  assert.deepStrictEqual(K.huvudUndan(['bålen']), { bratte: 1, skarm: 'fram', harBak: 0 });
  assert.deepStrictEqual(K.huvudUndan(), { bratte: 1, skarm: 'fram', harBak: 0 });
  for (const [, r] of huvudTecken) assert.strictEqual(K.huvudUndan(r).bratte, 0);
  const s = new Set(['huvudet']); K.huvudUndan(s); assert.deepStrictEqual([...s], ['huvudet'], 'ändrar inte indata');
});

test('kepsens skärm sitter i kullens kant, döljer inte ögonbrynen och fälls upp när handen är vid huvudet', () => {
  const { nyScen, THREE } = require('./hjalp/scen.js');
  const { personISituation } = require('../motor/personer.js');
  const scen = nyScen(personISituation('Olle', 'standard'));
  scen.visaVila();
  const hv = scen.huvud.grupp, { fram, upp } = hv.userData.skarm;
  hv.updateMatrixWorld(true);
  const yta = (grupp) => new THREE.Box3().setFromObject(grupp.children[0]);     // utan konturen
  const kulle = yta(fram.parent), skarm = yta(fram);
  assert.ok(skarm.max.y >= kulle.min.y && skarm.min.z < kulle.max.z, 'ingen glipa mellan kullen och skärmen');
  assert.ok(skarm.max.z > kulle.max.z + 0.03, 'skärmen sticker ut framåt');
  // Rakt framifrån är skärmens underkant över brynen, mätt i de punkter av skärmen som är mitt för ett bryn.
  for (const b of scen.huvud.ansikte.bryn) {
    const bryn = new THREE.Box3().setFromObject(b), mesh = fram.children[0], p = mesh.geometry.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld);
      if (v.x > bryn.min.x && v.x < bryn.max.x) assert.ok(v.y > bryn.max.y, `skärmen når ${((bryn.max.y - v.y) * 1000).toFixed(1)} mm ned över brynet`);
    }
  }
  assert.deepStrictEqual([fram.visible, upp.visible], [true, false]);
  scen.visaVila({ huvudUndan: K.huvudUndan(['huvudet']) });
  assert.deepStrictEqual([fram.visible, upp.visible], [false, true]);
  scen.visaVila();
  assert.deepStrictEqual([fram.visible, upp.visible], [true, false]);
});
