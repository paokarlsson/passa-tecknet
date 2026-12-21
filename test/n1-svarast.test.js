// N1: sidan Svåraste tecknen (app/svarast.html), länk från om.html och precache i sw.js.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROT = path.join(__dirname, '..');
const HTML = fs.readFileSync(path.join(ROT, 'app', 'svarast.html'), 'utf8');
const STATISTIK = fs.readFileSync(path.join(ROT, 'app', 'statistik.js'), 'utf8');
const NYCKEL = 'passa-tecknet:statistik';
const TECKEN = { hej: { ord: 'hej' }, tack: { ord: 'tack' }, bil: { ord: 'bil' } };

function inlineSkript() {
  const m = [...HTML.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  assert.equal(m.length, 1, 'sidan ska ha ett inline-skript');
  return m[0][1];
}

function fejkElement(id) {
  return {
    id, hidden: false, barn: [], lyssnare: {}, _text: '',
    get textContent() { return this.barn.length ? this.barn.map((b) => b.textContent).join('') : this._text; },
    set textContent(v) { this._text = String(v); this.barn = []; },
    appendChild(b) { this.barn.push(b); return b; },
    addEventListener(typ, f) { this.lyssnare[typ] = f; },
  };
}

function fejkDokument() {
  const el = {};
  for (const m of HTML.matchAll(/\sid="([^"]+)"/g)) el[m[1]] = fejkElement(m[1]);
  for (const m of HTML.matchAll(/<\w+[^>]*\sid="([^"]+)"[^>]*\shidden[\s>]/g)) el[m[1]].hidden = true;
  const tom = HTML.match(/<p id="tom">([^<]*)<\/p>/);
  if (tom) el.tom._text = tom[1];
  return {
    el,
    getElementById: (id) => el[id] || null,
    createElement: () => fejkElement(null),
  };
}

async function laddaSida(stat, nav) {
  const doc = fejkDokument();
  const lagring = new Map();
  if (stat !== undefined) lagring.set(NYCKEL, typeof stat === 'string' ? stat : JSON.stringify(stat));
  const fonster = {
    document: doc,
    navigator: nav || {},
    localStorage: { getItem: (k) => (lagring.has(k) ? lagring.get(k) : null), setItem: (k, v) => lagring.set(k, String(v)) },
    fetch: async () => ({ json: async () => TECKEN }),
  };
  fonster.globalThis = fonster;
  const ctx = vm.createContext(fonster);
  vm.runInContext(STATISTIK, ctx, { filename: 'statistik.js' });
  vm.runInContext(inlineSkript(), ctx, { filename: 'svarast.html' });
  for (let i = 0; i < 10; i++) await new Promise((r) => setImmediate(r));
  return { doc, fonster };
}

test('svarast.html har lang="sv", en h1, design.css, statistik.js och en Dela-knapp', () => {
  assert.match(HTML, /<html lang="sv">/);
  assert.equal((HTML.match(/<h1[\s>]/g) || []).length, 1);
  assert.match(HTML, /<h1>Svåraste tecknen<\/h1>/);
  assert.match(HTML, /<link rel="stylesheet" href="design\.css">/);
  assert.match(HTML, /<script src="statistik\.js"><\/script>/);
  assert.match(HTML, /<button type="button" id="dela"[^>]*>Dela<\/button>/);
  assert.match(HTML, /Inget lämnar mobilen förrän du själv delar/);
  assert.match(HTML, /<a[^>]*href="\.\/"[^>]*>Tillbaka till spelet<\/a>/);
});

test('sidan med fejkad statistik listar tecken med andel rätt, svåraste först', async () => {
  const { doc } = await laddaSida({
    hej: { ratt: 3, totalt: 4 }, tack: { ratt: 1, totalt: 3 }, bil: { ratt: 0, totalt: 1 },
  });
  const rader = doc.el.lista.barn.map((b) => b.textContent);
  assert.deepEqual(rader, ['tack: 33 % rätt (1 av 3)', 'hej: 75 % rätt (3 av 4)']);
  assert.equal(doc.el.lista.hidden, false);
  assert.equal(doc.el.tom.hidden, true);
  assert.equal(doc.el.dela.hidden, false);
});

test('utan statistik visas den tomma texten och ingen lista', async () => {
  for (const stat of [undefined, '{trasig', { bil: { ratt: 0, totalt: 1 } }]) {
    const { doc } = await laddaSida(stat);
    assert.equal(doc.el.lista.barn.length, 0);
    assert.equal(doc.el.lista.hidden, true);
    assert.equal(doc.el.tom.hidden, false);
    assert.equal(doc.el.dela.hidden, true);
    assert.match(doc.el.tom.textContent, /ingen statistik än/);
  }
});

test('Dela använder navigator.share med delningstexten', async () => {
  const delat = [];
  const { doc } = await laddaSida(
    { hej: { ratt: 3, totalt: 4 }, tack: { ratt: 1, totalt: 3 } },
    { share: async (d) => { delat.push(d); } },
  );
  await doc.el.dela.lyssnare.click();
  assert.equal(delat.length, 1);
  assert.equal(delat[0].text, 'Mina svåraste tecken i Passa tecknet:\ntack: 33 %\nhej: 75 %');
});

test('utan navigator.share kopieras texten', async () => {
  const kopierat = [];
  const { doc } = await laddaSida(
    { tack: { ratt: 1, totalt: 3 } },
    { clipboard: { writeText: async (t) => { kopierat.push(t); } } },
  );
  await doc.el.dela.lyssnare.click();
  assert.deepEqual(kopierat, ['Mina svåraste tecken i Passa tecknet:\ntack: 33 %']);
  assert.equal(doc.el.delastatus.textContent, 'Texten är kopierad.');
});

test('om.html länkar till svarast.html och sidan ligger i precachen', () => {
  const om = fs.readFileSync(path.join(ROT, 'app', 'om.html'), 'utf8');
  assert.match(om, /<a href="\.\/svarast\.html">Svåraste tecknen<\/a>/);
  const { FILER } = require('../app/sw.js');
  assert.ok(FILER.includes('./svarast.html'));
  assert.ok(FILER.includes('./statistik.js'));
});
