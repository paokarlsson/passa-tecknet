// D1: meningsformat med spår för ansikte, huvud och blick (motor/mening.js).
const { test } = require('node:test');
const assert = require('node:assert/strict');
require('../motor/engine.js');
const Mening = require('../motor/mening.js');
const recept = require('../data/tecken.json');
const data = require('../data/meningar.json');
const { Tecken } = globalThis;

const NEUTRAL = { nick: 0, vrid: 0, luta: 0, fram: 0 };
const giltig = () => ({
  id: 'x', svenska: 'Jag dricker inte kaffe.', tecken: ['jag', 'kaffe', 'dricka', 'inte'],
  huvud: [{ lage: 'skaka', fran: 1, till: 3 }],
});

test('D1: modulen exporteras både i Node och på globalThis', () => {
  assert.equal(typeof Mening.valideraMening, 'function');
  assert.equal(typeof Mening.tidslinje, 'function');
  assert.equal(globalThis.Mening, Mening);
});

test('D1: giltig mening ger inga fel', () => {
  assert.deepEqual(Mening.valideraMening(giltig()), []);
});

test('D1: okänt tecken-id avvisas begripligt', () => {
  const m = giltig(); m.tecken[2] = 'finnsinte';
  const fel = Mening.valideraMening(m);
  assert.equal(fel.length, 1);
  assert.match(fel[0], /tecken\[2\].*okänt tecken-id "finnsinte"/);
  assert.throws(() => Mening.tidslinje(m), /Ogiltig mening[\s\S]*finnsinte/);
});

test('D1: spann utanför meningen avvisas', () => {
  for (const [fran, till] of [[0, 4], [-1, 1], [3, 2], [1.5, 2]]) {
    const m = giltig(); m.huvud = [{ lage: 'skaka', fran, till }];
    const fel = Mening.valideraMening(m);
    assert.equal(fel.length, 1, `${fran}–${till}`);
    assert.match(fel[0], /huvud\[0\]/);
    assert.match(fel[0], /utanför meningen|heltal/);
  }
  const m = giltig(); m.huvud = [{ lage: 'skaka', fran: 0, till: 2 }, { lage: 'fram', fran: 2, till: 3 }];
  assert.match(Mening.valideraMening(m)[0], /överlappar/);
});

test('D1: okända lägen avvisas för alla tre spåren', () => {
  const m = giltig();
  m.ansikte = [{ lage: 'glad', fran: 0, till: 0 }];
  m.huvud = [{ lage: 'snurra', fran: 0, till: 0 }];
  m.blick = [{ lage: 'bakåt', fran: 0, till: 0 }];
  const fel = Mening.valideraMening(m);
  assert.equal(fel.length, 3);
  assert.match(fel[0], /ansikte\[0\]\.lage: okänt läge "glad", tillåtna är .*lyft/);
  assert.match(fel[1], /huvud\[0\]\.lage: okänt läge "snurra", tillåtna är .*skaka/);
  assert.match(fel[2], /blick\[0\]\.lage: okänt läge "bakåt", tillåtna är .*betraktare/);
});

test('D1: saknade fält och okända fält ger fel', () => {
  assert.ok(Mening.valideraMening({ id: 'y', tecken: [] }).some((f) => /svenska/.test(f)));
  assert.ok(Mening.valideraMening({ id: 'y', svenska: 'a', tecken: [] }).some((f) => /tecken: måste/.test(f)));
  assert.ok(Mening.valideraMening(Object.assign(giltig(), { mun: [] })).some((f) => /mun: okänt fält/.test(f)));
});

test('A9: niva godtas som heltal 1–10 och avvisas annars', () => {
  assert.deepEqual(Mening.valideraMening(Object.assign(giltig(), { niva: 6 })), []);
  for (const niva of [0, 11, 2.5, '3', null]) {
    const fel = Mening.valideraMening(Object.assign(giltig(), { niva }));
    assert.equal(fel.length, 1, String(niva));
    assert.match(fel[0], /niva: måste vara ett heltal 1–10/);
  }
});

