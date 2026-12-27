// R9 (första halvan): appens egna SVG-ikoner i app/ikoner.js.
const test = require('node:test');
const assert = require('node:assert');
const Ikoner = require('../app/ikoner.js');

const KRAVDA = ['ratt', 'fel', 'hjarta', 'bomb', 'pokal', 'stjarna', 'spelarePlus', 'seIgen',
  'ljudPa', 'ljudAv', 'meny', 'paus', 'stang', 'las'];

// Enkel taggbalans: varje öppnad tagg stängs i rätt ordning (självstängande räknas som stängd).
function balanserad(s) {
  const stack = [];
  for (const m of s.matchAll(/<(\/?)([a-zA-Z][\w-]*)[^>]*?(\/?)>/g)) {
    const [, slut, namn, sjalv] = m;
    if (sjalv) continue;
    if (!slut) stack.push(namn);
    else if (stack.pop() !== namn) return false;
  }
  return stack.length === 0 && !/<(?![a-zA-Z/])/.test(s);
}

test('minst 12 ikoner och alla som R9 kräver finns', () => {
  const namn = Object.keys(Ikoner.IKONER);
  assert.ok(namn.length >= 12, `bara ${namn.length} ikoner`);
  for (const n of KRAVDA) assert.ok(namn.includes(n), `saknas: ${n}`);
});

test('varje ikon ger giltig, dekorativ SVG i 24x24', () => {
  for (const n of Object.keys(Ikoner.IKONER)) {
    const s = Ikoner.svg(n);
    assert.strictEqual(typeof s, 'string');
    assert.ok(s.startsWith('<svg'), `${n}: börjar inte med <svg`);
    assert.ok(s.endsWith('</svg>'), `${n}: slutar inte med </svg>`);
    assert.match(s, /viewBox="0 0 24 24"/, n);
    assert.match(s, /aria-hidden="true"/, n);
    assert.match(s, /focusable="false"/, n);
    assert.match(s, /class="ikon"/, n);
    assert.ok(balanserad(s), `${n}: obalanserade taggar`);
    assert.ok((s.match(/<svg/g) || []).length === 1, `${n}: nästlad svg`);
  }
});

test('svart kontur och färger från CSS-variablerna, inga externa resurser', () => {
  for (const n of Object.keys(Ikoner.IKONER)) {
    const s = Ikoner.svg(n);
    assert.match(s, /stroke:var\(--kontur, #000\)/, n);
    assert.match(s, /stroke-width:2/, n);
    assert.match(s, /stroke-linecap:round/, n);
    assert.match(s, /stroke-linejoin:round/, n);
    assert.doesNotMatch(s, /href|<image|<script|url\(/i, n);
    for (const v of s.matchAll(/var\(--([\w-]+)/g)) {
      assert.ok(['kontur', 'sol', 'mint', 'lila', 'korall'].includes(v[1]), `${n}: okänd färg --${v[1]}`);
    }
  }
  assert.match(Ikoner.svg('hjarta'), /--korall/);
  assert.match(Ikoner.svg('stjarna'), /--sol/);
});

test('låsikonen las finns för låsta kategorier, med bygel och fylld kropp', () => {
  assert.ok(Ikoner.namn.includes('las'), 'las saknas i Ikoner.namn');
  const s = Ikoner.svg('las');
  assert.match(s, /<rect[^>]*style="fill:var\(--sol, #ffd23f\)"/);
  assert.match(s, /<path[^>]*style="fill:none"/);
});

test('klass läggs till efter ikon', () => {
  assert.match(Ikoner.svg('stang', { klass: 'liten rod' }), /class="ikon liten rod"/);
});

test('okänt namn kastar ett fel', () => {
  assert.throws(() => Ikoner.svg('finnsinte'), /Okänd ikon: finnsinte/);
  assert.throws(() => Ikoner.svg('toString'), /Okänd ikon/);
});

// R9 (andra halvan): appikonens PNG-filer i 192 och 512 px.
const fs = require('node:fs');
const path = require('node:path');
const IKONMAPP = path.join(__dirname, '..', 'app', 'ikoner');

// Läser bredd och höjd ur PNG-huvudet (IHDR: byte 16–19 och 20–23, big endian).
function pngStorlek(fil) {
  const b = fs.readFileSync(fil);
  assert.ok(b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])), `${fil}: inte PNG`);
  assert.strictEqual(b.toString('ascii', 12, 16), 'IHDR');
  return { bredd: b.readUInt32BE(16), hojd: b.readUInt32BE(20) };
}

test('appikonens PNG finns i 192 och 512 px och ligger i manifestet', () => {
  for (const s of [192, 512]) {
    assert.deepStrictEqual(pngStorlek(path.join(IKONMAPP, `vinken-${s}.png`)), { bredd: s, hojd: s });
  }
  const m = JSON.parse(fs.readFileSync(path.join(IKONMAPP, '..', 'manifest.webmanifest'), 'utf8'));
  for (const s of [192, 512]) {
    const i = m.icons.find((x) => x.src === `ikoner/vinken-${s}.png`);
    assert.ok(i, `vinken-${s}.png saknas i manifestet`);
    assert.strictEqual(i.sizes, `${s}x${s}`);
    assert.strictEqual(i.type, 'image/png');
  }
});

// Två bindestreck i en XML-kommentar, eller en tagg med odeklarerat prefix, gör SVG-filen ogiltig, och då visar webbläsaren ingen bild.
test('loggan och appikonerna är giltig XML: inga dubbla bindestreck i kommentarer och inga namnrymdsprefix', () => {
  for (const fil of ['emblem.svg', 'vinken.svg', 'vinken-emblem.svg', 'vinken-maskable.svg']) {
    const svg = fs.readFileSync(path.join(IKONMAPP, fil), 'utf8');
    assert.ok(!/<\/?[a-z0-9]+:/i.test(svg), fil);
    for (const [, text] of svg.matchAll(/<!--([\s\S]*?)-->/g)) assert.ok(!text.includes('--'), fil);
  }
});
