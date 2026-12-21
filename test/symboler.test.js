// B25 (handformer, läge, kontakt och relation) och B26 (rörelse, klar i sprint 34): symboltabellen data/lexikon/symboler.json.
// Källa: Svenskt teckenspråkslexikon, Stockholms universitet, CC BY-NC-SA 4.0.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('../motor/engine.js');

const { Tecken } = globalThis;
const ROT = path.join(__dirname, '..');
const FIL = path.join(ROT, 'data', 'lexikon', 'symboler.json');
const URVAL = path.join(ROT, 'data', 'lexikon', 'urval.csv');
const UTDRAG = path.join(__dirname, 'fixtur', 'lexikon-utdrag.csv');
const BACKLOGG = path.join(ROT, 'docs', 'backlogg.csv');
const DUMP = process.env.LEXIKON_CSV ||
  '/tmp/claude-0/s/110202904289/scratchpad/lexikon/lexicon-data.csv';

// Handformernas kodpunkter i lexikonets transkription (gruppen "handform").
const HANDFORMKODER = new Set([
  0x10C922, 0x10C923, 0x10C924, 0x10C925, 0x10C926, 0x10C927, 0x10C928, 0x10C929,
  0x10C92A, 0x10C92B, 0x10C92C, 0x10C92D, 0x10C92E, 0x10C92F, 0x10C930, 0x10C931,
  0x10C932, 0x10C933, 0x10C93D, 0x10C93F, 0x10C942, 0x10C943, 0x10C944, 0x10C945,
  0x10C946, 0x10C947, 0x10C948, 0x10C949, 0x10C94A, 0x10C94B, 0x10C94C, 0x10C94E,
  0x10C951, 0x10C952, 0x10C95F, 0x10C9AA, 0x10C9AB, 0x10C9AC, 0x10C9AD, 0x10C9B1,
]);
// Kodpunkter för läge, kontakt (interaktionsart kontakt och medial kontakt) och relation.
const LAGEKODER = new Set([
  0x10C900, 0x10C902, 0x10C903, 0x10C904, 0x10C905, 0x10C906, 0x10C907, 0x10C908, 0x10C909,
  0x10C90A, 0x10C90B, 0x10C90C, 0x10C911, 0x10C912, 0x10C913, 0x10C914, 0x10C915, 0x10C916,
  0x10C917, 0x10C918, 0x10C919, 0x10C91A, 0x10C91B, 0x10C91C, 0x10C91E, 0x10C920, 0x10C921,
  0x10C93C, 0x10C93E, 0x10C940, 0x10C95C, 0x10C95E, 0x10C9B2, 0x10C9B3,
]);
const KONTAKTKODER = new Set([0x10C91F, 0x10C961, 0x10C9B7]);
const RELATIONSKODER = new Set([0x10C939, 0x10C93A, 0x10C93B, 0x10C95A, 0x10C95B, 0x10C96B, 0x10C98E, 0x10C9B4]);
// B26: rörelsesymbolernas kodpunkter (rörelseriktning, handextern och handintern rörelseart
// och deras modifikatorer). Interaktionsart (till exempel växelvis U+10C987) och övrigt räknas inte.
const RORELSEKODER = new Set([
  0x10C962, 0x10C963, 0x10C964, 0x10C965, 0x10C966, 0x10C967, 0x10C968, 0x10C969, 0x10C96A,
  0x10C96F, 0x10C970, 0x10C971, 0x10C972, 0x10C973, 0x10C974, 0x10C975, 0x10C976, 0x10C977,
  0x10C978, 0x10C979, 0x10C97A, 0x10C97D, 0x10C97E, 0x10C97F, 0x10C980, 0x10C982, 0x10C983,
  0x10C984, 0x10C985, 0x10C986, 0x10C988, 0x10C989, 0x10C98A, 0x10C98B, 0x10C98C,
  0x10C97B, 0x10C9B6, // upprepad artikulation och studs
]);
// Kvar i B26: rörelsekodpunkter i urvalet som ännu saknar rad. Kaffes cirkel i sidled
// (U+10C989) har riktningen från teamets val i docs/receptformat.md (B24), så i dag är 0 kvar.
// Resten av B26 (0,3): rader för rörelsesymboler utanför urvalet och regel-ok.
const KVAR_RORELSE = 0;
const GRUPPKODER = { 'läge': LAGEKODER, kontakt: KONTAKTKODER, relation: RELATIONSKODER };
// B33: fält som relationsraderna får ha (handdelar och motorns relation i kontaktsteget).
// Handdelarna i motorn (handGeom i engine.js) som del och andraDel får ha.
const HANDDELAR = new Set(['handled', 'flata', 'rygg', 'toppar', 'pektopp', 'tumtopp', 'grepp', 'knogar', 'peksida', 'lillsida', 'knytfram']);
const RELATIONSFALT = ['start.del', 'start.andraDel', 'steg.relation', 'steg.del', 'steg.andraDel'];
const kodText = (cp) => 'U+' + cp.toString(16).toUpperCase();

const tabell = () => JSON.parse(fs.readFileSync(FIL, 'utf8'));
const urvalsId = () => fs.readFileSync(URVAL, 'utf8').split('\n')
  .filter((l) => /^\d/.test(l)).map((l) => l.split(';')[0]);

// Kodpunkter ur mängden koder i transkriptionen för de id som finns i urvalet.
function koderI(csvText, ids, mangd) {
  const koder = new Set();
  for (const rad of csvText.split('\n')) {
    const m = rad.match(/^"(\d+)","([^"]*)"/);
    if (!m || !ids.has(m[1])) continue;
    for (const c of m[2]) {
      const cp = c.codePointAt(0);
      if (mangd.has(cp)) koder.add(kodText(cp));
    }
  }
  return koder;
}
const handformerI = (csvText, ids) => koderI(csvText, ids, HANDFORMKODER);

