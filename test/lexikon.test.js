// B27: lexikonkontroll. Receptens handfält jämförs med vad lexikonets transkription säger.
// Källa: Svenskt teckenspråkslexikon, Stockholms universitet (teckensprakslexikon.su.se),
// CC BY-NC-SA 4.0. Transkriptionerna läses ur test/fixtur/lexikon-utdrag.csv (använda rader).
// Alla tecken är ogranskade utkast tills döva granskare godkänt dem.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const rot = path.join(__dirname, '..');
const las = (p) => JSON.parse(fs.readFileSync(path.join(rot, p), 'utf8'));
const tecken = las('data/tecken.json');
const symboler = las('data/lexikon/symboler.json');
const ORD = ['hej', 'tack', 'kaffe'];

const modul = () => import(pathToFileURL(path.join(rot, 'verktyg/transkription.mjs')).href);

// id -> transkription ur fixturen (dumpens format: citerade fält med komma).
async function transkriptioner() {
  const { lasCsv } = await import(pathToFileURL(path.join(rot, 'verktyg/lexikon.mjs')).href);
  const rader = lasCsv(fs.readFileSync(path.join(rot, 'test/fixtur/lexikon-utdrag.csv'), 'utf8'));
  return new Map(rader.map((r) => [r[0], r[1]]));
}

// urval.csv: id;ord;... Ger ord -> lexikon-id.
function urval() {
  const text = fs.readFileSync(path.join(rot, 'data/lexikon/urval.csv'), 'utf8');
  const m = new Map();
  for (const rad of text.split('\n')) {
    if (rad.startsWith('#') || rad.startsWith('id;') || !rad.trim()) continue;
    const [id, ord] = rad.split(';');
    m.set(ord, id);
  }
  return m;
}

const recept = (ord) => {
  const r = tecken[ord];
  assert.ok(r, `receptet ${ord} finns i data/tecken.json`);
  return r;
};
const klon = (o) => JSON.parse(JSON.stringify(o));

async function forvantat(ord) {
  const { tolka } = await modul();
  const id = recept(ord).lex ?? urval().get(ord);
  assert.ok(id, `${ord} har lexikon-id`);
  assert.equal(urval().get(ord), id, `${ord}: lex-fältet stämmer med urval.csv`);
  const t = (await transkriptioner()).get(id);
  assert.ok(t, `transkription för ${ord} (${id}) finns i fixturen`);
  return tolka(t, symboler);
}

test('tolka ger handfält ur transkriptionen', async () => {
  const kaffe = await forvantat('kaffe');
  assert.deepEqual(kaffe.H, { form: 'knuten', rikt: 'fram', vrid: 'vänster' });
  // Passiva handen är högervänd i lexikonet, och motorn speglar V (B24).
  assert.deepEqual(kaffe.V, { form: 'knuten', rikt: 'fram', vrid: 'vänster' });
  assert.equal(kaffe.lage, 'andra');
  assert.equal(kaffe.kontakt, true);
  assert.equal(kaffe.rorelse[0].typ, 'cirkel');
  assert.ok(kaffe.luckor.some((l) => l.kod === 'U+10C939'), 'ovanför är en lucka');

  const hej = await forvantat('hej');
  assert.deepEqual(hej.H, { form: 'flat', rikt: 'upp', vrid: 'fram' });
  assert.equal(hej.lage, 'panna');
  assert.deepEqual(hej.rorelse.map((r) => [r.typ, [...r.hall].sort()]), [['för', ['fram', 'höger']]]);

  const tack = await forvantat('tack');
  assert.deepEqual(tack.H, { form: 'T', rikt: 'fram', vrid: 'vänster' });
  assert.equal(tack.lage, 'neutral');
  assert.equal(tack.kontakt, false);
});

test('hej, tack och kaffe stämmer med lexikonet eller har motiverad avvikelse', async () => {
  const { jamfor } = await modul();
  let totalt = 0;
  for (const ord of ORD) {
    const avv = jamfor(recept(ord), await forvantat(ord));
    totalt += avv.length;
    console.log(`lexikonkontroll ${ord}: ${avv.length} avvikelser`, avv.length ? JSON.stringify(avv) : '');
    assert.deepEqual(avv, [], `${ord} har omotiverade avvikelser`);
  }
  console.log(`lexikonkontroll: ${totalt} avvikelser i ${ORD.length} recept`);
});

test('fel handform larmar med fält och förväntat värde', async () => {
  const { jamfor } = await modul();
  const r = klon(recept('kaffe'));
  r.form = 'flat';
  const avv = jamfor(r, await forvantat('kaffe'));
  console.log('felrecept handform:', avv.length, 'avvikelser');
  assert.deepEqual(avv, [{ falt: 'form', forvantat: 'knuten', faktiskt: 'flat' }]);
});

test('fel vrid larmar med fält och förväntat värde', async () => {
  const { jamfor } = await modul();
  const r = klon(recept('hej'));
  r.vrid = 'ned';
  const avv = jamfor(r, await forvantat('hej'));
  console.log('felrecept vrid:', avv.length, 'avvikelser');
  assert.deepEqual(avv, [{ falt: 'vrid', forvantat: 'fram', faktiskt: 'ned' }]);
});

test('saknad kontakt larmar med fält och förväntat värde', async () => {
  const { jamfor } = await modul();
  const r = klon(recept('kaffe'));
  delete r.start.kontakt;
  const avv = jamfor(r, await forvantat('kaffe'));
  console.log('felrecept kontakt:', avv.length, 'avvikelser');
  assert.deepEqual(avv, [{ falt: 'start.kontakt', forvantat: 'andra', faktiskt: undefined }]);
});

test('motiverad avvikelse i receptet tystar larmet för just det fältet', async () => {
  const { jamfor } = await modul();
  const r = klon(recept('kaffe'));
  r.form = 'flat';
  r.vrid = 'ned';
  r.avvikelse = { form: 'testfall: motiverad avvikelse' };
  const avv = jamfor(r, await forvantat('kaffe'));
  assert.deepEqual(avv, [{ falt: 'vrid', forvantat: 'vänster', faktiskt: 'ned' }]);
});

test('okända och nya kodpunkter stoppar inte tolkningen', async () => {
  const { tolka } = await modul();
  const f = tolka(String.fromCodePoint(0x10c94a, 0x10c934, 0x10c936, 0x10c9ff), symboler);
  assert.deepEqual(f.H, { form: 'T', rikt: 'fram', vrid: 'vänster' });
  assert.deepEqual(f.okanda, ['U+10C9FF']);
});

// Testaren sprint 34: rörelse och passiv hand larmar också med fält och förväntat värde.
test('fel cirkelriktning i kaffe larmar på stegets w', async () => {
  const { jamfor } = await modul();
  const r = klon(recept('kaffe'));
  r.steg[0].w = 'höger';
  const avv = jamfor(r, await forvantat('kaffe'));
  assert.deepEqual(avv, [{ falt: 'steg[0].w', forvantat: 'vänster', faktiskt: 'höger' }]);
});

test('fel handform på passiva handen i kaffe larmar på V.form', async () => {
  const { jamfor } = await modul();
  const r = klon(recept('kaffe'));
  r.V.form = 'flat';
  const avv = jamfor(r, await forvantat('kaffe'));
  assert.deepEqual(avv, [{ falt: 'V.form', forvantat: 'knuten', faktiskt: 'flat' }]);
});
