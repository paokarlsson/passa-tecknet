// F2: logiken för granskningsläget i app/granska.js, på formatet i data/granskning.json.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROT = path.join(__dirname, '..');
const G = require('../app/granska.js');
const V = require('../motor/validera.js');
const recept = JSON.parse(fs.readFileSync(path.join(ROT, 'data', 'tecken.json'), 'utf8'));
const granskning = JSON.parse(fs.readFileSync(path.join(ROT, 'data', 'granskning.json'), 'utf8'));
const kopia = () => JSON.parse(JSON.stringify(granskning));
const giltig = (g) => assert.deepStrictEqual(V.valideraGranskning(g, recept), []);

test('modulen exporterar alla funktioner och följer UMD-mönstret', () => {
  for (const f of ['godkann', 'underkann', 'omgranskning', 'bedomMun', 'historik', 'slaIhop', 'exportera']) {
    assert.strictEqual(typeof G[f], 'function', f);
  }
  assert.strictEqual(globalThis.Granska, G);
});

test('godkänn sätter status, av och datum och loggar i historiken', () => {
  const g = kopia();
  const ny = G.godkann(g, 'hej', { av: 'Granskare A', datum: '2026-12-01' });
  assert.deepStrictEqual(g, granskning, 'originalet ändras inte');
  assert.strictEqual(ny.tecken.hej.status, 'godkant');
  assert.strictEqual(ny.tecken.hej.av, 'Granskare A');
  assert.strictEqual(ny.tecken.hej.datum, '2026-12-01');
  assert.deepStrictEqual(G.historik(ny, 'hej'), [{ vem: 'Granskare A', nar: '2026-12-01', beslut: 'godkant', kommentar: '' }]);
  assert.strictEqual(V.statusEtikett(ny, 'hej'), 'Godkänt');
  giltig(ny);
  const idag = G.godkann(g, 'tack', { av: 'B' });
  assert.match(idag.tecken.tack.datum, /^\d{4}-\d{2}-\d{2}$/);
});

test('underkänn kräver kommentar', () => {
  const g = kopia();
  assert.throws(() => G.underkann(g, 'hej', { av: 'Granskare A', datum: '2026-12-01' }), /kommentar/);
  assert.throws(() => G.underkann(g, 'hej', { av: 'Granskare A', datum: '2026-12-01', kommentar: '   ' }), /kommentar/);
  assert.throws(() => G.godkann(g, 'hej', { datum: '2026-12-01' }), /namn/);
  assert.throws(() => G.godkann(g, 'finnsinte', { av: 'A' }), /Inget tecken/);
  const ny = G.underkann(g, 'hej', { av: 'Granskare A', datum: '2026-12-01', kommentar: 'Handen ska vara högre' });
  assert.strictEqual(ny.tecken.hej.status, 'underkant');
  assert.strictEqual(ny.tecken.hej.kommentar, 'Handen ska vara högre');
  assert.strictEqual(V.statusEtikett(ny, 'hej'), 'Underkänt – behöver ändras');
  giltig(ny);
});

test('omgranskning: bara ett underkänt tecken, och bara samma granskare får granska igen', () => {
  let g = kopia();
  assert.throws(() => G.omgranskning(g, 'hej', { datum: '2026-12-02' }), /underkänt/);
  g = G.underkann(g, 'hej', { av: 'Granskare A', datum: '2026-12-01', kommentar: 'Fel handform' });
  g = G.omgranskning(g, 'hej', { av: 'Receptförfattare', datum: '2026-12-02' });
  assert.strictEqual(g.tecken.hej.status, 'granskat');
  assert.strictEqual(g.tecken.hej.omgranskas, 'Granskare A');
  giltig(g);
  assert.throws(() => G.godkann(g, 'hej', { av: 'Granskare B', datum: '2026-12-03' }), /omgranskas av Granskare A/);
  assert.throws(() => G.underkann(g, 'hej', { av: 'Granskare B', datum: '2026-12-03', kommentar: 'x' }), /omgranskas/);
  assert.throws(() => G.bedomMun(g, 'hej', { av: 'Granskare B', ok: true }), /omgranskas/);
  const klar = G.godkann(g, 'hej', { av: 'Granskare A', datum: '2026-12-03' });
  assert.strictEqual(klar.tecken.hej.status, 'godkant');
  assert.ok(!('omgranskas' in klar.tecken.hej));
  assert.deepStrictEqual(G.historik(klar, 'hej').map((h) => [h.vem, h.beslut]), [
    ['Granskare A', 'underkant'], ['Receptförfattare', 'omgranskning'], ['Granskare A', 'godkant'],
  ]);
  giltig(klar);
});