test('symboler.json är giltig JSON med SU-erkännande, licens och under 200 kB', () => {
  assert.ok(fs.statSync(FIL).size < 200 * 1024);
  const t = tabell();
  assert.match(t.kalla, /Stockholms universitet/);
  assert.match(t.kalla, /teckensprakslexikon\.su\.se/);
  assert.equal(t.licens, 'CC BY-NC-SA 4.0');
  assert.match(t.status, /ogranskat/);
  assert.ok(Array.isArray(t.rader) && t.rader.length > 0);
});

test('varje rad har kod, grupp, namn, token eller lucka och regel-ok tom eller ett datum', () => {
  for (const r of tabell().rader) {
    assert.match(r.kod, /^U\+10C9[0-9A-F]{2}$/, r.kod);
    assert.equal(typeof r.grupp, 'string');
    assert.ok(r.namn && typeof r.namn === 'string', r.kod);
    assert.ok(('token' in r) !== ('lucka' in r), r.kod + ': exakt en av token och lucka');
    assert.match(r['regel-ok'], /^(|\d{4}-\d{2}-\d{2})$/, r.kod + ': regel-ok ska vara tom eller ett datum');
    if (r['regel-ok']) assert.ok('token' in r, r.kod + ': regel-ok kräver token');
    if (r.grupp === 'handform') assert.ok(HANDFORMKODER.has(parseInt(r.kod.slice(2), 16)), r.kod);
  }
});

test('kodpunkterna är unika', () => {
  const koder = tabell().rader.map((r) => r.kod);
  assert.equal(new Set(koder).size, koder.length);
});

test('varje token.form finns i Tecken.HANDFORM', () => {
  for (const r of tabell().rader) {
    if (!r.token || !('form' in r.token)) continue;
    assert.ok(Object.hasOwn(Tecken.HANDFORM, r.token.form), r.kod + ': ' + r.token.form);
  }
});

test('varje lucka finns som id i docs/backlogg.csv', () => {
  const ids = new Set(fs.readFileSync(BACKLOGG, 'utf8').split('\n').map((l) => l.split(';')[0]));
  for (const r of tabell().rader) {
    if (!('lucka' in r)) continue;
    assert.ok(ids.has(r.lucka), r.kod + ': ' + r.lucka);
  }
});

test('varje handformskodpunkt i utdraget för urvalets id har en rad', () => {
  const ids = new Set(urvalsId());
  const koder = handformerI(fs.readFileSync(UTDRAG, 'utf8'), ids);
  assert.ok(koder.size >= 4, 'utdraget ska ha handformer');
  const rader = new Set(tabell().rader.filter((r) => r.grupp === 'handform').map((r) => r.kod));
  for (const k of koder) assert.ok(rader.has(k), 'rad saknas för ' + k);
});

test('varje handformskodpunkt i hela urvalet har en rad (kräver lokal lexikondump)', (t) => {
  if (!fs.existsSync(DUMP)) { t.skip('lexikondumpen finns inte lokalt'); return; }
  const koder = handformerI(fs.readFileSync(DUMP, 'utf8'), new Set(urvalsId()));
  const rader = new Set(tabell().rader.filter((r) => r.grupp === 'handform').map((r) => r.kod));
  for (const k of koder) assert.ok(rader.has(k), 'rad saknas för ' + k);
});

test('läge, kontakt och relation: grupp stämmer med kodpunkten och token har rätt fält', () => {
  const TILLATNA = ['start.lage', 'start.kontakt', 'steg.typ'];
  for (const r of tabell().rader) {
    if (!(r.grupp in GRUPPKODER)) continue;
    assert.ok(GRUPPKODER[r.grupp].has(parseInt(r.kod.slice(2), 16)), r.kod + ' hör inte till ' + r.grupp);
    if (r.token && r.grupp === 'relation') {
      // B33: relationsrader anger handdelarna (start.del eller steg.del, som transkription.mjs läser)
      // och för kors, hakning och flätas relationen i kontaktsteget mot 'andra'.
      for (const f of Object.keys(r.token)) assert.ok(RELATIONSFALT.includes(f), r.kod + ': ' + f);
      assert.ok('start.del' in r.token || 'steg.del' in r.token, r.kod + ': relation ska ange del');
    } else if (r.token) {
      const falt = Object.keys(r.token);
      assert.equal(falt.length, 1, r.kod);
      assert.ok(TILLATNA.includes(falt[0]), r.kod + ': ' + falt[0]);
    }
    if (r.grupp === 'läge') assert.ok(r.token && 'start.lage' in r.token, r.kod + ': läge ska ha start.lage');
    if ('lucka' in r) assert.match(r.lucka, /^B(9|10|11|33)$/, r.kod);
  }
});

test('varje lage-token finns i Tecken.LAGE eller Tecken.ARMLAGEN (B9)', () => {
  const lagen = tabell().rader.filter((r) => r.token && 'start.lage' in r.token);
  assert.ok(lagen.length >= 5, 'tabellen ska ha lägesrader');
  for (const r of lagen) {
    assert.ok(Object.hasOwn(Tecken.LAGE, r.token['start.lage']) || Tecken.ARMLAGEN.includes(r.token['start.lage']), r.kod + ': ' + r.token['start.lage']);
  }
});

test('varje lucka i läge, kontakt och relation finns som id i docs/backlogg.csv', () => {
  const ids = new Set(fs.readFileSync(BACKLOGG, 'utf8').split('\n').map((l) => l.split(';')[0]));
  const luckor = tabell().rader.filter((r) => r.grupp in GRUPPKODER && 'lucka' in r);
  for (const r of luckor) assert.ok(ids.has(r.lucka), r.kod + ': ' + r.lucka);
});

test('varje kodpunkt för läge, kontakt och relation i utdraget för urvalets id har en rad', () => {
  const ids = new Set(urvalsId());
  const text = fs.readFileSync(UTDRAG, 'utf8');
  for (const [grupp, mangd] of Object.entries(GRUPPKODER)) {
    const koder = koderI(text, ids, mangd);
    assert.ok(koder.size >= 1, 'utdraget ska ha ' + grupp);
    const rader = new Set(tabell().rader.filter((r) => r.grupp === grupp).map((r) => r.kod));
    for (const k of koder) assert.ok(rader.has(k), grupp + ': rad saknas för ' + k);
  }
});

