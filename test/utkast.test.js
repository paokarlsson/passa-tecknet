'use strict';
// F4: utkastläget. Testar hjälparna i spel.js, erkännandet på Om-sidan och att ingen film bäddas in i app/.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const ROT = path.join(__dirname, '..');
const las = (f) => fs.readFileSync(path.join(ROT, f), 'utf8');
const html = las('app/index.html');
const kallor = las('app/om.html').match(/<section id="kallor"[\s\S]*?<\/section>/)[0];
const S = require('../app/spel.js');
const V = require('../motor/validera.js');

test('statusEtikett ger Utkast, maskinomvandlat, ogranskat för utkast', () => {
  assert.strictEqual(V.statusEtikett(null, 'hej'), 'Utkast, maskinomvandlat, ogranskat');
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

test('startskärmens sidfot säger att tecknen är ogranskade och länkar till källorna på Om-sidan', () => {
  const fot = html.match(/<footer class="sidfot">[\s\S]*?<\/footer>/);
  assert.ok(fot, 'sidfoten saknas');
  assert.match(fot[0], /Svenskt teckenspråk \(STS\)/);
  assert.match(fot[0], /ogranskade utkast/);
  assert.match(fot[0], /href="\.\/om\.html#kallor"/);
});

test('inställningen Dölj utkast finns, sparas i localStorage och filtrerar ordlistan', () => {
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

// --- F4, sista 5 %: alla utkast i datat, Om-vyn och hela app/ ---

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
});

test('Om-sidan erkänner Stockholms universitet och CC BY-NC-SA 4.0', () => {
  const om = kallor;
  assert.match(om, /href="https:\/\/teckensprakslexikon\.su\.se\/"/);
  assert.match(om, /Stockholms universitet/);
  assert.match(om, /CC BY-NC-SA 4\.0/);
  assert.match(om, /ingen kommersiell användning/);
});

test('Om-sidan säger svenskt teckenspråk, inte TAKK, inte granskade och ersätter inte en kurs', () => {
  const om = kallor.toLowerCase();
  for (const s of ['svenskt teckenspråk', 'takk', 'inte granskade', 'ersätter inte']) {
    assert.ok(om.includes(s), `Om-sidan saknar "${s}"`);
  }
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
});

test('ingen film bäddas in: ingen video, iframe, object eller embed någonstans i app/', () => {
  for (const [f, t] of appFiler()) {
    assert.doesNotMatch(t, /<(video|iframe|object|embed)\b/i, f);
    assert.doesNotMatch(t, /createElement\(\s*['"`](video|iframe|object|embed)/i, f);
    assert.doesNotMatch(t, /teckensprakslexikon\.su\.se[^"'`\s]*\.(mp4|webm|m3u8)/i, f + ': länk direkt till film');
  }
});
