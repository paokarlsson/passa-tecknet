// B4: recepten valideras när de laddas (motor/ladda.js). Trasiga recept tas bort och felen
// hamnar i receptbokens fel; i webbläsaren visas de i en röd ruta överst på sidan.
const { test } = require('node:test');
const assert = require('node:assert');
const { Receptbok, laddaRecept, visaFel } = require('../motor/ladda.js');

const original = require('../data/tecken.json');
/** En receptbok som läser tecken ur ett objekt i stället för en fil. */
const bokMed = (tecken) => new Receptbok(async () => tecken);

// E16 (sprint 53): regeln i stället för ett fast antal: alla recept i data/tecken.json finns.
test('giltiga recept: inga fel och alla recept i tecken.json finns', async () => {
  const bok = bokMed(original);
  const r = await bok.laddaAlla();
  assert.deepStrictEqual(bok.fel, []);
  assert.strictEqual(r, bok.recept);
  assert.deepStrictEqual(Object.keys(r).sort(), Object.keys(original).sort());
});

test('trasigt recept tas bort och felet hamnar i fel', async () => {
  const klon = structuredClone(original);
  klon.tack.steg[1].hall = 'framm';
  const bok = bokMed(klon);
  const r = await bok.laddaAlla();
  assert.deepStrictEqual(bok.fel, ["tack: steg[1].hall: okänt håll 'framm'"]);
  assert.ok(!('tack' in r));
  assert.strictEqual(Object.keys(r).length, Object.keys(original).length - 1);
  // En ny laddning av de riktiga recepten ger inga fel.
  bok.hamta = async () => original;
  await bok.laddaAlla();
  assert.deepStrictEqual(bok.fel, []);
  assert.ok('tack' in bok.recept);
});

// Testaren: webbläsarvägen (laddaRecept med fetch och felrutan), med en enkel låtsas-DOM.
function latsasDokument() {
  const barn = [];
  const skapa = (tag) => ({ tag, attr: {}, style: {}, textContent: '', kids: [],
    setAttribute(k, v) { this.attr[k] = v; }, replaceChildren(...k) { this.kids = k; } });
  const dokument = {
    body: { get firstChild() { return barn[0] || null; }, insertBefore(e) { barn.unshift(e); } },
    createElement: skapa,
    getElementById: (id) => barn.find((e) => e.id === id) || null,
  };
  return { dokument, barn };
}

/** Kör laddaRecept som i webbläsaren: fetch svarar med recept och document är en låtsas-DOM. */
async function iWebblasare(recept) {
  const { dokument, barn } = latsasDokument();
  const riktig = { fetch: globalThis.fetch, document: globalThis.document };
  globalThis.fetch = async () => ({ ok: true, json: async () => recept });
  globalThis.document = dokument;
  try {
    return { bok: await laddaRecept(new URL('https://exempel.se/data/')), barn };
  } finally {
    globalThis.fetch = riktig.fetch;
    if (riktig.document === undefined) delete globalThis.document; else globalThis.document = riktig.document;
  }
}

test('webbläsaren: trasigt recept ger röd felruta med role=alert och en rad per fel', async () => {
  const klon = structuredClone(original);
  klon.tack.steg[1].hall = 'framm';
  klon.hej.V = Object.assign({}, klon.hej.V, { bekvam: 'mycket' });
  const { bok, barn } = await iWebblasare(klon);
  assert.deepStrictEqual(Object.keys(bok.recept).sort(), Object.keys(klon).filter((id) => id !== 'tack' && id !== 'hej').sort());
  assert.strictEqual(bok.fel.length, 2);
  for (const rad of bok.fel) assert.match(rad, /^[^:]+: [^:]+: .+/);
  const ruta = barn.find((e) => e.id === 'receptfel');
  assert.ok(ruta, 'felrutan saknas');
  assert.strictEqual(ruta.attr.role, 'alert');
  const text = ruta.kids[0].textContent;
  assert.ok(text.includes("tack: steg[1].hall: okänt håll 'framm'"), text);
  assert.ok(text.includes('hej: V.bekvam:'), text);
});

test('webbläsaren: giltiga recept ger ingen felruta', async () => {
  const { bok, barn } = await iWebblasare(structuredClone(original));
  assert.strictEqual(bok.fel.length, 0);
  assert.strictEqual(barn.length, 0);
});

test('visaFel återanvänder felrutan: nya fel ersätter de gamla', () => {
  const { dokument, barn } = latsasDokument();
  visaFel(['a: x: första'], dokument);
  visaFel(['b: y: andra'], dokument);
  assert.strictEqual(barn.length, 1, 'en felruta');
  assert.ok(barn[0].kids[0].textContent.includes('b: y: andra'));
  assert.ok(!barn[0].kids[0].textContent.includes('första'));
});

// B18 (sprint 29): recept med bara varning laddas, recept med fel tas bort.
test('B18: recept med bara varning laddas och varningen loggas; recept med fel tas bort', async () => {
  const klon = structuredClone(original);
  klon.hej.steg[1].rikt = 'fram';
  klon.hej.steg[1].vrid = 'fram';     // bara varning
  klon.tack.steg[1].hall = 'framm';   // fel
  const varnat = [];
  const gammal = console.warn;
  console.warn = (...a) => varnat.push(a.join(' '));
  let bok;
  try {
    ({ bok } = await iWebblasare(klon));
  } finally {
    console.warn = gammal;
  }
  assert.ok('hej' in bok.recept, 'receptet med bara varning ska laddas');
  assert.ok(!('tack' in bok.recept), 'receptet med fel ska tas bort');
  assert.deepStrictEqual(bok.fel, ["tack: steg[1].hall: okänt håll 'framm'"]);
  assert.deepStrictEqual(bok.varningar, ['hej: steg[1]: rikt och vrid är parallella, handens vridning blir obestämd']);
  assert.strictEqual(varnat.length, 1);
  assert.ok(varnat[0].includes('hej: steg[1]: rikt och vrid är parallella'), varnat[0]);
  // De riktiga recepten ger inga varningar.
  const ren = bokMed(original);
  await ren.laddaAlla();
  assert.deepStrictEqual(ren.varningar, []);
});