test('varje kodpunkt för läge, kontakt och relation i hela urvalet har en rad (kräver lokal lexikondump)', (t) => {
  if (!fs.existsSync(DUMP)) { t.skip('lexikondumpen finns inte lokalt'); return; }
  const text = fs.readFileSync(DUMP, 'utf8');
  const ids = new Set(urvalsId());
  for (const [grupp, mangd] of Object.entries(GRUPPKODER)) {
    const rader = new Set(tabell().rader.filter((r) => r.grupp === grupp).map((r) => r.kod));
    for (const k of koderI(text, ids, mangd)) assert.ok(rader.has(k), grupp + ': rad saknas för ' + k);
  }
});

// Motorns stegtyper läses ur engine.js (case i kompilera), så att tabellen inte kan
// hänvisa till ett steg som motorn inte kan läsa.
const STEGTYPER = new Set([...fs.readFileSync(path.join(ROT, 'motor', 'engine.js'), 'utf8')
  .matchAll(/case '([^']+)':\s*(?:\{|lagg)/g)].map((m) => m[1]));
const giltigtHall = (h) => { try { Tecken.hall(h); return true; } catch (e) { return false; } };

test('B25: varje token är ett receptfält som motorn kan läsa (inga beskrivande platshållare)', () => {
  const FALT = ['form', 'start.lage', 'start.kontakt', 'steg.typ', 'steg.hall', 'steg.u', 'steg.w', 'steg.fingrar', 'steg.tvahand', 'steg.langd', ...RELATIONSFALT,
    'rikt', 'vrid', 'avgr', // B39: attityd (rikt, vrid) och avgränsare (avgr)
    'vaxelvis', // B42 (sprint 52): växelvis är ett receptfält (vaxelvis: true) som motorn läser
    'steg.tur']; // E4 (sprint 62): fram och tillbaka, lex2recept skriver ut det som motorns upprepa-steg
  assert.ok(STEGTYPER.has('för') && STEGTYPER.has('cirkel'), 'stegtyperna ska gå att läsa ur motorn');
  for (const r of tabell().rader) {
    if (!r.token) continue;
    for (const [falt, v] of Object.entries(r.token)) {
      assert.ok(FALT.includes(falt), r.kod + ': okänt fält ' + falt);
      if (falt === 'form') assert.ok(Object.hasOwn(Tecken.HANDFORM, v), r.kod + ': ' + v);
      if (falt === 'start.lage') assert.ok(Object.hasOwn(Tecken.LAGE, v) || Tecken.ARMLAGEN.includes(v), r.kod + ': ' + v);
      if (falt === 'start.kontakt') {
        assert.ok(v === 'start.lage' || Tecken.kontaktNycklar.includes(v), r.kod + ': ' + v);
      }
      if (falt === 'steg.typ') assert.ok(STEGTYPER.has(v), r.kod + ': okänd stegtyp ' + v);
      if (falt === 'rikt' || falt === 'vrid') assert.ok(['fram', 'upp', 'ned', 'vänster', 'höger', 'in'].includes(v), r.kod + ': okänd attityd ' + v);
      if (falt === 'avgr') assert.equal(v, true, r.kod);
      if (falt === 'vaxelvis') assert.equal(v, true, r.kod);
      if (falt === 'steg.tur') assert.equal(v, true, r.kod);
      if (falt === 'steg.fingrar') assert.ok(['spela', 'strö', 'vinka'].includes(v), r.kod + ': okänd fingerrörelse ' + v);
      if (falt === 'steg.tvahand') assert.ok(['divergera', 'konvergera', 'studs'].includes(v), r.kod + ': okänd tvåhandsrörelse ' + v);
      if (falt === 'steg.relation') assert.ok(['kors', 'hakning', 'flatas'].includes(v), r.kod + ': okänd relation ' + v);
      if (/del$/i.test(falt)) assert.ok(Tecken.kontaktNycklar.includes(v) || HANDDELAR.has(v), r.kod + ': okänd handdel ' + v);
      if (['steg.hall', 'steg.u', 'steg.w'].includes(falt)) assert.ok(giltigtHall(v), r.kod + ': okänt håll ' + v);
    }
  }
});

test('B31: dubbelkroken, stora nyphanden, 4-handen och långfingret har token och regel-ok med datum', () => {
  const rader = tabell().rader.filter((r) => r.grupp === 'handform');
  const FORMER = { 'U+10C93D': 'dubbelkrok', 'U+10C932': 'storNyp', 'U+10C9AA': 'fyra', 'U+10C92C': 'lang' };
  for (const [kod, form] of Object.entries(FORMER)) {
    const r = rader.find((x) => x.kod === kod);
    assert.ok(r, 'rad saknas för ' + kod);
    assert.ok(!('lucka' in r), kod + ': ska inte ha lucka');
    assert.deepEqual(r.token, { form }, kod);
    assert.ok(Object.hasOwn(Tecken.HANDFORM, form), kod + ': ' + form + ' saknas i HANDFORM');
    assert.match(r['regel-ok'], /^\d{4}-\d{2}-\d{2}$/, kod + ': regel-ok ska vara ett datum');
    assert.match(r.not, /[Nn]ärbildsark.*sett/, kod + ': noten ska säga att närbildsarket är sett');
  }
  for (const r of rader) {
    if (r.token) assert.notEqual(r.token.form, 'langfinger', r.kod);
  }
});

test('B26: gruppen rorelse har raka rörelser och riktningar med steg, och spelar har token (B7)', () => {
  const rader = tabell().rader.filter((r) => r.grupp === 'rorelse');
  assert.ok(rader.length >= 10, 'gruppen rorelse ska ha rader');
  for (const r of rader) assert.ok(RORELSEKODER.has(parseInt(r.kod.slice(2), 16)), r.kod + ' är ingen rörelse');
  const rad = (k) => rader.find((r) => r.kod === k);
  for (const [k, h] of [['U+10C963', 'höger'], ['U+10C966', 'upp'], ['U+10C967', 'ned'], ['U+10C983', 'fram']]) {
    assert.deepEqual(rad(k).token, { 'steg.typ': 'för', 'steg.hall': h }, k);
  }
  assert.deepEqual(rad('U+10C973').token, { 'steg.fingrar': 'spela' });
  assert.ok(!('lucka' in rad('U+10C973')), 'spelar ska sakna lucka');
});

test('B26: kaffes cirkel i sidled (U+10C989) har riktningen i kaffes recept och i docs/receptformat.md', () => {
  const rad = tabell().rader.find((r) => r.kod === 'U+10C989');
  assert.ok(rad && rad.token, 'U+10C989 ska ha en rad med token');
  const doc = fs.readFileSync(path.join(ROT, 'docs', 'receptformat.md'), 'utf8');
  assert.match(doc, /U\+10C989/);
  assert.ok(doc.includes('u: "' + rad.token['steg.u'] + '", w: "' + rad.token['steg.w'] + '"'), 'riktningen ska stå i receptformat.md');
  const kaffe = JSON.parse(fs.readFileSync(path.join(ROT, 'data', 'tecken.json'), 'utf8')).kaffe;
  const cirkel = kaffe.steg.find((s) => s.typ === 'cirkel');
  assert.equal(cirkel.u, rad.token['steg.u']);
  assert.equal(cirkel.w, rad.token['steg.w']);
});

function rorelseSaknas(text) {
  const rader = new Set(tabell().rader.filter((r) => r.grupp === 'rorelse').map((r) => r.kod));
  return [...koderI(text, new Set(urvalsId()), RORELSEKODER)].filter((k) => !rader.has(k)).sort();
}

test('B26: rörelsekodpunkter i utdraget för urvalets id som saknar rad är högst de kvarvarande', () => {
  const saknas = rorelseSaknas(fs.readFileSync(UTDRAG, 'utf8'));
  assert.ok(saknas.length <= KVAR_RORELSE,
    'utdraget: ' + saknas.length + ' rörelsekodpunkter saknar rad (' + saknas.join(', ') + '), tillåtet ' + KVAR_RORELSE);
});

test('B26: rörelsekodpunkter i hela urvalet som saknar rad (kräver lokal lexikondump)', (t) => {
  if (!fs.existsSync(DUMP)) { t.skip('lexikondumpen finns inte lokalt'); return; }
  const saknas = rorelseSaknas(fs.readFileSync(DUMP, 'utf8'));
  t.diagnostic('kvar i B26: ' + saknas.length + ' rörelsekodpunkter utan rad: ' + saknas.join(', '));
  assert.ok(saknas.length <= KVAR_RORELSE,
    saknas.length + ' rörelsekodpunkter saknar rad (' + saknas.join(', ') + '), tillåtet ' + KVAR_RORELSE);
});

// B26 klar: rörelsekodpunkterna i urvalets transkriptioner med lexikon-id där de förekommer.
// Utdraget i test/fixtur har bara en del av urvalet, så listan står här och jämförs med
// den lokala lexikondumpen när den finns (testet nedan).
// E4 (sprint 62): jag (U+10C984 inåt) och Familj, Mat och fika lades till i urvalet.
// E4 (sprint 68): listan och forekomst i symboler.json uppdaterade för de 38 nya utkasten.
// E4 (sprint 69): listan och forekomst uppdaterade för de 12 nya djuren.
// E4 (sprint 70): listan och forekomst uppdaterade för de 12 nya vardagsverben.
// E4 (sprint 71): listan och forekomst uppdaterade för de 9 nya familjetecknen.
// E4 (sprint 72): listan och forekomst uppdaterade för de 6 nya känslotecknen.
// E4 (sprint 73): listan och forekomst uppdaterade för de nya tecknen i Hemma, skola och jobb och Resa och väder.
// E4 (sprint 74): listan och forekomst uppdaterade för de 6 nya tecknen i Mat och fika.
// E4 (sprint 75): listan och forekomst uppdaterade för hämta (01547) och stänga (00360).
// E4 (sprint 77): listan och forekomst uppdaterade för de 8 nya tecknen i Hemma, skola och jobb.
// E4 (sprint 82): listan och forekomst uppdaterade för svärson (12528).
// E4 (sprint 78): listan och forekomst uppdaterade för de 5 nya tecknen i Pekningar och personer.
// E4 (sprint 79): listan och forekomst uppdaterade för de 4 nya tecknen i Pekningar och personer.
const URVAL_RORELSE = {
  'U+10C962': ['00017', '00416', '00475', '00823', '01086', '02404', '03536', '04582', '05036', '05277', '08033'],
  'U+10C963': ['00032', '00257', '00272', '00574', '00789', '00846', '01133', '01913', '01977', '02089', '02091', '02664', '02842', '02890', '03378', '03390', '03410', '04134', '04647', '05350', '05382', '05491', '05539', '06865', '07606', '07844', '10020', '10053', '12118', '12528', '15606', '15855'],
  'U+10C964': ['00483', '00573', '03513', '03564', '03859', '08097'],
  'U+10C965': ['03563', '03905', '04408'],
  'U+10C966': ['00253', '00564', '00624', '01115', '01386', '01425', '01625', '02383', '02570', '02945', '03191', '03536', '04222', '04856', '05426', '06865', '19924'],
  'U+10C967': ['00017', '00172', '00207', '00223', '00312', '00564', '00594', '00824', '00929', '00966', '01374', '01382', '01624', '01939', '02083', '02214', '02465', '02727', '03622', '04222', '04560', '04856', '05277', '05382', '05667', '08097', '08200', '10053', '12528', '18801', '19918'],
  'U+10C968': ['00258', '00511', '00814', '01092', '02158', '03378', '03478', '05627'],
  'U+10C96F': ['03756', '04403', '04647', '05491', '05667'],
  'U+10C970': ['00666', '02042', '02081', '02386', '03709', '20361'],
  'U+10C971': ['00017', '00083', '00258', '00274', '00278', '00312', '00360', '00646', '00823', '00904', '00966', '01072', '01086', '01115', '01133', '01321', '01374', '01377', '01391', '01624', '02773', '02842', '02847', '03018', '03779', '04134', '04238', '04399', '04403', '05382', '05667', '07844', '07930', '09341', '11733', '15606', '24114'],
  'U+10C972': ['00234', '00253', '00564', '00610', '00931', '01045', '01382', '01624', '01913', '01996', '02365', '02570', '03018', '03191', '03826', '04663', '05277', '05382', '05426', '05948', '09018', '10657', '17872'],
  'U+10C973': ['00789', '00846', '03536', '04973', '05101'],
  'U+10C975': ['00275', '01149', '01477', '02817', '04101', '04726'],
  'U+10C977': ['00863', '02644'],
  'U+10C978': ['00257', '01121', '01720', '03609', '04647', '05376', '11247', '12118'],
  'U+10C979': ['00607', '00646', '00664', '00666', '00931', '01660', '01670', '03195', '04024', '04606', '04973', '05948', '12640', '18801', '24114'],
  'U+10C97B': ['00104', '00123', '00207', '00257', '00574', '00604', '00624', '00644', '00659', '00929', '01149', '01260', '01266', '01267', '01391', '01477', '01601', '01624', '01625', '01660', '01720', '01930', '01938', '01939', '01996', '02091', '02354', '02727', '02740', '02899', '02945', '03347', '03410', '03431', '03447', '03826', '04101', '04152', '04238', '04399', '04538', '04582', '05136', '05277', '05376', '05539', '05831', '07660', '07996', '08062', '09018', '10020', '11247', '11733', '11736', '12118', '16382', '17872', '19918', '20225', '20229', '20458'],
  'U+10C97D': ['01133', '02842', '07844', '15606'],
  'U+10C97E': ['00083', '00278', '00646', '00904', '00931', '01374', '01624', '02773', '04238', '04399', '04403', '09018', '09341'],
  'U+10C97F': ['00564', '01115', '01321', '01374', '01377', '03018', '03756', '04403', '04647', '05277', '05948'],
  'U+10C980': ['00253', '00312', '00966', '01382', '01391', '03018', '11733'],
  'U+10C983': ['00032', '00105', '00234', '00278', '00588', '00820', '00824', '00904', '00931', '01176', '01374', '01624', '01670', '01765', '02773', '03176', '03238', '03442', '03456', '03756', '04036', '04104', '04238', '04403', '05101', '08575', '09007'],
  'U+10C984': ['00281', '00360', '00676', '00730', '01321', '01547', '01665', '01996', '02449', '02798'],
  'U+10C985': ['00604', '00644', '18801'],
  'U+10C986': ['00083', '00123', '00574', '00820', '00824', '00904', '01149', '01382', '01425', '01547', '01665', '01670', '01765', '02751', '03195', '04152', '05426', '05539', '05831', '07844', '07930', '09007', '09027', '10020', '11736', '20229', '24114'],
  'U+10C988': ['00017', '00360', '01086', '03826', '05382', '05667'],
  'U+10C989': ['00274', '00607', '00646', '00664', '00666', '00931', '01072', '01624', '01660', '01670', '02042', '02081', '02386', '02847', '03195', '03709', '04024', '04606', '04973', '05948', '07930', '12640', '18801', '20361', '24114'],
  'U+10C98A': ['00610', '01913', '01996', '02365', '02570', '03018', '04134', '04663', '05382', '05426', '05491', '17872'],
  'U+10C98B': ['01045', '03191', '03779', '10657'],
  'U+10C98C': ['00234', '00258', '00823'],
};

test('B26 klar: varje rörelsekodpunkt i urval.csv har en rad med rätt förekomst (0 saknas)', () => {
  const ids = new Set(urvalsId());
  const rader = new Map(tabell().rader.filter((r) => r.grupp === 'rorelse').map((r) => [r.kod, r]));
  const saknas = Object.keys(URVAL_RORELSE).filter((k) => !rader.has(k));
  console.log('B26: ' + saknas.length + ' av ' + Object.keys(URVAL_RORELSE).length +
    ' rörelsekodpunkter i urvalet saknar rad');
  assert.deepEqual(saknas, []);
  for (const [k, forekomst] of Object.entries(URVAL_RORELSE)) {
    for (const id of forekomst) assert.ok(ids.has(id), k + ': ' + id + ' finns inte i urval.csv');
    assert.deepEqual([...rader.get(k).forekomst].sort(), forekomst, k + ': forekomst');
  }
});

test('B26 klar: listan över urvalets rörelsekodpunkter stämmer med lexikondumpen (kräver lokal lexikondump)', (t) => {
  if (!fs.existsSync(DUMP)) { t.skip('lexikondumpen finns inte lokalt'); return; }
  const ids = new Set(urvalsId());
  const faktiskt = {};
  for (const rad of fs.readFileSync(DUMP, 'utf8').split('\n')) {
    const m = rad.match(/^"(\d+)","([^"]*)"/);
    if (!m || !ids.has(m[1])) continue;
    for (const c of m[2]) {
      const cp = c.codePointAt(0);
      if (RORELSEKODER.has(cp)) (faktiskt[kodText(cp)] ??= new Set()).add(m[1]);
    }
  }
  const sorterat = Object.fromEntries(Object.keys(faktiskt).sort().map((k) => [k, [...faktiskt[k]].sort()]));
  assert.deepEqual(sorterat, URVAL_RORELSE);
});

