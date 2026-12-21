// K8 (sprint 81, fjärde delen): spelet Passa tecknet visar de sex återkommande personerna.
// Tecknaren väljs bland de sex vid varje fråga (aldrig samma två gånger i rad), kläder och
// bakgrund följer frågans kategori, och personens namn står vid figuren utan att läsas upp.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const rot = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(rot, 'app', 'index.html'), 'utf8');

/** Kör utseende.js och personer.js i en egen vm-kontext, som i webbläsaren. */
function personer() {
  const ctx = vm.createContext({ console, Math });
  ctx.globalThis = ctx;
  for (const f of ['utseende.js', 'personer.js']) {
    vm.runInContext(fs.readFileSync(path.join(rot, 'motor', f), 'utf8'), ctx, { filename: f });
  }
  return ctx.TeckenPersoner;
}

test('K8: index.html laddar motor/personer.js direkt efter utseende.js', () => {
  const skript = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map((m) => m[1]);
  const u = skript.indexOf('../motor/utseende.js');
  const p = skript.indexOf('../motor/personer.js');
  assert.ok(u >= 0, 'utseende.js laddas');
  assert.strictEqual(p, u + 1, 'personer.js laddas direkt efter utseende.js');
});

test('K8: bytTecknare väljer med nastaInomSex och klär personen efter frågans kategori', () => {
  // Som plugg.html: kategorin sätts i en variabel före bytet (K3-testet kräver bytTecknare()).
  const byt = html.match(/function bytTecknare\(\) \{[\s\S]*?\n  \}/);
  assert.ok(byt, 'bytTecknare finns');
  assert.match(byt[0], /Pers\.nastaInomSex\(/);
  assert.match(byt[0], /Pers\.personISituation\(namn, fragaKategori, fragaTeckenId\)/);
  assert.match(byt[0], /duk\.style\.background = forraTecknare\.bakgrund\.farg/);
  assert.match(byt[0], /scen\.utseende\(forraTecknare\)/);
  // Utan personer.js faller den tillbaka på K3-logiken.
  assert.match(byt[0], /U\.nastaTecknare\(forraTecknare\)/);
  // Tidslinjerna kompileras om efter bytet (måtten följer tecknaren).
  assert.match(byt[0], /tidslinjer\[id\] = Tecken\.kompilera/);
  // Varje anrop föregås av att frågans kategori sätts.
  const anrop = [...html.matchAll(/\n( *)bytTecknare\(\);/g)];
  assert.ok(anrop.length >= 3, 'minst tre anrop');
  for (const m of anrop) {
    const rad = html.slice(0, m.index).split('\n').pop();
    assert.match(rad, /fragaKategori = fragansKategori\((f|spel\.fraga)\);/, 'kategorin sätts före anropet');
  }
  const visaFraga = html.match(/function visaFraga\(f\) \{[\s\S]*?\n  \}/)[0];
  assert.ok(visaFraga.indexOf('fragaKategori = fragansKategori(f)') >= 0, 'visaFraga sätter frågans kategori');
  assert.ok(visaFraga.indexOf('fragaKategori = fragansKategori(f)') < visaFraga.indexOf('bytTecknare()'), 'kategorin sätts före bytet');
  // Kategorin slås upp i omfang.json-kartan med egna nycklar.
  assert.match(html, /function fragansKategori\(f\)[\s\S]*?hasOwnProperty\.call\(kategorier, id\)/);
});

test('K8: namnetiketten finns vid figuren, är aria-hidden och döljs utan WebGL', () => {
  const m = html.match(/<span class="personnamn" id="personnamn"([^>]*)>/);
  assert.ok(m, 'etiketten finns');
  assert.match(m[1], /aria-hidden="true"/);
  assert.match(m[1], /\bhidden\b/);
  const ram = html.slice(html.indexOf('<div id="tecknarkort"'), html.indexOf('</div>', html.indexOf('<div id="tecknarkort"')));
  assert.ok(ram.includes('id="personnamn"'), 'etiketten ligger i figurens behållare');
  assert.match(html, /etikett\.textContent = namn/);
  // Utan WebGL (ingen scen) returnerar bytTecknare innan etiketten visas.
  const byt = html.match(/function bytTecknare\(\) \{[\s\S]*?\n  \}/)[0];
  assert.ok(byt.indexOf('if (!scen) return;') >= 0 && byt.indexOf('if (!scen) return;') < byt.indexOf('etikett.hidden'));
  // Vit bakgrund och mörk text ger god kontrast.
  assert.match(html, /\.personnamn\{[^}]*background:#ffffff;color:#1d2430/);
  assert.match(html, /\.personnamn\{[^}]*pointer-events:none/);
});

test('K8: inget personnamn är hårdkodat i index.html', () => {
  const P = personer();
  assert.strictEqual(P.NAMN.length, 6);
  for (const n of P.NAMN) assert.ok(!new RegExp('\\b' + n + '\\b').test(html), n + ' står inte i index.html');
});

test('K8: 20 val i rad växlar inom de sex och aldrig samma två gånger i rad', () => {
  const P = personer();
  for (let fro = 0; fro < 30; fro++) {
    let s = fro * 7919 + 3;
    const slump = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    let forra = null;
    for (let i = 0; i < 20; i++) {
      const namn = P.nastaInomSex(forra, slump);
      assert.ok(P.NAMN.includes(namn), namn + ' är en av de sex');
      assert.notStrictEqual(namn, forra, 'samma person två gånger i rad');
      forra = namn;
    }
  }
  // Med Math.random som i spelet.
  let forra = null;
  for (let i = 0; i < 20; i++) {
    const namn = P.nastaInomSex(forra, Math.random);
    assert.ok(P.NAMN.includes(namn));
    assert.notStrictEqual(namn, forra);
    forra = namn;
  }
});

test('K8: situationen har en bakgrundsfärg för både känd och saknad kategori', () => {
  const P = personer();
  const kand = P.personISituation(P.NAMN[0], 'mat-fika');
  assert.match(kand.bakgrund.farg, /^#[0-9a-f]{6}$/i);
  assert.strictEqual(kand.id, P.NAMN[0]);
  assert.strictEqual(P.personISituation(P.NAMN[1], undefined).situation, 'standard');
  assert.match(P.personISituation(P.NAMN[1], undefined).bakgrund.farg, /^#[0-9a-f]{6}$/i);
});

test('K8: bytTecknare i drift: familjetecken ger hemmets bakgrund, namnet visas, aldrig samma två i rad', () => {
  // Kör de riktiga funktionerna ur index.html mot omfang.json, med en låtsasscen.
  const P = personer();
  const kallor = ['fragansKategori', 'bytTecknare'].map((n) => {
    const m = html.match(new RegExp('  function ' + n + '\\(f?\\) \\{[\\s\\S]*?\\n  \\}'));
    assert.ok(m, n + ' finns');
    return m[0];
  });
  const S = require(path.join(rot, 'app', 'spel.js'));
  const omfang = JSON.parse(fs.readFileSync(path.join(rot, 'data', 'omfang.json'), 'utf8'));
  const etikett = { textContent: '', hidden: true };
  const utseenden = [];
  const ctx = vm.createContext({
    TeckenPersoner: P, TeckenUtseende: undefined, Math,
    kategorier: S.kategoriKarta(omfang), recept: {}, tidslinjer: {}, Tecken: { kompilera: () => null },
    duk: { style: {} }, $: (id) => (id === 'personnamn' ? etikett : null),
    scen: { utseende: (u) => utseenden.push(u) },
  });
  vm.runInContext('const U = null, Pers = TeckenPersoner; let forraTecknare = null, fragaKategori, fragaTeckenId;\n' +
    kallor.join('\n') + '\nthis.kor = (tecken) => { fragaKategori = fragansKategori({ tecken }); fragaTeckenId = tecken; bytTecknare(); return forraTecknare; };', ctx);
  const familjTecken = omfang.kategorier.find((k) => k.id === 'familj').tecken;
  let forra = null;
  for (let i = 0; i < 12; i++) {
    const t = familjTecken[i % familjTecken.length];
    const u = ctx.kor(t);
    assert.ok(P.NAMN.includes(u.id), 'tecknaren är en av de sex');
    assert.notStrictEqual(u.id, forra, 'aldrig samma två gånger i rad');
    assert.strictEqual(u.situation, P.situationFor('familj'));
    assert.strictEqual(ctx.duk.style.background, u.bakgrund.farg);
    assert.strictEqual(etikett.textContent, u.id);
    assert.strictEqual(etikett.hidden, false);
    forra = u.id;
  }
  // Ett tecken utan kategori ger standardsituationen.
  assert.strictEqual(ctx.kor('finns-inte').situation, P.situationFor(undefined));
  assert.strictEqual(utseenden.length, 13);
});