test('munnen bedöms för sig: ok eller kommentar', () => {
  const g = kopia();
  assert.throws(() => G.bedomMun(g, 'kaffe', { av: 'A', ok: false }), /kommentar/);
  assert.throws(() => G.bedomMun(g, 'kaffe', { av: 'A', ok: 'ja' }), /ok/);
  const ok = G.bedomMun(g, 'kaffe', { av: 'A', ok: true, datum: '2026-12-01' });
  assert.deepStrictEqual(ok.tecken.kaffe.mun, { ok: true, kommentar: '', av: 'A', datum: '2026-12-01' });
  assert.strictEqual(ok.tecken.kaffe.status, 'utkast', 'munnen ändrar inte status');
  const inte = G.bedomMun(ok, 'kaffe', { av: 'A', ok: false, kommentar: 'Munnen ska vara rundad', datum: '2026-12-02' });
  assert.strictEqual(inte.tecken.kaffe.mun.kommentar, 'Munnen ska vara rundad');
  assert.deepStrictEqual(G.historik(inte, 'kaffe').map((h) => h.beslut), ['mun-ok', 'mun-underkant']);
  giltig(inte);
  assert.deepStrictEqual(G.historik(g, 'kaffe'), []);
  assert.deepStrictEqual(G.historik(g, 'finnsinte'), []);
});

test('flera granskares svar slås ihop: senaste beslutet vinner och historiken förenas', () => {
  const a = G.godkann(kopia(), 'hej', { av: 'A', datum: '2026-12-01' });
  const b0 = G.underkann(kopia(), 'hej', { av: 'B', datum: '2026-12-02', kommentar: 'Rörelsen är för kort' });
  const b = G.bedomMun(b0, 'tack', { av: 'B', ok: true, datum: '2026-12-02' });
  const c = G.godkann(kopia(), 'bil', { av: 'C', datum: '2026-12-03' });
  const ihop = G.slaIhop([a, b, c, a]);
  assert.strictEqual(ihop.tecken.hej.status, 'underkant');
  assert.strictEqual(ihop.tecken.hej.av, 'B');
  assert.deepStrictEqual(G.historik(ihop, 'hej').map((h) => h.vem), ['A', 'B'], 'dubbletter tas bort');
  assert.strictEqual(ihop.tecken.tack.mun.ok, true);
  assert.strictEqual(ihop.tecken.bil.status, 'godkant');
  assert.strictEqual(ihop.tecken.kaffe.status, 'utkast');
  giltig(ihop);
  // Samma datum: underkänt vinner över godkänt.
  const x = G.godkann(kopia(), 'ja', { av: 'A', datum: '2026-12-05' });
  const y = G.underkann(kopia(), 'ja', { av: 'B', datum: '2026-12-05', kommentar: 'Nej' });
  assert.strictEqual(G.slaIhop([x, y]).tecken.ja.status, 'underkant');
  assert.strictEqual(G.slaIhop([y, x]).tecken.ja.status, 'underkant');
  assert.throws(() => G.slaIhop([]));
});

test('exportera ger JSON att dela, valfritt bara en granskares tecken', () => {
  const g = G.bedomMun(G.godkann(kopia(), 'hej', { av: 'A', datum: '2026-12-01' }), 'tack', { av: 'A', ok: true, datum: '2026-12-01' });
  const allt = JSON.parse(G.exportera(g));
  assert.deepStrictEqual(allt, g);
  giltig(allt);
  const bara = JSON.parse(G.exportera(g, 'A'));
  assert.strictEqual(bara.version, 1);
  assert.deepStrictEqual(Object.keys(bara.tecken).sort(), ['hej', 'tack']);
  assert.deepStrictEqual(JSON.parse(G.exportera(g, 'Ingen')).tecken, {});
});