test('B35/B7 (sprint 44): divergerar, konvergerar och studs har steg.tvahand, spelar har steg.fingrar spela', () => {
  const rader = tabell().rader;
  const rad = (k) => rader.find((r) => r.kod === k);
  const vantat = { 'U+10C979': 'divergera', 'U+10C985': 'konvergera', 'U+10C9B6': 'studs' };
  for (const [k, v] of Object.entries(vantat)) {
    assert.ok(rad(k), k + ' ska ha en rad');
    assert.equal(rad(k).grupp, 'rorelse', k);
    assert.ok(['divergera', 'konvergera', 'studs'].includes(rad(k).token?.['steg.tvahand']), k + ': token steg.tvahand');
    assert.deepEqual(rad(k).token, { 'steg.tvahand': v }, k);
    assert.ok(!('lucka' in rad(k)), k + ' ska sakna lucka');
    assert.ok(rad(k)['regel-ok'] || /Öppen fråga/.test(rad(k).fraga || ''), k + ': regel-ok eller öppen fråga');
    assert.match(rad(k).not, /\d{4}-\d{2}-\d{2}/, k + ': noten ska ha datum');
  }
  const spelar = rad('U+10C973');
  assert.equal(spelar.token['steg.fingrar'], 'spela');
  assert.ok(!('lucka' in spelar), 'spelar ska sakna lucka B7');
  assert.ok(spelar['regel-ok'] || /Öppen fråga/.test(spelar.fraga || ''), 'spelar: regel-ok eller öppen fråga');
  assert.match(spelar.not, /2026-12-20/, 'spelar: noten ska ha datum');
  for (const r of rader) assert.notEqual(r.lucka, 'B7', r.kod + ' har lucka B7');
  for (const r of rader) assert.notEqual(r.lucka, 'B35', r.kod + ' har lucka B35');
  assert.deepEqual(rad('U+10C97B').token, { 'steg.typ': 'upprepa' });
});

