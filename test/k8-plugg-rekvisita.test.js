// K8 (sprint 83, sjätte delen): Pluggkort visar situationens rekvisita, t.ex. kaffekoppen i köket
// och paraplyet ute. Kortens kategorier ska ge var sin rekvisita.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const rot = path.join(__dirname, '..');

/** Kör utseende.js och personer.js i en egen vm-kontext, som i webbläsaren. */
function personer() {
  const ctx = vm.createContext({ console, Math });
  ctx.globalThis = ctx;
  for (const f of ['utseende.js', 'personer.js']) {
    vm.runInContext(fs.readFileSync(path.join(rot, 'motor', f), 'utf8'), ctx, { filename: f });
  }
  return ctx.TeckenPersoner;
}

test('K8: kortkategorierna ger olika rekvisita, kategori utan situation ger tom sträng', () => {
  const P = personer();
  assert.strictEqual(typeof P.rekvisitaSvg, 'function');
  const namn = P.PERSONER[0].namn;
  const svg = (kat) => {
    const t = P.personISituation(namn, kat);
    assert.ok(t, 'personen finns');
    return P.rekvisitaSvg(t.rekvisita && t.rekvisita.namn);
  };
  const bilder = ['mat-fika', 'hemma', 'djur', 'resa'].map(svg);
  for (const b of bilder) {
    assert.ok(b.length > 0, 'icke-tom SVG');
    assert.match(b, /^<svg[^>]*aria-hidden="true"/);
    assert.ok(!/<script|on\w+=|href=/i.test(b), 'bara enkla former, inget körbart');
  }
  assert.strictEqual(new Set(bilder).size, 4, 'fyra olika rekvisita');
  assert.strictEqual(svg('finns-inte-kategori'), '', 'kategori utan situation ger tom sträng');
  assert.strictEqual(P.rekvisitaSvg('ingen'), '');
  assert.strictEqual(P.rekvisitaSvg(undefined), '');
});

test('K8: de riktiga kategori-id:na i omfang.json (som plugg.html skickar) ger rekvisita', () => {
  const P = personer();
  const omfang = JSON.parse(fs.readFileSync(path.join(rot, 'data', 'omfang.json'), 'utf8'));
  const ids = omfang.kategorier.map((k) => k.id);
  const namn = P.PERSONER[0].namn;
  const bilder = ['mat-fika', 'hemma-skola-jobb', 'djur', 'resa-vader'].map((kat) => {
    assert.ok(ids.includes(kat), `${kat} finns i omfang.json`);
    const t = P.personISituation(namn, kat);
    return P.rekvisitaSvg(t.rekvisita && t.rekvisita.namn);
  });
  for (const b of bilder) assert.ok(b.startsWith('<svg'), 'icke-tom SVG för riktig kategori');
  assert.strictEqual(new Set(bilder).size, 4, 'fyra olika rekvisita');
});
