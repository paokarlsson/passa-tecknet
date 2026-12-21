'use strict';
// G9: dagens tecken på vinnarskärmen (app/dagens.js) och M6: länk till om.html i startvyn.
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROT = path.join(__dirname, '..');
const { dagensTecken, kandidater } = require('../app/dagens.js');
const tecken = JSON.parse(fs.readFileSync(path.join(ROT, 'data', 'tecken.json'), 'utf8'));
const granskning = JSON.parse(fs.readFileSync(path.join(ROT, 'data', 'granskning.json'), 'utf8'));
const html = fs.readFileSync(path.join(ROT, 'app', 'index.html'), 'utf8');

test('samma datum ger samma tecken, även med olika klockslag och format', () => {
  const a = dagensTecken(tecken, new Date(2026, 11, 21, 0, 5), granskning);
  const b = dagensTecken(tecken, new Date(2026, 11, 21, 23, 55), granskning);
  const c = dagensTecken(tecken, '2026-12-21', granskning);
  assert.ok(a && typeof a.id === 'string' && Object.prototype.hasOwnProperty.call(tecken, a.id));
  assert.deepStrictEqual(a, b);
  assert.deepStrictEqual(a, c);
  assert.deepStrictEqual(dagensTecken(tecken, '2026-12-21', granskning), c);
});

test('olika dagar ger olika tecken (inom ett varv), och alla valbara tecken kommer i tur', () => {
  const n = kandidater(tecken, granskning).length;
  assert.ok(n >= 2);
  const sedda = new Set();
  const start = new Date(2026, 0, 1);
  for (let i = 0; i < n; i++) {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i, 12);
    const v = dagensTecken(tecken, d, granskning);
    assert.ok(!sedda.has(v.id), `dag ${i} upprepar ${v.id}`);
    sedda.add(v.id);
  }
  assert.strictEqual(sedda.size, n);
  // Två dagar i rad är alltid olika, också över ett års- och månadsskifte.
  assert.notStrictEqual(dagensTecken(tecken, '2026-12-31').id, dagensTecken(tecken, '2027-01-01').id);
  assert.notStrictEqual(dagensTecken(tecken, '2026-12-21').id, dagensTecken(tecken, '2026-12-22').id);
});

test('bara godkända tecken och utkast kan väljas, och glosan är ordet', () => {
  const t = { a: { ord: 'äpple' }, b: { ord: 'boll' }, c: { ord: 'cykel' }, d: { ord: 'dörr' } };
  const g = { tecken: { a: { status: 'godkant' }, b: { status: 'utkast' }, c: { status: 'avvisat' } } };
  assert.deepStrictEqual(kandidater(t, g), ['a', 'b', 'd']);
  for (let i = 1; i <= 20; i++) {
    const v = dagensTecken(t, `2026-03-${String(i).padStart(2, '0')}`, g);
    assert.notStrictEqual(v.id, 'c');
    assert.strictEqual(v.glosa, t[v.id].ord);
  }
  assert.strictEqual(dagensTecken({ x: {} }, '2026-01-01').glosa, 'x');
  assert.strictEqual(dagensTecken({}, '2026-01-01'), null);
  assert.strictEqual(dagensTecken(t, 'inget datum'), null);
  assert.strictEqual(dagensTecken(t, new Date(NaN)), null);
});

test('vinnarkortet visar dagens tecken med figur och glosa och följer minskad rörelse', () => {
  const borjan = html.indexOf('<section class="kort vinnarkort"');
  assert.ok(borjan > 0);
  const kort = html.slice(borjan, html.indexOf('</section>', borjan));
  assert.match(kort, /id="dagens"/);
  assert.match(kort, /<canvas id="dagens-duk"/);
  assert.match(kort, /id="dagens-glosa"/);
  assert.match(html, /<script src="\.\/dagens\.js"><\/script>/);
  assert.match(html, /Dagens\.dagensTecken\(recept, new Date\(\), granskning\)/);
  assert.match(html, /\$\('dagens-glosa'\)\.textContent = dagensVal\.glosa/);
  assert.match(html, /visaDagens\(\);/);
  // Vid minskad rörelse visas en stillbild; tecknet spelas bara när någon trycker.
  const fn = html.slice(html.indexOf('function visaDagens'), html.indexOf('function startaSpel'));
  assert.match(fn, /prefers-reduced-motion: reduce/);
  assert.match(fn, /if \(lugn\) dagensRita\(/);
  assert.ok(require('../app/sw.js').FILER.includes('./dagens.js'));
});

test('M6: startvyn har en synlig länk till om.html', () => {
  const start = html.slice(html.indexOf('<div id="start"'), html.indexOf('<div id="passa"'));
  const m = start.match(/<a[^>]*href="\.\/om\.html"[^>]*>([^<]+)<\/a>/);
  assert.ok(m, 'ingen länk till om.html i startvyn');
  assert.ok(m[1].trim().length > 0);
  assert.ok(!/<a[^>]*href="\.\/om\.html"[^>]*\bhidden\b/.test(start));
});