test('B26 klar: kaffes U+10C989 ger cirkelriktningen från B24 (fram, sedan vänster)', () => {
  const rad = tabell().rader.find((r) => r.kod === 'U+10C989');
  assert.deepEqual(rad.token, { 'steg.u': 'fram', 'steg.w': 'vänster' });
  assert.match(rad.not, /teamets val/i);
  assert.ok(rad.forekomst.includes('02042'), 'kaffe (02042) ska ha U+10C989');
  const kaffe = JSON.parse(fs.readFileSync(path.join(ROT, 'data', 'tecken.json'), 'utf8')).kaffe;
  assert.ok(kaffe.steg.some((s) => s.typ === 'cirkel' && s.u === 'fram' && s.w === 'vänster'),
    'kaffes recept ska ha cirkel med u fram och w vänster');
});

// B32 (sprint 36): långfingret, måtthanden och hållhanden har form-token och regel-ok med datum
// efter ett närbildsark. Måtthanden och hållhanden finns inte i urval.csv, så deras forekomst
// är exempel-id ur hela lexikondumpen (testet nedan kontrollerar dem när dumpen finns lokalt).
const B32 = { 'U+10C92C': 'lang', 'U+10C94B': 'matt', 'U+10C92B': 'hallhand' };

test('B32: långfingret, måtthanden och hållhanden har form-token i HANDFORM och regel-ok med datum', () => {
  const rader = tabell().rader.filter((r) => r.grupp === 'handform');
  for (const [kod, form] of Object.entries(B32)) {
    const r = rader.find((x) => x.kod === kod);
    assert.ok(r, 'rad saknas för ' + kod);
    assert.ok(!('lucka' in r), kod + ': ska inte ha lucka');
    assert.deepEqual(r.token, { form }, kod);
    assert.ok(Object.hasOwn(Tecken.HANDFORM, form), kod + ': ' + form + ' saknas i HANDFORM');
    assert.match(r['regel-ok'], /^\d{4}-\d{2}-\d{2}$/, kod + ': regel-ok ska vara ett datum');
    assert.match(r.not, /[Nn]ärbildsark.*sett.*Ogranskat utkast/, kod + ': noten ska säga att närbildsarket är sett');
    assert.ok(Array.isArray(r.forekomst) && r.forekomst.length <= 10, kod + ': forekomst');
  }
  assert.doesNotMatch(tabell().beskrivning, /övriga B32-former väntar/);
});

