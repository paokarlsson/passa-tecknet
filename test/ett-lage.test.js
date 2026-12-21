'use strict';
// K-0114: spelet har bara läget Passa tecknet. Text- och modultest.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const APP = path.join(__dirname, '..', 'app');
const html = fs.readFileSync(path.join(APP, 'index.html'), 'utf8');
const sw = fs.readFileSync(path.join(APP, 'sw.js'), 'utf8');
const S = require('../app/spel.js');

test('K-0114: modulen och testerna för Hemligt uppdrag är raderade', () => {
  for (const fil of ['app/hemligt.js', 'test/g10-hemligt.test.js', 'test/g10-spel.test.js']) {
    assert.ok(!fs.existsSync(path.join(__dirname, '..', fil)), `${fil} ska inte finnas`);
  }
});

test('K-0114: index.html har inget lägesval och ingen vy #hemligt', () => {
  assert.doesNotMatch(html, /id="lage"/);
  assert.doesNotMatch(html, /for="lage"/);
  assert.doesNotMatch(html, /id="lage-text"/);
  assert.doesNotMatch(html, /id="hemligt/);
  assert.doesNotMatch(html, /hemligt\.js/);
  assert.doesNotMatch(html, /\bHm\./);
  assert.doesNotMatch(html, /window\.Hemligt|startaHemligt|hemligtPassa|arHemligt|__hemligt/);
  const vyer = /const VYER = \[([^\]]*)\]/.exec(html);
  assert.ok(vyer, 'VYER finns');
  assert.doesNotMatch(vyer[1], /hemligt/);
  // Sorten är kvar som enda rullista i valet av nivå och sort.
  assert.match(html, /<select id="sort"/);
  assert.strictEqual((html.match(/<select/g) || []).length, 1);
});

test('K-0114: sw.js nämner inte de borttagna modulerna', () => {
  assert.doesNotMatch(sw, /hemligt/i);
  assert.doesNotMatch(sw, /stafett|viskleken/i);
});

test('K-0114: Starta startar alltid Passa tecknet', () => {
  const i = html.indexOf('function startaSpel()');
  assert.ok(i > 0);
  const kropp = html.slice(i, html.indexOf('\n  }\n', i));
  assert.match(kropp, /S\.nyttSpel\(/);
  assert.doesNotMatch(kropp, /hemligt|lage/i);
});

const recept = () => ({
  a: { ord: 'A', form: 'f1' }, b: { ord: 'B', form: 'f2' }, c: { ord: 'C', form: 'f3' },
  d: { ord: 'D', form: 'f4' }, e: { ord: 'E', form: 'f5' },
});

test('K-0114: en sparad match med gammalt läge öppnas som Passa tecknet utan undantag', () => {
  const spel = S.nyttSpel({ recept: recept(), slump: S.skapaSlump(5), rundor: 4, spelare: ['Ada', 'Bo'], bomb: true });
  S.nastaFraga(spel);
  const ren = JSON.parse(JSON.stringify(S.sparaSpel(spel, 0)));
  assert.ok(!('lage' in ren), 'nya matcher sparar inget läge');
  for (const lage of ['hemligt', 'stafett', 'viskleken', 'okant', 42, null, { x: 1 }, ['passa']]) {
    const data = { ...ren, lage, hemligt: { fas: 'spelar' } };
    let laddat;
    assert.doesNotThrow(() => { laddat = S.laddaSpel(data, { recept: recept(), slump: S.skapaSlump(1) }); });
    assert.ok(laddat, `lage ${JSON.stringify(lage)} ska öppnas`);
    assert.deepStrictEqual(laddat.spelare.map((s) => s.namn), ['Ada', 'Bo']);
    assert.ok(laddat.fraga && laddat.fraga.tecken === spel.fraga.tecken, 'frågan är en vanlig Passa tecknet-fråga');
    assert.ok(!('lage' in laddat) && !('hemligt' in laddat), 'inget läge följer med in i spelet');
    assert.deepStrictEqual(S.sparaSpel(laddat, 0), ren, 'sparas om som en vanlig Passa tecknet-match');
  }
});
