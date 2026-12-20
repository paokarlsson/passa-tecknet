// B23: lexikonläsaren och utdraget (verktyg/lexikon.mjs).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const ROT = path.join(__dirname, '..');
const VERKTYG = path.join(ROT, 'verktyg', 'lexikon.mjs');
const FIXTUR = path.join(__dirname, 'fixtur', 'lexikon-utdrag.csv');
const DUMP = process.env.LEXIKON_CSV ||
  '/tmp/claude-0/s/110202904289/scratchpad/lexikon/lexicon-data.csv';

const lexikon = () => import(VERKTYG);

test('fixturen är under 5 kB och har SU-erkännande och licens', () => {
  const text = fs.readFileSync(FIXTUR, 'utf8');
  assert.ok(fs.statSync(FIXTUR).size < 5000);
  const forsta = text.split('\n')[0];
  assert.match(forsta, /^#/);
  assert.match(forsta, /Stockholms universitet/);
  assert.match(forsta, /CC BY-NC-SA 4\.0/);
});

test('lasCsv hoppar över kommentarer och tomma rader och hanterar citattecken', async () => {
  const { lasCsv } = await lexikon();
  const rader = lasCsv('# kommentar\n\n"1","a, b","sa ""hej"""\r\n"2","#inte kommentar",""\n');
  assert.deepEqual(rader, [['1', 'a, b', 'sa "hej"'], ['2', '#inte kommentar', '']]);
});

test('utdrag ger hej 00032, tack 03442, kaffe 02042 och listar finnsinte som saknat', async () => {
  const { lasFil, utdrag } = await lexikon();
  const rader = lasFil(FIXTUR);
  const { traffar, saknas } = utdrag(rader, ['hej', 'Tack', 'KAFFE', 'finnsinte']);
  const id = Object.fromEntries(traffar.map((t) => [t.ord, t.id]));
  assert.deepEqual(id, { hej: '00032', tack: '03442', kaffe: '02042' });
  assert.deepEqual(saknas, ['finnsinte']);
  const kaffe = traffar.find((t) => t.ord === 'kaffe');
  assert.equal(kaffe.amne, 'Mat och dryck - drycker');
  assert.match(kaffe.formbeskrivning, /^Knutna handen/);
  assert.ok(kaffe.transkription.length > 0);
  assert.deepEqual(kaffe.varianter, ['09670']);
  assert.equal(traffar.find((t) => t.ord === 'hej').amne, 'Hälsningsfras; Interjektion');
});

test('utdrag matchar också böjningsformer', async () => {
  const { lasFil, utdrag } = await lexikon();
  const { traffar } = utdrag(lasFil(FIXTUR), ['kaffet']);
  assert.equal(traffar[0].id, '02042');
});

test('CLI skriver en rad per ord och listar saknade ord', () => {
  const ut = execFileSync(process.execPath,
    [VERKTYG, 'utdrag', 'hej,tack,kaffe,finnsinte', '--csv', FIXTUR], { encoding: 'utf8' });
  const rader = ut.trim().split('\n');
  assert.equal(rader.length, 4);
  assert.match(rader[0], /^00032\thej\tFlata handen/);
  assert.match(rader[1], /^03442\ttack\tT-handen/);
  assert.match(rader[2], /^02042\tkaffe\tKnutna handen/);
  assert.equal(rader[3], 'Saknas: finnsinte');
});

test('CLI utan --csv och utan LEXIKON_CSV ger svenskt fel', () => {
  const env = { ...process.env };
  delete env.LEXIKON_CSV;
  assert.throws(
    () => execFileSync(process.execPath, [VERKTYG, 'utdrag', 'hej'], { env, stdio: 'pipe' }),
    (e) => /LEXIKON_CSV/.test(String(e.stderr)) && e.status === 1,
  );
});

test('.gitignore utesluter lexicon-data.csv', () => {
  assert.match(fs.readFileSync(path.join(ROT, '.gitignore'), 'utf8'), /^lexicon-data\.csv$/m);
});

test('hela den lokala dumpen läses på under 5 s', { skip: !fs.existsSync(DUMP) && 'dumpen saknas' }, async () => {
  const { lasFil, utdrag } = await lexikon();
  const start = performance.now();
  const rader = lasFil(DUMP);
  const { traffar } = utdrag(rader, ['hej', 'tack', 'kaffe']);
  const ms = performance.now() - start;
  assert.ok(rader.length > 10000, `för få rader: ${rader.length}`);
  assert.deepEqual(traffar.map((t) => t.id), ['00032', '03442', '02042']);
  assert.ok(ms < 5000, `tog ${Math.round(ms)} ms`);
});

// B23 andel 2: urvalsfilen med källa, licens och hämtdatum.
const URVAL = path.join(ROT, 'data', 'lexikon', 'urval.csv');

test('urvalCsv har källrad med SU, licens, datum och rätt id för hej/tack/kaffe', async () => {
  const { lasFil, utdrag, urvalCsv } = await lexikon();
  const { traffar } = utdrag(lasFil(FIXTUR), ['hej', 'tack', 'kaffe']);
  const text = urvalCsv(traffar, { hamtad: '2026-12-20' });
  const rader = text.trim().split('\n');
  assert.match(rader[0], /^# Källa: Svenskt teckenspråkslexikon, Stockholms universitet/);
  assert.match(rader[1], /^# Licens: CC BY-NC-SA 4\.0/);
  assert.equal(rader[2], '# Hämtad: 2026-12-20');
  assert.match(rader[3], /^# Variantval: teamets val 2026-12-20 enligt docs\/varianter\.md, ogranskat, kan ändras av produktägaren$/);
  assert.equal(rader[4], 'id;ord;regel;varianter;formbeskrivning');
  assert.deepEqual(rader.slice(5).map((r) => r.split(';').slice(0, 4).join(';')),
    ['00032;hej;tydlig-3d;12747', '03442;tack;tydlig-3d;15805', '02042;kaffe;tydlig-3d;09670']);
  assert.match(rader[7], /;Knutna handen, framåtriktad/);
});

test('urvalCsv citerar fält med semikolon eller citattecken och avvisar fel datum', async () => {
  const { urvalCsv, lasCsv } = await lexikon();
  const text = urvalCsv([{ id: '1', ord: 'a', formbeskrivning: 'x; "y"' }], { hamtad: '2026-01-02' });
  assert.match(text, /^1;a;-;;"x; ""y"""$/m);
  assert.throws(() => urvalCsv([], { hamtad: '20/12' }), /Ogiltigt datum/);
  // Testaren s29: datum som inte finns i kalendern avvisas också.
  assert.throws(() => urvalCsv([], { hamtad: '2026-13-45' }), /Ogiltigt datum/);
  assert.throws(() => urvalCsv([], { hamtad: '2026-02-30' }), /Ogiltigt datum/);
  assert.ok(lasCsv(text).length > 0);
});

test('CLI urval skriver fil och listar saknade ord', () => {
  const ut = path.join(require('node:os').tmpdir(), `urval-${process.pid}.csv`);
  try {
    const k = require('node:child_process').spawnSync(process.execPath,
      [VERKTYG, 'urval', 'hej,tack,kaffe,finnsinte', '--csv', FIXTUR, '--ut', ut, '--datum', '2026-12-20'],
      { encoding: 'utf8' });
    assert.equal(k.status, 0, k.stderr);
    assert.doesNotMatch(k.stdout, /Saknas/);
    assert.match(k.stderr, /Saknas: finnsinte/);
    const text = fs.readFileSync(ut, 'utf8');
    assert.match(text, /^# Saknas: finnsinte$/m);
    assert.match(text, /# Hämtad: 2026-12-20/);
    assert.match(text, /^00032;hej;/m);
    assert.match(text, /^03442;tack;/m);
    assert.match(text, /^02042;kaffe;/m);
  } finally {
    fs.rmSync(ut, { force: true });
  }
});

test('användningsraden nämner både utdrag och urval', () => {
  assert.throws(
    () => execFileSync(process.execPath, [VERKTYG], { stdio: 'pipe' }),
    (e) => /utdrag/.test(String(e.stderr)) && /urval/.test(String(e.stderr)) && e.status === 1,
  );
});

test('alla filer i data/lexikon/ är tillsammans under 200 kB', () => {
  const mapp = path.join(ROT, 'data', 'lexikon');
  let summa = 0;
  const ga = (d) => {
    for (const f of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, f.name);
      if (f.isDirectory()) ga(p); else summa += fs.statSync(p).size;
    }
  };
  ga(mapp);
  assert.ok(summa > 0);
  assert.ok(summa < 200 * 1024, `data/lexikon/ är ${summa} byte`);
});

const urvalsrader = (text) => text.split('\n').filter((r) => r && !r.startsWith('#'));
const variantregler = () =>
  new Set(require(path.join(ROT, 'data', 'omfang.json')).variantregler.map((r) => r.id));

test('data/lexikon/urval.csv har källrad, variantrad och varje lex-id ur data/tecken.json', () => {
  const text = fs.readFileSync(URVAL, 'utf8');
  assert.match(text, /^# Källa: Svenskt teckenspråkslexikon, Stockholms universitet/);
  assert.match(text, /^# Licens: CC BY-NC-SA 4\.0/m);
  assert.match(text, /^# Hämtad: \d{4}-\d{2}-\d{2}$/m);
  assert.match(text, /^# Variantval: teamets val .*kan ändras av produktägaren$/m);
  const [rubrik, ...rader] = urvalsrader(text);
  assert.equal(rubrik, 'id;ord;regel;varianter;formbeskrivning');
  const tecken = require(path.join(ROT, 'data', 'tecken.json'));
  for (const r of Object.values(tecken)) {
    assert.ok(rader.some((rad) => rad.startsWith(`${r.lex};${r.ord};`)), `saknar ${r.lex} ${r.ord}`);
  }
});

test('data/lexikon/urval.csv har en rad per ord i pilotlistan med högst ett id och giltig regel', async () => {
  const { PILOTLISTA, RECEPTORD, PILOTORD } = await lexikon();
  assert.deepEqual([...RECEPTORD], ['hej', 'tack', 'bil', 'äta', 'dricka', 'kaffe']);
  assert.ok(PILOTORD.length >= 18 && PILOTORD.length <= 22, `PILOTORD har ${PILOTORD.length} ord`);
  assert.equal(new Set(PILOTLISTA).size, PILOTLISTA.length);
  for (const o of [...RECEPTORD, 'igen', 'förlåt', ...PILOTORD]) assert.ok(PILOTLISTA.includes(o), o);
  const text = fs.readFileSync(URVAL, 'utf8');
  const regler = variantregler();
  // Formbeskrivningarna innehåller inga semikolon, så en enkel split räcker här.
  const rader = urvalsrader(text).slice(1).map((r) => r.split(';'));
  const saknasRad = text.split('\n').find((r) => r.startsWith('# Saknas:'));
  const saknas = saknasRad ? saknasRad.slice('# Saknas:'.length).split(',').map((s) => s.trim()) : [];
  const ord = rader.map((r) => r[1]);
  assert.equal(new Set(ord).size, ord.length, 'något ord förekommer flera gånger');
  // E4 (sprint 60): batch 2 lägger till rader utöver pilotlistan, men bara för tecken som ligger i spelet.
  const tecken = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'tecken.json'), 'utf8'));
  const pilotOrd = ord.filter((o) => PILOTLISTA.includes(o));
  for (const o of ord.filter((x) => !PILOTLISTA.includes(x))) assert.ok(Object.hasOwn(tecken, o), `${o} står i urval.csv men ligger inte i spelet`);
  assert.deepEqual([...pilotOrd, ...saknas].sort(), [...PILOTLISTA].sort());
  for (const r of rader) {
    assert.equal(r.length, 5, r.join(';'));
    assert.match(r[0], /^\d{5}$/, `${r[1]} ska ha precis ett id`);
    assert.ok(r[2] === '-' || regler.has(r[2]), `${r[1]}: okänd regel ${r[2]}`);
    assert.equal(r[2] === '-', r[3] === '', `${r[1]}: regel och varianter stämmer inte`);
  }
  const id = Object.fromEntries(rader.map((r) => [r[1], r[0]]));
  assert.equal(id.hej, '00032');
  assert.equal(id.tack, '03442');
  assert.equal(id.kaffe, '02042');
});

test('urvalCsv: 5 kolumner, ord högst en gång, regel ur variantreglerna och påhittat ord under Saknas', async () => {
  const { lasFil, utdrag, urvalCsv } = await lexikon();
  const { traffar, saknas } = utdrag(lasFil(FIXTUR), ['hej', 'tack', 'kaffe', 'igen', 'förlåt', 'påhittatord']);
  const text = urvalCsv([...traffar, traffar[0]], { hamtad: '2026-12-20', saknas });
  assert.match(text, /^# Saknas: påhittatord$/m);
  const regler = variantregler();
  const rader = urvalsrader(text).slice(1).map((r) => r.split(';'));
  assert.deepEqual(rader.map((r) => r[1]), ['hej', 'tack', 'kaffe', 'igen', 'förlåt']);
  for (const r of rader) {
    assert.equal(r.length, 5);
    assert.ok(r[2] === '-' || regler.has(r[2]));
  }
  const id = Object.fromEntries(rader.map((r) => [r[1], r[0]]));
  assert.deepEqual(id, { hej: '00032', tack: '03442', kaffe: '02042', igen: '03176', förlåt: '10053' });
  assert.equal(rader.find((r) => r[1] === 'igen')[2], '-');
  assert.equal(rader.find((r) => r[1] === 'hej')[2], 'tydlig-3d');
});

test('CLI urval pilot listar saknade ord på stderr och i filen', () => {
  const ut = path.join(require('node:os').tmpdir(), `urval-pilot-${process.pid}.csv`);
  try {
    const k = require('node:child_process').spawnSync(process.execPath,
      [VERKTYG, 'urval', 'pilot', '--csv', FIXTUR, '--ut', ut, '--datum', '2026-12-20'], { encoding: 'utf8' });
    assert.equal(k.status, 0, k.stderr);
    assert.match(k.stderr, /Saknas: bil, äta, dricka, ja, /);
    const text = fs.readFileSync(ut, 'utf8');
    assert.match(text, /^# Saknas: bil, äta, dricka, ja, /m);
    assert.match(text, /^03176;igen;/m);
    assert.match(text, /^10053;förlåt;/m);
  } finally {
    fs.rmSync(ut, { force: true });
  }
});

test('hela dumpen (LEXIKON_CSV) läses och pilotlistan slås upp på under 5 s',
  { skip: !process.env.LEXIKON_CSV && 'LEXIKON_CSV saknas' }, async () => {
    const { lasFil, utdrag, PILOTLISTA } = await lexikon();
    const start = performance.now();
    const rader = lasFil(process.env.LEXIKON_CSV);
    const { traffar } = utdrag(rader, [...PILOTLISTA]);
    const ms = performance.now() - start;
    assert.ok(rader.length > 10000, `för få rader: ${rader.length}`);
    assert.ok(traffar.length > 0);
    assert.ok(ms < 5000, `tog ${Math.round(ms)} ms`);
  });