test('B32: måtthandens och hållhandens forekomst finns i lexikondumpen (kräver lokal lexikondump)', (t) => {
  if (!fs.existsSync(DUMP)) { t.skip('lexikondumpen finns inte lokalt'); return; }
  const text = fs.readFileSync(DUMP, 'utf8');
  for (const kod of ['U+10C94B', 'U+10C92B']) {
    const tecken = String.fromCodePoint(parseInt(kod.slice(2), 16));
    const ids = new Set();
    for (const rad of text.split('\n')) {
      const m = rad.match(/^"(\d+)","([^"]*)"/);
      if (m && m[2].includes(tecken)) ids.add(m[1]);
    }
    const r = tabell().rader.find((x) => x.kod === kod);
    assert.ok(ids.size > 0 || r.forekomst.length === 0, kod + ': finns inte i dumpen men har forekomst');
    for (const id of r.forekomst) assert.ok(ids.has(id), kod + ': ' + id + ' saknar kodpunkten i dumpen');
  }
});

// B33 (sprint 43): kors, hakning, flätas och ovanpå har token och regel-ok (eller öppen fråga)
// efter kontaktarket kontaktark-b33.jpg. Ingen rad väntar längre på B10 eller B33.
const B33 = {
  'U+10C98E': { 'steg.relation': 'kors', 'steg.del': 'flata', 'steg.andraDel': 'rygg' },
  'U+10C96B': { 'steg.relation': 'hakning', 'steg.del': 'toppar', 'steg.andraDel': 'toppar' },
  'U+10C9B4': { 'steg.relation': 'flatas', 'steg.del': 'flata', 'steg.andraDel': 'flata' },
  'U+10C939': { 'start.del': 'lillsida', 'start.andraDel': 'peksida' },
};

test('B33: kors, hakning, flätas och ovanpå har token, regel-ok eller öppen fråga och kontaktarket', () => {
  const rader = tabell().rader;
  for (const [kod, token] of Object.entries(B33)) {
    const r = rader.find((x) => x.kod === kod);
    assert.ok(r, 'rad saknas för ' + kod);
    assert.equal(r.grupp, 'relation', kod);
    assert.ok(!('lucka' in r), kod + ': ska inte ha lucka');
    assert.deepEqual(r.token, token, kod);
    assert.ok(r.ark >= 1, kod + ': ark');
    // Pilotreglerna (ovanpå, kors) behåller pilotens regelark i arkfil och nämner kontaktarket i noten.
    if (kod === 'U+10C939' || kod === 'U+10C98E') assert.match(r.not, /kontaktark-b33\.jpg/, kod);
    else assert.equal(r.arkfil, 'kontaktark-b33.jpg 2026-12-20', kod);
    // Flätas: arket visar korsade flator, inte flätade fingrar, så regeln har en öppen fråga.
    if (kod === 'U+10C9B4') assert.match(r.fraga, /Öppen fråga/, kod);
    else assert.equal(r['regel-ok'], '2026-12-20', kod + ': regel-ok');
  }
});

