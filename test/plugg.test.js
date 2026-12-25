// I6: Pluggkortsskärmen och övningen (paus efter 20 kort, Öva ändå). Räkningen i app/plugg.js.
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

test('utan lådor kan man inga tecken', () => {
  assert.deepStrictEqual(P.raknaPerKategori(TECKEN, []), { djur: { kan: 0, antal: 2 }, farger: { kan: 0, antal: 1 } });
});

test('U17: man kan ett tecken från låda 2, oavsett om det är dags att repetera, och lådorna får vara en karta', () => {
  const lada = (n, nasta = NU + DAG) => ({ aaa: { id: 'aaa', lada: n, nasta } });
  assert.strictEqual(P.raknaPerKategori(TECKEN, lada(0)).djur.kan, 0);
  assert.strictEqual(P.raknaPerKategori(TECKEN, lada(1)).djur.kan, 0);
  assert.strictEqual(P.raknaPerKategori(TECKEN, lada(2)).djur.kan, 1);
  assert.strictEqual(P.raknaPerKategori(TECKEN, lada(2, NU - DAG)).djur.kan, 1, 'att kortet ska repeteras ändrar inte talet');
  assert.strictEqual(P.raknaPerKategori(TECKEN, Object.values(lada(2))).djur.kan, 1);
});

test('U17: ämnenas tal blir tillsammans samma tal som överst, och kort för okända tecken räknas inte', () => {
  const lador = [
    { id: 'aaa', lada: 2, nasta: NU }, { id: 'bbb', lada: 1, nasta: NU }, { id: 'bbb|ord-tecken', lada: 4, nasta: NU },
    { id: 'ccc', lada: 6, nasta: NU }, { id: 'okant', lada: 5, nasta: NU },
  ];
  const r = Object.values(P.raknaPerKategori(TECKEN, lador));
  assert.strictEqual(r.reduce((n, v) => n + v.kan, 0), P.antalKan(lador, TECKEN));
  assert.strictEqual(P.antalKan(lador, TECKEN), 2);
  assert.strictEqual(r.reduce((n, v) => n + v.antal, 0), TECKEN.length);
});

