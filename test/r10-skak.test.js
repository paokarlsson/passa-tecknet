// R10 (sprint 80): spelvyns kort skakar kort vid fel och vinnarskärmen har konfetti.
// Båda är avstängda vid prefers-reduced-motion: reduce. Beskedet går via #aterkoppling (aria-live).
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const html = fs.readFileSync(path.join(__dirname, '..', 'app', 'index.html'), 'utf8');
const design = fs.readFileSync(path.join(__dirname, '..', 'app', 'design.css'), 'utf8');

// Första CSS-regeln vars väljare är exakt den givna (utan @media-block).
function regel(valjare) {
  const i = design.indexOf('\n' + valjare + '{');
  assert.ok(i >= 0, `regeln ${valjare} saknas i design.css`);
  return design.slice(i + 1, design.indexOf('}', i) + 1);
}

// Ett @keyframes-block som text.
function keyframes(namn) {
  const i = design.indexOf(`@keyframes ${namn}{`);
  assert.ok(i >= 0, `@keyframes ${namn} saknas`);
  let djup = 0;
  for (let j = design.indexOf('{', i); j < design.length; j++) {
    if (design[j] === '{') djup++;
    else if (design[j] === '}' && --djup === 0) return design.slice(i, j + 1);
  }
  throw new Error(`@keyframes ${namn} är inte avslutad`);
}

// Alla @media (prefers-reduced-motion: reduce)-block hopslagna.
function lugnaBlock() {
  const delar = [];
  let i = design.indexOf('@media (prefers-reduced-motion: reduce)');
  while (i >= 0) {
    let djup = 0;
    let j = design.indexOf('{', i);
    for (; j < design.length; j++) {
      if (design[j] === '{') djup++;
      else if (design[j] === '}' && --djup === 0) break;
    }
    delar.push(design.slice(i, j + 1));
    i = design.indexOf('@media (prefers-reduced-motion: reduce)', j);
  }
  return delar.join('\n');
}

// En funktion i index.html som text.
function funktion(namn) {
  const i = html.indexOf(`function ${namn}(`);
  assert.ok(i >= 0, `${namn} saknas i index.html`);
  return html.slice(i, html.indexOf('\n  }\n', i));
}

const ms = (varde) => (varde.endsWith('ms') ? parseFloat(varde) : parseFloat(varde) * 1000);

test('.skak använder @keyframes skak i högst cirka 400 ms', () => {
  const r = regel('.skak');
  const m = r.match(/animation:skak\s+([\d.]+m?s)/);
  assert.ok(m, '.skak ska använda animationen skak');
  assert.ok(ms(m[1]) >= 200 && ms(m[1]) <= 400, `skakningen ska ta 200–400 ms, inte ${m[1]}`);
});

test('@keyframes skak flyttar kortet sidledes ±6px och slutar på plats', () => {
  const k = keyframes('skak');
  assert.match(k, /translateX\(-6px\)/);
  assert.match(k, /translateX\(6px\)/);
  assert.match(k, /100%\{transform:translateX\(0\)\}/);
});

test('konfettilagret tar inte emot klick och bitarna har designfärgerna', () => {
  const r = regel('.konfetti');
  assert.match(r, /pointer-events:none/);
  assert.match(r, /position:absolute/);
  const allt = design.slice(design.indexOf('.konfetti{'), design.indexOf('@keyframes konfettifall'));
  for (const farg of ['mint', 'korall', 'sol']) assert.match(allt, new RegExp(`var\\(--${farg}\\)`), `konfettin saknar ${farg}`);
  assert.match(regel('.vinnarkort'), /position:relative/);
});

test('@keyframes konfettifall faller i högst cirka 2 s', () => {
  const k = keyframes('konfettifall');
  assert.match(k, /translateY\(/);
  const m = regel('.konfetti span').match(/animation:konfettifall\s+([\d.]+m?s)/);
  assert.ok(m, 'bitarna ska använda konfettifall');
  assert.ok(ms(m[1]) >= 1000 && ms(m[1]) <= 2000, `konfettin ska falla i 1–2 s, inte ${m[1]}`);
});

test('reduced motion stänger av skakningen och döljer konfettin helt', () => {
  const lugn = lugnaBlock();
  assert.match(lugn, /\.skak\{animation:none\}/);
  assert.match(lugn, /\.konfetti[^{]*\{[^}]*animation:none[^}]*\}/);
  assert.match(lugn, /\.konfetti[^{]*\{[^}]*display:none[^}]*\}/);
});

test('index.html lägger på .skak vid fel och tar bort den vid animationend eller timeout', () => {
  const f = funktion('skaka');
  assert.match(f, /\$\('tecknarkort'\)/);
  assert.match(f, /classList\.add\('skak'\)/);
  assert.match(f, /classList\.remove\('skak'\)/);
  assert.match(f, /animationend/);
  assert.match(f, /setTimeout\(/);
  assert.match(f, /prefers-reduced-motion: reduce/);
  // Bara vid fel, och beskedet står fortfarande i #aterkoppling.
  const valt = funktion('valt');
  assert.match(valt, /if \(!res\.ratt\) skaka\(\)/);
  assert.match(valt, /\$\('aterkoppling'\)/);
  assert.match(html, /id="aterkoppling"[^>]*aria-live="polite"/);
});

test('vinnarskärmen skapar konfetti som är aria-hidden, tas bort efter 2 s och hoppas över vid reduced motion', () => {
  const f = funktion('visaKonfetti');
  assert.match(f, /\.vinnarkort/);
  assert.match(f, /className = 'konfetti'/);
  assert.match(f, /setAttribute\('aria-hidden', 'true'\)/);
  assert.match(f, /i < 30/);
  assert.match(f, /setTimeout\([^;]*remove\(\)[^;]*2000\)/);
  // Kontrollen för minskad rörelse kommer före att lagret skapas.
  const lugn = f.indexOf("matchMedia('(prefers-reduced-motion: reduce)').matches) return");
  assert.ok(lugn >= 0, 'visaKonfetti ska avbryta vid reduced motion');
  assert.ok(lugn < f.indexOf("createElement('div')"), 'lagret ska inte skapas vid reduced motion');
  assert.match(funktion('visaSlut'), /visaKonfetti\(\)/);
});