test('B33: ingen rad har lucka B10 eller B33', () => {
  for (const r of tabell().rader) {
    assert.notEqual(r.lucka, 'B10', r.kod);
    assert.notEqual(r.lucka, 'B33', r.kod);
  }
});

test('B33: relationstoken läses av transkription.mjs (handdel ur ovanpå, inga okända) och kaffe larmar inte', async () => {
  const { tolka, jamfor } = await import('../verktyg/transkription.mjs');
  const t = tabell();
  const kaffe = String.fromCodePoint(0x10C939);
  const f = tolka(kaffe, t);
  assert.deepEqual(f.okanda, []);
  assert.deepEqual(f.luckor, []);
  for (const kod of ['U+10C98E', 'U+10C96B', 'U+10C9B4']) {
    const g = tolka(String.fromCodePoint(parseInt(kod.slice(2), 16)), t);
    assert.deepEqual(g.okanda, [], kod);
    assert.equal(g.relation.token['steg.relation'], B33[kod]['steg.relation'], kod);
  }
  if (!fs.existsSync(DUMP)) return;
  const rad = fs.readFileSync(DUMP, 'utf8').split('\n').find((l) => l.startsWith('"02042"'));
  const fk = tolka(rad.match(/^"\d+","([^"]*)"/)[1], t);
  assert.ok(!fk.luckor.some((l) => l.lucka === 'B10'), 'kaffe ska inte vänta på B10');
  const recept = JSON.parse(fs.readFileSync(path.join(ROT, 'data', 'tecken.json'), 'utf8')).kaffe;
  assert.ok(!jamfor(recept, fk).some((a) => a.falt === 'kontakt.del'), 'kaffes handdel ska stämma');
});

// B39 (sprint 45): attityd och avgränsare har rader, och täckningen räknas rätt.
// B24_ATTITYD är en fast lista med kodpunkterna för B24-tabellen i docs/receptformat.md
// (avsnittet om attityd: lexikonets attitydriktning blir rikt och attitydvändning blir vrid).
const B24_ATTITYD = {
  'U+10C934': { rikt: 'fram' }, 'U+10C935': { rikt: 'upp' }, 'U+10C953': { rikt: 'vänster' },
  'U+10C954': { rikt: 'höger' }, 'U+10C955': { rikt: 'in' }, 'U+10C956': { rikt: 'ned' },
  'U+10C936': { vrid: 'vänster' }, 'U+10C937': { vrid: 'fram' }, 'U+10C938': { vrid: 'upp' },
  'U+10C957': { vrid: 'höger' }, 'U+10C958': { vrid: 'in' }, 'U+10C959': { vrid: 'ned' },
};

test('B39: varje attitydriktning och attitydvändning (B24) har en rad med token och utan lucka', async () => {
  const { ATTITYD } = await import('../verktyg/transkription.mjs');
  assert.deepEqual(Object.keys(B24_ATTITYD).sort(), Object.keys(ATTITYD).sort(), 'B24-tabellen och ATTITYD ska ha samma kodpunkter');
  const rader = new Map(tabell().rader.map((r) => [r.kod, r]));
  for (const [kod, token] of Object.entries(B24_ATTITYD)) {
    const r = rader.get(kod);
    assert.ok(r, 'rad saknas för ' + kod);
    assert.equal(r.grupp, 'attityd', kod);
    assert.ok(!('lucka' in r), kod + ': attityd ska sakna lucka');
    assert.deepEqual(r.token, token, kod);
    assert.deepEqual(r.token, ATTITYD[kod], kod + ': samma token som ATTITYD');
  }
});

test('B39: avgränsarna U+10C97C och U+10C960 har token avgr utan lucka', () => {
  const rader = new Map(tabell().rader.map((r) => [r.kod, r]));
  for (const kod of ['U+10C97C', 'U+10C960']) {
    const r = rader.get(kod);
    assert.ok(r, 'rad saknas för ' + kod);
    assert.equal(r.grupp, 'avgransare', kod);
    assert.ok(!('lucka' in r), kod);
    assert.deepEqual(r.token, { avgr: true }, kod);
  }
});

test('B39: tackning() räknar täckta tecken på ett inbäddat exempel med tre tecken', async () => {
  const { tackning, tackningsrad } = await import('../verktyg/lexikon.mjs');
  const symboler = { rader: [
    { kod: 'U+10C922', token: { form: 'flat' } },
    { kod: 'U+10C934', token: { rikt: 'fram' } },
    { kod: 'U+10C93A', lucka: 'B9' },
  ] };
  const s = (...cp) => String.fromCodePoint(...cp);
  const tecken = [
    s(0x10C922, 0x10C934), // täckt
    { transkription: s(0x10C922, 0x10C93A) }, // lucka: inte täckt
    ['00003', s(0x10C922, 0x10C9FF), 'okänd'], // symbol utan rad: inte täckt
    '#abc', // bokstaverat: räknas inte
    'xyz', // inga lexikonsymboler: räknas inte
  ];
  const t = tackning(tecken, symboler);
  assert.equal(t.antal, 3);
  assert.equal(t.tackta, 1);
  assert.equal(t.andel, 1 / 3);
  assert.deepEqual(t.saknas, [['U+10C93A', 1], ['U+10C9FF', 1]]);
  assert.equal(tackningsrad(t), 'Täckning: 1 av 3 (33,3 %)');
  assert.deepEqual(tackning([], symboler), { antal: 0, tackta: 0, andel: 0, saknas: [] });
});

