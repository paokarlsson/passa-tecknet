'use strict';
// F4: utkastläget. Läser index.html och spel.js som text (som spel.test.js) och testar hjälparna i spel.js.
// Pluggvyn (Pluggkort) finns inte än (pausad). Testet nedan för pluggvyn kräver därför bara att en
// framtida pluggvy (en fil i app/ som nämner Pluggkort eller id="plugg...") använder samma hjälpare.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const ROT = path.join(__dirname, '..');
const las = (f) => fs.readFileSync(path.join(ROT, f), 'utf8');
const html = las('app/index.html');
const spelJs = las('app/spel.js');
const S = require('../app/spel.js');
const V = require('../motor/validera.js');

test('statusEtikett ger Utkast, maskinomvandlat, ogranskat för utkast', () => {
  assert.strictEqual(V.statusEtikett(null, 'hej'), 'Utkast, maskinomvandlat, ogranskat');
  assert.match(html, /id="status-etikett"[^>]*>Utkast, maskinomvandlat, ogranskat</);
});

test('spelvyn visar märket Utkast och lexikonlänken i ny flik, utan video eller iframe', () => {
  assert.match(html, /<span class="utkastmarke">Utkast<\/span>/);
  const a = html.match(/<a id="lexlank"[^>]*>([^<]*)<\/a>/);
  assert.ok(a, 'lexlank saknas');
  assert.strictEqual(a[1], 'Se tecknet i Svenskt teckenspråkslexikon');
  assert.match(a[0], /target="_blank"/);
  assert.match(a[0], /rel="noopener"/);
  for (const t of [html, spelJs]) {
    assert.doesNotMatch(t, /<video|<iframe|createElement\(['"](video|iframe)/i);
  }
  assert.match(html, /S\.arUtkast\(granskning, f\.tecken\)/, 'märket styrs av granskningen');
  assert.match(html, /S\.lexikonLank\(recept\[res\.facit\]\.lex\)/);
  assert.match(spelJs, /https:\/\/teckensprakslexikon\.su\.se\/ord\//);
});

test('arUtkast: saknad fil, saknad post och okänd status räknas som utkast', () => {
  const g = { tecken: { hej: { status: 'godkant' }, tack: { status: 'granskat' }, bil: { status: 'utkast' }, kaffe: { status: 'klar' } } };
  assert.strictEqual(S.arUtkast(null, 'hej'), true);
  assert.strictEqual(S.arUtkast(g, 'finnsinte'), true);
  assert.strictEqual(S.arUtkast(g, 'toString'), true);
  assert.strictEqual(S.arUtkast(g, 'bil'), true);
  assert.strictEqual(S.arUtkast(g, 'kaffe'), true);
  assert.strictEqual(S.arUtkast(g, 'hej'), false);
  assert.strictEqual(S.arUtkast(g, 'tack'), false);
});

test('lexikonLank pekar på teckensprakslexikon.su.se/ord/<lex> och godtar bara siffror', () => {
  assert.strictEqual(S.lexikonLank('00032'), 'https://teckensprakslexikon.su.se/ord/00032');
  assert.strictEqual(S.lexikonLank(undefined), null);
  assert.strictEqual(S.lexikonLank('javascript:alert(1)'), null);
  const recept = require('../data/tecken.json');
  for (const [id, r] of Object.entries(recept)) assert.ok(S.lexikonLank(r.lex), id + ' saknar giltigt lex');
});

test('sidfoten visar erkännandet av Stockholms universitet och licenslänken', () => {
  const om = html.match(/<footer class="sidfot">[\s\S]*?<\/footer>/);
  assert.ok(om, 'sidfoten saknas');
  assert.match(om[0], /Svenskt teckenspråkslexikon, Stockholms universitet/);
  assert.match(om[0], /href="https:\/\/creativecommons\.org\/licenses\/by-nc-sa\/4\.0\/"/);
  assert.match(om[0], /CC BY-NC-SA 4\.0/);
});

test('inställningen Dölj utkast finns, sparas i localStorage och filtrerar ordlistan', () => {
  assert.match(html, /<input type="checkbox" id="doljUtkast">\s*Dölj utkast/);
  assert.match(html, /localStorage\.setItem\(UTKASTNYCKEL/);
  assert.match(html, /localStorage\.getItem\(UTKASTNYCKEL\)/);
  assert.match(html, /S\.filtreraUtkast\(recept, granskning, doljUtkast\.checked\)/);
  const recept = { hej: {}, tack: {}, bil: {} };
  const g = { tecken: { hej: { status: 'godkant' }, tack: { status: 'granskat' } } };
  assert.deepStrictEqual(S.filtreraUtkast(recept, g, false), { recept, notis: null });
  const r = S.filtreraUtkast(recept, g, true);
  assert.deepStrictEqual(Object.keys(r.recept).sort(), ['hej', 'tack']);
  assert.strictEqual(r.notis, null);
});

test('Dölj utkast tömmer aldrig listan: då visas alla och en notis', () => {
  const recept = { hej: {}, tack: {} };
  const r = S.filtreraUtkast(recept, null, true);
  assert.strictEqual(r.recept, recept);
  assert.match(r.notis, /alla visas/);
  const g = { tecken: { hej: { status: 'godkant' } } };
  assert.strictEqual(S.filtreraUtkast(recept, g, true).recept, recept, 'ett tecken räcker inte för spelet');
});

// --- F4, sista 5 %: alla utkast i datat, pluggvyn, Om-vyn och hela app/ ---

const granskningData = require('../data/granskning.json');
const receptData = require('../data/tecken.json');

/** Alla textfiler i app/ (rekursivt), som [relativ sökväg, innehåll]. */
function appFiler() {
  const ut = [];
  const gaa = (dir) => {
    for (const e of fs.readdirSync(path.join(ROT, dir), { withFileTypes: true })) {
      const rel = path.join(dir, e.name);
      if (e.isDirectory()) gaa(rel);
      else if (/\.(html|js|mjs|css|webmanifest|json|svg)$/.test(e.name)) ut.push([rel, las(rel)]);
    }
  };
  gaa('app');
  return ut;
}

test('varje tecken med status utkast i datat får märket och lexikonlänken i spelvyn', () => {
  const utkast = Object.keys(receptData).filter((id) => {
    const p = granskningData.tecken[id];
    return !p || p.status === 'utkast';
  });
  assert.ok(utkast.length > 0, 'inga utkast i datat: testet testar inget');
  for (const id of utkast) {
    assert.strictEqual(S.arUtkast(granskningData, id), true, id + ' ska räknas som utkast (märket)');
    const lank = S.lexikonLank(receptData[id].lex);
    assert.ok(lank, id + ' saknar lexikonlänk');
    assert.match(lank, /^https:\/\/teckensprakslexikon\.su\.se\/ord\/\d+$/);
  }
  // Spelvyn: märket visas när arUtkast är sant, länken sätts från lexikonLank för samma tecken.
  assert.match(html, /\$\('utkast-rad'\)\.hidden = !S\.arUtkast\(granskning, f\.tecken\)/);
  assert.match(html, /S\.arUtkast\(granskning, res\.facit\) \? S\.lexikonLank\(recept\[res\.facit\]\.lex\)/);
  assert.match(html, /\$\('lexlank'\)\.href = lank; \$\('lexlank'\)\.hidden = false;/);
  // Märket och länken ligger i samma rad, så märket visas aldrig utan att länken kan visas.
  assert.match(html, /id="utkast-rad"[^>]*><span class="utkastmarke">Utkast<\/span> <a id="lexlank"/);
});

test('pluggvyn: finns den använder den samma märke och lexikonlänk som spelvyn', () => {
  // Rader som bara säger att pluggvyn inte finns än räknas inte.
  const plugg = appFiler()
    .map(([f, t]) => [f, t.split('\n').filter((r) => !/finns inte än/.test(r)).join('\n')])
    // Rena moduler utan DOM (lådschemat app/kort.js, I1) är ingen vy och räknas inte.
    .filter(([, t]) => /Pluggkort|id="plugg/i.test(t) && /document\.|id="/.test(t))
    // Möt tecknarna (K8, app/personer.html) visar inga tecken, bara personerna, och nämner
    // Pluggkort bara i länkar. Märket Utkast i sidfoten kontrolleras där i stället.
    // Om-sidan (M6, app/om.html) är likadan: inga tecken, Pluggkort bara i en länk.
    // Svåraste tecknen (N1, app/svarast.html) visar bara glosor och andel rätt, inga tecken,
    // och nämner Pluggkort bara i sidfotens länk. Märket Utkast i sidfoten kontrolleras nedan.
    .filter(([f]) => !/(personer|om|svarast)\.html$/.test(f));
  for (const [f, t] of plugg) {
    assert.match(t, /arUtkast\(/, f + ': pluggvyn saknar utkastmärket');
    assert.match(t, /lexikonLank\(/, f + ': pluggvyn saknar lexikonlänken');
    assert.match(t, /utkastmarke/, f + ': pluggvyn saknar märket Utkast');
  }
  for (const namn of ['personer.html', 'om.html']) {
    const sida = appFiler().find(([f]) => path.basename(f) === namn);
    if (!sida) continue;
    assert.match(sida[1], /class="utkastmarke">Utkast</, namn + ': sidfoten saknar märket Utkast');
    assert.doesNotMatch(sida[1], /tecken\.json/, namn + ' visar tecken och måste då ha arUtkast och lexikonLank');
  }
  const svarast = appFiler().find(([f]) => path.basename(f) === 'svarast.html');
  if (svarast) {
    assert.match(svarast[1], /class="utkastmarke">Utkast</, 'svarast.html: sidfoten saknar märket Utkast');
    // Läser tecken.json bara för glosorna; ritar inga tecken (ingen motor eller spelare).
    assert.doesNotMatch(svarast[1], /motor\/|engine\.js|<canvas/, 'svarast.html ritar tecken och måste då ha arUtkast och lexikonLank');
  }
  // Hjälparna som pluggvyn ska använda exporteras från spel.js.
  for (const fn of ['arUtkast', 'lexikonLank', 'filtreraUtkast']) assert.strictEqual(typeof S[fn], 'function', fn);
});

test('alla länkar till lexikonet och licensen öppnas i ny flik med rel=noopener', () => {
  const lankar = html.match(/<a\b[^>]*(teckensprakslexikon|creativecommons|id="lexlank")[^>]*>/g) || [];
  assert.ok(lankar.length >= 3, 'för få lexikon-/licenslänkar');
  for (const a of lankar) {
    assert.match(a, /target="_blank"/, a);
    assert.match(a, /rel="[^"]*\bnoopener\b[^"]*"/, a);
  }
});

test('Om-vyn (sidfoten) erkänner Stockholms universitet och CC BY-NC-SA 4.0', () => {
  const om = html.match(/<footer class="sidfot">[\s\S]*?<\/footer>/)[0];
  assert.match(om, /href="https:\/\/teckensprakslexikon\.su\.se\/"/);
  assert.match(om, /Stockholms universitet/);
  assert.match(om, /CC BY-NC-SA 4\.0/);
  assert.match(om, /ingen kommersiell användning/);
});

test('Dölj utkast tar bort utkasten ur urvalet med riktigt data', () => {
  const g = JSON.parse(JSON.stringify(granskningData));
  const ids = Object.keys(receptData);
  // Två granskade tecken, resten utkast: bara de granskade blir kvar.
  g.tecken[ids[0]].status = 'godkant';
  g.tecken[ids[1]].status = 'granskat';
  const r = S.filtreraUtkast(receptData, g, true);
  assert.deepStrictEqual(Object.keys(r.recept).sort(), [ids[0], ids[1]].sort());
  for (const id of Object.keys(r.recept)) assert.strictEqual(S.arUtkast(g, id), false);
  assert.strictEqual(r.notis, null);
  // Avstängd inställning: alla visas.
  assert.strictEqual(S.filtreraUtkast(receptData, g, false).recept, receptData);
  // Spelet använder det filtrerade urvalet när ordlistan byggs.
  assert.match(html, /const urval = S\.filtreraUtkast\(recept, granskning, doljUtkast\.checked\)/);
});

test('ingen film bäddas in: ingen video, iframe, object eller embed någonstans i app/', () => {
  for (const [f, t] of appFiler()) {
    assert.doesNotMatch(t, /<(video|iframe|object|embed)\b/i, f);
    assert.doesNotMatch(t, /createElement\(\s*['"`](video|iframe|object|embed)/i, f);
    assert.doesNotMatch(t, /teckensprakslexikon\.su\.se[^"'`\s]*\.(mp4|webm|m3u8)/i, f + ': länk direkt till film');
  }
});
