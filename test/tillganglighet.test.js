// M3 + R2: WCAG AA-kontrast och skalbar text i appen (app/design.css + app/index.html).
const { test, afterEach } = require('node:test');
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
// R5 (sprint 70): mörkt läge är ett eget block som bara byter variabler. Det tas bort innan reglerna
// läses (annars skriver det över :root) och läggs sedan ovanpå de ljusa variablerna.
const MORKT_RE = /@media \(prefers-color-scheme: dark\)\{\s*:root\{([^}]*)\}\s*\}/;
const designUtan = utanKommentarer(designCss);
const morktBlock = (MORKT_RE.exec(designUtan) || [])[1];
const R = regler(designUtan.replace(MORKT_RE, '') + '\n' + css);
const VAR_LJUS = { ...(R[':root'] || {}) };
const VAR_MORK = { ...VAR_LJUS, ...((regler(':root{' + (morktBlock || '') + '}'))[':root'] || {}) };
let VAR = VAR_LJUS;
afterEach(() => { VAR = VAR_LJUS; });
/** Löser upp var(--x) (även nästlade) mot :root i aktuellt läge (VAR). */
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

for (const [lage, vars] of [['ljust', VAR_LJUS], ['mörkt', VAR_MORK]]) test(`appens färgpar klarar minst 4,5:1 (WCAG AA) i ${lage} läge`, () => {
  VAR = vars;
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
    ['svarsknapp', farg('.svarsknapp', 'color'), farg('.svarsknapp', 'background')],
    ['text på rätt svar', farg('.svarsknapp', 'color'), farg('.svarsknapp.ratt', 'background')],
    ['text på fel svar', farg('.svarsknapp', 'color'), farg('.svarsknapp.fel', 'background')],
    ['falt', farg('.falt', 'color'), farg('.falt', 'background')],
    ['hint', farg('.hint', 'color'), kort],
    ['sidfot (klass)', farg('.sidfot', 'color'), bakgrund],
    ['poängkort', farg('.poangkort', 'color'), farg('.poangkort', 'background')],
    ['poängtal', farg('.poangkort .poangtal', 'color'), farg('.poangkort', 'background')],
    ['frågetext', farg('.poangkort .fragetext', 'color'), farg('.poangkort', 'background')],
    ['avatar', farg('.avatar', 'color'), farg('.avatar', 'background')],
    ['ikon rätt', farg('.svarsknapp.ratt .ikon', 'color'), farg('.svarsknapp.ratt', 'background')],
    ['ikon fel', farg('.svarsknapp.fel .ikon', 'color'), farg('.svarsknapp.fel', 'background')],
    ['startfot', farg('body', 'color'), farg('#starta-fot', 'background')],
    ['WebGL-ruta', farg('body', 'color'), farg('#webgl', 'background')],
    ['laddfelsruta', farg('body', 'color'), farg('#laddfel', 'background')],
    ['etikett', farg('.etikett', 'color'), farg('.etikett', 'background')],
    ['topplisterad', farg('.topplista li', 'color'), farg('.topplista li', 'background')],
    ['placering', farg('.topplista .placering', 'color'), farg('.topplista .placering', 'background')],
    ['rätt antal', farg('.topplista .rattantal', 'color'), farg('.topplista li', 'background')],
    ['vinnarrad', farg('.topplista li', 'color'), farg('.topplista li.forst', 'background')],
    ['vinnarmärkning', farg('.topplista .markering', 'color'), farg('.topplista li.forst', 'background')],
    ['rätt antal på vinnarrad', farg('.topplista .rattantal', 'color'), farg('.topplista li.forst', 'background')],
    ['vinnarplacering', farg('.topplista li.forst .placering', 'color'), farg('.topplista li.forst .placering', 'background')],
    ['primärknapp', farg('.knapp-primar', 'color'), farg('.knapp-primar', 'background')],
  ];
  for (const accent of [gron, rod]) {
    for (const bg of [bakgrund, kort, farg('.svarsknapp.ratt', 'background'), farg('.svarsknapp.fel', 'background')]) {
      par.push([`rätt/fel ${accent} mot ${bg}`, accent, bg]);
    }
  }
  // Rätt/fel-ramarna använder samma färger som återkopplingen.
  assert.strictEqual(farg('.svarsknapp.ratt', 'border-color'), gron);
  assert.strictEqual(farg('.svarsknapp.fel', 'border-color'), rod);
  for (const [namn, a, b] of par) {
    const k = kontrast(a, b);
    assert.ok(k >= 4.5, `${lage} läge, ${namn}: ${a} mot ${b} ger ${k.toFixed(2)}:1`);
  }
  VAR = VAR_LJUS;
});

