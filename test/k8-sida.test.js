// K8 (sprint 80, tredje delen): sidan Möt tecknarna (app/personer.html) presenterar de sex
// återkommande personerna. Namnen står inte i sidan utan kommer från motor/personer.js.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const rot = path.join(__dirname, '..');
const las = (f) => fs.readFileSync(path.join(rot, f), 'utf8');
const html = las('app/personer.html');

/** Kör utseende.js och personer.js i en egen vm-kontext, som i webbläsaren. */
function personer() {
  const ctx = vm.createContext({ console, Math });
  ctx.globalThis = ctx;
  for (const f of ['utseende.js', 'personer.js']) {
    vm.runInContext(las('motor/' + f), ctx, { filename: f });
  }
  return ctx.TeckenPersoner;
}

test('K8-sida: personer.js exporterar alla sex med namn, ålder, gillar och presentation', () => {
  const P = personer();
  assert.strictEqual(P.NAMN.length, 6);
  for (const namn of P.NAMN) {
    const p = P.person(namn);
    assert.strictEqual(p.namn, namn);
    assert.ok(Number.isInteger(p.alder) && p.alder > 0, namn + ': ålder');
    assert.ok(p.gillar && p.presentation, namn + ': gillar och presentation');
    assert.ok(P.personISituation(namn, 'standard').bakgrund.farg, namn + ': standardsituationens bakgrund');
  }
});

test('K8-sida: sidan har lang=sv, en h1 och laddar personer.js efter utseende.js', () => {
  assert.match(html, /<html lang="sv">/);
  const h1 = html.match(/<h1[^>]*>([^<]*)<\/h1>/g) || [];
  assert.strictEqual(h1.length, 1, 'exakt en h1');
  assert.match(h1[0], /Möt tecknarna/);
  const skript = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map((m) => m[1]);
  const u = skript.indexOf('../motor/utseende.js');
  assert.ok(skript.indexOf('../motor/engine.js') >= 0 && skript.indexOf('../motor/engine.js') < u, 'engine.js före utseende.js');
  assert.strictEqual(skript.indexOf('../motor/personer.js'), u + 1, 'personer.js direkt efter utseende.js');
  assert.match(html, /<link rel="stylesheet" href="design.css">/);
});

test('K8-sida: alla sex namnen kommer från datat, inget namn är hårdkodat i sidan', () => {
  const P = personer();
  // Namnen får inte stå i sidan (då skulle sidan och motorn kunna glida isär).
  const utanTitel = html.replace(/<title>[^<]*<\/title>/, '');
  for (const namn of P.NAMN) assert.ok(!new RegExp('\\b' + namn + '\\b').test(utanTitel), namn + ' är hårdkodat i sidan');
  // Sidan ritar en rad per namn ur TeckenPersoner.NAMN med person(namn).
  assert.match(html, /for \(const namn of Pers\.NAMN\)/);
  assert.match(html, /Pers\.person\(namn\)/);
  assert.match(html, /info\.alder \+ ' år'/);
  assert.match(html, /'Gillar ' \+ info\.gillar/);
  assert.match(html, /info\.presentation/);
  // Figuren ritas med samma TeckenScen som Pluggkort, i standardsituationen.
  assert.match(html, /import \{ TeckenScen \} from '\.\.\/motor\/render3d\.js'/);
  assert.match(html, /personISituation\(namn, 'standard'\)/);
});

test('K8-sida: plugg.html länkar till sidan, sw.js precachar den och bygget tar med den', () => {
  assert.match(las('app/plugg.html'), /<a href="\.\/personer\.html">Möt tecknarna<\/a>/);
  const { FILER } = require(path.join(rot, 'app', 'sw.js'));
  assert.ok(FILER.includes('./personer.html'), 'personer.html saknas i precachen');
  // verktyg/bygg-sajt.mjs kopierar alla .html-filer i app/.
  assert.match(las('verktyg/bygg-sajt.mjs'), /\\\.\(html\|/);
  // Sidan länkar tillbaka till spelet och till Pluggkort.
  assert.match(html, /<a href="\.\/">Till spelet Passa tecknet<\/a>/);
  assert.match(html, /<a href="\.\/plugg\.html">Till Pluggkort<\/a>/);
});
