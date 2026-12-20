// B21 (sprint 33, 0,7): snapshot av nycklarna per tecken. `npm run snapshot` skriver
// test/fixtur/tecken-snapshot.json. En motorändring listar exakt de tecken den påverkar.
// Sprint 36 (B21:s sista 0,3): förväxlingsvarningen forvaxlingar(Tecken, recept).
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const SNAPSHOT = path.join(__dirname, 'fixtur', 'tecken-snapshot.json');
const verktyg = () => import('../verktyg/snapshot.mjs');

// Alla handformsnamn ett recept använder (form i aktiv hand, V och steg, på alla djup).
const formerI = (v, ut = new Set()) => {
  if (Array.isArray(v)) for (const x of v) formerI(x, ut);
  else if (v && typeof v === 'object') {
    for (const [k, x] of Object.entries(v)) {
      if (k === 'form' && typeof x === 'string') ut.add(x);
      else formerI(x, ut);
    }
  }
  return ut;
};

// Kör f med en ändrad kopia av HANDFORM[namn] och återställer sedan formen.
const medAndradForm = (Tecken, namn, f) => {
  const orig = Tecken.HANDFORM[namn];
  const kopia = JSON.parse(JSON.stringify(orig));
  kopia.f[0][0] += 15; // pekfingrets grundled böjs 15° mer
  kopia.t[0] += 10;
  Tecken.HANDFORM[namn] = kopia;
  try {
    return f();
  } finally {
    Tecken.HANDFORM[namn] = orig;
  }
};

test('nuvarande nycklar är lika med snapshoten', async () => {
  const S = await verktyg();
  const Tecken = S.laddaMotor();
  const snap = JSON.parse(fs.readFileSync(SNAPSHOT, 'utf8'));
  const nu = S.allaNycklar(Tecken);
  assert.deepStrictEqual(Object.keys(snap), Object.keys(nu), 'samma tecken, sorterade');
  assert.deepStrictEqual(S.andradeTecken(snap, nu), [], 'kör npm run snapshot om ändringen är avsedd');
  assert.deepStrictEqual(nu, snap);
});

test('snapshoten har det rättade kaffet (B24)', () => {
  const snap = JSON.parse(fs.readFileSync(SNAPSHOT, 'utf8'));
  assert.ok(snap.kaffe && snap.kaffe.H.length > 4 && snap.kaffe.V.length > 4);
  const nyckel = snap.kaffe.H[2];
  assert.ok(nyckel.W && nyckel.d && nyckel.n && nyckel.form, 'nycklarna har läge, riktning, normal och form');
});

test('ändrad flat listar exakt de tecken vars recept använder flat', async () => {
  const S = await verktyg();
  const Tecken = S.laddaMotor();
  const recept = S.lasRecept();
  const fore = S.allaNycklar(Tecken, recept);
  const forvantat = Object.keys(recept).filter((id) => formerI(recept[id]).has('flat')).sort();
  assert.ok(forvantat.length > 0, 'minst ett tecken använder flat');
  assert.ok(forvantat.length < Object.keys(recept).length, 'minst ett tecken använder inte flat');
  const efter = medAndradForm(Tecken, 'flat', () => S.allaNycklar(Tecken, recept));
  assert.deepStrictEqual(S.andradeTecken(fore, efter), forvantat);
  // Formen är återställd efteråt.
  assert.deepStrictEqual(S.andradeTecken(fore, S.allaNycklar(Tecken, recept)), []);
});

test('ändrad form som inget tecken använder ger tom lista', async () => {
  const S = await verktyg();
  const Tecken = S.laddaMotor();
  const recept = S.lasRecept();
  const anvanda = formerI(recept);
  const oanvand = 'lill';
  assert.ok(Tecken.HANDFORM[oanvand], 'formen finns i HANDFORM');
  assert.ok(!anvanda.has(oanvand), `${oanvand} används inte av något recept`);
  const fore = S.allaNycklar(Tecken, recept);
  const efter = medAndradForm(Tecken, oanvand, () => S.allaNycklar(Tecken, recept));
  assert.deepStrictEqual(S.andradeTecken(fore, efter), []);
});