test('R5: mörkt läge finns som ett enda variabelblock och ändrar yta, kort, text, kant och skugga', () => {
  assert.ok(morktBlock, 'saknar @media (prefers-color-scheme: dark){:root{...}}');
  assert.strictEqual((designCss.match(/prefers-color-scheme: dark/g) || []).length, 1, 'bara ett mörkt block');
  for (const v of ['--yta', '--kort', '--text', '--text-2', '--kant', '--skugga']) {
    assert.ok(VAR_MORK[v] && VAR_MORK[v] !== VAR_LJUS[v], `mörkt läge byter inte ${v}`);
  }
  assert.ok(luminans(VAR_MORK['--yta']) < 0.1 && luminans(VAR_MORK['--text']) > 0.8, 'mörk botten och ljus text');
});

/** Variabelpar (text, bakgrund, minsta kvot) som ska hålla i båda lägena. */
const VARIABELPAR = [
  ['--text', '--yta', 4.5], ['--text', '--kort', 4.5], ['--text', '--yta-2', 4.5],
  ['--text-2', '--kort', 4.5], ['--text-2', '--yta', 4.5],
  ['--accent', '--yta', 4.5], ['--accent', '--kort', 4.5], ['--accent-text', '--accent', 4.5],
  ['--text', '--accent-ljus', 4.5], ['--accent', '--accent-ljus', 4.5], ['--text', '--varning-ljus', 4.5],
  ['--fel', '--fel-ljus', 4.5], ['--ratt', '--ratt-ljus', 4.5], ['--text', '--fel-ljus', 4.5], ['--text', '--ratt-ljus', 4.5],
  ['--fel', '--yta', 4.5], ['--ratt', '--yta', 4.5], ['--fel', '--kort', 4.5], ['--ratt', '--kort', 4.5],
  ['--black', '--korall', 4.5], ['--black', '--mint', 4.5], ['--black', '--lila', 4.5], ['--black', '--sol', 4.5],
  ['--kant', '--yta', 3], ['--kant', '--kort', 3], ['--kant-stark', '--yta', 3],
];
for (const [lage, vars] of [['ljust', VAR_LJUS], ['mörkt', VAR_MORK]]) {
  test(`R5: variabelparen klarar 4,5:1 (kant 3:1) i ${lage} läge`, () => {
    VAR = vars;
    try {
      for (const [a, b, min] of VARIABELPAR) {
        const [fa, fb] = [losUpp(`var(${a})`), losUpp(`var(${b})`)];
        assert.ok(/^#[0-9a-f]{3,6}$/i.test(fa) && /^#[0-9a-f]{3,6}$/i.test(fb), `${a}/${b}: ${fa}/${fb}`);
        const k = kontrast(fa, fb);
        assert.ok(k >= min, `${lage} läge: ${a} ${fa} mot ${b} ${fb} ger ${k.toFixed(2)}:1 (krav ${min})`);
      }
    } finally { VAR = VAR_LJUS; }
  });
}

test('R2: ingen variabel i designsystemet är odefinierad', () => {
  assert.ok(!/OKAND/.test(Object.values(R).map((r) => Object.values(r).map(losUpp).join()).join()), 'okänd variabel');
});

test('teckenstorlekar anges i rem/em, inte px', () => {
  const storlekar = [...css.matchAll(/font(?:-size)?\s*:\s*([^;}]+)/g)].map((m) => m[1]);
  assert.ok(storlekar.length > 3);
  for (const s of storlekar) assert.ok(!/\d\s*px/.test(s), 'px i ' + s);
  for (const t of [VAR['--t-1'], VAR['--t-2'], VAR['--t-3'], VAR['--t-4']]) assert.ok(!/\d\s*px/.test(t), 'px i ' + t);
});

test('R3: --ratt mot --ratt-ljus och --fel mot --fel-ljus klarar minst 4,5:1', () => {
  for (const [a, b] of [['--ratt', '--ratt-ljus'], ['--fel', '--fel-ljus']]) {
    const k = kontrast(VAR[a], VAR[b]);
    assert.ok(k >= 4.5, `${a} mot ${b}: ${k.toFixed(2)}:1`);
  }
});

test('R3 (testare): ingen id-regel i index.html skriver över bakgrunden på rätt/fel-knapparna', () => {
  // #svar button (1,0,1) väger tyngre än .svarsknapp.ratt (0,2,0); en bakgrund där gör rätt/fel vita.
  const krock = (text) => Object.entries(regler(utanKommentarer(text)))
    .filter(([sel, egen]) => /#svar\b.*\b(button|\.svarsknapp)/.test(sel)
      && ['background', 'background-color', 'border-color'].some((p) => p in egen))
    .map(([sel]) => sel);
  assert.deepStrictEqual(krock('#svar button{color:var(--text);background:var(--kort)}'), ['#svar button'], 'kontrollen ska hitta felet');
  assert.deepStrictEqual(krock(css), [], 'index.html tar över .svarsknapp.ratt/.fel');
});