test('D1: tidslinjen kedjar tecknen och huvudspåret täcker spannet', () => {
  const m = Object.assign(giltig(), { paus: [], slut: 0 });   // D6: utan rytm är det ren kedja
  const tl = Mening.tidslinje(m);
  const k = Tecken.kedja(m.tecken.map((id) => recept[id]));
  // Samma tecken glider ihop som i kedja: samma delar och total, mindre än summan av kompilera.
  assert.equal(tl.delar.length, 4);
  assert.ok(Math.abs(tl.total - k.total) < 1e-9);
  const summa = m.tecken.reduce((s, id) => s + Tecken.kompilera(recept[id]).total, 0);
  assert.ok(tl.total < summa, `${tl.total} mot ${summa}`);
  assert.ok(tl.overgang >= 0.15 && tl.overgang <= 0.25);
  // Huvudspåret: skakning från tecken 1:s slagstart till tecken 3:s slagslut.
  const a = tl.delar[1].slagStart, b = tl.delar[3].slagSlut;
  assert.deepEqual(tl.spann.huvud[0], { lage: 'skaka', fran: 1, till: 3, a, b });
  const s = tl.huvud.svang.find((x) => x.rorelse === 'skaka');
  assert.ok(s && Math.abs(s.a - a) < 1e-9 && Math.abs(s.b - b) < 1e-9);
  const vaxlar = (fran, till) => {
    let plus = false, minus = false;
    for (let t = fran; t <= till; t += 0.005) {
      const v = Tecken.huvudVid(tl.huvud, t).vrid;
      assert.ok(Number.isFinite(v));
      if (v > 0.05) plus = true;
      if (v < -0.05) minus = true;
    }
    return plus && minus;
  };
  for (let i = 1; i <= 3; i++) assert.ok(vaxlar(tl.delar[i].slagStart, tl.delar[i].slagSlut), 'tecken ' + i);
  // Utanför spannet skakar huvudet inte.
  for (let t = 0; t < a; t += 0.01) assert.ok(Math.abs(Tecken.huvudVid(tl.huvud, t).vrid) < 1e-9, `t=${t}`);
  assert.deepEqual(Tecken.huvudVid(tl.huvud, tl.total), NEUTRAL);
});

test('D1: statiska spår för ansikte, huvud och blick gäller inom spannet', () => {
  const m = { id: 'z', svenska: 'Vad heter du?', tecken: ['namn', 'du', 'vad'],
    ansikte: [{ lage: 'sank+ihop', fran: 0, till: 2 }],
    huvud: [{ lage: 'luta-hoger', fran: 1, till: 1 }],
    blick: [{ lage: 'upp', fran: 2, till: 2 }] };
  const tl = Mening.tidslinje(m);
  const mitt = (i) => (tl.delar[i].slagStart + tl.delar[i].slagSlut) / 2;
  for (let i = 0; i < 3; i++) {
    const br = Tecken.brynVid(tl.bryn, mitt(i));
    assert.ok(Math.abs(br.lyft - Tecken.BRYNLAGE['sank+ihop'].l) < 1e-9 && Math.abs(br.ihop - 1) < 1e-9, 'bryn ' + i);
  }
  assert.ok(Math.abs(Tecken.huvudVid(tl.huvud, mitt(1)).luta - Tecken.HUVUDLAGE['luta-hoger'].luta) < 1e-9);
  assert.ok(Math.abs(Tecken.huvudVid(tl.huvud, tl.total).luta) < 1e-9);
  assert.ok(Math.abs(Tecken.blickVid(tl.blick, mitt(2)).y - Tecken.BLICKLAGE.upp.y) < 1e-9);
  for (const f of ['bryn', 'huvud', 'blick']) {
    for (let i = 1; i < tl[f].length; i++) assert.ok(tl[f][i].t >= tl[f][i - 1].t, `${f}[${i}]`);
  }
});

test('D1/D7: rollbyte är ett känt fält; utan det blir rollbyte tomt och inget kroppsspår läggs till', () => {
  const m = { id: 'x', svenska: 'Jag är trött.', tecken: ['jag', 'trött'] };
  assert.deepEqual(Mening.valideraMening(Object.assign({}, m, { rollbyte: [] })), []);
  const tl = Mening.tidslinje(m);
  assert.deepEqual(tl.rollbyte, []);
  assert.equal(tl.kropp, undefined);
});

test('D1: data/meningar.json har minst 3 meningar som klarar valideringen', () => {
  assert.ok(data.meningar.length >= 3);
  assert.deepEqual(Mening.valideraAlla(data), []);
  for (const m of data.meningar) {
    for (const t of m.tecken) {
      if (t && typeof t === 'object' && 'bokstavera' in t) continue;   // K8: bokstaverat namn, inget tecken
      const id = t && typeof t === 'object' ? t.id : t;   // D2: { id, stall, plats } eller { id, referent }
      assert.ok(Object.prototype.hasOwnProperty.call(recept, id), id);
    }
    const tl = Mening.tidslinje(m);
    assert.equal(tl.delar.length, m.tecken.length);
    assert.ok(Number.isFinite(tl.total) && tl.total > 0);
  }
});
