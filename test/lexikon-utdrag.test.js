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
  assert.equal(rader[3], 'id;ord;formbeskrivning');
  assert.deepEqual(rader.slice(4).map((r) => r.split(';').slice(0, 2).join(';')),
    ['00032;hej', '03442;tack', '02042;kaffe']);
  assert.match(rader[6], /;Knutna handen, framåtriktad/);
});

test('urvalCsv citerar fält med semikolon eller citattecken och avvisar fel datum', async () => {
  const { urvalCsv, lasCsv } = await lexikon();
  const text = urvalCsv([{ id: '1', ord: 'a', formbeskrivning: 'x; "y"' }], { hamtad: '2026-01-02' });
  assert.match(text, /^1;a;"x; ""y"""$/m);
  assert.throws(() => urvalCsv([], { hamtad: '20/12' }), /Ogiltigt datum/);
  // Testaren s29: datum som inte finns i kalendern avvisas också.
  assert.throws(() => urvalCsv([], { hamtad: '2026-13-45' }), /Ogiltigt datum/);
  assert.throws(() => urvalCsv([], { hamtad: '2026-02-30' }), /Ogiltigt datum/);
  assert.ok(lasCsv(text).length > 0);
});

test('CLI urval skriver fil och listar saknade ord', () => {
  const ut = path.join(require('node:os').tmpdir(), `urval-${process.pid}.csv`);
  try {
    const stdout = execFileSync(process.execPath,
      [VERKTYG, 'urval', 'hej,tack,kaffe,finnsinte', '--csv', FIXTUR, '--ut', ut, '--datum', '2026-12-20'],
      { encoding: 'utf8' });
    assert.match(stdout, /Saknas: finnsinte/);
    const text = fs.readFileSync(ut, 'utf8');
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

test('data/lexikon/urval.csv är under 200 kB, har källraden och varje lex-id ur data/tecken.json', () => {
  assert.ok(fs.statSync(URVAL).size < 200 * 1024);
  const text = fs.readFileSync(URVAL, 'utf8');
  assert.match(text, /^# Källa: Svenskt teckenspråkslexikon, Stockholms universitet/);
  assert.match(text, /^# Licens: CC BY-NC-SA 4\.0/m);
  assert.match(text, /^# Hämtad: \d{4}-\d{2}-\d{2}$/m);
  const data = rader => rader.filter((r) => r && !r.startsWith('#')).slice(1);
  const rader = data(text.split('\n'));
  const tecken = require(path.join(ROT, 'data', 'tecken.json'));
  const recept = Object.values(tecken);
  // Bara de använda raderna: en rad per recept, med receptets ord och lex-id.
  assert.equal(rader.length, recept.length);
  for (const r of recept) {
    assert.ok(rader.some((rad) => rad.startsWith(`${r.lex};${r.ord};`)), `saknar ${r.lex} ${r.ord}`);
  }
});
