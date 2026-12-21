// C4: ingen dubbel blinkning. Den tidsstyrda blinkningen i visa står över inom 0,5 s från en
// blinkning i spåret (Tecken.blinkVid). Långt från spårets blinkningar blinkar figuren som förut.
const test = require('node:test');
const assert = require('node:assert');

const Tecken = require('../motor/engine.js');
const { nyScen } = require('./hjalp/scen.js');

/** En riktig scen där visaPoser bara sparar värdena som visa räknar fram. */
function laddaScen() {
  const scen = nyScen();
  let sist = null;
  scen.visaPoser = (p, val) => { sist = val; };
  // En 12 s lång tidslinje: blinkspåret (Tecken.blinkVid) följer tidslinjens längd.
  const tl = Object.assign({}, Tecken.kompilera({ ord: 'x', form: 'flat', rikt: 'upp', vrid: 'fram', steg: [] }, { figur: scen.L.figur }), { total: 12 });
  return { scen, tl, sist: () => sist };
}

const T = Tecken;
// den gamla tidsstyrda blinkningen, som i visa
const tidsBlink = (t) => Math.max(0, 1 - Math.abs(((t + 0.6) % 2.7) - 1.3) / 0.07);
// tider (steg 0,01 s) där den tidsstyrda blinkningen är aktiv
function tidsBlinkTider(fran, till) {
  const ut = [];
  for (let i = Math.round(fran * 100); i <= Math.round(till * 100); i++) {
    const t = i / 100;
    if (tidsBlink(t) > 0) ut.push(t);
  }
  return ut;
}
// avstånd från t till närmaste tid där spåret blinkar
function avstandTillSpaarBlink(tl, t) {
  let bast = Infinity;
  for (let i = -300; i <= 300; i++) {
    const s = t + i / 100;
    if (T.blinkVid(tl, s) > 0) bast = Math.min(bast, Math.abs(s - t));
  }
  return bast;
}

test('C4: ingen tidsstyrd blinkning inom 0,5 s från en blinkning i spåret', () => {
  const { scen, tl, sist } = laddaScen();
  let prov = 0;
  for (const t of tidsBlinkTider(0, 12)) {
    if (avstandTillSpaarBlink(tl, t) > 0.5) continue;
    scen.visa(tl, t);
    assert.strictEqual(sist().blink, 0, `tidsstyrd blinkning vid ${t} nära spårets blinkning`);
    prov++;
  }
  assert.ok(prov > 0, 'testet träffar minst en krock');
  // direkt efter slutblinkningen: ingen tidsstyrd blinkning
  const slut = 12 - T.BLINK.tid - 0.05;
  for (let d = 0; d <= 0.5; d += 0.01) {
    scen.visa(tl, slut + T.BLINK.tid + d);
    assert.strictEqual(sist().blink, 0);
  }
});

test('C4: tidsstyrd blinkning finns kvar långt från spårets blinkningar', () => {
  const { scen, tl, sist } = laddaScen();
  let prov = 0;
  for (const t of tidsBlinkTider(0, 12)) {
    if (avstandTillSpaarBlink(tl, t) < 0.7) continue;
    scen.visa(tl, t);
    assert.strictEqual(sist().blink, tidsBlink(t), `blinkning vid ${t}`);
    prov++;
  }
  assert.ok(prov > 0);
});

test('C4: val.blinkLage går före spåret, då står inte den tidsstyrda över', () => {
  const { scen, tl, sist } = laddaScen();
  const t = tidsBlinkTider(0, 12).find((s) => avstandTillSpaarBlink(tl, s) <= 0.5);
  assert.ok(t !== undefined);
  scen.visa(tl, t, { blinkLage: 0 });
  assert.strictEqual(sist().blink, tidsBlink(t));
});
