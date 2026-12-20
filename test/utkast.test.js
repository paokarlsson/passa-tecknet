'use strict';
// F4: utkastläget. Läser index.html och spel.js som text (som spel.test.js) och testar hjälparna i spel.js.
// Undantag: pluggvyn (Pluggkort) finns inte än (pausad) och testas därför inte här.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const ROT = path.join(__dirname, '..');
const las = (f) => fs.readFileSync(path.join(ROT, f), 'utf8');
const html = las('app/index.html');
const spelJs = las('app/spel.js');
const S = require('../app/spel.js');
const V = require('../motor/validera.js');

test('statusEtikett ger Utkast, maskinomvandlat, ogranskat för utkast', () => {
  assert.strictEqual(V.statusEtikett(null, 'hej'), 'Utkast, maskinomvandlat, ogranskat');
  assert.match(html, /id="status-etikett"[^>]*>Utkast, maskinomvandlat, ogranskat</);
});

test('spelvyn visar märket Utkast och lexikonlänken i ny flik, utan video eller iframe', () => {
  assert.match(html, /<span class="utkastmarke">Utkast<\/span>/);
  const a = html.match(/<a id="lexlank"[^>]*>([^<]*)<\/a>/);
  assert.ok(a, 'lexlank saknas');
  assert.strictEqual(a[1], 'Se tecknet i Svenskt teckenspråkslexikon');
  assert.match(a[0], /target="_blank"/);
  assert.match(a[0], /rel="noopener"/);
  for (const t of [html, spelJs]) {
    assert.doesNotMatch(t, /<video|<iframe|createElement\(['"](video|iframe)/i);
  }
  assert.match(html, /S\.arUtkast\(granskning, f\.tecken\)/, 'märket styrs av granskningen');
  assert.match(html, /S\.lexikonLank\(recept\[res\.facit\]\.lex\)/);
  assert.match(spelJs, /https:\/\/teckensprakslexikon\.su\.se\/ord\//);
});

test('arUtkast: saknad fil, saknad post och okänd status räknas som utkast', () => {
  const g = { tecken: { hej: { status: 'godkant' }, tack: { status: 'granskat' }, bil: { status: 'utkast' }, kaffe: { status: 'klar' } } };
  assert.strictEqual(S.arUtkast(null, 'hej'), true);
  assert.strictEqual(S.arUtkast(g, 'finnsinte'), true);
  assert.strictEqual(S.arUtkast(g, 'toString'), true);
  assert.strictEqual(S.arUtkast(g, 'bil'), true);
  assert.strictEqual(S.arUtkast(g, 'kaffe'), true);
  assert.strictEqual(S.arUtkast(g, 'hej'), false);
  assert.strictEqual(S.arUtkast(g, 'tack'), false);
});

test('lexikonLank pekar på teckensprakslexikon.su.se/ord/<lex> och godtar bara siffror', () => {
  assert.strictEqual(S.lexikonLank('00032'), 'https://teckensprakslexikon.su.se/ord/00032');
  assert.strictEqual(S.lexikonLank(undefined), null);
  assert.strictEqual(S.lexikonLank('javascript:alert(1)'), null);
  const recept = require('../data/tecken.json');
  for (const [id, r] of Object.entries(recept)) assert.ok(S.lexikonLank(r.lex), id + ' saknar giltigt lex');
});

test('sidfoten visar erkännandet av Stockholms universitet och licenslänken', () => {
  const om = html.match(/<footer class="sidfot">[\s\S]*?<\/footer>/);
  assert.ok(om, 'sidfoten saknas');
  assert.match(om[0], /Svenskt teckenspråkslexikon, Stockholms universitet/);
  assert.match(om[0], /href="https:\/\/creativecommons\.org\/licenses\/by-nc-sa\/4\.0\/"/);
  assert.match(om[0], /CC BY-NC-SA 4\.0/);
});

test('inställningen Dölj utkast finns, sparas i localStorage och filtrerar ordlistan', () => {
  assert.match(html, /<input type="checkbox" id="doljUtkast">\s*Dölj utkast/);
  assert.match(html, /localStorage\.setItem\(UTKASTNYCKEL/);
  assert.match(html, /localStorage\.getItem\(UTKASTNYCKEL\)/);
  assert.match(html, /S\.filtreraUtkast\(recept, granskning, doljUtkast\.checked\)/);
  const recept = { hej: {}, tack: {}, bil: {} };
  const g = { tecken: { hej: { status: 'godkant' }, tack: { status: 'granskat' } } };
  assert.deepStrictEqual(S.filtreraUtkast(recept, g, false), { recept, notis: null });
  const r = S.filtreraUtkast(recept, g, true);
  assert.deepStrictEqual(Object.keys(r.recept).sort(), ['hej', 'tack']);
  assert.strictEqual(r.notis, null);
});

test('Dölj utkast tömmer aldrig listan: då visas alla och en notis', () => {
  const recept = { hej: {}, tack: {} };
  const r = S.filtreraUtkast(recept, null, true);
  assert.strictEqual(r.recept, recept);
  assert.match(r.notis, /alla visas/);
  const g = { tecken: { hej: { status: 'godkant' } } };
  assert.strictEqual(S.filtreraUtkast(recept, g, true).recept, recept, 'ett tecken räcker inte för spelet');
});
