// B30: teckenkön. Kör kedjan (utdrag, sortering, lex2recept, validering) mot fixturen
// i en temporär katalog, utan nätverk.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const rot = path.join(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(rot, 'package.json'), 'utf8'));
const lasTecken = () => import(pathToFileURL(path.join(rot, 'verktyg/tecken.mjs')).href);
const fixtur = path.join(rot, 'test/fixtur/lexikon-utdrag.csv');

test('package.json har skriptet tecken', () => {
  assert.strictEqual(pkg.scripts.tecken, 'node verktyg/tecken.mjs');
});

test('korKedja mot fixturen skriver teckenko.md och en loggrad, deterministiskt och under 60 s', async () => {
  const { korKedja, LOGGRUBRIK, VANTARUBRIK } = await lasTecken();
  const kat = fs.mkdtempSync(path.join(os.tmpdir(), 'teckenko-'));
  try {
    const t0 = Date.now();
    const a = korKedja({ kalla: fixtur, utKatalog: kat, datum: '2026-12-20' });
    const md1 = fs.readFileSync(path.join(kat, 'teckenko.md'), 'utf8');
    const b = korKedja({ kalla: fixtur, utKatalog: kat, datum: '2026-12-20' });
    const md2 = fs.readFileSync(path.join(kat, 'teckenko.md'), 'utf8');
    const tid = Date.now() - t0;
    assert.ok(tid < 60000, `kedjan tog ${tid} ms`);
    const utanTid = (m) => m.replace(/^Körtid: .*$/m, '');
    assert.strictEqual(utanTid(md1), utanTid(md2), 'två körningar ska ge samma kö');
    assert.match(md1, /^Körtid: \d+ ms \(gräns 60 s\)\.$/m);
    assert.ok(a.tidMs < 60000, `kedjan mätte ${a.tidMs} ms`);
    assert.strictEqual(a.loggrad, b.loggrad);

    assert.match(md1, /Stockholms universitet/);
    assert.match(md1, /CC BY-NC-SA 4\.0/);
    assert.match(md1, /ogranskade utkast/);
    assert.match(md1, /## Inte gröna/);
    assert.ok(md1.includes('## ' + VANTARUBRIK));
    // Tecken med lucka står bara under Väntar, inte i tabellen.
    const [fore, efter] = md1.split('## ' + VANTARUBRIK);
    assert.match(efter, /kaffe \(02042\): (lucka B\d+|regelfråga)/);
    assert.doesNotMatch(fore, /\| kaffe \|/);
    assert.strictEqual(a.tecken, a.grona + a.vantar + a.fel);

    const logg = fs.readFileSync(path.join(kat, 'produktionslogg.csv'), 'utf8').trim().split('\n');
    assert.strictEqual(logg[0], LOGGRUBRIK);
    assert.strictEqual(logg.length, 2, 'en rubrikrad och ingen dubblettrad för samma körning');
    const falt = logg[1].split(';');
    assert.strictEqual(falt.length, 10);
    assert.strictEqual(falt[0], '2026-12-20');
    // Kolumnen fixvarv (E3, sprint 41): 0 utan --fixvarv. Sist tokens_per_tecken och andel_grona_utan_ai (sprint 42).
    assert.deepStrictEqual(falt.slice(1, 8).map(Number), [a.tecken, a.grona, a.vantar, a.fel, a.regelTittar, 0, 0]);
    assert.strictEqual(falt[8], a.grona > 0 ? '0' : '-');
    assert.strictEqual(falt[9], (a.grona / a.tecken).toFixed(2));
  } finally {
    fs.rmSync(kat, { recursive: true, force: true });
  }
});

test('regel_tittar är summan av ark och 0 när fältet saknas', async () => {
  const { regelTittar } = await lasTecken();
  assert.strictEqual(regelTittar({ rader: [{ kod: 'a' }, { kod: 'b' }] }), 0);
  assert.strictEqual(regelTittar({ rader: [{ ark: 2 }, { ark: 0 }, {}, { ark: 3 }] }), 5);
  assert.strictEqual(regelTittar({}), 0);
});

test('symboler utan ark ger regel_tittar 0 i loggraden', async () => {
  const { korKedja } = await lasTecken();
  const kat = fs.mkdtempSync(path.join(os.tmpdir(), 'teckenko-'));
  try {
    const sym = JSON.parse(fs.readFileSync(path.join(rot, 'data/lexikon/symboler.json'), 'utf8'));
    for (const r of sym.rader) delete r.ark;
    const symFil = path.join(kat, 'symboler.json');
    fs.writeFileSync(symFil, JSON.stringify(sym));
    const r = korKedja({ kalla: fixtur, symbolerSokvag: symFil, utKatalog: kat, datum: '2026-12-20' });
    assert.strictEqual(r.loggrad.split(';').slice(5, 8).join(';'), '0;0;0', r.loggrad);
  } finally {
    fs.rmSync(kat, { recursive: true, force: true });
  }
});

test('sortering är stabil på glosa och lex-id', async () => {
  const { sortera } = await lasTecken();
  const ut = sortera([{ ord: 'tack', id: '2' }, { ord: 'hej', id: '9' }, { ord: 'tack', id: '1' }, { ord: 'hej', id: '9', x: 1 }]);
  assert.deepStrictEqual(ut.map((t) => t.ord + t.id + (t.x ?? '')), ['hej9', 'hej91', 'tack1', 'tack2']);
});

test('testaren: ord som saknas i källan står i tabellen Inte gröna med orsak, inte under Väntar', async () => {
  const { korKedja, VANTARUBRIK } = await lasTecken();
  const kat = fs.mkdtempSync(path.join(os.tmpdir(), 'teckenko-'));
  try {
    // Bara kommentarsraden och hej: alla andra pilotord saknas i källan.
    const rader = fs.readFileSync(fixtur, 'utf8').split('\n').filter((l) => l.startsWith('#') || l.startsWith('"00032"'));
    const kalla = path.join(kat, 'liten.csv');
    fs.writeFileSync(kalla, rader.join('\n') + '\n');
    const r = korKedja({ kalla, utKatalog: kat, datum: '2026-12-20' });
    assert.strictEqual(r.tecken, 1);
    const md = fs.readFileSync(path.join(kat, 'teckenko.md'), 'utf8');
    const [fore, efter] = md.split('## ' + VANTARUBRIK);
    assert.match(fore, /\| Glosa \| Lex-id \| Orsak \| Mätvärde \|/);
    assert.match(fore, /\| kaffe \|  \| saknas i källan \| ej mätt \|/);
    assert.doesNotMatch(efter, /kaffe/);
    assert.ok(r.loggrad.startsWith('2026-12-20;1;'));
  } finally {
    fs.rmSync(kat, { recursive: true, force: true });
  }
});

test('teckenkoMd har kolumnen Mätvärde och varje icke-grönt tecken har orsak och mätvärde', async () => {
  const { teckenkoMd, mattvarde } = await lasTecken();
  const md = teckenkoMd({
    kallnamn: 'x.csv',
    grona: [],
    inteGrona: [
      { ord: 'tack', lex: '00001', orsak: 'handform saknas; läge saknas', matt: mattvarde({ avvikelser: 2 }) },
      { ord: 'kaffe', lex: '', orsak: 'saknas i källan', matt: mattvarde({ saknas: true }) },
    ],
    vantar: [{ ord: 'hej', lex: '00032', lucka: 'B12', orsak: '', matt: mattvarde({ lucka: 'B12' }) }],
  });
  assert.match(md, /\| Glosa \| Lex-id \| Orsak \| Mätvärde \|\n\| --- \| --- \| --- \| --- \|/);
  assert.match(md, /\| tack \| 00001 \| handform saknas; läge saknas \| 2 avvikelser \|/);
  assert.match(md, /\| kaffe \|  \| saknas i källan \| ej mätt \|/);
  assert.strictEqual(mattvarde({ lucka: 'B12' }), 'lucka B12');
  assert.strictEqual(mattvarde({ avvikelser: 1 }), '1 avvikelse');
});

test('kedjan mot fixturen: varje rad i Inte gröna har icke-tom orsak och mätvärde', async () => {
  const { korKedja, VANTARUBRIK } = await lasTecken();
  const kat = fs.mkdtempSync(path.join(os.tmpdir(), 'teckenko-'));
  try {
    const r = korKedja({ kalla: fixtur, utKatalog: kat, datum: '2026-12-20' });
    for (const t of r.inteGrona) {
      assert.ok(t.orsak, `${t.ord} saknar orsak`);
      assert.ok(t.matt, `${t.ord} saknar mätvärde`);
    }
    const fore = r.md.split('## ' + VANTARUBRIK)[0];
    const rader = fore.split('\n').filter((l) => l.startsWith('| ') && !l.startsWith('| Glosa') && !l.startsWith('| ---'));
    assert.strictEqual(rader.length, r.inteGrona.length);
    for (const l of rader) {
      const celler = l.slice(2, -2).split(' | ');
      assert.strictEqual(celler.length, 4, l);
      assert.ok(celler[2].trim() && celler[3].trim(), `orsak och mätvärde krävs: ${l}`);
    }
  } finally {
    fs.rmSync(kat, { recursive: true, force: true });
  }
});

test('källan väljs från LEXIKON_CSV, sedan LEXIKON_DUMP, sedan fixturen, utan hårdkodad sökväg', async () => {
  const { valjKalla, FIXTUR } = await lasTecken();
  const kod = fs.readFileSync(path.join(rot, 'verktyg/tecken.mjs'), 'utf8');
  assert.doesNotMatch(kod, /scratchpad/);
  assert.doesNotMatch(kod, /['"`]\/tmp\//);
  assert.match(kod, /LEXIKON_DUMP/);
  const kat = fs.mkdtempSync(path.join(os.tmpdir(), 'teckenko-'));
  try {
    const a = path.join(kat, 'a.csv'), b = path.join(kat, 'b.csv');
    fs.writeFileSync(a, ''); fs.writeFileSync(b, '');
    const saknad = path.join(kat, 'finns-inte.csv');
    assert.strictEqual(valjKalla({ LEXIKON_CSV: a, LEXIKON_DUMP: b }), a);
    assert.strictEqual(valjKalla({ LEXIKON_CSV: saknad, LEXIKON_DUMP: b }), b);
    assert.strictEqual(valjKalla({ LEXIKON_DUMP: b }), b);
    assert.strictEqual(valjKalla({ LEXIKON_DUMP: saknad }), FIXTUR);
    assert.strictEqual(valjKalla({}), FIXTUR);
  } finally {
    fs.rmSync(kat, { recursive: true, force: true });
  }
});

test('npm run tecken går utan nätverk och använder fixturen när dumpen saknas', async () => {
  const { execFileSync } = require('node:child_process');
  const kat = fs.mkdtempSync(path.join(os.tmpdir(), 'teckenko-'));
  try {
    // Kör kedjan i en underprocess där fetch och http är spärrade, mot en kopia av ut-katalogen.
    const skript = `
      globalThis.fetch = () => { throw new Error('nätverk förbjudet'); };
      const net = require('node:net');
      net.connect = net.createConnection = () => { throw new Error('nätverk förbjudet'); };
      import(${JSON.stringify(pathToFileURL(path.join(rot, 'verktyg/tecken.mjs')).href)}).then((m) => {
        const r = m.korKedja({ utKatalog: ${JSON.stringify(kat)}, datum: '2026-12-20' });
        process.stdout.write(r.kalla === m.FIXTUR ? 'fixtur' : 'annan');
      });`;
    const env = { ...process.env, LEXIKON_DUMP: path.join(kat, 'finns-inte.csv') };
    delete env.LEXIKON_CSV;
    const ut = execFileSync(process.execPath, ['-e', skript], { env, encoding: 'utf8' });
    assert.strictEqual(ut, 'fixtur');
    assert.ok(fs.existsSync(path.join(kat, 'teckenko.md')));
    assert.match(fs.readFileSync(path.join(kat, 'teckenko.md'), 'utf8'), /Mätvärde/);
  } finally {
    fs.rmSync(kat, { recursive: true, force: true });
  }
});

test('testaren (sprint 38): varje väntande tecken har orsak och mätvärdet ej mätt i teckenko.md', async () => {
  const { korKedja, VANTARUBRIK } = await lasTecken();
  const ut = fs.mkdtempSync(path.join(os.tmpdir(), 'teckenko-'));
  try {
    const r = korKedja({ kalla: fixtur, utKatalog: ut, datum: '2026-12-20' });
    const efter = r.md.split('## ' + VANTARUBRIK)[1];
    const rader = efter.split('\n').filter((x) => x.startsWith('- '));
    assert.ok(rader.length > 0, 'fixturen ger väntande tecken');
    for (const x of rader) assert.match(x, /: (lucka B\d+|regelfråga, \S+: .+).*\(mätvärde: ej mätt\)$/, x);
  } finally { fs.rmSync(ut, { recursive: true, force: true }); }
});

test('B30: loggens huvud har regel-tittar och tokens, gamla rader får tomt tokens och dubbletter loggas inte', async () => {
  const { uppdateraLogg, LOGGRUBRIK } = await lasTecken();
  const huvud = LOGGRUBRIK.split(';');
  assert.ok(huvud.includes('tokens') && huvud.includes('regel-tittar'));
  const gammal = 'datum;tecken;grona;vantar;fel;regel-tittar\n2026-12-20;24;2;22;0;6\n2026-12-20;24;2;22;0;6\n';
  const nyRad = '2026-12-21;24;3;21;0;7;0;0;0;0.13';
  const ny = uppdateraLogg(gammal, nyRad).trim().split('\n');
  assert.deepStrictEqual(ny, [LOGGRUBRIK, '2026-12-20;24;2;22;0;6;;;;', nyRad]);
  const igen = uppdateraLogg(ny.join('\n'), nyRad).trim().split('\n');
  assert.strictEqual(igen.length, 3, 'samma datum och värden ger ingen ny rad');
  // Den incheckade loggen har det nya huvudet, tomt tokens på gamla rader och inga dubbletter i följd.
  const fil = fs.readFileSync(path.join(rot, 'planering/produktionslogg.csv'), 'utf8').trim().split('\n');
  assert.strictEqual(fil[0], LOGGRUBRIK);
  for (let i = 1; i < fil.length; i++) {
    assert.strictEqual(fil[i].split(';').length, huvud.length, fil[i]);
    assert.notStrictEqual(fil[i], fil[i - 1], 'dubblettrad i produktionslogg.csv');
  }
});

test('B30: agentko innehåller aldrig väntande tecken och teckenko.md har rubriken Väntar', async () => {
  const { korKedja, agentko, VANTARUBRIK } = await lasTecken();
  assert.strictEqual(VANTARUBRIK, 'Väntar (skickas inte till agenten)');
  const kat = fs.mkdtempSync(path.join(os.tmpdir(), 'teckenko-'));
  try {
    const t0 = performance.now();
    const r = korKedja({ kalla: fixtur, utKatalog: kat, datum: '2026-12-20' });
    assert.ok(performance.now() - t0 < 60000);
    const md = fs.readFileSync(path.join(kat, 'teckenko.md'), 'utf8');
    assert.ok(md.includes('## ' + VANTARUBRIK));
    assert.ok(r.vantarLista.length > 0, 'fixturen ger väntande tecken');
    const ko = agentko(r);
    const vantande = new Set(r.vantarLista.map((v) => v.ord));
    for (const t of ko) assert.ok(!vantande.has(t.ord), `${t.ord} väntar men skickas till agenten`);
    assert.deepStrictEqual(ko, r.felLista.filter((t) => !vantande.has(t.ord)));
  } finally { fs.rmSync(kat, { recursive: true, force: true }); }
  // Konstruerat resultat: ett tecken som både har fel och väntar skickas inte.
  const ko = agentko({ felLista: [{ ord: 'a', lex: '1' }, { ord: 'b', lex: '2' }], vantarLista: [{ ord: 'b', lex: '2', lucka: 'B9' }] });
  assert.deepStrictEqual(ko.map((t) => t.ord), ['a']);
});

test('B30: en öppen regelfråga i symboler.json gör tecknet väntande', async () => {
  const { korKedja, agentko, oppnaFragor, VANTARUBRIK } = await lasTecken();
  assert.strictEqual(oppnaFragor({ rader: [{ kod: 'x', fraga: 'vilken?', 'regel-ok': '2026-12-20', forekomst: ['1'] }] }).size, 0);
  assert.strictEqual(oppnaFragor({ rader: [{ kod: 'x', fraga: 'vilken?', 'regel-ok': '', forekomst: ['1'] }] }).get('1').kod, 'x');
  const kat = fs.mkdtempSync(path.join(os.tmpdir(), 'teckenko-'));
  try {
    const sym = JSON.parse(fs.readFileSync(path.join(rot, 'data/lexikon/symboler.json'), 'utf8'));
    for (const r of sym.rader) { delete r.fraga; r['regel-ok'] = '2026-12-20'; }
    const symFil = path.join(kat, 'symboler.json');
    fs.writeFileSync(symFil, JSON.stringify(sym));
    const fore = korKedja({ kalla: fixtur, symbolerSokvag: symFil, utKatalog: kat, datum: '2026-12-20' });
    const lexIn = fs.readFileSync(fixtur, 'utf8').split('\n').map((l) => (l.match(/^"(\d+)"/) ?? [])[1]).filter(Boolean);
    sym.rader.push({ kod: 'U+TEST', grupp: 'test', namn: 'test', token: {}, 'regel-ok': '', fraga: 'öppen testfråga', forekomst: lexIn });
    fs.writeFileSync(symFil, JSON.stringify(sym));
    const r = korKedja({ kalla: fixtur, symbolerSokvag: symFil, utKatalog: kat, datum: '2026-12-20' });
    assert.strictEqual(r.grona, 0, 'inget tecken med öppen regelfråga får vara grönt');
    assert.strictEqual(r.fel, 0);
    assert.deepStrictEqual(agentko(r), []);
    assert.strictEqual(r.vantar, fore.grona + fore.vantar + fore.fel);
    if (fore.grona + fore.fel > 0) assert.match(r.md.split('## ' + VANTARUBRIK)[1], /regelfråga, U\+TEST: öppen testfråga/);
  } finally { fs.rmSync(kat, { recursive: true, force: true }); }
});

// Testaren (sprint 39): den incheckade kön skiljer väntande tecken från Inte gröna, och inget
// väntande tecken står också i tabellen Inte gröna (den lista som agenten får).
test('testaren: incheckade teckenko.md har inga väntande tecken bland Inte gröna', async () => {
  const { VANTARUBRIK } = await lasTecken();
  const md = fs.readFileSync(path.join(rot, 'planering/teckenko.md'), 'utf8');
  assert.ok(md.includes('## ' + VANTARUBRIK), 'rubriken Väntar saknas');
  const [fore, vantarDel] = md.split('## ' + VANTARUBRIK);
  const inteGrona = fore.split('## Inte gröna')[1] ?? '';
  const vantande = [...vantarDel.matchAll(/^- (.+?) \((\d+)\):/gm)].map((m) => m[2]);
  for (const lex of vantande) assert.ok(!inteGrona.includes('| ' + lex + ' |'), lex + ' står både som väntande och i Inte gröna');
  assert.match(md, /Körtid: \d+ ms \(gräns 60 s\)\./);
});
