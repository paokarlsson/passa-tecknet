// M3: WCAG AA-kontrast och skalbar text i appen (app/index.html).
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const html = fs.readFileSync(path.join(__dirname, '..', 'app', 'index.html'), 'utf8');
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
const R = regler(css);
const farg = (sel, egen) => {
  const v = R[sel] && R[sel][egen];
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
  const par = [
    ['brödtext', farg('body', 'color'), bakgrund],
    ['länk', farg('.tillbaka', 'color'), bakgrund],
    ['stor knapp', farg('.stor', 'color'), farg('.stor', 'background')],
    ['sekundär knapp', farg('.sekundar', 'color'), farg('.sekundar', 'background')],
    ['svarsknapp', farg('#svar button', 'color'), farg('#svar button', 'background')],
    ['text på rätt svar', farg('#svar button', 'color'), farg('#svar button.ratt', 'background')],
    ['text på fel svar', farg('#svar button', 'color'), farg('#svar button.fel', 'background')],
    ['WebGL-ruta', farg('body', 'color'), farg('#webgl', 'background')],
    ['laddfelsruta', farg('body', 'color'), farg('#laddfel', 'background')],
  ];
  for (const accent of [gron, rod]) {
    for (const bg of [bakgrund, farg('#svar button.ratt', 'background'), farg('#svar button.fel', 'background')]) {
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

test('teckenstorlekar anges i rem/em, inte px', () => {
  const storlekar = [...css.matchAll(/font(?:-size)?\s*:\s*([^;}]+)/g)].map((m) => m[1]);
  assert.ok(storlekar.length > 3);
  for (const s of storlekar) assert.ok(!/\d\s*px/.test(s), 'px i ' + s);
  assert.match(R.body.font, /^1\.0625rem/);
});

test('större text bryter inte sidan: radbrytning och knappar inom bredden', () => {
  assert.strictEqual(R.body['overflow-wrap'], 'anywhere');
  assert.strictEqual(R.button['max-width'], '100%');
  assert.ok(!/px/.test(R.main['max-width']), 'main ska ha max-width i rem');
});
