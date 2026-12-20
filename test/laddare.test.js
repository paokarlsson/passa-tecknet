// B4: signs.js validerar recepten vid laddning och exponerar TeckenFel.
const { test } = require('node:test');
const assert = require('node:assert');
const path = require('node:path');

const sti = (f) => require.resolve(path.join('..', 'motor', f));
function laddaOm() {
  delete require.cache[sti('signs.js')];
  require('../motor/signs.js');
}

// E16 (sprint 53): regeln i stället för ett fast antal: alla recept i data/tecken.json finns.
test('med validera.js laddad: inga fel och alla recept i tecken.json finns', async () => {
  require('../motor/engine.js');
  require('../motor/validera.js');
  laddaOm();
  assert.deepStrictEqual(globalThis.TeckenFel, []);
  const r = await globalThis.TeckenLaddning;
  assert.strictEqual(r, globalThis.TeckenRecept);
  assert.deepStrictEqual(Object.keys(r).sort(), Object.keys(require('../data/tecken.json')).sort());
});

test('trasigt recept tas bort och felet hamnar i TeckenFel', async () => {
  const jsonSti = require.resolve('../data/tecken.json');
  const original = require(jsonSti);
  const klon = structuredClone(original);
  klon.tack.steg[1].hall = 'framm';
  require.cache[jsonSti].exports = klon;   // muterar en klon, inte data/
  try {
    laddaOm();
    assert.deepStrictEqual(globalThis.TeckenFel, ["tack: steg[1].hall: okänt håll 'framm'"]);
    const r = await globalThis.TeckenLaddning;
    assert.ok(!('tack' in r));
    assert.strictEqual(Object.keys(r).length, Object.keys(original).length - 1);
  } finally {
    require.cache[jsonSti].exports = original;
    laddaOm();
  }
  assert.deepStrictEqual(globalThis.TeckenFel, []);
});

// Testaren: webbläsarvägen med validera.js laddad, med en enkel låtsas-DOM.
const fs = require('node:fs');
const vm = require('node:vm');

function webblasare(recept) {
  const barn = [];
  const skapa = (tag) => ({ tag, attr: {}, style: {}, textContent: '', kids: [],
    setAttribute(k, v) { this.attr[k] = v; }, replaceChildren(...k) { this.kids = k; } });
  const fonster = {
    document: {
      currentScript: { src: 'https://exempel.se/motor/signs.js' },
      body: { get firstChild() { return barn[0] || null; }, insertBefore(e) { barn.unshift(e); } },
      createElement: skapa,
      getElementById: (id) => barn.find((e) => e.id === id) || null,
    },
    location: { href: 'https://exempel.se/motor/index.html' },
    URL,
    fetch: async () => ({ ok: true, json: async () => recept }),
  };
  fonster.window = fonster;
  const motor = (f) => fs.readFileSync(path.join(__dirname, '..', 'motor', f), 'utf8');
  vm.createContext(fonster);
  for (const f of ['engine.js', 'validera.js', 'signs.js']) vm.runInContext(motor(f), fonster);
  return { fonster, barn };
}

test('webbläsaren: trasigt recept ger röd felruta med role=alert och en rad per fel', async () => {
  const klon = structuredClone(require('../data/tecken.json'));
  klon.tack.steg[1].hall = 'framm';
  klon.hej.V = Object.assign({}, klon.hej.V, { bekvam: 'mycket' });
  const { fonster, barn } = webblasare(klon);
  const r = await fonster.TeckenLaddning;
  assert.deepStrictEqual(Object.keys(r).sort(), Object.keys(klon).filter((id) => id !== 'tack' && id !== 'hej').sort());
  assert.strictEqual(fonster.TeckenFel.length, 2);
  for (const rad of fonster.TeckenFel) assert.match(rad, /^[^:]+: [^:]+: .+/);
  const ruta = barn.find((e) => e.id === 'receptfel');
  assert.ok(ruta, 'felrutan saknas');
  assert.strictEqual(ruta.attr.role, 'alert');
  const text = ruta.kids[0].textContent;
  assert.ok(text.includes("tack: steg[1].hall: okänt håll 'framm'"), text);
  assert.ok(text.includes('hej: V.bekvam:'), text);
});

test('webbläsaren: giltiga recept ger ingen felruta', async () => {
  const { fonster, barn } = webblasare(structuredClone(require('../data/tecken.json')));
  await fonster.TeckenLaddning;
  assert.strictEqual(fonster.TeckenFel.length, 0);
  assert.strictEqual(barn.length, 0);
});

// B18 (sprint 29): recept med bara varning laddas, recept med fel tas bort.
test('B18: recept med bara varning laddas och varningen loggas; recept med fel tas bort', async () => {
  require('../motor/engine.js');
  require('../motor/validera.js');
  const jsonSti = require.resolve('../data/tecken.json');
  const original = require(jsonSti);
  const klon = structuredClone(original);
  klon.hej.steg[1].rikt = 'fram';
  klon.hej.steg[1].vrid = 'fram';     // bara varning
  klon.tack.steg[1].hall = 'framm';   // fel
  require.cache[jsonSti].exports = klon;
  const varnat = [];
  const gammal = console.warn;
  console.warn = (...a) => varnat.push(a.join(' '));
  try {
    laddaOm();
    const r = await globalThis.TeckenLaddning;
    assert.ok('hej' in r, 'receptet med bara varning ska laddas');
    assert.ok(!('tack' in r), 'receptet med fel ska tas bort');
    assert.deepStrictEqual(globalThis.TeckenFel, ["tack: steg[1].hall: okänt håll 'framm'"]);
    assert.deepStrictEqual(globalThis.TeckenVarningar, ['hej: steg[1]: rikt och vrid är parallella, handens vridning blir obestämd']);
    assert.strictEqual(varnat.length, 1);
    assert.ok(varnat[0].includes('hej: steg[1]: rikt och vrid är parallella'), varnat[0]);
  } finally {
    console.warn = gammal;
    require.cache[jsonSti].exports = original;
    laddaOm();
  }
  assert.deepStrictEqual(globalThis.TeckenVarningar, []);
});
