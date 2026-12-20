// F9: inläsning av delad feedback, sammanslagning, versionsregeln och sorteringen.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const Feedback = require('../app/feedback.js');

const ROT = path.join(__dirname, '..');
const laddaVerktyg = () => import('../verktyg/feedback.mjs');

const temp = [];
function tempKatalog() {
  const k = fs.mkdtempSync(path.join(os.tmpdir(), 'feedback-f9-'));
  temp.push(k);
  return k;
}
test.after(() => { for (const k of temp) fs.rmSync(k, { recursive: true, force: true }); });

function post(tecken, kategorier, tid, extra = {}) {
  return Feedback.skapaFeedback({ tecken, kategorier, recept: extra.recept, kommentar: extra.kommentar }, tid);
}

test('lasIn läser listor och enskilda objekt och hoppar över trasig JSON med en varning', async () => {
  const { lasIn } = await laddaVerktyg();
  const kat = tempKatalog();
  fs.writeFileSync(path.join(kat, 'feedback-2026-12-01.json'), JSON.stringify([post('hej', ['handform'], 1000), post('tack', [], 2000)]));
  fs.writeFileSync(path.join(kat, 'en.json'), JSON.stringify(post('bil', ['lage'], 3000)));
  fs.writeFileSync(path.join(kat, 'trasig.json'), '[{"tecken": "hej",');
  fs.writeFileSync(path.join(kat, 'README.md'), '# inte json');
  fs.writeFileSync(path.join(kat, 'utan-id.json'), JSON.stringify([{ kategorier: ['lage'] }, post('ja', [], 4000)]));
  const varningar = [];
  const poster = lasIn(kat, (t) => varningar.push(t));
  assert.deepEqual(poster.map((p) => p.tecken).sort(), ['bil', 'hej', 'ja', 'tack']);
  assert.ok(varningar.some((v) => v.includes('trasig.json')), 'trasig JSON ger en varning');
  assert.ok(varningar.some((v) => v.includes('utan-id.json')), 'poster utan tecken-id ger en varning');
  assert.deepEqual(lasIn(path.join(kat, 'finns-inte'), () => {}), []);
});

test('slaIhop tar bort dubbletter med samma tecken, version, fel och tid', async () => {
  const { slaIhop, lasIn } = await laddaVerktyg();
  const a = post('hej', ['handform', 'lage'], 1000, { recept: { form: 'flat' } });
  const kopia = { ...a, kategorier: ['lage', 'handform'] };
  const annanTid = post('hej', ['handform', 'lage'], 2000, { recept: { form: 'flat' } });
  const annatFel = post('hej', ['rorelse'], 1000, { recept: { form: 'flat' } });
  const annanVersion = post('hej', ['handform', 'lage'], 1000, { recept: { form: 'knytnäve' } });
  assert.equal(slaIhop([a, kopia, annanTid, annatFel, annanVersion, a]).length, 4);

  // Samma fil delad två gånger ger inga dubbletter.
  const kat = tempKatalog();
  const lista = [a, annanTid];
  fs.writeFileSync(path.join(kat, 'feedback-2026-12-01.json'), JSON.stringify(lista));
  fs.writeFileSync(path.join(kat, 'feedback-2026-12-01 (1).json'), JSON.stringify(lista));
  assert.equal(lasIn(kat, () => {}).length, 4);
  assert.equal(slaIhop(lasIn(kat, () => {})).length, 2);
});

test('feedback på en äldre receptversion räknas som åtgärdad', async () => {
  const { sammanstall, aktuellaVersioner, arAtgardad } = await laddaVerktyg();
  const gammalt = { ord: 'hej', form: 'flat' };
  const nytt = { ord: 'hej', form: 'knytnäve' };
  const aktuella = aktuellaVersioner({ hej: nytt });
  assert.equal(aktuella.hej, Feedback.receptHash(nytt), 'samma hash som appen räknar');
  const rader = sammanstall([
    post('hej', ['handform'], 1000, { recept: gammalt }),
    post('hej', ['handform'], 2000, { recept: gammalt }),
    post('hej', ['lage'], 3000, { recept: nytt }),
  ], aktuella);
  assert.equal(rader.length, 2);
  const gammal = rader.find((r) => r.version === Feedback.receptHash(gammalt));
  const ny = rader.find((r) => r.version === Feedback.receptHash(nytt));
  assert.equal(gammal.atgardad, true);
  assert.equal(gammal.antal, 2);
  assert.equal(ny.atgardad, false);
  // Numrerade versioner jämförs som tal: bara äldre är åtgärdad.
  assert.equal(arAtgardad(2, 3), true);
  assert.equal(arAtgardad(3, 3), false);
  assert.equal(arAtgardad(4, 3), false);
  // Okänd version kan inte vara åtgärdad.
  assert.equal(arAtgardad(null, 'abc'), false);
  assert.equal(arAtgardad('abc', null), false);
});

