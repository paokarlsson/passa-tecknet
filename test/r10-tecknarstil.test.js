// Tecknarnas ritstil: det som måste synas för att tecknen ska gå att läsa.
// Scenen byggs utan WebGL (test/hjalp/scen.js).
const test = require('node:test');
const assert = require('node:assert');

const U = require('../motor/utseende.js');
const P = require('../motor/personer.js');
const { BRYNLAGE } = require('../motor/engine.js');
const { KONTUR, KONTUR_HAND } = require('../motor/rita/grund.js');
const { stallBryn } = require('../motor/rita/huvud.js');
const { THREE, nyScen } = require('./hjalp/scen.js');

test('ögonbrynen ligger utanpå pannan i alla brynlägen, för alla personer', () => {
  for (const namn of P.NAMN) {
    const scen = nyScen(P.personISituation(namn, 'standard'));
    const { ansikte } = scen.huvud, R = scen.L.figur.huvudR;
    for (const [lage, b] of Object.entries(BRYNLAGE)) {
      stallBryn(ansikte, b.l, b.i);
      for (const bryn of ansikte.bryn) {
        bryn.updateMatrix();
        const p = bryn.geometry.attributes.position, v = new THREE.Vector3();
        // för varje snitt längs brynet ska den främsta punkten ligga utanför huvudets ellipsoid
        const snitt = new Map();
        for (let i = 0; i < p.count; i++) {
          v.fromBufferAttribute(p, i);
          const nyckel = Math.round(v.y * 1e4);
          if (v.y < 0 || v.y > 0.032) continue;
          v.applyMatrix4(bryn.matrix);
          const ut = (v.x / (R[0] * 1.02)) ** 2 + (v.y / R[1]) ** 2 + (v.z / R[2]) ** 2;
          snitt.set(nyckel, Math.max(snitt.get(nyckel) || 0, ut));
        }
        assert.ok(snitt.size > 5);
        assert.ok(Math.min(...snitt.values()) > 1, `${namn}, ${lage}: brynet sjunker in i pannan`);
      }
    }
  }
});

test('handflatan skiljer sig från handryggen: ljusare hud, naglar på ryggsidan och en linje i flatan', () => {
  for (const h of U.HUD) assert.ok(U.kontrast(h.hud, h.ljus) > 1.15, `${h.hud} mot ${h.ljus}`);
  const scen = nyScen(P.personISituation('Lea', 'standard'));
  for (const arm of [scen.H, scen.Vh]) {
    for (const led of arm.finger) {
      const nagel = led[2].children[led[2].children.length - 1];
      assert.ok(nagel.position.z < 0, 'nageln sitter på ryggsidan');
    }
    assert.ok(arm.flata.children.some((c) => c.position.z > 0), 'linjen ligger på handflatans sida');
  }
});

test('handens kontur är tunnare än kroppens, så att mellanrummen mellan fingrarna syns', () => {
  assert.ok(KONTUR_HAND < KONTUR);
  assert.ok(KONTUR_HAND <= 0.0045, 'tjockare fyller mellanrummen i mobilstorlek');
});
