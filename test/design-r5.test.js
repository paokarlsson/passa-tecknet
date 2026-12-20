// R5 (sprint 69): klistermärkesstil som i Kluriga kartan i app/design.css.
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const APP = path.join(__dirname, '..', 'app');
const css = fs.readFileSync(path.join(APP, 'design.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const rot = (/:root\{([^}]*)\}/.exec(css) || [])[1] || '';
const variabel = (n) => ((new RegExp(n + ':([^;]+);')).exec(rot) || [])[1];
/** Alla regler per selektor (som i tillganglighet.test.js), deklarationerna ihopslagna som text. */
const R = {};
for (const m of css.replace(/@media[^{]*\{|@font-face\{[^}]*\}/g, '').matchAll(/([^{}]+)\{([^}]*)\}/g)) {
  for (const sel of m[1].split(',')) R[sel.trim()] = (R[sel.trim()] ? R[sel.trim()] + ';' : '') + m[2];
}
const regel = (sel) => R[sel] || '';

test('R5: @font-face för Lilita One och Nunito med lokala filer och font-display:swap', () => {
  const ytor = [...css.matchAll(/@font-face\{([^}]*)\}/g)].map((m) => m[1]);
  for (const [namn, fil] of [['Lilita One', 'lilita-one-latin.woff2'], ['Nunito', 'nunito-latin.woff2']]) {
    const f = ytor.find((y) => y.includes(`'${namn}'`));
    assert.ok(f, `@font-face saknas för ${namn}`);
    assert.match(f, new RegExp(`url\\('typsnitt/${fil}'\\) format\\('woff2'\\)`));
    assert.match(f, /font-display:swap/);
  }
  assert.ok(css.indexOf('@font-face') < css.indexOf(':root'), '@font-face ska ligga överst');
});

test('R5: typsnittsfilerna och OFL-licenserna finns och ligger i precachen', () => {
  const { FILER } = require('../app/sw.js');
  for (const f of ['lilita-one-latin.woff2', 'nunito-latin.woff2']) {
    const p = path.join(APP, 'typsnitt', f);
    assert.ok(fs.existsSync(p) && fs.statSync(p).size > 1000, `saknas: ${f}`);
    assert.strictEqual(fs.readFileSync(p).subarray(0, 4).toString('latin1'), 'wOF2', `${f} är ingen woff2`);
    assert.ok(FILER.includes('./typsnitt/' + f), `${f} saknas i precachen`);
  }
  for (const f of ['OFL-LilitaOne.txt', 'OFL-Nunito.txt']) {
    const text = fs.readFileSync(path.join(APP, 'typsnitt', f), 'utf8');
    assert.match(text, /SIL Open Font License, Version 1\.1/);
  }
  const bygg = fs.readFileSync(path.join(__dirname, '..', 'verktyg', 'bygg-sajt.mjs'), 'utf8');
  assert.match(bygg, /cpSync\(join\(APP, 'typsnitt'\)/, 'bygget ska kopiera typsnitt/ till sajten');
});

test('R5: variablerna ger himmelsblå prickig botten, 3px svart kant, hård skugga och fyra accenter', () => {
  assert.strictEqual(variabel('--yta'), '#7ad3ff');
  assert.strictEqual(variabel('--kort'), '#ffffff');
  assert.strictEqual(variabel('--text'), '#111111');
  assert.strictEqual(variabel('--linje'), '3px solid #111111');
  assert.strictEqual(variabel('--skugga'), '5px 5px 0 #111111', 'skuggan ska vara hård (ingen oskärpa)');
  assert.strictEqual(variabel('--skugga-tryckt'), '1px 1px 0 #111111');
  assert.strictEqual(variabel('--rund'), '18px');
  assert.deepStrictEqual(['--korall', '--mint', '--lila', '--sol'].map(variabel), ['#ff6b5b', '#43d6a0', '#c3adff', '#ffd23f']);
  assert.match(variabel('--typsnitt'), /^'Nunito'/);
  assert.match(variabel('--rubrik'), /^'Lilita One'/);
  assert.match(variabel('--prickar'), /^radial-gradient\(/);
  const bakgrund = regel('html body');
  assert.match(bakgrund, /background-image:var\(--prickar\)/);
  assert.match(bakgrund, /background-size:18px 18px/);
  assert.match(bakgrund, /font-weight:700/);
  assert.match(regel('h1'), /font-family:var\(--rubrik\)/);
});

test('R5: knappar och kort är klistermärken: svart kant, hård skugga, mörk text och nedtryck', () => {
  for (const sel of ['.knapp', '.kort', '.stor']) {
    const r = regel(sel);
    assert.match(r, /border:var\(--linje\)/, `${sel} saknar 3px svart kant`);
    assert.match(r, /box-shadow:var\(--skugga\)/, `${sel} saknar hård skugga`);
  }
  for (const [sel, farg] of [['.stor', 'korall'], ['.sekundar', 'mint'], ['.avatar', 'lila']]) {
    assert.match(regel(sel), new RegExp(`background:var\\(--${farg}\\)`), `${sel} ska ha --${farg}`);
    assert.match(regel(sel), /(^|;)color:var\(--text\)/, `${sel} ska ha mörk text`);
  }
  assert.ok(!/color:#fff/i.test(regel('.stor') + regel('.sekundar') + regel('.avatar')), 'aldrig vit text på färgade knappar');
  const tryck = regel('.knapp:active');
  assert.match(tryck, /transform:translate\(4px,4px\)/);
  assert.match(tryck, /box-shadow:var\(--skugga-tryckt\)/);
  // Utan rörelse: ingen translate när man trycker.
  const lugn = [...css.matchAll(/@media \(prefers-reduced-motion: reduce\)\{([\s\S]*?\})\s*\}/g)].map((m) => m[1]).join('\n');
  assert.match(lugn, /\.knapp:active[^{]*\{transform:none!important\}/);
});

test('R5: rätt och fel syns på annat än färg (ramstil och ikon)', () => {
  assert.match(regel('.svarsknapp.ratt'), /border-style:double/);
  assert.match(regel('.svarsknapp.fel'), /border-style:dashed/);
});
