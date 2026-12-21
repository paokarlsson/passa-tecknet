// C6: insugna kinder syns i närbilden. render3d.js har kindMarkering(ki, cx, y0, hw), en ren funktion
// som ritaMun använder för kinderna. Modulen laddas headless med three från node_modules som i i11.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { pathToFileURL } = require('url');

const MOTOR = path.join(__dirname, '..', 'motor');
require(path.join(MOTOR, 'engine.js'));
const T = globalThis.Tecken;
const KALLA = fs.readFileSync(path.join(MOTOR, 'render3d.js'), 'utf8');

let modul;
async function ladda() {
  if (modul) return modul;
  const threeUrl = pathToFileURL(path.join(__dirname, '..', 'node_modules', 'three', 'build', 'three.module.js')).href;
  const fil = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'c6k-')), 'render3d.mjs');
  fs.writeFileSync(fil, KALLA.replace('./vendor/three.module.min.js', threeUrl));
  const ctx = new Proxy({}, { get: (o, k) => (k in o ? o[k] : () => ({ addColorStop() {} })), set: (o, k, v) => { o[k] = v; return true; } });
  globalThis.window = globalThis;
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, addEventListener() {} }) };
  modul = await import(pathToFileURL(fil).href);
  return modul;
}

const ARG = [50, 30, 27 * 0.6];

test('neutral mun (ki 0) ger ingen kindmarkering', async () => {
  const { kindMarkering } = await ladda();
  assert.deepStrictEqual(kindMarkering(0, ...ARG), []);
  assert.deepStrictEqual(kindMarkering(T.MUNFORM.vila.ki, ...ARG), []);
});

test('insugna kinder (ki < 0) ger synliga kindlinjer på båda sidor', async () => {
  const { kindMarkering } = await ladda();
  const d = kindMarkering(T.MUNFORM.insugna.ki, ...ARG);
  assert.ok(T.MUNFORM.insugna.ki < 0);
  assert.strictEqual(d.length, 2);
  assert.deepStrictEqual(d.map((x) => x.s).sort(), [-1, 1]);
  for (const x of d) {
    assert.strictEqual(x.typ, 'kurva');
    assert.ok(x.bredd > 0);
    assert.ok(Math.abs(x.y1 - x.y0) > 1, 'linjen har höjd');
    // Buktar inåt: kontrollpunkten ligger närmare munnens mitt än ändpunkterna.
    assert.ok(Math.abs(x.kx - ARG[0]) < Math.abs(x.x0 - ARG[0]), 'buktar inåt');
  }
});

test('insugna kinder skalar med styrkan', async () => {
  const { kindMarkering } = await ladda();
  const svag = kindMarkering(-0.5, ...ARG), stark = kindMarkering(-1, ...ARG);
  assert.strictEqual(svag.length, 2);
  const djup = (x) => Math.abs(x.x0 - x.kx);
  assert.ok(djup(stark[0]) > djup(svag[0]));
  assert.ok(stark[0].bredd > svag[0].bredd);
  assert.ok(Math.abs(stark[0].y1 - stark[0].y0) > Math.abs(svag[0].y1 - svag[0].y0));
  const viaStyrka = T.munform({ form: 'insugna', styrka: 0.5 }).ki;
  assert.strictEqual(kindMarkering(viaStyrka, ...ARG).length, 2);
});

test('insugna och uppblåsta kinder ritas olika', async () => {
  const { kindMarkering } = await ladda();
  const in_ = kindMarkering(-1, ...ARG), upp = kindMarkering(1, ...ARG);
  assert.strictEqual(upp.length, 2);
  assert.ok(upp.every((x) => x.typ === 'bage'));
  assert.ok(in_.every((x) => x.typ === 'kurva'));
  assert.notDeepStrictEqual(in_, upp);
});

test('ritaMun använder kindMarkering', () => {
  const mun = KALLA.slice(KALLA.indexOf('function ritaMun('), KALLA.indexOf('export function kindMarkering('));
  assert.match(mun, /kindMarkering\(p\.ki/);
  assert.match(mun, /quadraticCurveTo\(d\.kx/);
});
