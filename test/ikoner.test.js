// R9 (första halvan): appens egna SVG-ikoner i app/ikoner.js.
const test = require('node:test');
const assert = require('node:assert');
const Ikoner = require('../app/ikoner.js');

const KRAVDA = ['ratt', 'fel', 'hjarta', 'bomb', 'pokal', 'stjarna', 'spelarePlus', 'seIgen',
  'ljudPa', 'ljudAv', 'meny', 'paus', 'stang'];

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

test('klass läggs till efter ikon', () => {
  assert.match(Ikoner.svg('stang', { klass: 'liten rod' }), /class="ikon liten rod"/);
});

test('okänt namn kastar ett fel', () => {
  assert.throws(() => Ikoner.svg('finnsinte'), /Okänd ikon: finnsinte/);
  assert.throws(() => Ikoner.svg('toString'), /Okänd ikon/);
});
