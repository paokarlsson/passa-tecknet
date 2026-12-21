// K8 (sprint 79, andra delen): Pluggkort visar de sex återkommande personerna.
// Tecknaren väljs bland de sex (aldrig samma två gånger i rad), kläder och bakgrund följer
// kortets kategori, och personens namn står vid figuren utan att läsas upp.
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

test('K8: plugg.html laddar motor/personer.js direkt efter utseende.js', () => {
  const skript = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map((m) => m[1]);
  const u = skript.indexOf('../motor/utseende.js');
  const p = skript.indexOf('../motor/personer.js');
  assert.ok(u >= 0, 'utseende.js laddas');
  assert.strictEqual(p, u + 1, 'personer.js laddas direkt efter utseende.js');
  assert.ok(p < skript.indexOf('./plugg.js'), 'personer.js laddas före plugg.js');
});

test('K8: bytTecknare väljer med nastaInomSex och klär personen efter kortets kategori', () => {
  assert.match(html, /nastaInomSex\(/);
  assert.match(html, /personISituation\(namn, kortKategori, kortTeckenId\)/);
  const visaKort = html.match(/function visaKort\(\) \{[\s\S]*?\n    \}/)[0];
  assert.ok(visaKort.indexOf('kortKategori = kategoriFor(aktuellt.id)') >= 0, 'visaKort sätter kortets kategori');
  assert.ok(visaKort.indexOf('kortKategori = kategoriFor(aktuellt.id)') < visaKort.indexOf('bytTecknare()'), 'kategorin sätts före bytet');
  assert.match(html, /duk\.style\.background = forraTecknare\.bakgrund\.farg/);
  // Utan personer.js faller den tillbaka på K3-logiken.
  assert.match(html, /U\.nastaTecknare\(forraTecknare\)/);
  // F8 skickar fortfarande tecknarens id eller namn.
  assert.match(html, /tecknare: forraTecknare \? \(forraTecknare\.id \|\| forraTecknare\.namn\)/);
});

test('K8: sex val i följd växlar inom de sex och aldrig samma två gånger i rad', () => {
  const P = personer();
  for (let fro = 0; fro < 50; fro++) {
    let s = fro * 7919 + 1;
    const slump = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    let forra = null;
    for (let i = 0; i < 6; i++) {
      const namn = P.nastaInomSex(forra, slump);
      assert.ok(P.NAMN.includes(namn), namn + ' är en av de sex');
      assert.notStrictEqual(namn, forra, 'samma person två gånger i rad');
      forra = namn;
    }
  }
  // Även slump nära 1 ger en giltig person.
  assert.ok(P.NAMN.includes(P.nastaInomSex('Alma', () => 0.9999999)));
});

test('K8: situationen följer kategorin (mat-fika ger kök, okänd ger standard)', () => {
  const P = personer();
  const s = P.personISituation('Alma', 'mat-fika');
  assert.strictEqual(s.situation, 'mat-fika');
  assert.strictEqual(s.id, 'Alma');
  assert.match(s.bakgrund.farg, /^#[0-9a-f]{6}$/i);
  assert.strictEqual(s.bakgrund.farg, P.SITUATIONER['mat-fika'].bakgrund.farg);
  assert.strictEqual(P.personISituation('Kofi', 'djur').situation, 'djur');
  assert.strictEqual(P.personISituation('Tage', undefined).situation, 'standard');
});

test('K8: namnetiketten finns vid figuren och läses inte upp som del av frågan', () => {
  const m = html.match(/<span class="personnamn" id="personnamn"([^>]*)>/);
  assert.ok(m, 'etiketten finns');
  assert.match(m[1], /aria-hidden="true"/);
  // Etiketten ligger i tecknarramen, inte i frågetexten.
  const ram = html.slice(html.indexOf('<div id="tecknarram">'), html.indexOf('</div>', html.indexOf('<div id="tecknarram">')));
  assert.ok(ram.includes('id="personnamn"'));
  assert.ok(!/id="kortfraga"[^>]*>[^<]*personnamn/.test(html));
  assert.match(html, /etikett\.textContent = namn/);
  assert.match(html, /\.personnamn\{[^}]*pointer-events:none/);
});

test('K8: service workern cachar personer.js', () => {
  const sw = require(path.join(rot, 'app', 'sw.js'));
  assert.ok(sw.FILER.includes('../motor/personer.js'));
});
