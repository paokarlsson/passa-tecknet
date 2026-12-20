// I6: Pluggkortsskärmen och övningen (paus efter 20 kort, Öva ändå). Räkningen i app/plugg.js och sidan app/plugg.html.
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

const K = require('../app/kort.js');
const P = require('../app/plugg.js');

const ROT = path.join(__dirname, '..');
const las = (f) => fs.readFileSync(path.join(ROT, f), 'utf8');
const NU = Date.UTC(2026, 11, 20, 12);
const DAG = K.DAG_MS;

// Tre påhittade tecken i två kategorier.
const TECKEN = [
  { id: 'aaa', kategori: 'djur' },
  { id: 'bbb', kategori: 'djur' },
  { id: 'ccc', kategori: 'farger' },
];

test('utan lådor är alla tecken nya', () => {
  assert.deepStrictEqual(P.raknaPerKategori(TECKEN, [], NU), {
    djur: { sitter: 0, paTur: 0, nya: 2 },
    farger: { sitter: 0, paTur: 0, nya: 1 },
  });
});

test('ett kort i låda 2 som inte förfallit sitter, ett nytt kort i låda 0 är på tur', () => {
  // aaa svarades rätt två gånger i går: låda 2, på tur om två dagar från i går.
  const aaa = { id: 'aaa', lada: 2, nasta: K.forfaller(2, NU - DAG) };
  const ccc = K.nyttKort('ccc', NU - 1000); // låda 0: på tur direkt
  const r = P.raknaPerKategori(TECKEN, [aaa, ccc], NU);
  assert.deepStrictEqual(r, {
    djur: { sitter: 1, paTur: 0, nya: 1 },
    farger: { sitter: 0, paTur: 1, nya: 0 },
  });
});

test('ett kort som förfaller just nu är på tur, och lådorna får vara en karta', () => {
  const kort = { id: 'bbb', lada: 3, nasta: NU };
  assert.deepStrictEqual(P.raknaPerKategori(TECKEN, { bbb: kort }, NU).djur, { sitter: 0, paTur: 1, nya: 1 });
  // En millisekund tidigare sitter det.
  assert.deepStrictEqual(P.raknaPerKategori(TECKEN, { bbb: kort }, NU - 1).djur, { sitter: 1, paTur: 0, nya: 1 });
});

test('kort för tecken som inte finns räknas inte, summan per kategori är antalet tecken', () => {
  const r = P.raknaPerKategori(TECKEN, [{ id: 'okant', lada: 1, nasta: NU + DAG }], NU);
  for (const [kat, v] of Object.entries(r)) {
    assert.strictEqual(v.sitter + v.paTur + v.nya, TECKEN.filter((t) => t.kategori === kat).length);
  }
});

test('kategoriEtikett ger texten Kategori – X sitter, Y på tur, Z nya', () => {
  assert.strictEqual(P.kategoriEtikett('Djur', { sitter: 1, paTur: 2, nya: 3 }), 'Djur – 1 sitter, 2 på tur, 3 nya');
});

test('teckenMedKategori tar kategorin ur omfang.json och ger övrigt annars', () => {
  const recept = require('../data/tecken.json');
  const omfang = require('../data/omfang.json');
  const t = P.teckenMedKategori(recept, omfang);
  assert.strictEqual(t.length, Object.keys(recept).length);
  for (const { id, kategori } of t) {
    const k = omfang.kategorier.find((x) => x.tecken.includes(id));
    assert.strictEqual(kategori, k ? k.id : P.OVRIGT, id);
  }
  assert.deepStrictEqual(P.teckenMedKategori({ x: {} }, {}), [{ id: 'x', kategori: 'ovrigt' }]);
});

test('sparat val: tolkas tåligt och går fram och tillbaka under nyckeln pluggkort-v1', () => {
  assert.strictEqual(P.NYCKEL, 'pluggkort-v1');
  assert.deepStrictEqual(P.tolkaSparat(null), { valda: [], lador: [] });
  assert.deepStrictEqual(P.tolkaSparat('{trasig'), { valda: [], lador: [] });
  const s = { valda: ['djur'], lador: [{ id: 'aaa', lada: 2, nasta: NU }] };
  assert.deepStrictEqual(P.tolkaSparat(P.sparatTillText(s)), s);
  // Ogiltiga kort (okänd låda, saknad tid) släpps.
  const trasig = JSON.stringify({ valda: ['djur', 3], lador: [{ id: 'a', lada: 9, nasta: 1 }, { id: 'b', lada: 1 }] });
  assert.deepStrictEqual(P.tolkaSparat(trasig), { valda: ['djur'], lador: [] });
});