test('sammanstall ger antal och vanligaste felet och sorterar det som ska rättas först överst', async () => {
  const { sammanstall, aktuellaVersioner, markdown } = await laddaVerktyg();
  const tecken = { hej: { ord: 'hej', a: 1 }, tack: { ord: 'tack', a: 2 }, bil: { ord: 'bil', a: 3 }, ja: { ord: 'ja', a: 4 } };
  const aktuella = aktuellaVersioner(tecken);
  const poster = [
    post('tack', ['rorelse'], 1, { recept: tecken.tack }),
    post('tack', ['rorelse', 'lage'], 2, { recept: tecken.tack }),
    post('tack', ['handform'], 3, { recept: tecken.tack }),
    post('bil', ['lage'], 4, { recept: tecken.bil }),
    post('bil', ['lage'], 5, { recept: tecken.bil }),
    post('hej', ['handform'], 6, { recept: tecken.hej }),
    post('hej', ['riktning'], 7, { recept: tecken.hej }),
    // Tre poster på en gammal version av ja: flest, men åtgärdade och därför sist.
    post('ja', ['annat'], 8, { recept: { ord: 'ja', a: 0 } }),
    post('ja', ['annat'], 9, { recept: { ord: 'ja', a: 0 } }),
    post('ja', ['annat'], 10, { recept: { ord: 'ja', a: 0 } }),
  ];
  const rader = sammanstall(poster, aktuella);
  assert.deepEqual(rader.map((r) => r.tecken), ['tack', 'bil', 'hej', 'ja']);
  assert.deepEqual(rader.map((r) => r.antal), [3, 2, 2, 3]);
  assert.deepEqual(rader.map((r) => r.atgardad), [false, false, false, true]);
  assert.equal(rader[0].vanligasteFel, 'rorelse');
  assert.equal(rader[1].vanligasteFel, 'lage');
  // Lika många: kategoriordningen från F8 avgör (handform före riktning).
  assert.equal(rader[2].vanligasteFel, 'handform');

  const md = markdown(rader, { tack: 'tack' });
  assert.match(md, /ogranskade utkast/);
  assert.match(md, /\| 1 \| tack \| tack \| [0-9a-f]{8} \| 3 \| Rörelse \|/);
  assert.match(md, /åtgärdad \(äldre version\)/);
  assert.ok(md.indexOf('| tack |') < md.indexOf('| ja |'));
});

test('kor skriver feedbacklistan, och den incheckade listan stämmer med data/feedback', async () => {
  const { kor, markdown, sammanstall, lasIn, aktuellaVersioner } = await laddaVerktyg();
  const kat = tempKatalog();
  const tecken = { hej: { ord: 'hej', form: 'flat' } };
  fs.writeFileSync(path.join(kat, 'tecken.json'), JSON.stringify(tecken));
  fs.mkdirSync(path.join(kat, 'fb'));
  fs.writeFileSync(path.join(kat, 'fb', 'a.json'), JSON.stringify([post('hej', ['handform'], 1, { recept: tecken.hej })]));
  const utfil = path.join(kat, 'lista.md');
  const rader = kor({ katalog: path.join(kat, 'fb'), teckenfil: path.join(kat, 'tecken.json'), utfil, varna: () => {} });
  assert.equal(rader.length, 1);
  assert.match(fs.readFileSync(utfil, 'utf8'), /\| 1 \| hej \| hej \|/);

  const riktiga = JSON.parse(fs.readFileSync(path.join(ROT, 'data', 'tecken.json'), 'utf8'));
  const ord = {};
  for (const [id, r] of Object.entries(riktiga)) if (r && r.ord) ord[id] = r.ord;
  const vantad = markdown(sammanstall(lasIn(path.join(ROT, 'data', 'feedback'), () => {}), aktuellaVersioner(riktiga)), ord);
  assert.equal(fs.readFileSync(path.join(ROT, 'planering', 'feedbacklista.md'), 'utf8'), vantad,
    'kör npm run feedback så att planering/feedbacklista.md är aktuell');
});

test('feedback utan receptversion eller på ett tecken som saknas i tecken.json förblir öppen (testaren, sprint 62)', async () => {
  const { sammanstall, aktuellaVersioner, markdown } = await laddaVerktyg();
  const tecken = { hej: { ord: 'hej', form: 'flat' } };
  const rader = sammanstall([
    post('hej', ['handform'], 1),                              // ingen version (receptet saknades)
    post('borta', ['lage'], 2, { recept: { ord: 'borta' } }),  // tecknet finns inte längre
    post('borta', ['lage'], 3, { recept: { ord: 'borta' } }),
  ], aktuellaVersioner(tecken));
  assert.deepEqual(rader.map((r) => [r.tecken, r.atgardad]), [['borta', false], ['hej', false]]);
  const md = markdown(rader, {});
  assert.match(md, /öppen \(tecknet finns inte i tecken\.json\)/);
  assert.match(md, /\| hej \| +\| okänd \|/);
});
