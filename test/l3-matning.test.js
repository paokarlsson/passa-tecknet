// L3: mätsidan. Modulen app/matning.js räknar bildfrekvens och bedömer mot målen; app/matning.html
// laddar modulen och motorn och har en kopieraknapp. Själva mätningen på mobil är manuell.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const APP = path.join(__dirname, '..', 'app');
const M = require(path.join(APP, 'matning.js'));

test('L3: bilder per sekund, median och percentil för kända listor', () => {
  const t = [10, 20, 30, 40];
  assert.strictEqual(M.bilderPerSekund(t), 40);
  assert.strictEqual(M.bilderPerSekund([16.5, 16.5]), 1000 / 16.5);
  assert.strictEqual(M.median(t), 25);
  assert.strictEqual(M.median([5, 1, 3]), 3);
  const hundra = Array.from({ length: 100 }, (_, i) => i + 1);
  assert.strictEqual(M.p95(hundra), 95);
  assert.strictEqual(M.percentil(hundra, 50), 50);
  assert.strictEqual(M.percentil(hundra, 100), 100);
  assert.strictEqual(M.p95([7]), 7);
  assert.strictEqual(M.p95(t), 40);
  // osorterad indata ändras inte
  const o = [30, 10, 20];
  M.median(o);
  assert.deepStrictEqual(o, [30, 10, 20]);
});

test('L3: andelen bilder över 33 ms', () => {
  assert.strictEqual(M.andelOver([16, 33, 34, 50]), 0.5); // exakt 33 är inte över
  assert.strictEqual(M.andelOver([16, 16]), 0);
  assert.strictEqual(M.andelOver([40, 50], 33), 1);
  assert.strictEqual(M.andelOver([10, 20, 30], 15), 2 / 3);
});

test('L3: tom lista och skräp ger null, inte NaN', () => {
  for (const f of [M.bilderPerSekund, M.median, M.p95, M.andelOver]) {
    assert.strictEqual(f([]), null);
    assert.strictEqual(f(undefined), null);
    assert.strictEqual(f(['x', NaN, -1]), null);
  }
  assert.strictEqual(M.bilderPerSekund([0, 0]), null);
  assert.strictEqual(M.median([NaN, 4, 'a', 6]), 5);
  const s = M.sammanfatta([]);
  assert.strictEqual(s.antal, 0);
  assert.strictEqual(s.fps, null);
});

test('L3: sammanfatta samlar måtten', () => {
  const s = M.sammanfatta([20, 10, 40, 30]);
  assert.deepStrictEqual(s, { antal: 4, fps: 40, median: 25, p95: 40, andelOver33: 0.25, max: 40 });
});

test('L3: bedömning mot 30 bilder per sekund och 100 ms', () => {
  const bra = Array(60).fill(1000 / 60);
  const ok = M.bedom(bra, [20, 30, 40]);
  assert.strictEqual(ok.godkand, true);
  assert.strictEqual(ok.fps.mal, 30);
  assert.strictEqual(ok.byte.mal, 100);

  // exakt 30 bilder per sekund räcker, 29 gör det inte
  assert.strictEqual(M.bilderPerSekund([25, 25, 50]), 30);
  assert.strictEqual(M.bedom([25, 25, 50], [50]).fps.ok, true);
  assert.strictEqual(M.bedom([25, 25, 51], [50]).fps.ok, false);

  // byte: under 100 ms, exakt 100 räcker inte
  assert.strictEqual(M.bedom(bra, [99]).byte.ok, true);
  assert.strictEqual(M.bedom(bra, [100]).byte.ok, false);
  const segt = M.bedom(bra, [150, 160, 170]);
  assert.strictEqual(segt.godkand, false);
  assert.strictEqual(segt.fps.ok, true);

  // saknade mätningar är inte godkända
  assert.strictEqual(M.bedom([], [10]).godkand, false);
  assert.strictEqual(M.bedom(bra, []).godkand, false);
});

test('L3: JSON innehåller userAgent, mått och bedömning', () => {
  const res = { bildtider: [16, 17, 50], byten: [10, 20, 30] };
  const j = JSON.parse(M.tillJson(res, 'Testmobil/1.0'));
  assert.strictEqual(j.userAgent, 'Testmobil/1.0');
  assert.strictEqual(j.bilder.antal, 3);
  assert.deepStrictEqual(j.byten.tider, [10, 20, 30]);
  assert.strictEqual(j.byten.median, 20);
  assert.strictEqual(typeof j.bedomning.godkand, 'boolean');
  assert.strictEqual(JSON.parse(M.tillJson({}, undefined)).userAgent, '');
});

test('L3: matning.html laddar modulen och motorn, visar resultat och kopierar JSON', () => {
  const html = fs.readFileSync(path.join(APP, 'matning.html'), 'utf8');
  assert.match(html, /<script src="\.\/matning\.js"><\/script>/);
  assert.match(html, /<script src="\.\.\/motor\/engine\.js"><\/script>/);
  assert.match(html, /from '\.\.\/motor\/render3d\.js'/);
  assert.match(html, /id="kopiera"/);
  assert.match(html, /id="resultat"/);
  assert.match(html, /navigator\.userAgent/);
  assert.match(html, /navigator\.clipboard\.writeText/);
  // alla lokala skript finns
  for (const m of html.matchAll(/<script src="([^"]+)"/g)) {
    assert.ok(fs.existsSync(path.join(APP, m[1])), m[1] + ' saknas');
  }
  assert.ok(fs.existsSync(path.join(APP, '..', 'motor', 'render3d.js')));
});