test('U17: omgangText säger vad omgången innehåller', () => {
  const kort = (nya, gamla) => [...Array(nya).fill({ ny: true }), ...Array(gamla).fill({})];
  assert.strictEqual(P.omgangText(kort(13, 7)), 'Omgången har 20 kort: 7 att repetera och 13 nya.');
  assert.strictEqual(P.omgangText(kort(1, 19)), 'Omgången har 20 kort: 19 att repetera och 1 nytt.');
  assert.strictEqual(P.omgangText(kort(20, 0)), 'Omgången har 20 kort, alla nya.');
  assert.strictEqual(P.omgangText(kort(0, 4)), 'Omgången har 4 kort, alla att repetera.');
  assert.strictEqual(P.omgangText([]), 'Inget att repetera just nu. Du får de tecken du kan sämst.');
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

test('bygget tar med plugg.html och plugg.js med sökvägar till sajtens rot', async () => {
  const { bygg } = await import('../verktyg/bygg-sajt.mjs');
  const ut = fs.mkdtempSync(path.join(os.tmpdir(), 'plugg-bygg-'));
  try {
    bygg(ut, 'abc1234');
    assert.ok(fs.existsSync(path.join(ut, 'plugg.js')));
    const html = fs.readFileSync(path.join(ut, 'plugg.html'), 'utf8');
    // L6: datamappen hämtas via P.starta i plugg.js, vars bassökväg skrivs om till sajtens rot.
    assert.ok(fs.readFileSync(path.join(ut, 'plugg.js'), 'utf8').includes("bas = './data/'"));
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
    { id: 'bbb', lada: 0, nasta: NU, kategori: 'djur', ny: true },
    { id: 'ccc', lada: 0, nasta: NU, kategori: 'farger', ny: true },
  ]);
  const svarat = K.svara(kort[1], true, NU);
  const lador = P.uppdateraLador([aaa], svarat);
  assert.deepStrictEqual(lador, [aaa, { id: 'bbb', lada: 1, nasta: NU + DAG }]);
  // Ett kort som redan finns ersätts.
  assert.strictEqual(P.uppdateraLador(lador, K.svara(kort[0], false, NU)).filter((k) => k.id === 'aaa').length, 1);
  // Det sparade går fram och tillbaka.
  assert.deepStrictEqual(P.tolkaSparat(P.sparatTillText({ valda: ['djur'], lador })).lador, lador);
});

// --- I4: teckenkategorierna är pluggets ämnen ---
// A5:s kategorilista (docs/backlogg.csv, A5) i den ordning den står där.
const A5 = ['Hälsa och be om hjälp', 'Jag, du och andra', 'Frågor och svar', 'Känslor', 'Familj', 'Mat och fika',
  'Tid', 'Siffror', 'Färger', 'Djur', 'Hemma, skola och jobb', 'Resa, väder och natur', 'Saker man gör', 'Beskrivande ord'];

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

// I10: Teckna själv (I3) är borttaget. Bara tecken-ord och ord-tecken finns kvar.
test('I10 riktningIOmgang växlar tecken-ord och ord-tecken och ger aldrig teckna', () => {
  const r = [0, 1, 2, 3, 4, 5].map((i) => P.riktningIOmgang(i, true));
  assert.deepStrictEqual(r, ['tecken-ord', 'ord-tecken', 'tecken-ord', 'ord-tecken', 'tecken-ord', 'ord-tecken']);
  for (let i = 0; i < 60; i++) {
    assert.notStrictEqual(P.riktningIOmgang(i, true), 'teckna');
    assert.strictEqual(P.riktningIOmgang(i, false), 'tecken-ord', 'utan WebGL alltid tecken-ord');
  }
});

test('I10 plugg.js saknar Teckna själv: TECKNA, synligtForTeckna, bedomSjalv och BEDOMNINGAR', () => {
  for (const namn of ['TECKNA', 'synligtForTeckna', 'bedomSjalv', 'BEDOMNINGAR']) {
    assert.strictEqual(P[namn], undefined, namn + ' ska vara borttaget');
  }
  assert.strictEqual(P.kortNyckel('aaa', 'tecken-ord'), 'aaa');
  assert.strictEqual(P.kortNyckel('aaa', 'ord-tecken'), 'aaa|ord-tecken');
  assert.strictEqual(P.kortNyckel('aaa', 'teckna'), 'aaa', 'okänd riktning ger aldrig en id|teckna-nyckel');
});

test('I10 sparade id|teckna-nycklar ignoreras utan fel och räknas inte', () => {
  assert.deepStrictEqual(P.tolkaKortnyckel('aaa|teckna'), { id: 'aaa', riktning: null, ignorera: true });
  assert.strictEqual(P.arIgnoreradNyckel('aaa|teckna'), true);
  assert.strictEqual(P.arIgnoreradNyckel('aaa'), false);
  assert.strictEqual(P.arIgnoreradNyckel('aaa|ord-tecken'), false);
  assert.strictEqual(P.arIgnoreradNyckel('|teckna'), false);
  assert.doesNotThrow(() => P.spridNya(['aaa', 'aaa|teckna', 'bbb']));
  const text = JSON.stringify({ valda: ['djur'], lador: [
    { id: 'aaa|teckna', lada: 2, nasta: NU - DAG },
    { id: 'bbb|teckna', lada: 5, nasta: NU + DAG },
    { id: 'aaa', lada: 1, nasta: NU + DAG },
  ] });
  let sparat;
  assert.doesNotThrow(() => { sparat = P.tolkaSparat(text); });
  assert.deepStrictEqual(sparat.lador, [{ id: 'aaa', lada: 1, nasta: NU + DAG }]);
  const tecken = [{ id: 'aaa', kategori: 'djur' }, { id: 'bbb', kategori: 'djur' }];
  // Även om lådlistan skickas in orensad räknas teckna-korten inte.
  const ratt = P.raknaPerKategori(tecken, sparat.lador);
  const orensad = P.raknaPerKategori(tecken, JSON.parse(text).lador);
  assert.deepStrictEqual(ratt, { djur: { kan: 0, antal: 2 } });
  assert.deepStrictEqual(orensad, ratt);
  const kort = P.kortForTecken(tecken, JSON.parse(text).lador, NU);
  assert.deepStrictEqual(kort.map((k) => k.id), ['aaa', 'bbb']);
  assert.strictEqual(kort[1].lada, 0, 'bbb|teckna ger inte bbb någon låda');
  assert.deepStrictEqual(P.omgang(kort, NU, ['djur']).map((k) => k.id), ['bbb']);
  assert.ok(P.svagaste(kort).every((k) => !k.id.endsWith('|teckna')));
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

test('I9: fyraAlternativ ger fyra unika ord-id med rätt id', () => {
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
});

test('R8 kortRaknare: Kort 1 av N inom omgången, högst OMGANG', () => {
  assert.strictEqual(P.kortRaknare(0, 5), 'Kort 1 av 5');
  assert.strictEqual(P.kortRaknare(2, 3), 'Kort 3 av 5');
  assert.strictEqual(P.kortRaknare(0, 50), `Kort 1 av ${P.OMGANG}`);
  assert.strictEqual(P.kortRaknare(P.OMGANG, 4), 'Kort 1 av 4'); // efter pausen börjar räkningen om
});
