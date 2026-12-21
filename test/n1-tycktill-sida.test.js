// N1: sidan Tyck till (app/tycktill.html) och precache i sw.js.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROT = path.join(__dirname, '..');
const HTML = fs.readFileSync(path.join(ROT, 'app', 'tycktill.html'), 'utf8');
const KARNA = fs.readFileSync(path.join(ROT, 'app', 'tycktill.js'), 'utf8');
const TyckTill = require('../app/tycktill.js');

function inlineSkript() {
  const m = [...HTML.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  assert.equal(m.length, 1, 'sidan ska ha ett inline-skript');
  return m[0][1];
}

// Ett litet fejk-DOM byggt ur HTML:en: element med id och alla radioknappar.
function fejkDokument() {
  const el = {};
  for (const m of HTML.matchAll(/\sid="([^"]+)"/g)) {
    el[m[1]] = { id: m[1], value: '', textContent: '', lyssnare: {}, addEventListener(typ, f) { this.lyssnare[typ] = f; } };
  }
  const radio = [...HTML.matchAll(/<input type="radio" name="([^"]+)" value="([^"]+)">/g)]
    .map((m) => ({ name: m[1], value: m[2], checked: false }));
  return {
    el, radio,
    getElementById: (id) => el[id] || null,
    querySelector(sel) {
      const m = sel.match(/^input\[name="([^"]+)"\]:checked$/);
      if (!m) throw new Error('okänd selektor ' + sel);
      return radio.find((r) => r.name === m[1] && r.checked) || null;
    },
    valj(name, value) {
      for (const r of radio) if (r.name === name) r.checked = r.value === value;
    },
  };
}

function laddaSida(nav) {
  const doc = fejkDokument();
  const lagring = new Map();
  const fonster = {
    document: doc,
    navigator: nav || {},
    localStorage: { getItem: (k) => (lagring.has(k) ? lagring.get(k) : null), setItem: (k, v) => lagring.set(k, String(v)) },
  };
  fonster.globalThis = fonster;
  const ctx = vm.createContext(fonster);
  vm.runInContext(KARNA, ctx, { filename: 'tycktill.js' });
  vm.runInContext(inlineSkript(), ctx, { filename: 'tycktill.html' });
  return { doc, lagring };
}

function skicka(doc) {
  let stoppad = false;
  doc.el.formular.lyssnare.submit({ preventDefault() { stoppad = true; } });
  return stoppad;
}

test('att fylla i formuläret och trycka Skicka/spara sparar svaret', () => {
  const { doc, lagring } = laddaSida();
  doc.valj('forstaelse', '4');
  doc.valj('tecknare', '5');
  doc.valj('svarighet', 'lagom');
  doc.el.kommentar.value = '  Kul spel!  ';
  assert.equal(skicka(doc), true, 'submit ska stoppas');
  const sparat = JSON.parse(lagring.get(TyckTill.NYCKEL));
  assert.equal(sparat.length, 1);
  const { tid, ...svar } = sparat[0];
  assert.deepEqual(svar, { forstaelse: 4, tecknare: 5, svarighet: 'lagom', kommentar: 'Kul spel!' });
  assert.ok(!Number.isNaN(Date.parse(tid)));
  assert.match(doc.el.status.textContent, /sparat/);
});

test('ofullständigt formulär sparas inte', () => {
  const { doc, lagring } = laddaSida();
  doc.valj('forstaelse', '3');
  skicka(doc);
  assert.equal(lagring.has(TyckTill.NYCKEL), false);
  assert.match(doc.el.status.textContent, /Svara på alla frågor/);
});

test('Dela delar de sparade svaren, annars kopieras texten', async () => {
  const delat = [];
  const { doc } = laddaSida({ share: async (d) => { delat.push(d); } });
  doc.valj('forstaelse', '2'); doc.valj('tecknare', '3'); doc.valj('svarighet', 'for-svar');
  skicka(doc);
  await doc.el.dela.lyssnare.click();
  assert.equal(delat.length, 1);
  assert.match(delat[0].text, /Antal svar: 1/);
  assert.match(delat[0].text, /Var svårigheten lagom\? För svår/);

  const kopierat = [];
  const b = laddaSida({ clipboard: { writeText: async (t) => { kopierat.push(t); } } });
  b.doc.valj('forstaelse', '5'); b.doc.valj('tecknare', '5'); b.doc.valj('svarighet', 'lagom');
  skicka(b.doc);
  await b.doc.el.dela.lyssnare.click();
  assert.equal(kopierat.length, 1);
  assert.equal(b.doc.el.status.textContent, 'Texten är kopierad.');
});

