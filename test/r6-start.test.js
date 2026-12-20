// R6 (sista resten): index.html har ingen dubblerad bas-CSS, och theme-color följer paletten i ljust och mörkt läge.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const html = fs.readFileSync(path.join(__dirname, '..', 'app', 'index.html'), 'utf8');
const stil = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join('\n')
  .replace(/\/\*[\s\S]*?\*\//g, '');

// Selektorerna i en regel, en per rad (kommaseparerade listor delas upp).
const selektorer = [...stil.matchAll(/([^{}]+)\{[^{}]*\}/g)]
  .flatMap((m) => m[1].split(',').map((s) => s.trim()));

test('<style> i index.html saknar egna body- och h1-regler (de ligger i design.css)', () => {
  assert.ok(selektorer.length > 10, 'hittade inga CSS-regler');
  for (const namn of ['body', 'h1', 'main', 'footer', '#laddfel']) {
    assert.ok(!selektorer.includes(namn), `egen regel för ${namn} finns kvar i index.html`);
  }
  assert.doesNotMatch(stil, /(^|[}\s])body\s*\{/);
  assert.doesNotMatch(stil, /(^|[}\s])h1\s*\{/);
});

test('theme-color har en variant för ljust (#7ad3ff) och en för mörkt läge (#0f2a3d)', () => {
  const metor = [...html.matchAll(/<meta name="theme-color"[^>]*>/g)].map((m) => m[0]);
  assert.strictEqual(metor.length, 2);
  assert.ok(metor.some((m) => /content="#7ad3ff"/.test(m) && /media="\(prefers-color-scheme: light\)"/.test(m)));
  assert.ok(metor.some((m) => /content="#0f2a3d"/.test(m) && /media="\(prefers-color-scheme: dark\)"/.test(m)));
  assert.doesNotMatch(html, /#0f5e66/);
});

test('spel.js beskriver sällskapsspelet, inte den gamla rubriken "Vad betyder tecknet?"', () => {
  const spel = fs.readFileSync(path.join(__dirname, '..', 'app', 'spel.js'), 'utf8');
  assert.doesNotMatch(spel.slice(0, 400), /Vad betyder tecknet\?/);
  assert.match(spel.slice(0, 400), /Passa tecknet/);
});