test('B39: täckningen mot lexikondumpen är minst 40 % (kräver lokal lexikondump)', async (t) => {
  if (!fs.existsSync(DUMP)) { t.skip('lexikondumpen finns inte lokalt'); return; }
  const { tackning, lasCsv, tackningsrad } = await import('../verktyg/lexikon.mjs');
  const r = tackning(lasCsv(fs.readFileSync(DUMP, 'utf8')), tabell());
  console.log('B39: ' + tackningsrad(r));
  assert.ok(r.andel >= 0.4, tackningsrad(r));
});

// B39 (sprint 46): beskrivningen nämner de 14 extra raderna utanför attityd och avgransare
// som har en öppen fråga, och att de räknas som en förberedelse för B40.
const B39_EXTRA = ['U+10C925', 'U+10C94C', 'U+10C929', 'U+10C946', 'U+10C913', 'U+10C900',
  'U+10C984', 'U+10C962', 'U+10C978', 'U+10C975', 'U+10C964', 'U+10C980', 'U+10C98B', 'U+10C96F'];

// Sprint 62 (E4): i sidled (U+10C964) och inåt (U+10C984) avgjordes för syster och jag.
const E4_AVGJORDA = ['U+10C975', 'U+10C978', 'U+10C96F', 'U+10C964', 'U+10C984'];

// K-0135 (B6/B41): handformsraden granskades mot närbildsarket och fick regel-ok.
// K-0136 (B41): på samma sätt lägesrader som stämde på närbildsarket kontaktark-lage.jpg.
const narbildOk = (r) => ((r.grupp === 'handform' && /^kontaktark-handform\d*\.jpg /.test(r.arkfil || '')) ||
  (r.grupp === 'läge' && /^kontaktark-lage\d*\.jpg /.test(r.arkfil || ''))) &&
  /^\d{4}-\d{2}-\d{2}$/.test(r['regel-ok']) && !('fraga' in r);
// K-0137 (B41): rörelserader som stämde på kontaktark-rorelse*.jpg har regel-ok och ingen fråga.
const rorelseOk = (r) => r.grupp === 'rorelse' && /^kontaktark-rorelse\d*\.jpg /.test(r.arkfil || '') &&
  /^\d{4}-\d{2}-\d{2}$/.test(r['regel-ok']) && !('fraga' in r);

test('B39: de 14 extra raderna har öppen fråga, tom forekomst och nämns i beskrivningen (B40)', () => {
  const t = tabell();
  const rader = new Map(t.rader.map((r) => [r.kod, r]));
  assert.match(t.beskrivning, /14 extra raderna/);
  assert.match(t.beskrivning, /förberedelse för B40/);
  for (const kod of B39_EXTRA) {
    const r = rader.get(kod);
    assert.ok(r, 'rad saknas för ' + kod);
    assert.ok(['handform', 'läge', 'rorelse'].includes(r.grupp), kod);
    // K-0135: handformsrader som stämde på närbildsarket kontaktark-handform.jpg har regel-ok i stället för fråga.
    if (!narbildOk(r) && !rorelseOk(r)) assert.ok(typeof r.fraga === 'string' && r.fraga.trim(), kod + ': ska ha en öppen fråga');
    if (narbildOk(r)) {
      assert.deepEqual(r.forekomst, [], kod);
    // E4 (sprint 61): de korta rörelserna och bågen är avgjorda (regel-ok) och används av urvalet.
    } else if (E4_AVGJORDA.includes(kod)) {
      assert.match(r['regel-ok'], /^\d{4}-\d{2}-\d{2}$/, kod);
      assert.deepEqual([...r.forekomst].sort(), URVAL_RORELSE[kod], kod);
    } else {
      if (!rorelseOk(r)) assert.equal(r['regel-ok'], '', kod);
      // Sprint 66 (E4): cykel (11733) i urvalet använder modifikator nedåt (U+10C980), så en
      // rörelserad som urvalet använder har urvalets förekomst; de andra har tom forekomst.
      assert.deepEqual([...r.forekomst].sort(), URVAL_RORELSE[kod] ?? [], kod);
    }
    const namn = r.grupp === 'rorelse' ? kod : r.namn.replace(/hand(en)?$/, '').replace(/et$|an$/, '');
    assert.ok(t.beskrivning.includes(namn), kod + ' (' + r.namn + ') ska nämnas i beskrivningen');
  }
});

// E4 (sprint 65): B6-formerna från sprint 64 är kopplade till sina kodpunkter med token och
// en öppen fråga (inte granskade mot ett närbildsark), och de nya kategorierna har tecken.
test('E4 (sprint 65): tre, D och bojdTupp är kopplade i symboler.json och finns i motorn', () => {
  require('../motor/engine.js');
  const rader = new Map(tabell().rader.map((r) => [r.kod, r]));
  const vantat = { 'U+10C930': 'tre', 'U+10C9AB': 'D', 'U+10C92F': 'bojdTupp' };
  for (const [kod, form] of Object.entries(vantat)) {
    const r = rader.get(kod);
    assert.ok(r, 'rad saknas för ' + kod);
    assert.equal(r.grupp, 'handform', kod);
    assert.deepEqual(r.token, { form }, kod);
    assert.ok(globalThis.Tecken.HANDFORM[form], form + ' finns i Tecken.HANDFORM');
    if (!narbildOk(r)) {
      assert.equal(r['regel-ok'], '', kod);
      assert.ok(typeof r.fraga === 'string' && r.fraga.trim(), kod + ': öppen fråga');
    }
    assert.ok(Array.isArray(r.forekomst), kod);
  }
  const omf = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'omfang.json'), 'utf8'));
  const kat = (id) => omf.kategorier.find((k) => k.id === id).tecken;
  assert.ok(kat('hemma-skola-jobb').length >= 5, 'hemma-skola-jobb har tecken');
  assert.ok(kat('vardagsverb').length >= 8, 'vardagsverb har tecken');
  const tecken = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'tecken.json'), 'utf8'));
  for (const ord of [...kat('hemma-skola-jobb'), ...kat('vardagsverb')]) assert.ok(tecken[ord], ord + ' finns i data/tecken.json');
});