test('plugg.html: rubrik, kategorifält, Starta omgång, localStorage och skript', () => {
  const html = las('app/plugg.html');
  assert.match(html, /<h1>Pluggkort<\/h1>/);
  assert.match(html, /<fieldset id="kategorier"[^>]*>/);
  assert.match(html, /<button type="button"[^>]*id="borja"[^>]*>Starta omgång<\/button>/);
  assert.doesNotMatch(html, /kommer snart/);
  assert.match(html, /localStorage\.setItem\(P\.NYCKEL/);
  assert.match(html, /localStorage\.getItem\(P\.NYCKEL\)/);
  for (const s of ['./kort.js', './spel.js', './plugg.js']) assert.ok(html.includes(`src="${s}"`), s);
  assert.match(html, /href="design\.css"/);
  assert.match(html, /fetch\(url\)/);
  assert.ok(html.includes("'../data/tecken.json'"));
});

test('index.html länkar till Pluggkort i sidfoten och sw.js precachar sidan', () => {
  const fot = las('app/index.html').match(/<footer class="sidfot">[\s\S]*?<\/footer>/)[0];
  assert.match(fot, /<a href="\.\/plugg\.html"[^>]*>Pluggkort – plugga själv<\/a>/);
  const { FILER } = require('../app/sw.js');
  assert.ok(FILER.includes('./plugg.html') && FILER.includes('./plugg.js'));
});

test('bygget tar med plugg.html och plugg.js med sökvägar till sajtens rot', async () => {
  const { bygg } = await import('../verktyg/bygg-sajt.mjs');
  const ut = fs.mkdtempSync(path.join(os.tmpdir(), 'plugg-bygg-'));
  try {
    bygg(ut, 'abc1234');
    assert.ok(fs.existsSync(path.join(ut, 'plugg.js')));
    const html = fs.readFileSync(path.join(ut, 'plugg.html'), 'utf8');
    assert.ok(html.includes("'./data/tecken.json'"));
    assert.ok(!/\.\.\/(motor|data|planering|docs)\//.test(html));
  } finally {
    fs.rmSync(ut, { recursive: true, force: true });
  }
});

// --- I6, andra halvan: omgång, Öva ändå och paus ---

/** n påhittade kort: varannan i djur, varannan i farger, alla på tur. */
function mangaKort(n, nu) {
  return Array.from({ length: n }, (_, i) => ({
    id: 't' + i, lada: i % 3, nasta: nu - i * 1000, kategori: i % 2 ? 'farger' : 'djur',
  }));
}

test('omgang: högst 20 kort, bara valda kategorier och bara kort på tur', () => {
  const kort = mangaKort(60, NU);
  const o = P.omgang(kort, NU, ['djur']);
  assert.strictEqual(o.length, 20);
  assert.ok(o.every((k) => k.kategori === 'djur'));
  assert.strictEqual(P.omgang(kort, NU, ['djur', 'farger']).length, 20);
  assert.strictEqual(P.omgang(kort, NU, ['djur'], 5).length, 5);
  assert.deepStrictEqual(P.omgang(kort, NU, []), []);
  // Ett kort som inte är på tur kommer inte med, och ordningen följer Pluggkort.paTur.
  const blandat = [
    { id: 'sen', lada: 1, nasta: NU + DAG, kategori: 'djur' },
    { id: 'b', lada: 2, nasta: NU - 10, kategori: 'djur' },
    { id: 'a', lada: 0, nasta: NU - 5, kategori: 'djur' },
  ];
  assert.deepStrictEqual(P.omgang(blandat, NU, ['djur']).map((k) => k.id), ['a', 'b']);
  // Kort utan kategori räknas som övrigt.
  assert.strictEqual(P.omgang([{ id: 'x', lada: 0, nasta: NU }], NU, ['ovrigt']).length, 1);
});

test('svagaste: lägsta lådan först, sedan äldst övad, högst n', () => {
  const kort = [
    { id: 'hog', lada: 5, nasta: NU + 1 * DAG },
    { id: 'l2ny', lada: 2, nasta: NU + 2 * DAG },
    { id: 'l2gammal', lada: 2, nasta: NU + 1 * DAG },
    { id: 'l1', lada: 1, nasta: NU + 1 * DAG },
  ];
  assert.deepStrictEqual(P.svagaste(kort).map((k) => k.id), ['l1', 'l2gammal', 'l2ny', 'hog']);
  assert.deepStrictEqual(P.svagaste(kort, 2).map((k) => k.id), ['l1', 'l2gammal']);
  assert.strictEqual(P.svagaste(mangaKort(50, NU)).length, 20);
  // Listan som skickas in ändras inte.
  assert.strictEqual(kort[0].id, 'hog');
});

test('Öva ändå: när inget är på tur är omgången tom och svagaste ger korten', () => {
  const sitter = [
    { id: 'a', lada: 3, nasta: NU + DAG, kategori: 'djur' },
    { id: 'b', lada: 1, nasta: NU + DAG, kategori: 'djur' },
  ];
  assert.deepStrictEqual(P.omgang(sitter, NU, ['djur']), []);
  assert.deepStrictEqual(P.svagaste(sitter).map((k) => k.id), ['b', 'a']);
});

test('behoverPaus är sant var 20:e kort', () => {
  assert.strictEqual(P.behoverPaus(20), true);
  assert.strictEqual(P.behoverPaus(19), false);
  assert.strictEqual(P.behoverPaus(40), true);
  assert.strictEqual(P.behoverPaus(21), false);
  assert.strictEqual(P.behoverPaus(0), false);
});

test('kortForTecken ger nya kort för nya tecken och uppdateraLador sparar utan kategori', () => {
  const aaa = { id: 'aaa', lada: 2, nasta: NU + DAG };
  const kort = P.kortForTecken(TECKEN, [aaa], NU);
  assert.deepStrictEqual(kort, [
    { id: 'aaa', lada: 2, nasta: NU + DAG, kategori: 'djur' },
    { id: 'bbb', lada: 0, nasta: NU, kategori: 'djur' },
    { id: 'ccc', lada: 0, nasta: NU, kategori: 'farger' },
  ]);
  const svarat = K.svara(kort[1], true, NU);
  const lador = P.uppdateraLador([aaa], svarat);
  assert.deepStrictEqual(lador, [aaa, { id: 'bbb', lada: 1, nasta: NU + DAG }]);
  // Ett kort som redan finns ersätts.
  assert.strictEqual(P.uppdateraLador(lador, K.svara(kort[0], false, NU)).filter((k) => k.id === 'aaa').length, 1);
  // Det sparade går fram och tillbaka.
  assert.deepStrictEqual(P.tolkaSparat(P.sparatTillText({ valda: ['djur'], lador })).lador, lador);
});

test('plugg.html: övningsvyn har Kunde, Kunde inte, Öva ändå och pausrutan med Fortsätt och Sluta', () => {
  const html = las('app/plugg.html');
  assert.ok(html.includes('Öva ändå'));
  assert.ok(html.includes('Inget på tur – öva de svagaste'));
  assert.match(html, /<button type="button"[^>]*id="kunde">Kunde<\/button>/);
  assert.match(html, /<button type="button"[^>]*id="kundeinte">Kunde inte<\/button>/);
  const paus = html.match(/<div class="kort" id="pausruta"[\s\S]*?<\/div>\s*<\/div>/);
  assert.ok(paus, 'pausrutan saknas');
  assert.match(paus[0], />Paus</);
  assert.match(paus[0], /<button type="button"[^>]*id="fortsatt">Fortsätt<\/button>/);
  assert.match(paus[0], /<button type="button"[^>]*id="sluta">Sluta<\/button>/);
  assert.match(html, /P\.behoverPaus\(/);
  assert.match(html, /P\.svagaste\(/);
  assert.match(html, /K\.svara\(/);
});

// --- I4: teckenkategorierna är pluggets ämnen ---
// A5:s kategorilista (docs/backlogg.csv, A5) i den ordning den står där.
const A5 = ['Räddning', 'Pekningar och personer', 'Frågor', 'Ja och nej', 'Känslor', 'Familj', 'Mat och fika',
  'Tid', 'Siffror', 'Färger', 'Djur', 'Hemma, skola och jobb', 'Resa och väder', 'Vardagsverb', 'Beskrivande ord'];

test('I4: kategorierna i omfang.json är A5:s lista i A5:s ordning', () => {
  const omfang = require('../data/omfang.json');
  const sorterade = omfang.kategorier.slice().sort((a, b) => a.ordning - b.ordning);
  assert.deepStrictEqual(sorterade.map((k) => k.namn), A5);
});

test('I4: amnen(data) är exakt de unika kategorierna i data/tecken.json i A5-ordning, inga tomma, inget saknas', () => {
  const recept = require('../data/tecken.json');
  const omfang = require('../data/omfang.json');
  const tecken = P.teckenMedKategori(recept, omfang);
  const a = P.amnen(tecken, omfang);
  // Receptkartan direkt ger samma ämnen.
  assert.deepStrictEqual(P.amnen(recept, omfang), a);
  const unika = [...new Set(tecken.map((t) => t.kategori))];
  assert.deepStrictEqual(a.map((x) => x.id).slice().sort(), unika.slice().sort(), 'samma kategorier, inga egna ämnen');
  // A5-ordning: namnen kommer i samma inbördes ordning som i A5 (övrigt sist om det finns).
  const kanda = a.filter((x) => x.id !== P.OVRIGT).map((x) => A5.indexOf(x.namn));
  assert.ok(kanda.every((i) => i >= 0), 'varje ämne är en A5-kategori');
  assert.deepStrictEqual(kanda, kanda.slice().sort((x, y) => x - y));
  for (const x of a) {
    assert.ok(x.antal > 0, `ämnet ${x.id} saknar tecken`);
    assert.strictEqual(x.antal, tecken.filter((t) => t.kategori === x.id).length, x.id);
  }
  assert.strictEqual(a.reduce((s, x) => s + x.antal, 0), Object.keys(recept).length, 'inget tecken saknas');
});

test('I4: amnen visar inte tomma ämnen, lägger okända kategorier sist och övrigt allra sist', () => {
  const omfang = { kategorier: [
    { id: 'djur', namn: 'Djur', ordning: 11, tecken: [] },
    { id: 'raddning', namn: 'Räddning', ordning: 1, tecken: [] },
    { id: 'tid', namn: 'Tid', ordning: 8, tecken: [] },
  ] };
  const t = [
    { id: 'a', kategori: 'ovrigt' }, { id: 'b', kategori: 'zebror' }, { id: 'c', kategori: 'djur' },
    { id: 'd', kategori: 'raddning' }, { id: 'e', kategori: 'aaa' }, { id: 'f', kategori: 'djur' },
  ];
  assert.deepStrictEqual(P.amnen(t, omfang), [
    { id: 'raddning', namn: 'Räddning', antal: 1 },
    { id: 'djur', namn: 'Djur', antal: 2 },
    { id: 'zebror', namn: 'zebror', antal: 1 },
    { id: 'aaa', namn: 'aaa', antal: 1 },
    { id: 'ovrigt', namn: 'Övrigt', antal: 1 },
  ]);
  assert.deepStrictEqual(P.amnen([], omfang), []);
  // Ett eget fält kategori i receptet används när omfang.json saknar tecknet.
  assert.deepStrictEqual(P.amnen({ x: { kategori: 'tid' } }, omfang), [{ id: 'tid', namn: 'Tid', antal: 1 }]);
});

test('I4: plugg.html har rubriken Ämnen med hint och bygger ämnena med P.amnen', () => {
  const html = las('app/plugg.html');
  assert.match(html, /<legend>Ämnen<\/legend>/);
  assert.ok(html.includes('Välj vilka ämnen du vill plugga.'));
  assert.match(html, /P\.amnen\(/);
  assert.doesNotMatch(html, /<legend>Kategorier<\/legend>/);
});

// --- I7: samma tecken kommer inte två gånger i rad. ---
test('I7 spridNya: [a,a,b] blir [a,b,a], [a,a] lämnas orörd', () => {
  assert.deepStrictEqual(P.spridNya(['a', 'a', 'b']), ['a', 'b', 'a']);
  assert.deepStrictEqual(P.spridNya(['a', 'a']), ['a', 'a']);
  assert.deepStrictEqual(P.spridNya([]), []);
  assert.deepStrictEqual(P.spridNya(undefined), []);
});

test('I7 spridNya: riktningssuffix räknas som samma tecken, och kön ändras inte på plats', () => {
  const ko = ['a', 'a|ord-tecken', 'b', 'c'];
  assert.deepStrictEqual(P.spridNya(ko), ['a', 'b', 'a|ord-tecken', 'c']);
  assert.deepStrictEqual(ko, ['a', 'a|ord-tecken', 'b', 'c']);
});

test('I7 spridNya: fungerar på kort med id och behåller alla kort', () => {
  const ko = [{ id: 'x' }, { id: 'y' }, { id: 'y' }, { id: 'z' }, { id: 'z' }];
  const ut = P.spridNya(ko);
  assert.strictEqual(ut.length, ko.length);
  for (const k of ko) assert.ok(ut.includes(k));
  for (let i = 1; i < ut.length; i++) assert.notStrictEqual(ut[i].id, ut[i - 1].id);
});

test('I7 receptMedKategori: recepten får kategorin ur omfang.json för fyraAlternativ', () => {
  const recept = JSON.parse(las('data/tecken.json'));
  const omfang = JSON.parse(las('data/omfang.json'));
  const mk = P.receptMedKategori(recept, omfang);
  assert.deepStrictEqual(Object.keys(mk), Object.keys(recept));
  for (const t of P.teckenMedKategori(recept, omfang)) assert.strictEqual(mk[t.id].kategori, t.kategori);
  assert.strictEqual(recept.hej.kategori, undefined, 'originalet ändras inte');
  const R = require('../app/pluggriktning.js');
  const alt = R.fyraAlternativ('hej', Object.keys(mk), Math.random, mk);
  assert.strictEqual(alt.length, 4);
  assert.ok(alt.includes('hej'));
});

test('I7 utan WebGL: ord-tecken blir tecken-ord, med WebGL lämnas riktningen orörd', () => {
  assert.strictEqual(P.riktningUtanWebGL('ord-tecken', false), 'tecken-ord');
  assert.strictEqual(P.riktningUtanWebGL('tecken-ord', false), 'tecken-ord');
  assert.strictEqual(P.riktningUtanWebGL('ord-tecken', true), 'ord-tecken');
  for (let i = 0; i < 12; i++) assert.notStrictEqual(P.riktningIOmgang(i, false), 'ord-tecken');
});

test('I7 plugg.html anropar spridNya på kön och väljer riktning med WebGL-hänsyn', () => {
  const html = las('app/plugg.html');
  assert.match(html, /P\.spridNya\(ko\)/);
  assert.match(html, /P\.riktningIOmgang\(svarade, !!scen\)/);
});

test('I3 riktningIOmgang: var tredje kort är Teckna själv', () => {
  const r = [0, 1, 2, 3, 4, 5].map((i) => P.riktningIOmgang(i, true));
  assert.deepStrictEqual(r, ['tecken-ord', 'ord-tecken', 'teckna', 'ord-tecken', 'tecken-ord', 'teckna']);
});

test('I3 teckna har en egen låda: nyckeln id|teckna, och spridNya räknar den som samma tecken', () => {
  assert.strictEqual(P.kortNyckel('aaa', 'teckna'), 'aaa|teckna');
  assert.strictEqual(P.kortNyckel('aaa', 'tecken-ord'), 'aaa');
  assert.strictEqual(P.kortNyckel('aaa', 'ord-tecken'), 'aaa|ord-tecken');
  assert.deepStrictEqual(P.tolkaKortnyckel('aaa|teckna'), { id: 'aaa', riktning: 'teckna' });
  assert.deepStrictEqual(P.spridNya(['aaa', 'aaa|teckna', 'bbb']), ['aaa', 'bbb', 'aaa|teckna']);
  // Sparformatet tål den nya nyckeln.
  const sparat = P.tolkaSparat(JSON.stringify({ valda: [], lador: [{ id: 'aaa|teckna', lada: 2, nasta: NU }] }));
  assert.strictEqual(sparat.lador[0].id, 'aaa|teckna');
});

test('I3 bedomSjalv: Rätt en låda upp, Nästan samma låda med nytt förfallodatum, Fel till låda 0', () => {
  const kort = { id: 'aaa|teckna', lada: 3, nasta: NU - DAG };
  const ratt = P.bedomSjalv(kort, 'ratt', NU);
  assert.deepStrictEqual(ratt, { id: 'aaa|teckna', lada: 4, nasta: NU + 8 * DAG });
  assert.deepStrictEqual(ratt, K.svara(kort, true, NU));
  const nastan = P.bedomSjalv(kort, 'nastan', NU);
  assert.deepStrictEqual(nastan, { id: 'aaa|teckna', lada: 3, nasta: NU + 4 * DAG });
  const fel = P.bedomSjalv(kort, 'fel', NU);
  assert.deepStrictEqual(fel, { id: 'aaa|teckna', lada: 0, nasta: NU });
  assert.deepStrictEqual(kort, { id: 'aaa|teckna', lada: 3, nasta: NU - DAG }, 'kortet ändras inte på plats');
  assert.throws(() => P.bedomSjalv(kort, 'kanske', NU), RangeError);
});

test('I3 plugg.html: Teckna själv, Visa facit och knapparna Rätt, Nästan, Fel', () => {
  const html = las('app/plugg.html');
  assert.match(html, /'Teckna själv'/);
  assert.match(html, /id="visafacit"[^>]*>Visa facit</);
  assert.match(html, /data-bedomning="ratt">Rätt</);
  assert.match(html, /data-bedomning="nastan">Nästan</);
  assert.match(html, /data-bedomning="fel">Fel</);
  assert.match(html, /P\.bedomSjalv\(/);
});

test('I3 klart: på fråge-steget syns ordet och Visa facit men inte bedömningen', () => {
  for (const gl of [true, false]) {
    const s = P.synligtForTeckna('fraga', gl);
    assert.deepStrictEqual(s, { ord: true, visafacit: true, bedomning: false, figur: false, reserv: false },
      'inget tecken och ingen reservtext förrän facit visas (WebGL: ' + gl + ')');
  }
  assert.throws(() => P.synligtForTeckna('kanske', true), RangeError);
});

test('I3 klart: facit-steget visar bedömningen och figuren eller reservtexten utan WebGL', () => {
  assert.deepStrictEqual(P.synligtForTeckna('facit', true),
    { ord: true, visafacit: false, bedomning: true, figur: true, reserv: false });
  assert.deepStrictEqual(P.synligtForTeckna('facit', false),
    { ord: true, visafacit: false, bedomning: true, figur: false, reserv: true });
  // Reservtexten pekar på lexikonlänken, och länken byggs för kortet.
  const html = las('app/plugg.html');
  assert.match(html, /id="plugg-webgl"[^>]*>[^<]*lexikonet/);
  assert.match(html, /S\.lexikonLank\(r\.lex\)/);
});

test('I3 klart: nästan påverkar inte tecken-ord-lådan för samma tecken', () => {
  const tecknaNyckel = P.kortNyckel('aaa', 'teckna');
  const tecknOrd = { id: P.kortNyckel('aaa', 'tecken-ord'), lada: 2, nasta: NU + DAG };
  const teckna = { id: tecknaNyckel, lada: 3, nasta: NU - DAG };
  assert.notStrictEqual(tecknOrd.id, teckna.id, 'separata nycklar');
  let lador = [tecknOrd, teckna];
  lador = P.uppdateraLador(lador, P.bedomSjalv(teckna, 'nastan', NU));
  const efter = new Map(lador.map((k) => [k.id, k]));
  assert.deepStrictEqual(efter.get('aaa'), tecknOrd, 'tecken-ord-lådan är orörd');
  assert.deepStrictEqual(efter.get('aaa|teckna'), { id: 'aaa|teckna', lada: 3, nasta: NU + 4 * DAG });
  // Fel på teckna skickar bara teckna-kortet till låda 0.
  lador = P.uppdateraLador(lador, P.bedomSjalv(efter.get('aaa|teckna'), 'fel', NU));
  const efterFel = new Map(lador.map((k) => [k.id, k]));
  assert.strictEqual(efterFel.get('aaa|teckna').lada, 0);
  assert.deepStrictEqual(efterFel.get('aaa'), tecknOrd);
});

test('I3 klart: plugg.html spelar null på teckna-kortet och tecknet först i facit', () => {
  const html = las('app/plugg.html');
  assert.match(html, /spela\(ordTecken \|\| teckna \? null : aktuellt\.id\)/);
  assert.match(html, /P\.synligtForTeckna\('fraga', !!scen\)/);
  const facit = html.slice(html.indexOf("$('visafacit').addEventListener"));
  assert.match(facit, /P\.synligtForTeckna\('facit', !!scen\)/);
  assert.match(facit, /spela\(syn\.figur \? aktuellt\.id : null\)/);
  assert.match(facit, /\$\('plugg-webgl'\)\.hidden = !syn\.reserv/);
  assert.match(facit, /\$\('bedom-ratt'\)\.focus\(\)/);
});

// I9: fyra ordalternativ i riktningen tecken-ord. Svaret blir en bedömning i lådschemat.
test('I9: ordSvar gör rätt val till kunde och fel val till kunde inte', () => {
  assert.deepEqual(P.ordSvar('hej', 'hej'), { ratt: true, bedomning: 'kunde' });
  assert.deepEqual(P.ordSvar('tack', 'hej'), { ratt: false, bedomning: 'kundeinte' });
  assert.deepEqual(P.ordSvar(undefined, undefined), { ratt: false, bedomning: 'kundeinte' });
  assert.deepEqual(P.ordSvar('', ''), { ratt: false, bedomning: 'kundeinte' });
});

test('I9: bedömningen flyttar kortet i lådschemat (kunde en låda upp, kunde inte till låda 0)', () => {
  const nu = Date.UTC(2026, 11, 20);
  const kort = Object.assign(K.nyttKort('hej', nu), { lada: 1 });
  const upp = K.svara(kort, P.ordSvar('hej', 'hej').bedomning === 'kunde', nu);
  const ner = K.svara(kort, P.ordSvar('tack', 'hej').bedomning === 'kunde', nu);
  assert.equal(upp.lada, 2);
  assert.equal(ner.lada, 0);
});

test('I9: fyraAlternativ ger fyra unika ord-id med rätt id, och plugg.html bygger ordknappar för tecken-ord', () => {
  const R = require('../app/pluggriktning.js');
  // Egen liten receptkarta, så att testet inte beror på vilka tecken som just finns i data/tecken.json.
  const recept = {};
  for (const [i, id] of ['hej', 'tack', 'bil', 'hus', 'mat', 'katt', 'hund'].entries()) {
    recept[id] = { ord: id, kategori: i % 2 ? 'djur' : 'vardag' };
  }
  const alla = Object.keys(recept);
  for (const ratt of alla) {
    const alt = R.fyraAlternativ(ratt, alla, Math.random, recept);
    assert.equal(alt.length, 4);
    assert.equal(new Set(alt).size, 4);
    assert.ok(alt.includes(ratt));
  }
  const html = las('app/plugg.html');
  assert.match(html, /id="kortinstruktion" aria-live="polite"/);
  assert.match(html, /<button type="button"[^>]*id="nastakort"[^>]*>Nästa<\/button>/);
  assert.match(html, /Vad betyder tecknet\? Välj rätt ord\./);
  assert.match(html, /P\.ordSvar\(valtId, aktuellt\.id\)/);
  assert.match(html, /bokfor\(svar\.bedomning === 'kunde'\)/);
  assert.match(html, /\(rätt svar\)/);
  assert.doesNotMatch(html, /Tänk ut ordet/);
});

// R8 (första halvan): ämneslistan i klistermärkesstil.
test('R8 kategoriChips: sitter, på tur och nya med läsbar text', () => {
  const c = P.kategoriChips({ sitter: 1, paTur: 2, nya: 3 });
  assert.deepStrictEqual(c.map((x) => x.klass), ['sitter', 'patur', 'nya']);
  assert.deepStrictEqual(c.map((x) => x.text), ['1 sitter', '2 på tur', '3 nya']);
  assert.deepStrictEqual(P.kategoriChips(undefined).map((x) => x.antal), [0, 0, 0]);
});

test('R8 kortRaknare: Kort 1 av N inom omgången, högst OMGANG', () => {
  assert.strictEqual(P.kortRaknare(0, 5), 'Kort 1 av 5');
  assert.strictEqual(P.kortRaknare(2, 3), 'Kort 3 av 5');
  assert.strictEqual(P.kortRaknare(0, 50), `Kort 1 av ${P.OMGANG}`);
  assert.strictEqual(P.kortRaknare(P.OMGANG, 4), 'Kort 1 av 4'); // efter pausen börjar räkningen om
});

test('R8 plugg.html: emblem och rubrik som spelet, ämneskort med chips, accent-color, klistrad start', () => {
  const html = las('app/plugg.html');
  const css = html.match(/<style>([\s\S]*?)<\/style>/)[1];
  assert.match(html, /<header class="titelblock">\s*<svg class="emblem"[\s\S]*?<h1>Pluggkort<\/h1>\s*<\/header>/);
  assert.ok(html.includes("rad.className = 'kort katrad amneskort'"));
  assert.match(html, /P\.kategoriChips\(/);
  for (const k of ['sitter', 'patur', 'nya']) assert.match(css, new RegExp(`\\.chip\\.${k}\\{background:var\\(--(mint|sol|lila)\\)`));
  assert.match(css, /accent-color:var\(--lila\)/);
  assert.match(css, /#startvy\{position:sticky;bottom:0/);
  // Startvyn ligger direkt i main (inte i #ovning), annars kan den inte klistras längst ner.
  const startvy = html.indexOf('<div id="startvy">');
  assert.ok(startvy > 0 && startvy < html.indexOf('<section id="ovning"'));
  // Dubblerad CSS som design.css redan har är borttagen.
  for (const r of [/(^|\n)\*\{/, /(^|\n)body\{/, /(^|\n)main\{/, /(^|\n)h1\{/, /#laddfel\{/]) assert.doesNotMatch(css, r);
  assert.doesNotMatch(html, /· låda \$\{/);
  assert.match(html, /P\.kortRaknare\(svarade, ko\.length\)/);
  assert.match(html, /<button type="button" class="sekundar pill" id="avbryt">Sluta plugga<\/button>/);
});

test('R8: plugg.html har egen övningsvy, pill-knapp, klistrad Starta omgång och ingen dubblerad grund-CSS', () => {
  const html = las('app/plugg.html');
  const css = html.slice(html.indexOf('<style>'), html.indexOf('</style>'));
  // Grundreglerna ägs av design.css, inte av plugg.html.
  for (const sel of ['body', 'main', 'h1', '#laddfel', '\\.sr']) {
    assert.doesNotMatch(css, new RegExp(`(^|[}\\n])${sel}\\s*\\{`), `egen regel för ${sel}`);
  }
  assert.match(las('app/design.css'), /(^|\n)\.sr\{/);
  // Knapparna finns, Sluta plugga är en pill-knapp och Starta omgång är klistrad längst ner.
  assert.match(html, /id="avbryt">Sluta plugga<\/button>/);
  assert.match(html, /class="[^"]*\bpill\b[^"]*" id="avbryt"/);
  assert.match(css, /\.pill\{[^}]*border-radius:999px[^}]*min-height:44px/);
  assert.match(html, /id="borja"[^>]*>Starta omgång<\/button>/);
  assert.match(css, /#startvy\{[^}]*position:sticky;bottom:0/);
  // Tecknarduken är ljus, och ämneslistan döljs när övningskortet visas.
  assert.match(css, /#plugg-duk\{[^}]*background:#fff/);
  assert.match(html, /for \(const v of \['ingress', 'kategoriform', 'plugg-niva'\]\) \$\(v\)\.hidden = ovar;/);
  assert.match(html, /P\.kortRaknare\(/);
  assert.doesNotMatch(html, /· låda/);
  // theme-color följer paletten i ljust och mörkt läge.
  assert.match(html, /<meta name="theme-color" content="#7ad3ff" media="\(prefers-color-scheme: light\)">/);
  assert.match(html, /<meta name="theme-color" content="#0f2a3d" media="\(prefers-color-scheme: dark\)">/);
  assert.doesNotMatch(html, /#0f5e66/);
});
