// B27: lexikonkontroll. Receptens handfält, kontakt och rörelseriktning jämförs med vad lexikonets transkription säger.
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
  // B33: ovanför (U+10C939) har token i stället för lucka B10.
  assert.ok(!kaffe.luckor.some((l) => l.kod === 'U+10C939'), 'ovanför är ingen lucka');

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
  console.log(`Lexikonkontroll: ${totalt} avvikelser`);
});

test('fel handform larmar med fält och förväntat värde', async () => {
  const { jamfor } = await modul();
  const r = klon(recept('kaffe'));
  r.form = 'flat';
  const avv = jamfor(r, await forvantat('kaffe'));
  console.log('felrecept handform:', avv.length, 'avvikelser');
  assert.deepEqual(avv, [{ falt: 'form', forvantat: 'knuten', fick: 'flat' }]);
});

test('fel vrid larmar med fält och förväntat värde', async () => {
  const { jamfor } = await modul();
  const r = klon(recept('hej'));
  r.vrid = 'ned';
  const avv = jamfor(r, await forvantat('hej'));
  console.log('felrecept vrid:', avv.length, 'avvikelser');
  assert.deepEqual(avv, [{ falt: 'vrid', forvantat: 'fram', fick: 'ned' }]);
});

test('saknad kontakt larmar med fält och förväntat värde', async () => {
  const { jamfor } = await modul();
  const r = klon(recept('kaffe'));
  delete r.start.kontakt;
  const avv = jamfor(r, await forvantat('kaffe'));
  console.log('felrecept kontakt:', avv.length, 'avvikelser');
  assert.deepEqual(avv, [{ falt: 'kontakt', forvantat: 'andra', fick: undefined }]);
});

test('motiverad avvikelse i receptet tystar larmet för just det fältet', async () => {
  const { jamfor } = await modul();
  const r = klon(recept('kaffe'));
  r.form = 'flat';
  r.vrid = 'ned';
  r.avvikelse = { form: 'testfall: motiverad avvikelse' };
  const avv = jamfor(r, await forvantat('kaffe'));
  assert.deepEqual(avv, [{ falt: 'vrid', forvantat: 'vänster', fick: 'ned' }]);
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
  assert.deepEqual(avv, [{ falt: 'steg[0].w', forvantat: 'vänster', fick: 'höger' }]);
});

test('fel handform på passiva handen i kaffe larmar på V.form', async () => {
  const { jamfor } = await modul();
  const r = klon(recept('kaffe'));
  r.V.form = 'flat';
  const avv = jamfor(r, await forvantat('kaffe'));
  assert.deepEqual(avv, [{ falt: 'V.form', forvantat: 'knuten', fick: 'flat' }]);
});

// B27 sista delen: kontakt (mot vad / vilken del) och rörelseriktning.
test('tolka ger kontaktmål och luckfält', async () => {
  const kaffe = await forvantat('kaffe');
  // B33: ovanför har token (start.del lillsida), så handdelen jämförs.
  assert.deepEqual(kaffe.kontaktMal, { mot: 'andra', del: 'lillsida' });
  assert.ok(!kaffe.luckfalt.includes('kontakt.del'), 'ovanför har token, så handdelen jämförs');
  const hej = await forvantat('hej');
  // B40 (sprint 49): bredvid (U+10C93A) har token med start.del pektopp efter hej, så handdelen jämförs.
  assert.deepEqual(hej.kontaktMal, { mot: 'panna', del: 'pektopp' });
  const tack = await forvantat('tack');
  assert.equal(tack.kontaktMal, null);
  assert.equal(tack.medial, false);
});

test('fixturrecept utan kontaktsteg larmar på kontakt med förväntat värde', async () => {
  const { jamfor } = await modul();
  const r = klon(recept('hej'));
  delete r.start.kontakt;
  delete r.start.del;
  r.start.lage = 'panna';
  const avv = jamfor(r, await forvantat('hej'));
  assert.deepEqual(avv, [{ falt: 'kontakt', forvantat: 'panna', fick: undefined }]);
});

test('kontakt mot fel läge larmar, kontaktsteg mot rätt läge godtas', async () => {
  const { jamfor } = await modul();
  const r = klon(recept('hej'));
  r.start.kontakt = 'haka';
  const f = await forvantat('hej');
  assert.deepEqual(jamfor(r, f), [{ falt: 'kontakt', forvantat: 'panna', fick: 'haka' }]);
  // Kontakten som ett eget steg (typ 'kontakt', mot) räknas också, och steget
  // flyttar inte rörelsestegens numrering.
  delete r.start.kontakt;
  r.start.lage = 'panna';
  r.steg.unshift({ typ: 'kontakt', mot: 'pannsida', del: 'pektopp', tid: 0.1 });
  assert.deepEqual(jamfor(r, f), []);
});

