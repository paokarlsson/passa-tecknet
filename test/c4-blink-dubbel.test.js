// C4: ingen dubbel blinkning. Den tidsstyrda blinkningen i visa står över inom 0,5 s från en
// blinkning i spåret (Tecken.blinkVid). Utan blinkspår blinkar figuren som förut.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { pathToFileURL } = require('url');

const MOTOR = path.join(__dirname, '..', 'motor');
require(path.join(MOTOR, 'engine.js'));
require(path.join(MOTOR, 'signs.js'));
require(path.join(MOTOR, 'utseende.js'));
const KALLA = fs.readFileSync(path.join(MOTOR, 'render3d.js'), 'utf8');

async function laddaScen() {
  const threeUrl = pathToFileURL(path.join(__dirname, '..', 'node_modules', 'three', 'build', 'three.module.js')).href;
  const fil = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'c4d-')), 'render3d.mjs');
  fs.writeFileSync(fil, KALLA.replace('./vendor/three.module.min.js', threeUrl));
  globalThis.window = globalThis;
  const { TeckenScen } = await import(pathToFileURL(fil).href);
  const scen = Object.create(TeckenScen.prototype);
  let sist = null;
  scen.visaPoser = (p, val) => { sist = val; };
  return { scen, sist: () => sist };
}

const T = globalThis.Tecken;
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

async function medPoser(fn) {
  const orig = T.poseVid;
  T.poseVid = () => null;
  try { await fn(); } finally { T.poseVid = orig; }
}

test('C4: ingen tidsstyrd blinkning inom 0,5 s från en blinkning i spåret', async () => {
  const { scen, sist } = await laddaScen();
  await medPoser(() => {
    const tl = { total: 12 };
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
});

test('C4: tidsstyrd blinkning finns kvar långt från spårets blinkningar', async () => {
  const { scen, sist } = await laddaScen();
  await medPoser(() => {
    const tl = { total: 12 };
    let prov = 0;
    for (const t of tidsBlinkTider(0, 12)) {
      if (avstandTillSpaarBlink(tl, t) < 0.7) continue;
      scen.visa(tl, t);
      assert.strictEqual(sist().blink, tidsBlink(t), `blinkning vid ${t}`);
      prov++;
    }
    assert.ok(prov > 0);
  });
});

test('C4: utan blinkspår blinkar figuren som förut', async () => {
  const { scen, sist } = await laddaScen();
  const orig = T.blinkVid;
  await medPoser(() => {
    try {
      T.blinkVid = undefined;
      const tider = tidsBlinkTider(0, 12);
      assert.ok(tider.length > 0);
      for (const t of tider) {
        scen.visa({ total: 12 }, t);
        assert.strictEqual(sist().blink, tidsBlink(t));
        assert.ok(sist().blink > 0 || tidsBlink(t) === 0);
      }
      // spår som aldrig blinkar
      T.blinkVid = () => 0;
      for (const t of tider) {
        scen.visa({ total: 12 }, t);
        assert.strictEqual(sist().blink, tidsBlink(t));
      }
    } finally { T.blinkVid = orig; }
  });
});

test('C4: val.blinkLage går före spåret, då står inte den tidsstyrda över', async () => {
  const { scen, sist } = await laddaScen();
  await medPoser(() => {
    const tl = { total: 12 };
    const t = tidsBlinkTider(0, 12).find((s) => avstandTillSpaarBlink(tl, s) <= 0.5);
    assert.ok(t !== undefined);
    scen.visa(tl, t, { blinkLage: 0 });
    assert.strictEqual(sist().blink, tidsBlink(t));
  });
});
