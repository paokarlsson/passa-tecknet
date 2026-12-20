// R7 (sprint 75, första halvan): spelvyn i klistermärkesstil. Läser index.html och design.css som text.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.join(__dirname, '..', 'app', 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(__dirname, '..', 'app', 'design.css'), 'utf8');
const vy = html.slice(html.indexOf('<div id="spelvy"'), html.indexOf('<div id="slut"'));
const utanKommentarer = (t) => t.replace(/\/\*[\s\S]*?\*\//g, '');
const allCss = utanKommentarer(css + '\n' + ((/<style>([\s\S]*?)<\/style>/.exec(html) || [])[1] || ''));
/** Alla deklarationsblock vars selektor exakt är sel (utan @media-omslag). */
const block = (sel) => {
  const ut = [];
  const re = /([^{}]+)\{([^{}]*)\}/g;
  let m;
  while ((m = re.exec(allCss))) if (m[1].trim().split(/\s*,\s*/).includes(sel)) ut.push(m[2]);
  return ut.join(';');
};

test('toppremsan ligger först i spelvyn med pill för namn och poäng, liv och bomb', () => {
  assert.ok(vy.indexOf('class="toppremsa"') > 0, 'toppremsa saknas');
  assert.ok(vy.indexOf('class="toppremsa"') < vy.indexOf('id="tecknarkort"'), 'toppremsan ska stå före tecknaren');
  const remsa = vy.slice(vy.indexOf('class="toppremsa"'), vy.indexOf('id="poang-fraga"'));
  assert.match(remsa, /<span class="pill" id="spelarpill">/);
  const pill = remsa.slice(remsa.indexOf('id="spelarpill"'), remsa.indexOf('id="poang-liv"'));
  assert.match(pill, /id="poang-namn"/, 'namnet står i pillen');
  assert.match(pill, /id="poang-tal"/, 'poängen står i pillen');
  assert.match(remsa, /id="poang-liv"/);
  assert.match(remsa, /<span id="bomb-rad" class="bombrad" hidden><svg[^>]*aria-hidden="true"[\s\S]*?<\/svg>Bomben tickar<\/span>/);
  // Poängen uppdateras fortfarande där den sattes förut, och remsan ligger i poängens aria-live.
  assert.match(html, /\$\('poang-namn'\)\.textContent = sp\.namn/);
  assert.match(vy, /id="poang" class="poangkort" aria-live="polite"[^>]*>\s*<!--[^>]*-->\s*<div class="toppremsa">/);
  assert.match(block('.pill'), /border-radius:var\(--radie-rund\)/);
});

test('rubriken syns inte under spelet men h1 finns kvar för skärmläsare', () => {
  assert.match(html, /<h1>Passa tecknet<\/h1>/);
  const r = block('body[data-vy="spelvy"] .titelblock');
  assert.match(r, /position:absolute/);
  assert.match(r, /clip:rect\(0 0 0 0\)/);
  assert.ok(!/display:none/.test(r), 'h1 ska vara visuellt dold, inte borttagen för skärmläsare');
  // visaVy sätter data-vy till vyns namn, så selektorn träffar spelvyn.
  assert.match(html, /document\.body\.dataset\.vy = vy/);
});

test('ordet Utkast visas bara en gång i spelvyn', () => {
  const marken = vy.match(/<span class="utkastmarke">Utkast<\/span>/g) || [];
  assert.strictEqual(marken.length, 1);
  // Statusetiketten (som också börjar med Utkast) döljs när tecknet är ett utkast.
  assert.match(html, /\$\('utkast-rad'\)\.hidden = !S\.arUtkast\(granskning, f\.tecken\);/);
  assert.match(html, /\$\('status-etikett'\)\.hidden = !\$\('utkast-rad'\)\.hidden;/);
  // Utom statusetikettens starttext (som JS skriver över och döljer) står Utkast bara i märket.
  const synligt = vy.replace(/<p id="status-etikett"[^>]*>[^<]*<\/p>/, '').replace(/<!--[\s\S]*?-->/g, '');
  assert.strictEqual((synligt.match(/Utkast/g) || []).length, 1);
});

test('bombramen runt skärmen är borta och pulsen ligger på bombpillen', () => {
  assert.ok(!/bomb-aktiv[^{,]*::after/.test(allCss), 'ingen bomb-aktiv::after');
  assert.ok(!/puls-lugn::after/.test(allCss));
  assert.match(block('.puls .bombrad'), /animation:bombpuls/);
  // JS behåller klasserna.
  assert.match(html, /classList\.add\('bomb-aktiv'\)/);
  assert.match(html, /classList\.add\('puls'\)/);
});

test('#svar är ett rutnät 2x2 med stora fyrfärgsknappar, svart kontur och hård skugga som inte klipps', () => {
  const svar = block('#svar');
  assert.match(svar, /display:grid/);
  assert.match(svar, /grid-template-columns:1fr 1fr/);
  assert.match(svar, /padding:6px/);
  assert.ok(!/overflow:(hidden|clip|auto|scroll)/.test(svar), 'skuggan får inte klippas');
  const knapp = block(':where(#svar) .svarsknapp');
  assert.match(knapp, /min-height:64px/);
  assert.match(knapp, /border-color:var\(--black\)/);
  assert.match(knapp, /box-shadow:4px 4px 0 var\(--black\)/);
  assert.match(knapp, /color:var\(--black\)/);
  const farger = [1, 2, 3, 4].map((n) => (/background:var\(--([a-z]+)\)/.exec(block(`.svarsknapp:where(:nth-child(4n+${n}))`)) || [])[1]);
  assert.deepStrictEqual(farger, ['sol', 'mint', 'lila', 'korall']);
  // Svart text (#111) mot paletten klarar 4,5:1.
  const lum = (hex) => {
    const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  };
  for (const f of farger) {
    const hex = new RegExp(`--${f}:(#[0-9a-f]{6})`).exec(css)[1];
    const k = (lum(hex) + 0.05) / (lum('#111111') + 0.05);
    assert.ok(k >= 4.5, `${f} ${k.toFixed(2)}`);
  }
  // Färgerna har låg specificitet så att rätt/fel-stilen fortfarande syns.
  assert.ok(css.indexOf('.svarsknapp:where(:nth-child(4n+1))') > css.indexOf('.svarsknapp.ratt{'));
});

test('Se igen har en kort text på en rad och poängregeln i aria-label och title', () => {
  const m = /<button id="seIgen"[^>]*>([^<]*)<\/button>/.exec(vy);
  assert.ok(m);
  assert.strictEqual(m[1], 'Se igen · halv fart');
  assert.ok(m[1].length <= 25);
  assert.match(m[0], /aria-label="Se igen[^"]*1 poäng[^"]*"/);
  assert.match(m[0], /title="[^"]*1 poäng[^"]*"/);
  assert.match(block('#seIgen'), /white-space:nowrap/);
});

// R7 (sprint 76, andra halvan): tecknarduken och rätt/fel med text.
test('tecknarduken har egen ljus yta (--duk-yta) och 3px kontur, utan prickar', () => {
  const duk = block('#duk');
  assert.match(duk, /background:var\(--duk-yta\)/);
  assert.match(duk, /border:3px solid var\(--duk-kontur\)/);
  assert.ok(!/prickar|radial-gradient/.test(duk), 'duken ska inte vara prickig');
  assert.match(css, /--duk-yta:#[0-9a-f]{6}/);
  assert.match(css, /--duk-kontur:var\(--kant-stark\)/);
  const mork = css.slice(css.indexOf('@media (prefers-color-scheme: dark)'));
  assert.match(mork, /--duk-yta:#[0-9a-f]{6}/, 'duken har en egen (ljus) yta i mörkt läge');
});

test('rätt och fel visas med tecken och text och läses upp i en aria-live-region', () => {
  assert.match(vy, /<p id="aterkoppling" role="status" aria-live="polite" aria-atomic="true"><\/p>/);
  assert.match(html, /a\.textContent = res\.ratt \? `✓ Rätt! \+\$\{res\.poang\} p` : `✗ Fel, det var «\$\{recept\[res\.facit\]\.ord\}»`;/);
  // Knapparna får också ikon och dold text, inte bara färg.
  assert.match(html, /dold\.textContent = ratt \? 'rätt' : 'fel';/);
});

// R7 (sprint 77, andra delen): vinnarskärmen med stor pokal, topplistan som kort och fokus utan scroll.
const slut = html.slice(html.indexOf('<div id="slut"'), html.indexOf('</main>'));
const visaSlutKod = html.slice(html.indexOf('function visaSlut'), html.indexOf('function startaSpel'));

test('vinnarskärmen har en stor dekorativ pokal ovanför rubriken', () => {
  const pokal = /<svg class="emblem pokal"[^>]*>/.exec(slut);
  assert.ok(pokal, 'pokalen saknas');
  assert.match(pokal[0], /aria-hidden="true"/);
  assert.match(pokal[0], /focusable="false"/);
  assert.ok(slut.indexOf('class="emblem pokal"') < slut.indexOf('id="slutText"'), 'pokalen står före rubriken');
  assert.match(block('.vinnarkort .emblem.pokal'), /width:6rem;height:6rem/, 'ca 96 px på mobil');
  assert.match(allCss, /@media \(min-width:768px\)\{\.vinnarkort \.emblem\.pokal\{width:8rem;height:8rem\}\}/, 'ca 128 px på dator');
});

test('topplistan är kort med spelarradernas klass och behåller ol/li', () => {
  assert.match(slut, /<ol id="topplista" class="topplista"/);
  assert.match(visaSlutKod, /createElement\('li'\)/);
  assert.match(visaSlutKod, /li\.classList\.add\('spelare'\)/);
  assert.match(block('.topplista li.spelare'), /display:grid/);
  // Samma kortregel som startskärmens spelarrader.
  assert.match(allCss, /#namnlista li\.spelare,\.topplista li\.spelare\{[^}]*box-shadow:3px 3px 0 var\(--black\)/);
  const vinnare = block('.topplista li.spelare.forst');
  assert.match(vinnare, /border-left-color:var\(--accent\)/);
  assert.match(vinnare, /background:var\(--accent-ljus\)/);
});

test('fokus flyttas till vinnarrubriken med preventScroll och skärmen scrollas till start', () => {
  assert.match(slut, /<h2 id="slutText" tabindex="-1">/);
  assert.match(visaSlutKod, /\$\('slutText'\)\.focus\(\{ preventScroll: true \}\)/);
  assert.match(visaSlutKod, /\$\('slut'\)\.scrollIntoView\(\{ block: 'start' \}\)/);
  assert.ok(visaSlutKod.indexOf("visaVy('slut')") < visaSlutKod.indexOf("$('slutText').focus"), 'fokus efter att vyn visats');
});

test('spelvyns fokusflyttar scrollar inte', () => {
  for (const id of ['nasta', 'redo']) {
    const alla = html.match(new RegExp(`\\$\\('${id}'\\)\\.focus\\([^)]*\\)`, 'g')) || [];
    assert.ok(alla.length > 0, id);
    for (const f of alla) assert.match(f, /preventScroll: true/, f);
  }
});
