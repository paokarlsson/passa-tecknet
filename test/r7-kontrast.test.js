// R7 (sprint 76, skärpt i sprint 77): kontrasten mellan tecknarduken (#duk) och tecknarna, i ljust
// och mörkt läge. Dukens färg läses ur app/design.css (--duk-yta), tecknarnas färger ur motorn
// (motor/utseende.js och konturfärgen i motor/render3d.js).
//
// WCAG 1.4.11 (icke-textkontrast) kräver 3:1 mot den färg som ligger intill. Sedan sprint 77
// (teamets val 2026-12-20, kan ändras av produktägaren) ska konturen och varje tecknares tröja och
// hår nå minst 3:1 mot duken med sin egen färg, i båda lägena. Det finns ingen undantagslista:
// ljusa färger är i stället mörkare med samma nyans. Hud och skor ingår inte.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

require('../motor/utseende.js');
const U = globalThis.TeckenUtseende;
const rot = path.join(__dirname, '..');
const css = fs.readFileSync(path.join(rot, 'app', 'design.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const render = fs.readFileSync(path.join(rot, 'motor', 'render3d.js'), 'utf8');

/** Hex (#rrggbb) -> relativ luminans enligt WCAG 2.x. */
function luminans(hex) {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
function kontrast(a, b) {
  const [ljus, mork] = [luminans(a), luminans(b)].sort((x, y) => y - x);
  return (ljus + 0.05) / (mork + 0.05);
}

const morkStart = css.indexOf('@media (prefers-color-scheme: dark)');
const dukYta = (del) => {
  const m = /--duk-yta:(#[0-9a-f]{6})/i.exec(del);
  return m && m[1].toLowerCase();
};
const LAGEN = { ljust: dukYta(css.slice(0, morkStart)), mörkt: dukYta(css.slice(morkStart)) || dukYta(css.slice(0, morkStart)) };
const KONTUR = (/const KONTURFARG = '(#[0-9a-f]{6})'/i.exec(render) || [])[1];

test('--duk-yta finns i båda lägena och är ljus, lugn och omättad', () => {
  for (const [lage, hex] of Object.entries(LAGEN)) {
    assert.ok(hex, `--duk-yta saknas i ${lage} läge`);
    assert.ok(luminans(hex) > 0.6, `duken ska vara ljus i ${lage} läge (${hex})`);
    const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    const mattnad = (Math.max(...c) - Math.min(...c)) / Math.max(...c);
    assert.ok(mattnad < 0.1, `duken ska vara omättad i ${lage} läge (${hex}, mättnad ${mattnad.toFixed(2)})`);
  }
  // Mörkt läge har en egen, lite dovare yta (som plugg-duken i R8).
  assert.match(css.slice(morkStart), /--duk-yta:#/);
});

test('motorns kontur når minst 3:1 mot duken i båda lägena', () => {
  assert.ok(KONTUR, 'KONTURFARG saknas i motor/render3d.js');
  // Konturen ritas som ett skal bakom kroppsdelarna (konturMat).
  assert.match(render, /const konturMat = new THREE\.MeshBasicMaterial\(\{ color: KONTURFARG/);
  for (const [lage, duk] of Object.entries(LAGEN)) {
    const k = kontrast(duk, KONTUR);
    assert.ok(k >= 3, `kontur mot duk i ${lage} läge: ${k.toFixed(2)}`);
  }
});

const ALLA_FARGER = () => [...U.FORVAL, ...Array.from({ length: 300 }, (_, i) => U.slumpa(i * 7919 + 3))];

test('varje färdig tecknares tröja och hår når minst 3:1 mot duken med egen färg', () => {
  const namn = U.FORVAL.map((f) => f.namn);
  for (const n of ['Nora', 'Sam', 'Jonas', 'Kofi', 'Amara', 'Ravi', 'Alma', 'Ingrid']) assert.ok(namn.includes(n), `${n} saknas bland tecknarna`);
  const fel = [];
  for (const [lage, duk] of Object.entries(LAGEN)) {
    for (const f of U.FORVAL) {
      const L = U.los(f);
      for (const [del, hex, fargnamn] of [['tröja', L.farg.overdel, L.overdelNamn], ['hår', L.farg.har, f.harfarg || U.STANDARD.harfarg]]) {
        const k = kontrast(duk, hex);
        if (k < 3) fel.push(`${f.namn} ${del} (${fargnamn} ${hex}) i ${lage} läge: ${k.toFixed(2)}:1`);
      }
    }
  }
  assert.deepStrictEqual(fel, []);
});

test('alla tröjfärger och hårfärger i motorn når 3:1 mot duken (även slumpade tecknare)', () => {
  assert.ok(Array.isArray(U.TROJTYG) && U.TROJTYG.length >= 10, 'TROJTYG listar tröjfärgerna');
  assert.ok(!U.TROJTYG.includes('vit'), 'vitt är bara för skor och detaljer');
  for (const [lage, duk] of Object.entries(LAGEN)) {
    for (const namn of U.TROJTYG) {
      const hex = U.TYG[namn];
      assert.ok(kontrast(duk, hex) >= 3, `tyg ${namn} ${hex} i ${lage} läge: ${kontrast(duk, hex).toFixed(2)}`);
    }
    for (const [namn, hex] of Object.entries(U.HARFARG)) {
      assert.ok(kontrast(duk, hex) >= 3, `hår ${namn} ${hex} i ${lage} läge: ${kontrast(duk, hex).toFixed(2)}`);
    }
    // auto-tröjan (alla hudtoner) och slumpade tecknare
    for (const hud of U.VAL.hud) {
      const hex = U.los({ hud, overdelFarg: 'auto' }).farg.overdel;
      assert.ok(kontrast(duk, hex) >= 3, `auto-tröja för hudton ${hud} (${hex}) i ${lage} läge`);
    }
    for (const u of ALLA_FARGER()) {
      const L = U.los(u);
      assert.ok(U.TROJTYG.includes(L.overdelNamn), `${u.namn} frö ${u.fro}: tröjfärgen ${L.overdelNamn} finns inte i TROJTYG`);
      for (const hex of [L.farg.overdel, L.farg.har]) {
        assert.ok(kontrast(duk, hex) >= 3, `${u.namn} frö ${u.fro}: ${hex} i ${lage} läge: ${kontrast(duk, hex).toFixed(2)}`);
      }
    }
  }
});

test('färgerna har kvar sin variation: ingen tröj- eller hårfärg är dubblett', () => {
  const troja = U.TROJTYG.map((t) => U.TYG[t]);
  assert.strictEqual(new Set(troja).size, troja.length, 'två tröjfärger har samma värde');
  const har = Object.values(U.HARFARG);
  assert.strictEqual(new Set(har).size, har.length, 'två hårfärger har samma värde');
  // grått och vitt hår skiljs åt, och blond är ljusare än brun
  assert.ok(Math.abs(kontrast(U.HARFARG.grå, U.HARFARG.vit) - 1) > 0.15);
  assert.ok(kontrast(U.HARFARG.blond, '#000000') > kontrast(U.HARFARG.brun, '#000000'));
});

test('kontrasthjälpen följer WCAG', () => {
  assert.strictEqual(Math.round(kontrast('#000000', '#ffffff') * 100) / 100, 21);
  assert.strictEqual(kontrast('#777777', '#777777'), 1);
});
