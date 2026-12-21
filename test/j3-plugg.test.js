// J3: Pluggkort visar hur många tecken som sitter.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const rot = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(rot, 'app', 'plugg.html'), 'utf8');
const P = require(path.join(rot, 'app', 'plugg.js'));

/** Kör räknaren ur plugg.html med ett falskt element. */
function j3(lador) {
  const start = html.indexOf('/** J3: texten i räknaren');
  const slut = html.indexOf('\n    }\n', html.indexOf('function visaSitter()')) + 6;
  assert.ok(start > 0 && slut > start, 'J3-blocket finns i plugg.html');
  const tecken = ['a1', 'a2', 'a3', 'b1', 'b2', 'c1'].map((id) => ({ id }));
  const el = { 'sitter-raknare': { textContent: '' } };
  const sparat = { lador };
  const ctx = vm.createContext({ P, sparat, tecken, $: (id) => el[id] });
  const r = vm.runInContext(`${html.slice(start, slut)}\n;({ visaSitter, sitterText, satt: (l) => { sparat.lador = l; } })`, ctx);
  return Object.assign(r, { el });
}

const kort = (id, lada) => ({ id, lada, nasta: 0 });

test('J3: räknaren visar antalSomSitter, till exempel 12 tecken sitter', () => {
  const r = j3([kort('a1', 2), kort('a2', 3), kort('b1', 1)]);
  r.visaSitter();
  assert.strictEqual(r.el['sitter-raknare'].textContent, '2 tecken sitter');
  assert.strictEqual(r.sitterText(12), '12 tecken sitter');
});

test('J3: räknaren räknar ett tecken som sitter åt båda hållen en gång', () => {
  const r = j3([kort('a1', 2), kort('a1|ord-tecken', 3), kort('a2|ord-tecken', 4)]);
  r.visaSitter();
  assert.strictEqual(r.el['sitter-raknare'].textContent, '1 tecken sitter');
});

test('J3: räknaren uppdateras efter varje svar', () => {
  const r = j3([kort('a1', 1)]);
  r.visaSitter();
  assert.strictEqual(r.el['sitter-raknare'].textContent, '0 tecken sitter');
  r.satt([kort('a1', 2)]); // ett rätt svar flyttar kortet till låda 2
  r.visaSitter();
  assert.strictEqual(r.el['sitter-raknare'].textContent, '1 tecken sitter');
});
