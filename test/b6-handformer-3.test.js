// B6 (sprint 66): tre nya handformer i motorn ur handalfabetet (B11), valda bland lexikonets
// vanligaste handformssymboler som saknade både form och rad i data/lexikon/symboler.json:
// E (E-handen U+10C947, 77 tecken i dumpen), K (K-handen U+10C94E, 46) och M (M-handen U+10C93F, 44).
// De är kopplade i symboler.json med en öppen fråga. Formerna ändrar inga befintliga recept.
// Källa för symbolerna: Svenskt teckenspråkslexikon, Stockholms universitet, CC BY-NC-SA 4.0.
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
require('../motor/engine.js');
const { valideraRecept } = require('../motor/validera.js');
require('../motor/kontroll.js');

const { Tecken } = globalThis;
const { V } = Tecken;
const ROT = path.join(__dirname, '..');
const NYA = { E: 'U+10C947', K: 'U+10C94E', M: 'U+10C93F' };
const NAMN = Object.keys(NYA);
const MAX_AVSTAND = 0.25;   // meter från handleden till en fingertopp
const MIN_SKILLNAD = 5;     // grader: minst en led ska skilja sig märkbart från varje annan form

const befintliga = () => Object.entries(Tecken.HANDFORM).filter(([namn]) => !NAMN.includes(namn));
const geom = (namn, sida = 1) => Tecken.handGeom([0, 0, 0], [0, 1, 0], [0, 0, 1], sida, Tecken.handform(namn));
const avst = (a, b) => V.len(V.sub(a, b));
const skillnad = (h, a) => Math.max(...h.f.flatMap((f, i) => f.map((x, j) => Math.abs(x - a.f[i][j]))),
  ...h.t.map((x, j) => Math.abs(x - a.t[j])));
const symboler = () => JSON.parse(fs.readFileSync(path.join(ROT, 'data', 'lexikon', 'symboler.json'), 'utf8'));

test('B6-3: de tre nya formerna finns i HANDFORM med samma format som de andra', () => {
  for (const namn of NAMN) {
    const h = Tecken.HANDFORM[namn];
    assert.ok(h, `saknas: ${namn}`);
    assert.deepStrictEqual(Object.keys(h).sort(), ['f', 't'], `${namn}: nycklarna f och t`);
    assert.strictEqual(h.f.length, 4, `${namn}: fyra fingrar`);
    for (const f of h.f) {
      assert.strictEqual(f.length, 4, `${namn}: fyra värden per finger`);
      f.forEach((x) => assert.ok(Number.isFinite(x), `${namn}: ändligt tal`));
    }
    assert.strictEqual(h.t.length, 4, `${namn}: fyra tumvärden`);
    h.t.forEach((x) => assert.ok(Number.isFinite(x), `${namn}: ändligt tumvärde`));
    assert.strictEqual(Tecken.handform(namn), h);
  }
});

test('B6-3: varje led ligger inom samma gränser som de befintliga formerna', () => {
  const gr = (lista) => lista.reduce((g, x) => [Math.min(g[0], x), Math.max(g[1], x)], [Infinity, -Infinity]);
  const fingerGrans = [0, 1, 2, 3].map((j) => gr(befintliga().flatMap(([, h]) => h.f.map((f) => f[j]))));
  const tumGrans = [0, 1, 2, 3].map((j) => gr(befintliga().map(([, h]) => h.t[j])));
  for (const namn of NAMN) {
    const h = Tecken.HANDFORM[namn];
    h.f.forEach((f, i) => f.forEach((x, j) => {
      const [lo, hi] = fingerGrans[j];
      assert.ok(x >= lo && x <= hi, `${namn}: finger ${i} led ${j} = ${x} utanför [${lo}, ${hi}]`);
    }));
    h.t.forEach((x, j) => {
      const [lo, hi] = tumGrans[j];
      assert.ok(x >= lo && x <= hi, `${namn}: tumme led ${j} = ${x} utanför [${lo}, ${hi}]`);
    });
  }
});

test('B6-3: handGeom ger ändliga leder och fingertoppar högst 25 cm från handleden för båda händerna', () => {
  for (const namn of NAMN) {
    for (const sida of [1, -1]) {
      const g = geom(namn, sida);
      g.W.forEach((x) => assert.ok(Number.isFinite(x), `${namn}: ändlig handled`));
      for (const led of [...g.fingrar.flatMap((f) => f.pts), ...g.tumme.pts]) {
        led.forEach((x) => assert.ok(Number.isFinite(x), `${namn}: ändlig led`));
      }
      for (const p of [...g.fingrar.map((f) => f.pts[3]), g.tumme.pts[3]]) {
        assert.ok(avst(p, g.W) <= MAX_AVSTAND, `${namn} sida ${sida}: topp för långt bort`);
        assert.ok(avst(p, g.W) > 0.03, `${namn} sida ${sida}: topp orimligt nära handleden`);
      }
    }
  }
});

test('B6-3: fingerledvinklarna skiljer sig från närmaste befintliga form och från varandra', () => {
  for (const namn of NAMN) {
    const h = Tecken.HANDFORM[namn];
    const [narmast, minst] = Object.entries(Tecken.HANDFORM)
      .filter(([annan]) => annan !== namn)
      .map(([annan, a]) => [annan, skillnad(h, a)])
      .sort((x, y) => x[1] - y[1])[0];
    assert.ok(minst >= MIN_SKILLNAD, `${namn} ligger för nära ${narmast} (största skillnad ${minst} grader)`);
  }
});

