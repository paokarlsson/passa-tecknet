// J3: Pluggkort visar hur många tecken som sitter och låser ämnen som oppnaKategorier inte släpper.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const rot = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(rot, 'app', 'plugg.html'), 'utf8');
const P = require(path.join(rot, 'app', 'plugg.js'));

/** Minimalt element med det som J3-koden använder. */
function element() {
  const attr = {};
  const klasser = new Set();
  return {
    textContent: '', hidden: false, disabled: false, checked: false,
    setAttribute(k, v) { attr[k] = String(v); },
    removeAttribute(k) { delete attr[k]; },
    getAttribute(k) { return k in attr ? attr[k] : null; },
    classList: {
      toggle(k, pa) { if (pa) klasser.add(k); else klasser.delete(k); },
      contains(k) { return klasser.has(k); },
    },
  };
}

/** Kör J3-blocket ur plugg.html med falska element. */
function j3(lador, valdaLista) {
  const start = html.indexOf('// J3: låsta ämnen.');
  const slut = html.indexOf('\n    }\n', html.indexOf('function visaLas()')) + 6;
  assert.ok(start > 0 && slut > start, 'J3-blocket finns i plugg.html');
  const kod = html.slice(start, slut);
  const tecken = [
    { id: 'a1', kategori: 'A' }, { id: 'a2', kategori: 'A' }, { id: 'a3', kategori: 'A' },
    { id: 'b1', kategori: 'B' }, { id: 'b2', kategori: 'B' },
    { id: 'c1', kategori: 'C' },
  ];
  const kategorier = ['A', 'B', 'C'];
  const namn = { A: 'Familj', B: 'Mat', C: 'Djur' };
  const el = { 'sitter-raknare': element() };
  const sparat = { lador: lador, valda: valdaLista };
  const ctx = vm.createContext({ P, sparat, tecken, kategorier, namn, valda: new Set(valdaLista), $: (id) => el[id] });
  const r = vm.runInContext(`${kod}\n;({ kortRad, kryss, lasMarken, visaSitter, visaLas, aktiva, sitterText, satt: (l) => { sparat.lador = l; } })`, ctx);
  for (const k of kategorier) { r.kortRad[k] = element(); r.kryss[k] = element(); r.lasMarken[k] = element(); }
  return Object.assign(r, { el });
}

const kort = (id, lada) => ({ id, lada, nasta: 0 });

test('J3: räknaren står överst i plugg.html och är en statusrad', () => {
  const m = html.match(/<p id="sitter-raknare"([^>]*)>/);
  assert.ok(m, 'räknaren finns');
  assert.match(m[1], /role="status"/);
  assert.ok(html.indexOf('id="sitter-raknare"') < html.indexOf('id="kategoriform"'), 'räknaren står före ämnena');
  assert.ok(html.indexOf('id="sitter-raknare"') < html.indexOf('id="ovning"'), 'räknaren står före övningen');
});

test('J3: räknaren visar antalSomSitter, till exempel 12 tecken sitter', () => {
  const r = j3([kort('a1', 2), kort('a2', 3), kort('b1', 1)], ['A']);
  r.visaSitter();
  assert.strictEqual(r.el['sitter-raknare'].textContent, '2 tecken sitter');
  assert.strictEqual(r.sitterText(12), '12 tecken sitter');
});

test('J3: räknaren räknar ett tecken som sitter åt båda hållen en gång', () => {
  const r = j3([kort('a1', 2), kort('a1|ord-tecken', 3), kort('a2|ord-tecken', 4)], ['A']);
  r.visaSitter();
  assert.strictEqual(r.el['sitter-raknare'].textContent, '1 tecken sitter');
});

test('J3: räknaren uppdateras efter varje svar (bokfor anropar visaSitter)', () => {
  const bokfor = html.match(/function bokfor\(ratt\) \{[\s\S]*?\n    \}/)[0];
  assert.ok(bokfor.indexOf('visaSitter()') > bokfor.indexOf('sparat.lador = P.uppdateraLador'), 'räknaren uppdateras efter att lådorna ändrats');
  const r = j3([kort('a1', 1)], ['A']);
  r.visaSitter();
  assert.strictEqual(r.el['sitter-raknare'].textContent, '0 tecken sitter');
  r.satt([kort('a1', 2)]); // ett rätt svar flyttar kortet till låda 2
  r.visaSitter();
  assert.strictEqual(r.el['sitter-raknare'].textContent, '1 tecken sitter');
  // visa() (som körs efter varje kort) anropar också räknaren och låsningen.
  const visa = html.match(/function visa\(\) \{[\s\S]*?\n    \}/)[0];
  assert.match(visa, /visaSitter\(\);/);
  assert.match(visa, /visaLas\(\);/);
});

test('J3: ämnen som oppnaKategorier inte släpper är låsta, går inte att välja och förklaras', () => {
  // Inget sitter: bara första ämnet är öppet.
  const r = j3([], ['A', 'B', 'C']);
  r.visaLas();
  assert.strictEqual(r.kryss.A.disabled, false);
  assert.strictEqual(r.kryss.A.checked, true);
  assert.strictEqual(r.kortRad.A.classList.contains('last'), false);
  assert.strictEqual(r.lasMarken.A.hidden, true);
  assert.strictEqual(r.kryss.A.getAttribute('aria-label'), null);
  for (const k of ['B', 'C']) {
    assert.strictEqual(r.kryss[k].disabled, true, k + ' går inte att välja');
    assert.strictEqual(r.kryss[k].checked, false, k + ' är inte ikryssat');
    assert.ok(r.kortRad[k].classList.contains('last'), k + ' är märkt låst');
    assert.strictEqual(r.lasMarken[k].hidden, false, k + ' visar låsmärket');
  }
  assert.strictEqual(r.kryss.B.getAttribute('aria-label'), 'Mat, låst. Öppnas när mer än hälften av tecknen i Familj sitter.');
  assert.strictEqual(r.kryss.C.getAttribute('aria-label'), 'Djur, låst. Öppnas när mer än hälften av tecknen i Mat sitter.');
  // Låsta ämnen övas inte även om de var valda.
  assert.deepStrictEqual([...r.aktiva()], ['A']);

  // Två av tre i A sitter: B öppnas, C är fortfarande låst.
  r.satt([kort('a1', 2), kort('a2', 2)]);
  r.visaLas();
  assert.strictEqual(r.kryss.B.disabled, false);
  assert.strictEqual(r.kortRad.B.classList.contains('last'), false);
  assert.strictEqual(r.kryss.B.getAttribute('aria-label'), null);
  assert.strictEqual(r.kryss.C.disabled, true);
  assert.deepStrictEqual([...r.aktiva()], ['A', 'B']);
});

test('J3: låsta ämnen är kopplade till övningen och ändringen av kryss', () => {
  assert.match(html, /if \(box\.disabled\) return;/);
  assert.match(html, /const valdaTecken = \(\) => [^\n]*oppna\.has\(t\.kategori\)/);
  assert.match(html, /P\.omgang\(allaKort\(nu\), nu, aktiva\(\)\)/);
  assert.match(html, /if \(!aktiva\(\)\.length\)/);
  // Låsmärket använder låsikonen från ikoner.js när den finns, och är dolt för skärmläsare
  // (det tillgängliga namnet sitter på kryssrutan).
  assert.match(html, /I\.namn\.includes\('las'\) \? I\.svg\('las'\)/);
  assert.match(html, /las\.setAttribute\('aria-hidden', 'true'\)/);
});
