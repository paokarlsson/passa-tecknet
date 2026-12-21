// B12 (sprint 68, AI-delen): logiken för sorten Hur många? Sifferformerna är ogranskade utkast.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { fragaHurManga, felsvar } = require('../app/hurmanga.js');

// Seedad rng (mulberry32) så att testerna går att upprepa.
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function kollaFraga(f, min, max) {
  assert.ok(!f.parkerad, 'frågan ska inte vara parkerad');
  assert.equal(f.alternativ.length, 4);
  assert.equal(new Set(f.alternativ).size, 4, `alternativen ska vara unika: ${f.alternativ}`);
  assert.equal(f.alternativ[f.ratt], f.tal);
  for (const n of f.alternativ) {
    assert.ok(Number.isInteger(n) && n >= min && n <= max, `${n} ligger utanför ${min}–${max}`);
  }
}

test('samma seed ger samma fråga', () => {
  for (const seed of [1, 42, 2024]) {
    const a = fragaHurManga(mulberry32(seed), { min: 0, max: 99 });
    const b = fragaHurManga(mulberry32(seed), { min: 0, max: 99 });
    assert.deepEqual(a, b);
  }
});

test('200 frågor: 4 unika alternativ, rätt svar på index ratt, allt inom intervallet', () => {
  const rng = mulberry32(7);
  for (let i = 0; i < 200; i++) kollaFraga(fragaHurManga(rng), 0, 20);
  for (let i = 0; i < 200; i++) kollaFraga(fragaHurManga(rng, { min: 10, max: 99 }), 10, 99);
});

test('standardintervallet är 0–20 och delarna kommer från tal.js', () => {
  const rng = mulberry32(3);
  for (let i = 0; i < 50; i++) {
    const f = fragaHurManga(rng);
    assert.ok(f.tal >= 0 && f.tal <= 20);
    assert.deepEqual(f.delar, [String(f.tal)]);
  }
});

test('intervallet 0–3 fungerar', () => {
  const rng = mulberry32(11);
  for (let i = 0; i < 100; i++) {
    const f = fragaHurManga(rng, { min: 0, max: 3 });
    kollaFraga(f, 0, 3);
    assert.deepEqual([...f.alternativ].sort(), [0, 1, 2, 3]);
  }
});

test('felsvaren är unika, nära talet, inom intervallet och inte talet', () => {
  const rng = mulberry32(5);
  for (let tal = 0; tal <= 99; tal++) {
    const fel = felsvar(tal, rng, { min: 0, max: 99 });
    assert.equal(fel.length, 3);
    assert.equal(new Set(fel).size, 3);
    for (const n of fel) {
      assert.notEqual(n, tal);
      assert.ok(n >= 0 && n <= 99);
      assert.ok(Math.abs(n - tal) <= 10 || n === (tal % 10) * 10 + Math.floor(tal / 10),
        `${n} ligger inte nära ${tal}`);
    }
  }
});

test('24 kan ge 42 som felsvar', () => {
  let sett = false;
  for (let seed = 1; seed <= 50 && !sett; seed++) {
    if (felsvar(24, mulberry32(seed), { min: 0, max: 99 }).includes(42)) sett = true;
  }
  assert.ok(sett, '42 dök aldrig upp som felsvar till 24');
});

test('utan recept ger 2024 delarna 2, tusen, 20, 4', () => {
  const f = fragaHurManga(() => 0, { min: 2024, max: 2030 });
  assert.equal(f.tal, 2024);
  assert.deepEqual(f.delar, ['2', 'tusen', '20', '4']);
  kollaFraga(f, 2024, 2030);
});

test('med recept som saknar tusen parkeras frågan', () => {
  const recept = new Set(['2', '20', '4']);
  const f = fragaHurManga(() => 0, { min: 2024, max: 2030, recept });
  assert.deepEqual(f, { parkerad: true, tal: 2024, saknas: ['tusen'] });
  // Recept som objekt fungerar också, och med alla delar blir frågan inte parkerad.
  const full = fragaHurManga(() => 0, { min: 2024, max: 2030, recept: { 2: {}, tusen: {}, 20: {}, 4: {} } });
  assert.equal(full.parkerad, undefined);
  assert.deepEqual(full.delar, ['2', 'tusen', '20', '4']);
});

test('för litet eller felaktigt intervall ger RangeError', () => {
  assert.throws(() => fragaHurManga(mulberry32(1), { min: 0, max: 2 }), RangeError);
  assert.throws(() => fragaHurManga(mulberry32(1), { min: -1, max: 5 }), RangeError);
  assert.throws(() => felsvar(30, mulberry32(1), { min: 0, max: 20 }), RangeError);
});

// Testaren (sprint 68): i webbläsaren finns ingen require, så modulen ska hämta Tal från window.
// Dit kommer Tal med bryggan motor/global.js, som sidan kör före de klassiska skripten.
test('i webbläsaren använder modulen window.Tal (från motor/global.js) och sätter window.HurManga', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const vm = require('node:vm');
  const window = {};
  require('../motor/global.js').installera(window);
  assert.equal(window.Tal, require('../motor/tal.js'));
  const ctx = vm.createContext({ window });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'app/hurmanga.js'), 'utf8'), ctx, { filename: 'app/hurmanga.js' });
  assert.equal(typeof window.HurManga.fragaHurManga, 'function');
  const f = window.HurManga.fragaHurManga(mulberry32(7), { min: 0, max: 20 });
  kollaFraga(f, 0, 20);
});