test('B6-3: formerna ser ut som handalfabetets E, K och M', () => {
  const { E, K, M, tre, N } = Tecken.HANDFORM;
  // E: alla fyra fingrar krökta i mellan- och ytterleden men nästan raka i knogen, tummen inböjd.
  for (const f of E.f) assert.ok(f[0] < 30 && f[1] > 70 && f[2] > 40, `E: krökt finger ${JSON.stringify(f)}`);
  assert.ok(E.t[1] > 60, 'E: tummen inböjd över handflatan');
  // K: pekfingret rakt, långfingret uppe, ring- och lillfinger knutna, tummen rak.
  assert.ok(K.f[0][0] < 10 && K.f[0][1] < 10, 'K: pekfingret rakt');
  assert.ok(K.f[1][0] < 30 && K.f[1][1] < 10, 'K: långfingret uppe');
  assert.ok(K.f[2][0] > 70 && K.f[3][0] > 70, 'K: ring- och lillfinger knutna');
  assert.ok(K.t[2] < 10 && K.t[3] < 10, 'K: tummen rak');
  // M: tre raka fingrar som N plus ringfingret, och samlade till skillnad från tre (W-handen).
  for (const i of [0, 1, 2]) assert.ok(M.f[i][0] < 10 && M.f[i][1] < 10, `M: finger ${i} rakt`);
  assert.ok(M.f[3][0] > 70, 'M: lillfingret knutet');
  assert.ok(Math.abs(M.f[0][3] - M.f[2][3]) < Math.abs(tre.f[0][3] - tre.f[2][3]) - 10, 'M: samlade, inte isär som tre');
  assert.ok(M.f[2][0] < N.f[2][0] - 70, 'M: ringfingret uppe till skillnad från N');
  // Pek- och ringfingertopparna ligger närmare varandra i M än i tre.
  const topp = (namn, i) => geom(namn).fingrar[i].pts[3];
  assert.ok(avst(topp('M', 0), topp('M', 2)) < avst(topp('tre', 0), topp('tre', 2)));
});

test('B6-3: varje form är kopplad till sin lexikonsymbol i symboler.json med samma fält som tre/D/bojdTupp', () => {
  const s = symboler();
  const mall = s.rader.find((r) => r.kod === 'U+10C930');
  for (const [namn, kod] of Object.entries(NYA)) {
    const r = s.rader.filter((x) => x.kod === kod);
    assert.strictEqual(r.length, 1, `${kod}: en rad`);
    // K-0135: en granskad rad (regel-ok) flyttar fraga till fraga-fore; fälten jämförs utan den skillnaden.
    const falt = (x) => Object.keys(x).map((k) => (k === 'fraga-fore' ? 'fraga' : k)).sort();
    assert.deepStrictEqual(falt(r[0]), falt(mall), `${kod}: samma fält som W-handen`);
    assert.strictEqual(r[0].grupp, 'handform');
    assert.deepStrictEqual(r[0].token, { form: namn });
    assert.strictEqual(r[0]['regel-ok'], '', `${kod}: inte granskad än`);
    assert.match(r[0].fraga, /Öppen fråga/);
    assert.match(r[0].namn, new RegExp(`^${namn}-handen$`));
  }
});

// Minimal transkription: taxi (00001) med D-handen utbytt mot den nya symbolen.
// Lexikonets transkription: läge (U+10C900), handform, attityd, kontakt och upprepning.
const transkription = (kod) => String.fromCodePoint(0x10C900, parseInt(kod.slice(2), 16), 0x10C953, 0x10C937, 0x10C91F, 0x10C97C, 0x10C97B);

test('B6-3: lex2recept ger den nya formen för en minimal transkription med symbolen', async () => {
  const { lex2recept } = await import(pathToFileURL(path.join(ROT, 'verktyg', 'lex2recept.mjs')).href);
  const s = symboler();
  // Kontroll: originalet (D-handen) ger D.
  assert.strictEqual(lex2recept(['00001', transkription('U+10C9AB'), 'taxi'], s).form, 'D');
  for (const [namn, kod] of Object.entries(NYA)) {
    const r = lex2recept(['99001', transkription(kod), 'prov-' + namn], s);
    assert.strictEqual(r.lucka, undefined, `${kod}: ingen lucka (${JSON.stringify(r)})`);
    assert.strictEqual(r.form, namn, kod);
    assert.deepStrictEqual(valideraRecept(r.ord, r), [], `${kod}: receptet godtas av valideraRecept`);
    const res = globalThis.TeckenKontroll.kontrolleraTecken(r);
    assert.deepStrictEqual(res.fel.map((f) => f.text || f.typ), [], `${kod}: inga fel i kontroll.js`);
  }
});

test('B6-3: formbyte från en befintlig form till en ny godtas', () => {
  for (const namn of NAMN) {
    const r = { ord: 'prov-byte-' + namn, form: 'flat', rikt: 'upp', vrid: 'fram',
      start: { lage: 'neutralhög' },
      steg: [{ typ: 'håll', tid: 0.1 }, { typ: 'form', till: namn, tid: 0.2 }, { typ: 'håll', tid: 0.1 }] };
    assert.deepStrictEqual(valideraRecept(r.ord, r), [], namn);
  }
});
