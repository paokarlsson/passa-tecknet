// Pluggkort: alla ämnen och alla tecken är öppna från början. Nivån styr bara ordningen.
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const P = require('../app/plugg.js');
const S = require('../app/spel.js');

const rot = path.join(__dirname, '..');
const las = (...f) => fs.readFileSync(path.join(rot, ...f), 'utf8');
const recept = JSON.parse(las('data', 'tecken.json'));
const omfang = JSON.parse(las('data', 'omfang.json'));
const NU = 1_000_000;

test('utan sparade kort är varje tecken i varje ämne nytt och går att öva', () => {
  const tecken = P.teckenMedNiva(recept, omfang);
  const kategorier = P.amnen(tecken, omfang).map((a) => a.id);
  const r = P.raknaPerKategori(tecken, []);
  for (const a of P.amnen(tecken, omfang)) assert.deepStrictEqual(r[a.id], { kan: 0, antal: a.antal }, a.id);
  assert.ok(P.kortForTecken(tecken, [], NU).every((k) => k.ny), 'alla tecken är nya');
  const ko = P.omgang(P.kortForTecken(tecken, [], NU), NU, kategorier, Infinity);
  assert.strictEqual(ko.length, Object.keys(recept).length);
  for (const k of kategorier) {
    assert.ok(P.omgang(P.kortForTecken(tecken, [], NU), NU, [k]).length > 0, `${k} går att öva direkt`);
  }
});

test('plugg.html har inget lås på ämnen eller nivåer', () => {
  const html = las('app', 'plugg.html');
  assert.doesNotMatch(html, /oppnaKategorier|ovningsTecken|lasmarke|box\.disabled/);
  assert.match(html, /P\.lattaForst\(tecken\)\.filter\(\(t\) => \(valda\.has\(t\.kategori\)/);
});

test('lattaForst lägger de lätta först och behåller annars ordningen', () => {
  const tecken = [{ id: 's', niva: 'svar' }, { id: 'l1', niva: 'latt' }, { id: 'm', niva: 'medel' }, { id: 'l2', niva: 'latt' }];
  assert.deepStrictEqual(P.lattaForst(tecken).map((t) => t.id), ['l1', 'l2', 'm', 's']);
  assert.strictEqual(tecken[0].id, 's', 'listan ändras inte på plats');
});

test('kort på tur kommer före nya kort i omgången', () => {
  const tecken = [...Array(30)].map((_, i) => ({ id: 't' + i, kategori: 'a' }));
  const lador = [{ id: 't29', lada: 3, nasta: NU - 1 }, { id: 't28', lada: 1, nasta: NU + 1 }];
  const ko = P.omgang(P.kortForTecken(tecken, lador, NU), NU, ['a']);
  assert.strictEqual(ko.length, 20);
  assert.strictEqual(ko[0].id, 't29');
  assert.ok(!ko.some((k) => k.id === 't28'), 'kortet är inte på tur');
});

test('nivågruppen härleds som i spelet (G12) ur omfang.json', () => {
  const tecken = P.teckenMedNiva(recept, omfang);
  assert.strictEqual(tecken.length, Object.keys(recept).length);
  for (const t of tecken) {
    assert.ok(['latt', 'medel', 'svar'].includes(t.niva), t.id);
    const n = S.nivaForTecken(omfang, t.id);
    if (!n) continue;
    const g = S.nivaForGrupp(P.NIVANAMN[t.niva], omfang.nivaer);
    assert.ok(n.niva >= g.min && n.niva <= g.max, `${t.id}: nivå ${n.niva} i ${t.niva}`);
  }
});
