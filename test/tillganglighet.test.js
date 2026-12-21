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
  assert.doesNotMatch(start, /id="om-sts"/);
  assert.ok((start.match(/class="kort"/g) || []).length >= 2);
  assert.match(start, /id="starta" class="stor"/);
});

test('R4: startskärmen börjar med titel, beskrivning och spelare; Om din data ligger i sidfoten efter Starta', () => {
  const start = html.slice(html.indexOf('<div id="start"'), html.indexOf('<div id="passa"'));
  const h1 = html.indexOf('<h1>');
  const ingress = html.indexOf('class="ingress"');
  const spelare = html.indexOf('id="spelare-rubrik"');
  assert.ok(h1 > 0 && h1 < ingress && ingress < spelare, 'ordningen titel, beskrivning, spelare');
  assert.ok(!html.includes('<aside id="om-sts"'));
  assert.ok(!start.includes('id="om-data"'), 'Om din data ska inte vara ett kort på startskärmen');
  const fot = html.slice(html.indexOf('<footer class="sidfot">'), html.indexOf('</footer>'));
  assert.match(fot, /<details id="om-data">\s*<summary>Om din data<\/summary>/);
  assert.ok(html.indexOf('id="starta"') < html.indexOf('id="om-data"'), 'Om din data kommer efter Starta');
  assert.ok(fot.indexOf('id="om-data"') < fot.indexOf('<nav'), 'Om din data ligger före länkarna');
  assert.match(fot, /svenskt teckenspråk \(STS\), inte TAKK/i);
  assert.match(fot, /inte granskade/);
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

test('R3: --ratt mot --ratt-ljus och --fel mot --fel-ljus klarar minst 4,5:1', () => {
  for (const [a, b] of [['--ratt', '--ratt-ljus'], ['--fel', '--fel-ljus']]) {
    const k = kontrast(VAR[a], VAR[b]);
    assert.ok(k >= 4.5, `${a} mot ${b}: ${k.toFixed(2)}:1`);
  }
});

test('R2/R3: design.css har de nya komponenterna och index.html använder dem', () => {
  for (const k of ['.falt', '.etikett', '.rad', '.emblem', '.hint', '.sidfot', '.poangkort', '.forlopp', '.svarsknapp', '.dold', '.avatar']) {
    assert.ok(R[k], `design.css saknar ${k}`);
  }
  assert.match(R['.forlopp > span'].width, /var\(--andel/);
  assert.strictEqual(R['.dold'].position, 'absolute!important');
  assert.ok(!/(^|[\n}])\.etikett\{/.test(css), '.etikett ska ligga i design.css, inte i index.html');
  assert.ok(!/#svar button\.(ratt|fel)/.test(css), 'rätt/fel-stilen ska ligga i .svarsknapp');
});

test('R2: startskärmen har emblem, numrerade spelare, nivåförklaring och en Starta som alltid syns', () => {
  const titel = html.slice(html.indexOf('<header class="titelblock"'), html.indexOf('</header>'));
  assert.match(titel, /<svg class="emblem"[^>]*aria-hidden="true"/);
  assert.ok(!/<(image|img|use)\b/.test(titel), 'emblemet ska vara egen inline-SVG');
  assert.match(html, /<ol id="namnlista">/);
  assert.match(css, /#namnlista li::before\{content:counter\(spelare\)/);
  // G7 (sprint 46): den gemensamma nivåförklaringen #niva-hint är borta; förklaringen står under
  // spelarlistan och varje spelares nivårullista pekar på den.
  assert.ok(!/id="niva-hint"/.test(html), '#niva-hint ska vara borta från startskärmen');
  assert.match(html, /<p class="hint" id="spelare-hint">[^<]+<\/p>/);
  assert.match(html, /sel\.setAttribute\('aria-describedby', 'spelare-hint'\)/);
  assert.match(html, /<div id="starta-fot"><button id="starta" class="stor"/);
  assert.strictEqual(R['#starta-fot'].position, 'sticky');
  assert.match(html, /<footer class="sidfot">/);
});

test('R3: spelvyn har poängkort, tecknarkort och svarsknappar med ✓/✗ och dold text', () => {
  const vy = html.slice(html.indexOf('<div id="spelvy"'), html.indexOf('<div id="slut"'));
  assert.match(vy, /id="poang" class="poangkort" aria-live="polite"/);
  assert.match(vy, /class="forlopp"[^>]*><span id="poang-stapel" style="--andel:0"/);
  assert.match(vy, /<div id="tecknarkort" class="kort">\s*<p id="status-etikett" class="etikett">/);
  assert.match(vy, /id="seIgen" class="sekundar"/);
  assert.match(html, /b\.className = 'svarsknapp'/);
  assert.match(html, /setAttribute\('aria-hidden', 'true'\)/);
  assert.match(html, /ikonSpan\(ratt \? 'ratt' : 'fel'\)/);
  assert.match(html, /dold\.className = 'dold'/);
  assert.match(html, /ratt \? 'rätt' : 'fel'/);
  assert.match(html, /`Rätt!/);
  assert.match(html, /`Fel/);
  assert.match(html, /setProperty\('--andel'/);
});

test('R3: passa-skärmen är ett kort med avatar med spelarens initial', () => {
  const passa = html.slice(html.indexOf('<div id="passa"'), html.indexOf('<div id="spelvy"'));
  assert.match(passa, /class="kort"/);
  assert.match(passa, /id="avatar" class="avatar"/);
  assert.match(passa, /id="passaText"/);
  assert.match(passa, /id="redo" class="stor"/);
  assert.match(html, /\$\('avatar'\)\.textContent = .*toUpperCase\(\)/);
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

test('R3: slutskärmen använder designsystemet (kort, rubrik, ol, knappklasser utan id-färger)', () => {
  const slut = html.slice(html.indexOf('<div id="slut"'), html.indexOf('</main>'));
  assert.match(slut, /class="kort vinnarkort"/);
  assert.match(slut, /<h2 id="slutText"( tabindex="-1")?>/); // R7 (sprint 77): fokus flyttas till rubriken
  assert.match(slut, /<svg class="emblem pokal"[^>]*aria-hidden="true"/);
  assert.match(slut, /<ol id="topplista" class="topplista"/);
  assert.match(slut, /id="igen" class="knapp knapp-primar"/);
  assert.match(slut, /id="nyaSpelare" class="knapp sekundar"/);
  assert.doesNotMatch(slut, /style=/, 'inga inline-stilar i slutskärmen');
  for (const id of ['#slut', '#topplista', '#igen', '#nyaSpelare', '#slutText']) {
    assert.ok(!css.includes(id + '{') && !css.includes(id + ' '), `id-selektor ${id} ska inte finnas`);
  }
  assert.ok(/\.knapp-primar[,{]/.test(designCss));
  assert.match(R['.knapp-primar']['min-height'], /^(4[4-9]|[5-9]\d)px$/);
  assert.match(R['.slutknappar .knapp']['min-height'], /^(4[4-9]|[5-9]\d)px$/);
  // Vinnarraden markeras med tjockare ram, inte bara färg.
  assert.match(R['.topplista li.forst'].border, /^3px solid/);
});

test('G7 (sprint 47): ålderfältet har egen label och ryms på 390 px (raden bryts)', () => {
  assert.match(html, /alderLab\.htmlFor = alderId/);
  assert.match(html, /alder\.setAttribute\('aria-describedby', 'spelare-hint'\)/);
  assert.match(R['#namnlista li']['flex-wrap'], /wrap/);
  assert.ok(R['#namnlista .spelaralder'], 'regel för .spelaralder saknas');
  assert.match(R['#namnlista .spelaralder input'].width, /rem$/);
});
