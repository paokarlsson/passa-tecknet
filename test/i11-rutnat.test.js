// I11: fyra små tecknare i en WebGL-duk. render3d.js har rutnatsRutor(b, h) och TeckenRutnat, som
// delar en renderare mellan fyra TeckenScen och ritar var och en i sin ruta med viewport och scissor.
// Testet kör headless som k5-byte: render3d.js laddas med three från node_modules och renderaren
// ersätts av en låtsas som loggar anropen och skapar en WebGL-kontext på duken.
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

let modul;
async function ladda() {
  if (modul) return modul;
  const threeUrl = pathToFileURL(path.join(__dirname, '..', 'node_modules', 'three', 'build', 'three.module.js')).href;
  const kalla = fs.readFileSync(path.join(MOTOR, 'render3d.js'), 'utf8').replace('./vendor/three.module.min.js', threeUrl);
  const fil = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'i11-')), 'render3d.mjs');
  fs.writeFileSync(fil, kalla);
  const ctx = new Proxy({}, { get: (o, k) => (k in o ? o[k] : () => ({ addColorStop() {} })), set: (o, k, v) => { o[k] = v; return true; } });
  globalThis.window = globalThis;
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, addEventListener() {} }) };
  modul = await import(pathToFileURL(fil).href);
  return modul;
}

function lattsasDuk() {
  const duk = { clientWidth: 0, clientHeight: 0, kontexter: [] };
  duk.getContext = (typ) => { duk.kontexter.push(typ); return {}; };
  return duk;
}
function lattsasRenderer(duk, logg, rakna) {
  rakna.n++;
  duk.getContext('webgl2');
  const R = { autoClear: true, renderingar: [] };
  for (const k of ['setPixelRatio', 'setSize', 'setViewport', 'setScissor', 'setScissorTest', 'clear', 'dispose']) R[k] = (...a) => logg.push([k, ...a]);
  R.render = (scen, kamera) => { logg.push(['render', scen, kamera]); R.renderingar.push({ scen, kamera, aspekt: kamera.aspect }); };
  return R;
}

test('I11: rutnatsRutor delar duken i 2x2 utan glapp och överlapp, y nedifrån som gl.viewport', async () => {
  const { rutnatsRutor } = await ladda();
  const r = rutnatsRutor(400, 300);
  assert.strictEqual(r.length, 4);
  assert.deepStrictEqual(r.map(({ x, y, b, h }) => [x, y, b, h]), [
    [0, 150, 200, 150], [200, 150, 200, 150], [0, 0, 200, 150], [200, 0, 200, 150],
  ]);
  for (const q of r) assert.ok(Math.abs(q.aspekt - 200 / 150) < 1e-9);
  // udda mått: rutorna täcker varje pixel exakt en gång
  for (const [b, h] of [[401, 301], [7, 5], [360, 640]]) {
    const rr = rutnatsRutor(b, h);
    assert.strictEqual(rr.reduce((s, q) => s + q.b * q.h, 0), b * h);
    const tack = new Uint8Array(b * h);
    for (const q of rr) for (let y = q.y; y < q.y + q.h; y++) for (let x = q.x; x < q.x + q.b; x++) tack[y * b + x]++;
    assert.ok(tack.every((v) => v === 1), `${b}x${h}`);
    for (const q of rr) assert.ok(Math.abs(q.aspekt - q.b / q.h) < 1e-9);
  }
});

test('I11: TeckenRutnat skapar en enda renderare och WebGL-kontext och ritar fyra figurer i var sin ruta', async () => {
  const { TeckenRutnat } = await ladda();
  const T = globalThis.Tecken, F = globalThis.TeckenUtseende.FORVAL;
  const duk = lattsasDuk(), logg = [], rakna = { n: 0 };
  let R;
  const rutnat = new TeckenRutnat(duk, {
    bredd: 400, hojd: 300, dpr: 1, utseenden: [F[0], F[1], F[2], F[3]],
    skapaRenderer: (c) => (R = lattsasRenderer(c, logg, rakna)),
  });
  assert.strictEqual(rakna.n, 1, 'en renderare');
  assert.deepStrictEqual(duk.kontexter, ['webgl2'], 'en WebGL-kontext på duken');
  assert.strictEqual(rutnat.rutor.length, 4);
  assert.ok(rutnat.rutor.every((s) => s.renderer === R), 'rutorna delar renderaren');
  const kameror = new Set(rutnat.rutor.map((s) => s.kamera)), scener = new Set(rutnat.rutor.map((s) => s.scen));
  assert.strictEqual(kameror.size, 4, 'egen kamera per ruta'); assert.strictEqual(scener.size, 4);

  const lista = rutnat.rutor.map((s, i) => {
    T.sattFigur(s.L.matt);
    return { tl: T.kompilera({ ord: '', form: 'flat', rikt: 'upp', vrid: 'fram', steg: [] }), t: 0.1 * i, val: { vy: 10 * i } };
  });
  logg.length = 0;
  rutnat.visa(lista);
  assert.strictEqual(R.renderingar.length, 4);
  const rutor = rutnat.indelning;
  const vp = logg.filter((a) => a[0] === 'setViewport').slice(1, 5).map((a) => a.slice(1));
  const sc = logg.filter((a) => a[0] === 'setScissor').slice(1, 5).map((a) => a.slice(1));
  assert.deepStrictEqual(vp, rutor.map((r) => [r.x, r.y, r.b, r.h]));
  assert.deepStrictEqual(sc, vp, 'scissor följer viewport');
  R.renderingar.forEach((x, i) => {
    assert.strictEqual(x.kamera, rutnat.rutor[i].kamera);
    assert.strictEqual(x.scen, rutnat.rutor[i].scen);
    assert.ok(Math.abs(x.aspekt - rutor[i].aspekt) < 1e-9, 'kamerans aspekt följer rutan');
  });
  // varje render föregås av rutans viewport
  let senaste = null, n = 0;
  for (const a of logg) {
    if (a[0] === 'setViewport') senaste = a.slice(1);
    if (a[0] === 'render') { const r = rutor[n++]; assert.deepStrictEqual(senaste, [r.x, r.y, r.b, r.h]); }
  }

  // färre figurer: tomma rutor ritas inte
  R.renderingar.length = 0;
  rutnat.visa([lista[0], null, lista[2]]);
  assert.deepStrictEqual(R.renderingar.map((x) => x.scen), [rutnat.rutor[0].scen, rutnat.rutor[2].scen]);
  assert.throws(() => rutnat.visa([...lista, lista[0]]));

  // ny storlek: nytt aspektförhållande per ruta, fortfarande en kontext
  rutnat.storlek(300, 600, 1);
  assert.ok(Math.abs(rutnat.rutor[0].kamera.aspect - 0.5) < 1e-9);
  rutnat.stang();
  assert.strictEqual(logg.filter((a) => a[0] === 'dispose').length, 1, 'renderaren frigörs en gång');
  assert.strictEqual(rakna.n, 1);
  assert.strictEqual(duk.kontexter.length, 1);
});
