'use strict';
// O5: tack till granskarna på Om-sidan, styrt av data/granskare.json.
// Skriptet i om.html körs mot en minimal låtsas-DOM, så testet kräver ingen webbläsare.

const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROT = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(ROT, 'app', 'om.html'), 'utf8');
const data = JSON.parse(fs.readFileSync(path.join(ROT, 'data', 'granskare.json'), 'utf8'));

class El {
  constructor(tagg) { this.tagg = tagg; this.barn = []; this.hidden = false; this._text = ''; this.innerHTMLsatt = false; }
  set textContent(v) { this._text = String(v); this.barn = []; }
  get textContent() { return this._text + this.barn.map((b) => b.textContent).join(''); }
  set innerHTML(_v) { this.innerHTMLsatt = true; }
  appendChild(b) { this.barn.push(b); return b; }
}

async function kor(json) {
  const lista = new El('ul'); lista.hidden = true;
  const tom = new El('p');
  const el = { 'tack-lista': lista, 'tack-tom': tom };
  const skript = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).join('\n');
  const anrop = [];
  const ctx = {
    document: { getElementById: (id) => el[id], createElement: (t) => new El(t) },
    fetch: (url) => { anrop.push(url); return Promise.resolve({ ok: true, json: () => Promise.resolve(json) }); },
  };
  vm.runInNewContext(skript, ctx);
  await new Promise((r) => setTimeout(r, 10));
  return { lista, tom, anrop };
}

test('O5: granskare.json har ett dokumenterat format och en tom lista', () => {
  assert.ok(Array.isArray(data.granskare));
  assert.strictEqual(data.granskare.length, 0, 'ingen granskare finns än');
  for (const ord of ['namn', 'roll', 'visa']) assert.match(data.format, new RegExp(ord));
});

test('O5: om.html har en tack-avdelning och hämtar granskare.json', async () => {
  assert.match(html, /<h2 id="tack-rubrik">Tack till granskarna<\/h2>/);
  const { anrop } = await kor(data);
  assert.deepStrictEqual(anrop, ['../data/granskare.json']);
});

test('O5: med tom lista syns en neutral text och ingen tom lista', async () => {
  const { lista, tom } = await kor(data);
  assert.strictEqual(tom.hidden, false);
  assert.strictEqual(lista.hidden, true);
  assert.strictEqual(lista.barn.length, 0);
  assert.match(html, /<p id="tack-tom">[^<]+<\/p>/, 'neutral text finns i HTML även utan skript');
});

test('O5: bara granskare med visa: true listas', async () => {
  const { lista, tom } = await kor({ granskare: [
    { namn: 'Anna Synlig', roll: 'döv granskare', visa: true },
    { namn: 'Bo Dold', roll: 'granskare', visa: false },
    { namn: 'Cia Utan', visa: 'true' },
    { namn: 'Dan Roll', visa: true },
    { roll: 'saknar namn', visa: true },
  ] });
  assert.deepStrictEqual(lista.barn.map((li) => li.textContent), ['Anna Synlig, döv granskare', 'Dan Roll']);
  assert.strictEqual(lista.hidden, false);
  assert.strictEqual(tom.hidden, true);
});

test('O5: namn läggs in som text, inte som HTML', async () => {
  const farligt = '<img src=x onerror=alert(1)>';
  const { lista } = await kor({ granskare: [{ namn: farligt, roll: '<b>r</b>', visa: true }] });
  assert.strictEqual(lista.barn.length, 1);
  assert.ok(lista.barn[0].textContent.includes(farligt), 'namnet står kvar som text');
  assert.ok(!lista.barn.some((li) => li.innerHTMLsatt));
  const skript = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).join('\n');
  assert.match(skript, /textContent/);
  assert.doesNotMatch(skript, /innerHTML|insertAdjacentHTML|document\.write/);
});

test('O5: saknad eller trasig fil lämnar den neutrala texten', async () => {
  const { lista, tom } = await kor(null);
  assert.strictEqual(tom.hidden, false);
  assert.strictEqual(lista.hidden, true);
});
