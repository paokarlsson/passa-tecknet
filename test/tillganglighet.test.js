// M3 + R2: WCAG AA-kontrast och skalbar text i appen (app/design.css + app/index.html).
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const html = fs.readFileSync(path.join(__dirname, '..', 'app', 'index.html'), 'utf8');
const designCss = fs.readFileSync(path.join(__dirname, '..', 'app', 'design.css'), 'utf8');
const css = (/<style>([\s\S]*?)<\/style>/.exec(html) || [])[1] || '';

/** Hex (#rgb eller #rrggbb) -> relativ luminans enligt WCAG 2.x. */
function luminans(hex) {
  let h = hex.replace('#', '');
  if (h.length === 3) h = [...h].map((c) => c + c).join('');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Kontrastkvot mellan två färger, 1–21. */
function kontrast(a, b) {
  const [ljus, mork] = [luminans(a), luminans(b)].sort((x, y) => y - x);
  return (ljus + 0.05) / (mork + 0.05);
}

/** CSS-regler -> { selektor: { egenskap: värde } }. */
function regler(text) {
  const ut = {};
  for (const m of text.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
    const egen = {};
    for (const d of m[2].split(';')) {
      const i = d.indexOf(':');
      if (i > 0) egen[d.slice(0, i).trim()] = d.slice(i + 1).trim();
    }
    for (const sel of m[1].split(',')) ut[sel.trim()] = Object.assign(ut[sel.trim()] || {}, egen);
  }
  return ut;
}
// design.css laddas före den inbäddade <style>, så den inbäddade vinner vid lika selektorer.
const utanKommentarer = (t) => t.replace(/\/\*[\s\S]*?\*\//g, '');
const R = regler(utanKommentarer(designCss) + '\n' + css);
const VAR = R[':root'] || {};
/** Löser upp var(--x) (även nästlade) mot :root. */
function losUpp(v) {
  for (let i = 0; i < 10 && v && v.includes('var('); i++) {
    v = v.replace(/var\((--[\w-]+)\)/g, (_, n) => (VAR[n] !== undefined ? VAR[n] : 'OKAND' + n));
  }
  return v;
}
const farg = (sel, egen) => {
  const v = R[sel] && losUpp(R[sel][egen]);
  assert.ok(v && /^#[0-9a-f]{3,6}$/i.test(v), `${sel} saknar ${egen}: ${v}`);
  return v;
};

test('kontrast() följer WCAG: svart mot vitt är 21 och lika färger 1', () => {
  assert.strictEqual(Math.round(kontrast('#000', '#fff') * 100) / 100, 21);
  assert.strictEqual(kontrast('#777777', '#777777'), 1);
  assert.ok(Math.abs(kontrast('#767676', '#ffffff') - 4.54) < 0.01);
});

test('appens färgpar klarar minst 4,5:1 (WCAG AA)', () => {
  const bakgrund = farg('body', 'background');
  const gron = farg('#aterkoppling.ratt', 'color');
  const rod = farg('#aterkoppling.fel', 'color');
  const kort = farg('.kort', 'background');
  const par = [
    ['brödtext', farg('body', 'color'), bakgrund],
    ['brödtext på kort', farg('body', 'color'), kort],
    ['länk', farg('a', 'color'), bakgrund],
    ['ingress', farg('.ingress', 'color'), bakgrund],
    ['sidfot', farg('footer', 'color'), bakgrund],
    ['stor knapp', farg('.stor', 'color'), farg('.stor', 'background')],
    ['sekundär knapp', farg('.sekundar', 'color'), farg('.sekundar', 'background')],
    ['infobox', farg('.info', 'color'), farg('.info', 'background')],
    ['svarsknapp', farg('#svar button', 'color'), farg('#svar button', 'background')],
    ['text på rätt svar', farg('#svar button', 'color'), farg('#svar button.ratt', 'background')],
    ['text på fel svar', farg('#svar button', 'color'), farg('#svar button.fel', 'background')],
    ['WebGL-ruta', farg('body', 'color'), farg('#webgl', 'background')],
    ['laddfelsruta', farg('body', 'color'), farg('#laddfel', 'background')],
    ['etikett', farg('.etikett', 'color'), farg('.etikett', 'background')],
  ];
  for (const accent of [gron, rod]) {
    for (const bg of [bakgrund, kort, farg('#svar button.ratt', 'background'), farg('#svar button.fel', 'background')]) {
      par.push([`rätt/fel ${accent} mot ${bg}`, accent, bg]);
    }
  }
  // Rätt/fel-ramarna använder samma färger som återkopplingen.
  assert.strictEqual(farg('#svar button.ratt', 'border-color'), gron);
  assert.strictEqual(farg('#svar button.fel', 'border-color'), rod);
  for (const [namn, a, b] of par) {
    const k = kontrast(a, b);
    assert.ok(k >= 4.5, `${namn}: ${a} mot ${b} ger ${k.toFixed(2)}:1`);
  }
});

test('R2: designsystemet har variabler och komponenter, och index.html laddar det', () => {
  for (const v of ['--yta', '--kort', '--text', '--accent', '--fel', '--ratt', '--t-1', '--t-4', '--s-1', '--s-6', '--rund', '--skugga']) {
    assert.ok(VAR[v], `saknar ${v}`);
  }
  for (const n of [1, 2, 3, 4]) assert.match(VAR['--t-' + n], /^clamp\(/);
  for (const k of ['.knapp', '.stor', '.sekundar', '.kort', '.info']) assert.ok(designCss.includes(k + '{') || designCss.includes(k + ','), `saknar ${k}`);
  assert.ok(html.indexOf('href="design.css"') > 0 && html.indexOf('href="design.css"') < html.indexOf('<style>'));
  assert.match(designCss, /@media \(prefers-reduced-motion: reduce\)\{[^}]*transition:none[^}]*animation:none/);
  assert.match(R[':focus-visible'].outline, /^3px solid/);
  assert.match(R['.knapp'] ? R['.knapp']['min-height'] : '', /^48px$/);
  assert.ok(!/OKAND/.test(Object.values(R).map((r) => Object.values(r).map(losUpp).join()).join()), 'okänd variabel');
});

test('R2: startskärmen använder designsystemet', () => {
  const start = html.slice(html.indexOf('<div id="start"'), html.indexOf('<div id="passa"'));
  assert.match(start, /class="ingress"/);
  assert.match(start, /id="om-sts" class="info"/);
  assert.ok((start.match(/class="kort"/g) || []).length >= 2);
  assert.match(start, /id="starta" class="stor"/);
});

test('teckenstorlekar anges i rem/em, inte px', () => {
  const storlekar = [...css.matchAll(/font(?:-size)?\s*:\s*([^;}]+)/g)].map((m) => m[1]);
  assert.ok(storlekar.length > 3);
  for (const s of storlekar) assert.ok(!/\d\s*px/.test(s), 'px i ' + s);
  assert.match(R.body.font, /^1\.0625rem/);
  for (const t of [VAR['--t-1'], VAR['--t-2'], VAR['--t-3'], VAR['--t-4']]) assert.ok(!/\d\s*px/.test(t), 'px i ' + t);
});

test('större text bryter inte sidan: radbrytning och knappar inom bredden', () => {
  assert.strictEqual(R.body['overflow-wrap'], 'anywhere');
  assert.strictEqual(R.button['max-width'], '100%');
  assert.ok(!/px/.test(R.main['max-width']), 'main ska ha max-width i rem');
});
