'use strict';
// F2: underkända tecken kan skickas till omgranskning i granskningsläget (app/granska.html).
// Sidans eget modulskript körs i Node mot en minimal låtsas-DOM, så testet behöver ingen webbläsare.

const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROT = path.join(__dirname, '..');
const HTML = fs.readFileSync(path.join(ROT, 'app', 'granska.html'), 'utf8');
const Granska = require('../app/granska.js');

// --- Låtsas-DOM ---

class Element {
  constructor(id, hidden) {
    this.id = id; this.hidden = hidden; this.disabled = false; this.textContent = ''; this.value = '';
    this.checked = false; this.children = []; this.lyssnare = {}; this.attribut = {};
  }
  addEventListener(typ, f) { (this.lyssnare[typ] = this.lyssnare[typ] || []).push(f); }
  append(...b) { this.children.push(...b); }
  replaceChildren() { this.children = []; }
  setAttribute(k, v) { this.attribut[k] = v; }
  focus() { Element.fokus = this.id; }
  scrollIntoView() {}
}

async function startaSida() {
  const delar = HTML.match(/<script type="module">([\s\S]*?)<\/script>/);
  assert.ok(delar, 'modulskriptet finns');
  // Sidans två importer (ritaren och motorn) byts mot låtsasversioner som sandlådan ger.
  const kod = delar[1]
    .replace(/^import \{ TeckenScen \}.*$/m, "const TeckenScen = class { constructor() { throw new Error('ingen canvas'); } };")
    .replace(/^import \{ Tecken, Kontroll, laddaRecept \}.*$/m, 'const { Tecken, Kontroll, laddaRecept } = motor;');
  assert.doesNotMatch(kod, /^import\s/m, 'alla importer i sidans skript är ersatta');
  const element = {};
  const lagring = new Map();
  const dok = {
    body: { dataset: {}, append() {} },
    getElementById(id) {
      const m = HTML.match(new RegExp('<[^>]*\\sid="' + id + '"[^>]*>'));
      assert.ok(m, 'elementet #' + id + ' finns i granska.html');
      if (!element[id]) element[id] = new Element(id, /\shidden[\s>]/.test(m[0]));
      return element[id];
    },
    querySelectorAll() { return []; },
    querySelector() { return null; },
    createElement() { return new Element('', false); },
  };
  const recept = { a: { ord: 'Apa' }, b: { ord: 'Bil' }, c: { ord: 'Cykel' } };
  const sandlada = {
    document: dok,
    localStorage: { getItem: (k) => (lagring.has(k) ? lagring.get(k) : null), setItem: (k, v) => lagring.set(k, String(v)) },
    motor: {
      Tecken: { kompilera: () => ({ total: 1 }) },
      Kontroll: { huvudUndan: () => ({}) },
      laddaRecept: () => Promise.resolve({ recept }),
    },
    performance: { now: () => 0 },
    requestAnimationFrame() {},
    fetch: () => Promise.reject(new Error('ingen fil')),
    navigator: {}, URL, Blob, setTimeout, console,
  };
  sandlada.window = sandlada;
  sandlada.Granska = Granska;
  vm.runInNewContext(kod, sandlada);
  for (let i = 0; i < 200 && dok.body.dataset.klar !== 'ja'; i++) await new Promise((r) => setImmediate(r));
  assert.strictEqual(dok.body.dataset.klar, 'ja', 'sidan startade');
  const $ = (id) => dok.getElementById(id);
  return {
    $,
    sparat: () => JSON.parse(lagring.get('passa-tecknet-granskning')),
    klicka(id) { const e = $(id); if (!e.disabled) for (const f of e.lyssnare.click || []) f(); },
    tvingaKlick(id) { for (const f of $(id).lyssnare.click || []) f(); },
    skrivNamn(n) { $('namn').value = n; for (const f of $('namn').lyssnare.input || []) f(); },
    valj(id) { $('tecknval').value = id; for (const f of $('tecknval').lyssnare.change || []) f(); },
    historik: () => $('historik').children.map((li) => li.textContent),
  };
}

test('F2-omgranskning: knappen syns bara för underkända tecken', async () => {
  const s = await startaSida();
  s.skrivNamn('Anna');
  assert.strictEqual(s.$('skickaom').hidden, true, 'ogranskat utkast');
  s.klicka('godkann');
  assert.strictEqual(s.$('skickaom').hidden, true, 'godkänt');
  s.valj('b');
  s.$('kommentar').value = 'Fel handform';
  s.klicka('underkann');
  assert.strictEqual(s.$('skickaom').hidden, false, 'underkänt');
  s.valj('a');
  assert.strictEqual(s.$('skickaom').hidden, true, 'byte till godkänt tecken');
  s.valj('b');
  assert.strictEqual(s.$('skickaom').hidden, false, 'tillbaka till underkänt tecken');
  s.klicka('skickaom');
  assert.strictEqual(s.$('skickaom').hidden, true, 'skickat tecken är inte längre underkänt');
});