test('andradeTecken jämför per tecken och tar med tecken som tillkommit eller försvunnit', async () => {
  const S = await verktyg();
  assert.deepStrictEqual(S.andradeTecken({ a: { x: 1 }, b: { x: 1 } }, { a: { x: 1 }, b: { x: 2 } }), ['b']);
  assert.deepStrictEqual(S.andradeTecken({ a: 1 }, { a: 1, c: 2 }), ['c']);
  assert.deepStrictEqual(S.andradeTecken({ a: 1, d: 2 }, { a: 1 }), ['d']);
});

test('snapshoten har kaffe med lexikonets attityd, inte receptet från före B24', async () => {
  const S = await verktyg();
  const Tecken = S.laddaMotor();
  const snap = JSON.parse(fs.readFileSync(SNAPSHOT, 'utf8'));
  const kaffe = S.lasRecept().kaffe;
  assert.equal(kaffe.rikt, 'fram');
  assert.equal(kaffe.vrid, 'vänster');
  assert.deepStrictEqual(snap.kaffe, S.nycklar(Tecken, kaffe));
  // Kaffe som det såg ut före B24 (sprint 32) ger andra nycklar än snapshoten.
  const gammalRikt = ['vänster', 'vänster', 'vänster', 'fram', 'upp'];
  const gammal = JSON.parse(JSON.stringify(kaffe));
  Object.assign(gammal, { rikt: gammalRikt, vrid: 'in' });
  Object.assign(gammal.V, { rikt: gammalRikt, vrid: 'in' });
  gammal.V.start.flytt = [-0.105, 0.02, -0.045];
  assert.notDeepStrictEqual(snap.kaffe, S.nycklar(Tecken, gammal));
});

// B21, sprint 36: förväxlingsvarningen.
test('dagens recept ger inga förväxlingsvarningar', async () => {
  const S = await verktyg();
  const Tecken = S.laddaMotor();
  assert.deepStrictEqual(S.forvaxlingar(Tecken, S.lasRecept()), []);
});

test('kaffe kopierat under annan glosa ger exakt en varning som nämner båda', async () => {
  const S = await verktyg();
  const Tecken = S.laddaMotor();
  const recept = S.lasRecept();
  const kopia = JSON.parse(JSON.stringify(recept.kaffe));
  kopia.ord = 'kaffe-kopia';
  delete kopia.lex;
  const v = S.forvaxlingar(Tecken, { ...recept, 'kaffe-kopia': kopia });
  assert.equal(v.length, 1, JSON.stringify(v));
  assert.deepStrictEqual([v[0].a, v[0].b], ['kaffe', 'kaffe-kopia']);
  assert.match(v[0].varning, /\bkaffe\b/);
  assert.match(v[0].varning, /kaffe-kopia/);
  assert.match(v[0].varning, /förväxlingsrisk/);
  // Samma resultat vid ny körning (deterministiskt).
  assert.deepStrictEqual(S.forvaxlingar(Tecken, { ...recept, 'kaffe-kopia': kopia }), v);
});

test('kopia med tydligt ändrad tid eller radie ger ingen varning', async () => {
  const S = await verktyg();
  const Tecken = S.laddaMotor();
  const recept = S.lasRecept();
  for (const andra of [(s) => { s.tid *= 2; }, (s) => { s.radie *= 2; }]) {
    const kopia = JSON.parse(JSON.stringify(recept.kaffe));
    kopia.ord = 'kaffe-kopia';
    delete kopia.lex;
    andra(kopia.steg[0]);
    assert.deepStrictEqual(S.forvaxlingar(Tecken, { ...recept, 'kaffe-kopia': kopia }), []);
  }
});

test('samma glosa under två id ger ingen varning', async () => {
  const S = await verktyg();
  const Tecken = S.laddaMotor();
  const recept = S.lasRecept();
  const kopia = JSON.parse(JSON.stringify(recept.kaffe));
  assert.deepStrictEqual(S.forvaxlingar(Tecken, { ...recept, kaffe2: kopia }), []);
});

test('kopia av kaffe med lex kvar och en ändring inom toleransen ger ändå varningen', async () => {
  const S = await verktyg();
  const Tecken = S.laddaMotor();
  const recept = S.lasRecept();
  const kopia = JSON.parse(JSON.stringify(recept.kaffe));
  kopia.ord = 'kaffe-kopia';
  kopia.steg[0].tid += 1e-5;
  const v = S.forvaxlingar(Tecken, { ...recept, 'kaffe-kopia': kopia });
  assert.deepStrictEqual(v.map((f) => [f.a, f.b]), [['kaffe', 'kaffe-kopia']]);
});