test('kontaktens handdel jämförs när relationen anger den, och hoppas över vid lucka', async () => {
  const { tolka, jamfor } = await modul();
  // Konstruerad symboltabell: relationen ovanför får token { del: 'handflata' }.
  const egna = klon(symboler);
  const rel = egna.rader.find((r) => r.kod === 'U+10C939');
  delete rel.lucka;
  rel.token = { del: 'handflata' };
  const t = (await transkriptioner()).get('02042');
  const f = tolka(t, egna);
  assert.deepEqual(f.kontaktMal, { mot: 'andra', del: 'handflata' });
  assert.ok(!f.luckfalt.includes('kontakt.del'));
  const r = klon(recept('kaffe'));
  assert.deepEqual(jamfor(r, f), [{ falt: 'kontakt.del', forvantat: 'handflata', fick: 'lillsida' }]);
  // Med lexikonets riktiga tabell (token från B33) larmar handdelen inte.
  assert.deepEqual(jamfor(r, await forvantat('kaffe')), []);
});

test('fel rörelseriktning larmar på riktning med förväntat värde', async () => {
  const { jamfor } = await modul();
  const r = klon(recept('tack'));
  r.steg[1].hall = 'upp';
  assert.deepEqual(jamfor(r, await forvantat('tack')), [{ falt: 'riktning', forvantat: 'fram', fick: 'upp' }]);
  // hej: framåt och åt höger. Dominerar ett tredje håll larmar det.
  const h = klon(recept('hej'));
  h.steg[1].hall = ['höger', 'fram', 'ned', 'ned', 'ned'];
  assert.deepEqual(jamfor(h, await forvantat('hej')), [{ falt: 'riktning', forvantat: ['fram', 'höger'], fick: h.steg[1].hall }]);
});

test('rörelsesymbol med lucka hoppas över i stället för att larma', async () => {
  const { tolka, jamfor } = await modul();
  // T-handen framåtriktad, vänstervänd, divergerar. Sedan sprint 44 har divergerar token
  // (B35), så en konstruerad tabell ger symbolen en lucka igen för att pröva överhoppet.
  const egna = klon(symboler);
  const rad = egna.rader.find((x) => x.kod === 'U+10C979');
  delete rad.token;
  rad.lucka = 'B35';
  const f = tolka(String.fromCodePoint(0x10c94a, 0x10c934, 0x10c936, 0x10c979), egna);
  assert.ok(f.luckfalt.includes('rorelse'));
  const r = klon(recept('tack'));
  r.steg[1].hall = 'upp';
  assert.deepEqual(jamfor(r, f), []);
});

test('medial kontakt ger förväntat kontaktsteg', async () => {
  const { tolka, jamfor } = await modul();
  // Pannan, flata handen uppåtriktad och framåtvänd, förs framåt, medial kontakt.
  const f = tolka(String.fromCodePoint(0x10c903, 0x10c922, 0x10c935, 0x10c937, 0x10c983, 0x10c961), symboler);
  assert.equal(f.medial, true);
  assert.deepEqual(f.kontaktMal, { mot: 'panna' });
  const r = { form: 'flat', rikt: 'upp', vrid: 'fram', start: { lage: 'panna' }, steg: [{ typ: 'för', hall: 'fram' }] };
  assert.deepEqual(jamfor(r, f), [{ falt: 'kontakt', forvantat: 'panna', fick: undefined }]);
  r.steg.push({ typ: 'kontakt', mot: 'panna', del: 'handflata' });
  assert.deepEqual(jamfor(r, f), []);
});

// Dumpberoende del: alla recept med lex-id kontrolleras mot hela dumpen. Avvikelserna
// skrivs ut men larmar inte (bara hej, tack och kaffe har krav). Hoppas över utan dumpen.
const DUMP = process.env.LEXIKON_CSV || '/tmp/claude-0/s/110202904289/scratchpad/lexikon/lexicon-data.csv';
test('alla recept med lex-id mot dumpen (skrivs ut)', { skip: !fs.existsSync(DUMP) && 'dumpen saknas' }, async () => {
  const { tolka, jamfor } = await modul();
  const { lasFil } = await import(pathToFileURL(path.join(rot, 'verktyg/lexikon.mjs')).href);
  const dump = new Map(lasFil(DUMP).map((r) => [r[0], r[1]]));
  let totalt = 0;
  let antal = 0;
  for (const [ord, r] of Object.entries(tecken)) {
    const t = r.lex && dump.get(r.lex);
    if (!t) continue;
    antal++;
    const avv = jamfor(r, tolka(t, symboler));
    totalt += avv.length;
    if (avv.length) console.log(`lexikonkontroll dump ${ord}: ${JSON.stringify(avv)}`);
    if (ORD.includes(ord)) assert.deepEqual(avv, [], `${ord} har omotiverade avvikelser mot dumpen`);
  }
  assert.ok(antal >= ORD.length, 'dumpen har hej, tack och kaffe');
  console.log(`Lexikonkontroll (dumpen): ${totalt} avvikelser i ${antal} recept`);
});
