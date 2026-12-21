// L8: vänsterhänt och fart från app/installningar.js kopplas in i spelet (index.html) och Pluggkort (plugg.html).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const las = (f) => fs.readFileSync(path.join(__dirname, '..', 'app', f), 'utf8');
const SIDOR = { 'index.html': las('index.html'), 'plugg.html': las('plugg.html') };
const RENDER = fs.readFileSync(path.join(__dirname, '..', 'motor', 'render3d.js'), 'utf8');

/** Etiketten för ett id: <label for="id"> eller en <label> som omsluter elementet. */
function harEtikett(html, id) {
  if (new RegExp(`<label[^>]*\\bfor="${id}"`).test(html)) return true;
  return new RegExp(`<label[^>]*>(?:(?!</label>)[\\s\\S])*\\bid="${id}"`).test(html);
}

for (const [namn, html] of Object.entries(SIDOR)) {
  test(`${namn}: laddar installningar.js före sidans skript och läser valen med las()`, () => {
    const i = html.indexOf('<script src="./installningar.js"></script>');
    assert.ok(i >= 0, 'installningar.js laddas');
    assert.ok(i < html.indexOf('<script type="module">'), 'före modulskriptet');
    assert.match(html, /window\.Installningar/);
    assert.match(html, /Inst\.las\(\)/);
  });

  test(`${namn}: valen sparas med installningar.js`, () => {
    assert.match(html, /Inst\.spara\([^)]*\{\s*vansterhant:\s*vansterhantVal\.checked\s*\}/);
    assert.match(html, /Inst\.spara\([^)]*\{\s*fart:\s*v\s*\}/);
  });

  test(`${namn}: kryssrutan Vänsterhänt och fartreglaget har etiketter och är vanliga formulärkontroller`, () => {
    assert.match(html, /<input type="checkbox" id="vansterhant">/);
    assert.match(html, /<input type="range" id="fartreglage" min="0\.5" max="1\.5"/);
    assert.ok(harEtikett(html, 'vansterhant'), 'Vänsterhänt har label');
    assert.ok(harEtikett(html, 'fartreglage'), 'fartreglaget har label');
    assert.match(html, /<label[^>]*for="vansterhant"[^>]*>[\s\S]*?Vänsterhänt[\s\S]*?<\/label>/);
    assert.match(html, /<label for="fartreglage">Fart/);
    // Inbyggda input-element går att använda med tangentbord; inget tabindex="-1" på dem.
    assert.doesNotMatch(html, /id="(vansterhant|fartreglage)"[^>]*tabindex="-1"/);
    assert.match(html, /<fieldset id="installningar">\s*<legend>Inställningar<\/legend>/);
  });

  test(`${namn}: vänsterhänt speglar via val.spegel och farten multiplicerar uppspelningen`, () => {
    assert.match(html, /installningar\.vansterhant[\s\S]{0,40}val\.spegel = true/);
    assert.match(html, /\*\s*installningar\.fart/);
  });
}

test('index.html: farten multipliceras med nivåns och sortens fart, spegeln kombineras med Spegeln-sorten', () => {
  const html = SIDOR['index.html'];
  assert.match(html, /const totFart = fart \* sv\.fart \* installningar\.fart;/);
  assert.match(html, /t \+ dt \* totFart/);
  assert.match(html, /if \(!!sv\.spegel !== !!installningar\.vansterhant\) val\.spegel = true;/);
});

test('plugg.html: tiden går med inställningens fart', () => {
  assert.match(SIDOR['plugg.html'], /tid = Math\.min\(slut, tid \+ dt \* installningar\.fart\)/);
});

test('val.spegel använder Tecken.speglaPose i motorn (samma spegling som Spegeln-sorten)', () => {
  assert.match(RENDER, /if \(val\.spegel\) \{[^}]*speglaPose/);
});

test('installningar.js finns i service workerns lista så att den fungerar offline', () => {
  assert.match(las('sw.js'), /'\.\/installningar\.js'/);
});

// Beteende: samma kod som i sidornas slinga, körd mot installningar.js med en minneslagring.
test('beteende: sparade val ger spegling och ändrad uppspelningstakt', () => {
  const I = require('../app/installningar.js');
  const m = new Map();
  const lagring = { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
  I.spara(lagring, { vansterhant: true, fart: 0.5 });
  const inst = I.las(lagring);
  const spegel = (sortSpegel) => !!sortSpegel !== !!inst.vansterhant;
  assert.equal(spegel(false), true, 'vänsterhänt speglar i Vanlig');
  assert.equal(spegel(true), false, 'Spegeln speglar tillbaka');
  const dt = 0.1, nivaFart = 1, sortFart = 1;
  assert.equal(dt * nivaFart * sortFart * inst.fart, 0.05);
});
