// Q1: prognospanelens tolkning av planeringsfilerna.
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const P = require('../planering/panel.js');

const PL = path.join(__dirname, '..', 'planering');
const las = (f) => fs.readFileSync(path.join(PL, f), 'utf8');
const rader = (f) => las(f).trim().split('\n');

test('tolkaCsv läser de riktiga filerna med rätt antal rader och fält', () => {
  for (const f of ['sprintar.csv', 'prognos.csv', 'prognoslogg.csv']) {
    const r = rader(f), rubrik = r[0].split(';');
    const tolkat = P.tolkaCsv(las(f));
    assert.strictEqual(tolkat.length, r.length - 1, f);
    for (const o of tolkat) assert.deepStrictEqual(Object.keys(o), rubrik, f);
  }
});

test('tolkaCsv kastar fel vid fel antal fält och klarar CRLF', () => {
  assert.throws(() => P.tolkaCsv('a;b\n1;2;3\n'), /Rad 2 har 3 fält, väntade 2/);
  assert.deepStrictEqual(P.tolkaCsv('a;b\r\n1;\r\n'), [{ a: '1', b: '' }]);
  assert.deepStrictEqual(P.tolkaCsv(''), []);
});

test('tal gör tom sträng till null', () => {
  assert.strictEqual(P.tal(''), null);
  assert.strictEqual(P.tal('1.5'), 1.5);
  assert.strictEqual(P.tal('0'), 0);
});

test('formatTokens på svenska', () => {
  assert.strictEqual(P.formatTokens(3200000), '3,2 M');
  assert.strictEqual(P.formatTokens(640000), '640 k');
  assert.strictEqual(P.formatTokens(512), '512');
  assert.strictEqual(P.formatTokens(null), '–');
});

function data() {
  return {
    sprintar: P.tolkaCsv(las('sprintar.csv')),
    prognos: P.tolkaCsv(las('prognos.csv')),
    logg: P.tolkaCsv(las('prognoslogg.csv')),
    kalibrering: JSON.parse(las('kalibrering.json')),
  };
}

test('sammanstall ger kvar = est_total * kvar_andel och summor', () => {
  const d = data(), s = P.sammanstall(d);
  assert.strictEqual(s.uppgifter.length, d.prognos.length);
  for (const [i, u] of s.uppgifter.entries()) {
    assert.strictEqual(u.kvar, Number(d.prognos[i].est_total) * Number(d.prognos[i].kvar_andel), u.id);
  }
  const kvar = s.uppgifter.reduce((a, u) => a + u.kvar, 0);
  assert.strictEqual(s.summor.kvarTotal, kvar);
  assert.strictEqual(s.summor.klara + s.summor.attGora, s.uppgifter.length);
  assert.strictEqual(s.sprintrader.length, d.sprintar.length);
  assert.strictEqual(typeof s.sprintrader[0].kvot_total, 'number');
  assert.strictEqual(s.senaste, s.sprintrader[s.sprintrader.length - 1]);
  const antalLogg = Object.values(s.loggPerId).reduce((a, l) => a + l.length, 0);
  assert.strictEqual(antalLogg, d.logg.length);
});

test('sammanstall på syntetiska data', () => {
  const s = P.sammanstall({
    sprintar: [{ sprint: '1', faktor_total: '1.1', kvar_sprintar: '' }],
    prognos: [{ id: 'X1', status: 'Klar', est_total: '1000', kvar_andel: '0' }, { id: 'X2', status: 'Att göra', est_total: '2000', kvar_andel: '0.5' }],
    logg: [{ nr: '1', sprint: '0', id: 'X1' }, { nr: '2', sprint: '1', id: 'X1' }, { nr: '3', sprint: '1', id: 'X2' }],
    kalibrering: { alfa: 0.5 },
  });
  assert.deepStrictEqual(s.uppgifter.map((u) => u.kvar), [0, 1000]);
  assert.deepStrictEqual(s.summor, { kvarTotal: 1000, klara: 1, attGora: 1 });
  assert.strictEqual(s.sprintrader[0].kvar_sprintar, null);
  assert.strictEqual(s.loggPerId.X1.length, 2);
  assert.strictEqual(P.filtreraLogg(s.logg, { sprint: '1' }).length, 2);
  assert.strictEqual(P.filtreraLogg(s.logg, { sprint: 1, id: 'X1' }).length, 1);
  assert.strictEqual(P.filtreraLogg(s.logg, {}).length, 3);
});

test('sortera numeriskt och på text', () => {
  const l = [{ a: 3, b: 'ö' }, { a: 1, b: 'a' }, { a: null, b: 'å' }];
  assert.deepStrictEqual(P.sortera(l, 'a').map((x) => x.a), [1, 3, null]);
  assert.deepStrictEqual(P.sortera(l, 'a', false).map((x) => x.a), [3, 1, null]);
  assert.deepStrictEqual(P.sortera(l, 'b').map((x) => x.b), ['a', 'å', 'ö']);
});

test('index.html finns och refererar till panel.js och de fyra filerna', () => {
  const html = las('index.html');
  assert.match(html, /<html lang="sv">/);
  assert.match(html, /<script src="panel.js"><\/script>/);
  for (const f of ['sprintar.csv', 'prognos.csv', 'prognoslogg.csv', 'kalibrering.json']) assert.ok(html.includes(`'${f}'`), f);
  assert.ok(!/innerHTML/.test(html), 'ingen innerHTML');
});

// Testarens tillägg: kantfall i tolkningen.
test('tolkaCsv tål tom fil, bara rubrik och tomma sista fält', () => {
  assert.deepStrictEqual(P.tolkaCsv(''), []);
  assert.deepStrictEqual(P.tolkaCsv('a;b\n'), []);
  assert.deepStrictEqual(P.tolkaCsv('a;b;c\n1;;\n'), [{ a: '1', b: '', c: '' }]);
});

test('sammanstall tål extra kolumner och saknad kalibrering', () => {
  const s = P.tolkaCsv('sprint;minuter;faktisk_total;ny_kolumn\n1;3.7;100;x\n2;;;\n');
  const d = P.sammanstall({ sprintar: s, prognos: [], logg: [], kalibrering: undefined });
  assert.strictEqual(d.sprintrader[1].minuter, null);
  assert.strictEqual(d.sprintrader[0].ny_kolumn, 'x');
  assert.strictEqual(d.senaste.sprint, 2);
  assert.strictEqual(d.kalibrering, null);
  assert.deepStrictEqual(d.summor, { kvarTotal: 0, klara: 0, attGora: 0 });
});

test('sortera fallande lägger null sist och ändrar inte originalet', () => {
  const lista = [{ v: 2 }, { v: null }, { v: 10 }];
  assert.deepStrictEqual(P.sortera(lista, 'v', false).map((x) => x.v), [10, 2, null]);
  assert.deepStrictEqual(lista.map((x) => x.v), [2, null, 10]);
  assert.deepStrictEqual(P.sortera([{ t: 'ö' }, { t: 'a' }, { t: 'å' }], 't').map((x) => x.t), ['a', 'å', 'ö']);
});

test('filtreraLogg kombinerar sprint 0 och id', () => {
  const rader = [{ sprint: 0, id: 'A1' }, { sprint: 1, id: 'A1' }, { sprint: 0, id: 'B1' }];
  assert.strictEqual(P.filtreraLogg(rader, { sprint: '0' }).length, 2);
  assert.strictEqual(P.filtreraLogg(rader, { sprint: 0, id: 'A1' }).length, 1);
  assert.strictEqual(P.filtreraLogg(rader, { sprint: '', id: '' }).length, 3);
});
