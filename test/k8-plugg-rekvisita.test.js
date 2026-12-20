// K8 (sprint 83, sjätte delen): Pluggkort visar situationens rekvisita, t.ex. kaffekoppen i köket
// och paraplyet ute, som en liten bild i dukens nedre vänstra hörn, precis som i spelet.
// Rekvisitan är ren dekor (aria-hidden), tar inga klick och animeras inte.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const rot = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(rot, 'app', 'plugg.html'), 'utf8');

/** Kör utseende.js och personer.js i en egen vm-kontext, som i webbläsaren. */
function personer() {
  const ctx = vm.createContext({ console, Math });
  ctx.globalThis = ctx;
  for (const f of ['utseende.js', 'personer.js']) {
    vm.runInContext(fs.readFileSync(path.join(rot, 'motor', f), 'utf8'), ctx, { filename: f });
  }
  return ctx.TeckenPersoner;
}

/** Innehållet i bytTecknare() (fram till nästa funktion på samma nivå). */
function bytTecknareKropp() {
  const i = html.indexOf('function bytTecknare()');
  assert.ok(i >= 0, 'bytTecknare() finns');
  const j = html.indexOf('\n    function ', i + 1);
  const k = html.indexOf('\n    const tidslinjer', i + 1);
  return html.slice(i, Math.min(...[j, k].filter((x) => x > 0)));
}

test('K8: plugg.html har en dold, dekorativ #rekvisita i tecknardukens behållare', () => {
  const m = html.match(/<span[^>]*id="rekvisita"[^>]*>\s*<\/span>/);
  assert.ok(m, '#rekvisita finns som tom span');
  assert.match(m[0], /class="rekvisita"/);
  assert.match(m[0], /aria-hidden="true"/);
  assert.match(m[0], /\shidden[\s>]/, 'dold från början');
  const ram = html.match(/<div id="tecknarram">([\s\S]*?)<\/div>/);
  assert.ok(ram, '#tecknarram finns');
  assert.ok(ram[1].includes('id="personnamn"'), '#personnamn ligger i behållaren');
  assert.ok(ram[1].includes('id="rekvisita"'), '#rekvisita ligger i samma behållare som #personnamn');
  assert.strictEqual((html.match(/id="rekvisita"/g) || []).length, 1, 'bara ett #rekvisita');
});

test('K8: rekvisitan ligger i dukens nedre vänstra hörn, ca 44 px, utan klick och animation', () => {
  const regel = html.match(/\.rekvisita\{([^}]*)\}/);
  assert.ok(regel, 'CSS-regel för .rekvisita');
  const r = regel[1];
  assert.match(r, /position:absolute/);
  assert.match(r, /left:/);
  assert.match(r, /bottom:/);
  assert.match(r, /width:44px/);
  assert.match(r, /height:44px/);
  assert.match(r, /pointer-events:none/);
  assert.match(r, /animation:none/);
  assert.match(html, /\.rekvisita\[hidden\]\{display:none\}/, 'hidden döljer rekvisitan');
  assert.match(html, /\.rekvisita svg\{[^}]*width:100%[^}]*\}/, 'SVG:n fyller rutan');
  assert.match(html, /#tecknarram\{position:relative\}/, 'behållaren är positionerad');
});

test('K8: bytTecknare() fyller rekvisitan från rekvisitaSvg och döljer den vid tom sträng eller utan figur', () => {
  const kropp = bytTecknareKropp();
  assert.match(kropp, /\$\('rekvisita'\)/, 'hämtar #rekvisita');
  assert.match(kropp, /rekvisitaSvg\(\s*forraTecknare\.rekvisita\s*&&\s*forraTecknare\.rekvisita\.namn\s*\)/,
    'anropar rekvisitaSvg med situationens rekvisita.namn');
  assert.match(kropp, /\.innerHTML\s*=\s*svg/, 'fyller med SVG:n');
  assert.match(kropp, /\.hidden\s*=\s*!svg\s*\|\|\s*!scen/, 'döljs vid tom sträng och utan WebGL');
  // Personnamnet sätts före rekvisitan (rekvisitan hör till samma gren).
  assert.ok(kropp.indexOf("$('personnamn')") < kropp.indexOf("$('rekvisita')"));
});

test('K8: rekvisitan döljs på samma villkor som #personnamn när inget kort visas', () => {
  const i = html.indexOf('function spela(');
  assert.ok(i >= 0, 'spela() finns');
  const kropp = html.slice(i, html.indexOf('\n    }', i));
  assert.match(kropp, /\$\('personnamn'\)\.hidden = !\(scen && id\)/);
  assert.match(kropp, /\$\('rekvisita'\)/);
  assert.match(kropp, /\.hidden = !\(scen && id\)/);
});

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
