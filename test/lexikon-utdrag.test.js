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