test('F2-omgranskning: bara den som underkände kan besluta efter omgranskningen', async () => {
  const s = await startaSida();
  assert.deepStrictEqual(s.historik(), []);
  assert.strictEqual(s.$('histtom').hidden, false);

  // Skicka kräver namn och ett underkänt tecken.
  s.$('kommentar').value = 'Rörelsen är fel';
  s.skrivNamn('Anna');
  s.klicka('underkann');
  s.skrivNamn('');
  s.klicka('skickaom');
  assert.match(s.$('meddelande').textContent, /namn/);
  assert.strictEqual(s.sparat().tecken.a.status, 'underkant');

  s.skrivNamn('Anna');
  s.klicka('skickaom');
  let post = s.sparat().tecken.a;
  assert.strictEqual(post.status, 'granskat');
  assert.strictEqual(post.omgranskas, 'Anna');
  assert.match(s.$('meddelande').textContent, /skickat till omgranskning/);
  assert.match(s.$('meddelande').textContent, /Anna/);
  assert.match(s.$('tecknstatus').textContent, /skickat till omgranskning/);
  assert.strictEqual(s.$('omgranskas').hidden, false);
  assert.match(s.$('omgranskas').textContent, /Anna/);
  assert.strictEqual(s.$('godkann').disabled, false, 'Anna får besluta');
  assert.strictEqual(s.$('underkann').disabled, false);

  // Historiken visar båda besluten.
  assert.strictEqual(s.$('histtom').hidden, true);
  const hist = s.historik();
  assert.strictEqual(hist.length, 2);
  assert.match(hist[0], /Anna underkände tecknet.*Rörelsen är fel/);
  assert.match(hist[1], /Anna skickade tecknet till omgranskning/);

  // En annan granskare: besluten är avstängda och sidan säger varför.
  s.skrivNamn('Bo');
  for (const k of ['godkann', 'underkann', 'bedommun']) assert.strictEqual(s.$(k).disabled, true, k + ' ska vara avstängd');
  assert.match(s.$('omgranskas').textContent, /omgranskas? av Anna|granskas om av Anna/);
  assert.match(s.$('omgranskas').textContent, /avstängda/);

  // Även om ett klick ändå kommer fram avvisar logiken det, och meddelandet säger varför.
  s.tvingaKlick('godkann');
  assert.strictEqual(s.sparat().tecken.a.status, 'granskat');
  assert.match(s.$('meddelande').textContent, /omgranskas av Anna/);
  s.$('kommentar').value = 'Nej';
  s.tvingaKlick('underkann');
  assert.strictEqual(s.sparat().tecken.a.status, 'granskat');

  // Byter man tecken och tillbaka gäller låset fortfarande.
  s.valj('b');
  assert.strictEqual(s.$('godkann').disabled, false, 'andra tecken är inte låsta');
  assert.strictEqual(s.$('omgranskas').hidden, true);
  s.valj('a');
  assert.strictEqual(s.$('godkann').disabled, true);

  // Anna kan godkänna igen. Låset släpps och historiken växer.
  s.skrivNamn('Anna');
  assert.strictEqual(s.$('godkann').disabled, false);
  s.klicka('godkann');
  post = s.sparat().tecken.a;
  assert.strictEqual(post.status, 'godkant');
  assert.strictEqual(post.omgranskas, undefined);
  assert.strictEqual(s.$('omgranskas').hidden, true);
  assert.strictEqual(s.historik().length, 3);
  assert.match(s.historik()[2], /Anna godkände tecknet/);
});

test('F2-omgranskning: omgranskat tecken kan underkännas igen av samma granskare', async () => {
  const s = await startaSida();
  s.skrivNamn('Anna');
  s.$('kommentar').value = 'Första felet';
  s.klicka('underkann');
  s.klicka('skickaom');
  s.$('kommentar').value = 'Fortfarande fel';
  s.klicka('underkann');
  const post = s.sparat().tecken.a;
  assert.strictEqual(post.status, 'underkant');
  assert.strictEqual(post.kommentar, 'Fortfarande fel');
  assert.strictEqual(s.$('skickaom').hidden, false, 'kan skickas igen');
  assert.deepStrictEqual(Granska.historik(s.sparat(), 'a').map((h) => h.beslut), ['underkant', 'omgranskning', 'underkant']);
});
