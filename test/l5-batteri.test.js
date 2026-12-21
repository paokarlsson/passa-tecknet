// L5: ritningen pausar i bakgrunden och när inget rör sig.
// Testar beslutsfunktionen Ritpaus.behoverRita och kontrollerar i HTML-koden att både
// app/index.html och app/plugg.html använder den och startar om slingan vid visibilitychange.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { behoverRita } = require('../app/ritpaus.js');

const las = (f) => fs.readFileSync(path.join(__dirname, '..', 'app', f), 'utf8');

test('L5: behoverRita ritar bara när sidan syns och tecknet rör sig', () => {
  assert.strictEqual(behoverRita({ dold: false, slut: 2, t: 0 }), true);
  assert.strictEqual(behoverRita({ dold: false, slut: 2, t: 1.99 }), true);
  // Dold sida: inga bildrutor, oavsett var tecknet är.
  assert.strictEqual(behoverRita({ dold: true, slut: 2, t: 0 }), false);
  assert.strictEqual(behoverRita({ dold: true, slut: 2, t: 1 }), false);
  // Tecknet har spelats klart: figuren står still.
  assert.strictEqual(behoverRita({ dold: false, slut: 2, t: 2 }), false);
  assert.strictEqual(behoverRita({ dold: false, slut: 2, t: 5 }), false);
  // Inget tecken visas.
  assert.strictEqual(behoverRita({ dold: false, slut: null, t: 0 }), false);
  assert.strictEqual(behoverRita({ dold: false, t: 0 }), false);
  assert.strictEqual(behoverRita({}), false);
  assert.strictEqual(behoverRita(), false);
  assert.strictEqual(behoverRita({ dold: false, slut: 2, t: NaN }), false);
});

for (const [fil, slinga] of [['index.html', 'loop'], ['plugg.html', 'slinga']]) {
  test(`L5: ${fil} laddar ritpaus.js och slingan använder behoverRita`, () => {
    const html = las(fil);
    assert.match(html, /<script src="\.\/ritpaus\.js"><\/script>/);
    assert.match(html, /window\.Ritpaus/);
    // Nästa bildruta begärs bara när behoverRita säger ja, med document.hidden som dold.
    const villkor = new RegExp(`if \\(RP\\.behoverRita\\(\\{ dold: document\\.hidden, slut, t[^}]*\\}\\)\\) requestAnimationFrame\\(${slinga}\\);`);
    assert.match(html, villkor);
    // Ingen obetingad omstart av slingan eller av tecknet kvar.
    const rader = html.split('\n').filter((r) => r.includes(`requestAnimationFrame(${slinga})`));
    assert.strictEqual(rader.length, 2, `en villkorad i slingan och en i vackRitning: ${rader.join(' | ')}`);
    assert.doesNotMatch(html, /> tl\.total \+ 0\.35\) (t|tid) = 0/);
  });

  test(`L5: ${fil} startar slingan igen när sidan syns och vid nytt innehåll`, () => {
    const html = las(fil);
    assert.match(html, /document\.addEventListener\('visibilitychange', \(\) => \{ if \(!document\.hidden\) vackRitning\(\); \}\);/);
    // vackRitning startar inte när sidan är dold och startar inte två slingor samtidigt.
    assert.match(html, /vackRitning = \(\) => \{\s*if \(ritar \|\| document\.hidden\) return;\s*ritar = true;/);
    assert.ok((html.match(/vackRitning\(\)/g) || []).length >= 3, 'vackRitning anropas vid nytt innehåll');
  });
}

test('K-0059: bara Snabbare och snabbare spelar om, och bara tills ett varv har gått i normal fart', () => {
  const Sorter = require('../app/sorter.js');
  assert.strictEqual(Sorter.spelaOm('snabbare', 0.25), true);
  assert.strictEqual(Sorter.spelaOm('snabbare', 0.99), true);
  assert.strictEqual(Sorter.spelaOm('snabbare', 1), false);
  for (const id of ['vanlig', 'spegeln', 'udda', 'vadsager', 'pussla']) {
    assert.strictEqual(Sorter.spelaOm(id, 0.25), false, id);
    assert.strictEqual(Sorter.spelaOm(id, 1), false, id);
  }
  // Simulerad slinga som i app/index.html: ett tecken på 1,5 s med 60 bildrutor per sekund.
  const slinga = (id) => {
    let t = 0, sortT = 0, varvFart = 1, varv = 0, bilder = 0, fartVidSlut = null;
    const slut = 1.5 + 0.35;
    while (behoverRita({ dold: false, slut, t }) && bilder < 10000) {
      const dt = 1 / 60;
      sortT += dt; bilder += 1;
      const fart = Sorter.visningFor(id, sortT, () => 0.3).fart;
      if (t === 0) varvFart = fart;
      t = Math.min(slut, t + dt * fart);
      if (t >= slut) fartVidSlut = varvFart;
      if (t >= slut && Sorter.spelaOm(id, varvFart)) { t = 0; varv += 1; }
    }
    return { t, slut, varv, sortT, fartVidSlut, bilder };
  };
  const s = slinga('snabbare');
  assert.ok(s.bilder < 10000, 'slingan stannar');
  assert.ok(s.varv >= 1, 'tecknet spelas om');
  assert.strictEqual(s.fartVidSlut, 1, 'sista varvet gick i normal fart');
  assert.strictEqual(s.t, s.slut, 'figuren står still i slutläget');
  assert.ok(s.sortT >= 8, `farten hann bli normal (${s.sortT})`);
  for (const id of ['vanlig', 'spegeln']) {
    const v = slinga(id);
    assert.strictEqual(v.varv, 0, id);
    assert.strictEqual(v.t, v.slut, id);
    assert.ok(v.sortT < 2, `${id} spelas en gång (${v.sortT})`);
  }
  // Slingan i spelet använder samma beslut.
  assert.match(las('index.html'), /if \(t >= slut && Sort && Sort\.spelaOm\(sortId, varvFart\)\) \{ t = 0;/);
});

test('L5: spelet väcker slingan vid ny fråga och Se igen, pluggkorten vid nytt kort', () => {
  const index = las('index.html');
  assert.match(index, /function visaFraga\(f\) \{[\s\S]*?vackRitning\(\);[\s\S]*?\n  \}/);
  assert.match(index, /\$\('seIgen'\)\.addEventListener\('click', \(\) => \{[\s\S]*?vackRitning\(\);[\s\S]*?\}\);/);
  const plugg = las('plugg.html');
  assert.match(plugg, /function spela\(id\) \{\s*visatTecken = id; tid = 0;\s*vackRitning\(\);/);
});
