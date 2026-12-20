// R10 (sprint 79): kort blixt över skärmen vid rätt och fel i spelet (app/index.html).
// Mint med RÄTT! och korall med FEL!, cirka 400 ms, tar inte emot klick, ingen animation vid
// prefers-reduced-motion. Beskedet läses upp i aria-live-området #aterkoppling.
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const html = fs.readFileSync(path.join(__dirname, '..', 'app', 'index.html'), 'utf8');
const design = fs.readFileSync(path.join(__dirname, '..', 'app', 'design.css'), 'utf8');

// Plockar ut en CSS-regel ur index.html (första förekomsten av väljaren följd av {).
function regel(valjare) {
  const i = html.indexOf(valjare + '{');
  assert.ok(i >= 0, `regeln ${valjare} saknas`);
  return html.slice(i, html.indexOf('}', i) + 1);
}

// Funktionen visaBlixt som text.
function blixtKod() {
  const i = html.indexOf('function visaBlixt(');
  assert.ok(i >= 0, 'visaBlixt saknas');
  return html.slice(i, html.indexOf('\n  }\n', i));
}

test('blixtelementet ligger direkt i body, dolt för skärmläsare och dolt från början', () => {
  const m = html.match(/<\/main>\s*(?:<!--[^>]*-->\s*)?<div id="blixt"[^>]*><\/div>/);
  assert.ok(m, 'div#blixt ska ligga direkt efter </main> i body');
  const tagg = m[0].slice(m[0].indexOf('<div'));
  assert.match(tagg, /class="blixt"/);
  assert.match(tagg, /aria-hidden="true"/);
  assert.match(tagg, /\bhidden\b/);
});

test('blixten täcker skärmen och tar inte emot klick', () => {
  const r = regel('.blixt');
  assert.match(r, /position:fixed/);
  assert.match(r, /inset:0/);
  assert.match(r, /pointer-events:none/);
  assert.match(r, /place-items:center/);
});

test('rätt är mint och fel korall, med svart text och god kontrast', () => {
  assert.match(regel('.blixt.ratt'), /background:var\(--mint\)/);
  assert.match(regel('.blixt.fel'), /background:var\(--korall\)/);
  assert.match(regel('.blixt'), /color:var\(--black\)/);
  // Variablerna finns i designsystemet.
  const varde = (namn) => design.match(new RegExp(`--${namn}:(#[0-9a-f]{6})`, 'i'))[1];
  const lum = (hex) => {
    const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  };
  const kontrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const svart = varde('black');
  for (const bakgrund of ['mint', 'korall']) {
    assert.ok(kontrast(svart, varde(bakgrund)) >= 4.5, `svart text på ${bakgrund} ska klara 4,5:1`);
  }
});

test('animationen tar cirka 400 ms och tonar ut', () => {
  for (const v of ['.blixt.ratt', '.blixt.fel']) assert.match(regel(v), /animation:blixt-in-ut 400ms/);
  const kf = html.slice(html.indexOf('@keyframes blixt-in-ut'));
  assert.match(kf, /^@keyframes blixt-in-ut\{0%\{opacity:0[^}]*\}[^@]*100%\{opacity:0/);
});

test('vid prefers-reduced-motion körs ingen animation och blixten visas inte', () => {
  const m = html.match(/@media \(prefers-reduced-motion: reduce\)\{([^}]*\.blixt[^}]*)\}/);
  assert.ok(m, 'media-regeln för .blixt saknas');
  assert.match(m[1], /animation:none/);
  assert.match(m[1], /display:none/);
  // Även i koden: ingen blixt vid minskad rörelse.
  const kod = blixtKod();
  assert.match(kod, /prefers-reduced-motion: reduce/);
  assert.match(kod, /if \(lugn\) return;/);
});

test('visaBlixt sätter text och klass och tar bort blixten efteråt', () => {
  const kod = blixtKod();
  assert.match(kod, /ratt \? 'RÄTT!' : 'FEL!'/);
  assert.match(kod, /'blixt ' \+ \(ratt \? 'ratt' : 'fel'\)/);
  assert.match(kod, /addEventListener\('animationend'/);
  assert.match(kod, /setTimeout\(gom, 450\)/);
  assert.match(kod, /b\.hidden = true/);
});

test('svarskoden visar blixten och skriver beskedet i aria-live-området', () => {
  assert.match(html, /<p id="aterkoppling" role="status" aria-live="polite" aria-atomic="true"><\/p>/);
  const i = html.indexOf('function valt(');
  const valt = html.slice(i, html.indexOf('\n  }\n', i));
  assert.match(valt, /a\.textContent = res\.ratt \? `✓ Rätt! [^`]*` : `✗ Fel, det var «\$\{recept\[res\.facit\]\.ord\}»`/);
  assert.match(valt, /visaBlixt\(res\.ratt\)/);
  // Blixten kommer efter att beskedet skrivits, i samma svarsflöde som ljudet.
  assert.ok(valt.indexOf('visaBlixt(') > valt.indexOf("a.textContent ="));
  assert.ok(valt.indexOf('visaBlixt(') > valt.indexOf('Ljud.spela'));
});
