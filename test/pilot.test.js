// Pilot E3: fixvarvet (--fixvarv), parkeringen per lucka-kod och fixvarv-kolumnen.
const os = require('node:os');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const rot = path.join(__dirname, '..');

test('E16: receptTokens och laggTillGrona (skriver aldrig över befintliga recept)', async () => {
  const { receptTokens, laggTillGrona } = await import(path.join(rot, 'verktyg/pilot-till-tecken.mjs'));
  assert.strictEqual(receptTokens({ ord: 'ab' }), Math.ceil('{"ord":"ab"}'.length / 4));
  const fore = { hej: { ord: 'hej', lex: '00032' } };
  const { tecken, tillagda } = laggTillGrona(fore, [{ ord: 'hej', recept: { ord: 'hej', lex: '1' } }, { ord: 'ja', recept: { ord: 'ja', lex: '00002' } }]);
  assert.deepStrictEqual(tillagda, ['ja']);
  assert.strictEqual(tecken.hej.lex, '00032');
  assert.strictEqual(fore.ja, undefined, 'indata ändras inte');
});

const lasTecken = () => import(path.join(rot, 'verktyg/tecken.mjs'));

test('fixvarv: parkera på fixturen ger antal per lucka-kod som summerar till väntelistan', async () => {
  const { korKedja, parkera } = await lasTecken();
  const kat = fs.mkdtempSync(path.join(os.tmpdir(), 'pilot-'));
  try {
    const r = korKedja({ kalla: path.join(rot, 'test/fixtur/lexikon-utdrag.csv'), utKatalog: kat, datum: '2026-12-20' });
    const p = parkera(r.vantarLista);
    assert.ok(p.length > 0, 'fixturen ska ha väntande tecken');
    assert.strictEqual(p.reduce((s, x) => s + x.antal, 0), r.vantar);
    for (const rad of p) {
      assert.strictEqual(rad.tecken.length, rad.antal);
      const vantar = r.vantarLista.filter((v) => (v.lucka || 'regelfråga') === rad.kod).map((v) => v.ord);
      assert.deepStrictEqual(rad.tecken, vantar, rad.kod);
    }
    // Tabellen i teckenko.md har samma antal per kod och en summarad.
    const avsnitt = r.md.split('## Parkerade (lucka-kod)')[1];
    assert.ok(avsnitt, 'avsnittet Parkerade (lucka-kod) saknas');
    for (const rad of p) assert.ok(avsnitt.includes(`| ${rad.kod} | `) && avsnitt.includes(` | ${rad.antal} | ${rad.tecken.join(', ')} |`), rad.kod);
    assert.match(avsnitt, new RegExp(`\\| Summa \\|  \\| ${r.vantar} \\|`));
  } finally {
    fs.rmSync(kat, { recursive: true, force: true });
  }
});

test('parkera: grupperar per kod, regelfrågor under regelfråga, sorterat på antal', async () => {
  const { parkera } = await lasTecken();
  const p = parkera([
    { ord: 'a', lex: '1', lucka: 'B28', orsak: 'okänd symbol U+10C97C' },
    { ord: 'b', lex: '2', lucka: 'B28', orsak: 'rörelsen slå' },
    { ord: 'c', lex: '3', lucka: 'B9', orsak: 'bredvid' },
    { ord: 'd', lex: '4', lucka: '', orsak: 'U+10C922: Öppen fråga' },
    { ord: 'e', lex: '5', lucka: 'B28', orsak: 'okänd symbol U+10C954' },
  ]);
  assert.deepStrictEqual(p, [
    { kod: 'B28', orsak: 'okänd symbol; rörelsen slå', antal: 3, tecken: ['a', 'b', 'e'] },
    { kod: 'B9', orsak: 'bredvid', antal: 1, tecken: ['c'] },
    { kod: 'regelfråga', orsak: 'öppen regelfråga', antal: 1, tecken: ['d'] },
  ]);
  assert.deepStrictEqual(parkera([]), []);
});

test('fixvarv: tom agentkö ger texten Inga tecken till agenten, och loggraden har fixvarv 1', async () => {
  const { korKedja, agentko, agentrapport, LOGGRUBRIK } = await lasTecken();
  assert.strictEqual(agentrapport([]), 'Inga tecken till agenten (fixvarv 1 tomt)');
  const kat = fs.mkdtempSync(path.join(os.tmpdir(), 'pilot-'));
  try {
    // En källa där alla tecken väntar (bara kaffe, som har en lucka i fixturen) ger tom kö.
    const fixtur = fs.readFileSync(path.join(rot, 'test/fixtur/lexikon-utdrag.csv'), 'utf8').split('\n');
    const kalla = path.join(kat, 'kalla.csv');
    fs.writeFileSync(kalla, fixtur.filter((l) => l.startsWith('#') || l.includes('"02042"')).join('\n') + '\n');
    const r = korKedja({ kalla, utKatalog: kat, datum: '2026-12-20', fixvarv: true });
    assert.strictEqual(agentko(r).length, 0);
    assert.strictEqual(r.rapport, 'Inga tecken till agenten (fixvarv 1 tomt)');
    assert.match(r.md, /## Fixvarv\n\nInga tecken till agenten \(fixvarv 1 tomt\)/);
    const logg = fs.readFileSync(path.join(kat, 'produktionslogg.csv'), 'utf8').trim().split('\n');
    const huvud = logg[0].split(';');
    assert.strictEqual(logg[0], LOGGRUBRIK);
    assert.deepStrictEqual(huvud.slice(-3), ['fixvarv', 'tokens_per_tecken', 'andel_grona_utan_ai']);
    assert.strictEqual(logg[logg.length - 1].split(';')[huvud.indexOf('fixvarv')], '1');
    // Utan --fixvarv: fixvarv 0 och inget Fixvarv-avsnitt.
    const r0 = korKedja({ kalla, utKatalog: kat, datum: '2026-12-20' });
    assert.strictEqual(r0.loggrad.split(';')[huvud.indexOf('fixvarv')], '0');
    assert.ok(r0.loggrad.endsWith(';-;0.00'), 'inga gröna ger tokens_per_tecken - och andel 0.00');
    assert.doesNotMatch(r0.md, /## Fixvarv/);
  } finally {
    fs.rmSync(kat, { recursive: true, force: true });
  }
});

test('fixvarv: agentrapporten listar glosa, id, mätvärde och avvikelserna rad för rad', async () => {
  const { agentrapport } = await lasTecken();
  const t = agentrapport([{ ord: 'tack', lex: '03442', avvikelser: ['handform saknas', 'läge saknas'], matt: '2 avvikelser' }]);
  assert.match(t, /^Till agenten \(fixvarv 1\): 1 tecken\./);
  assert.match(t, /### tack \(03442\)\nMätvärde: 2 avvikelser\n\* handform saknas\n\* läge saknas/);
});

test('fixvarv: ett befintligt pilotrapportavsnitt överlever omskrivningen av teckenko.md', async () => {
  const { korKedja } = await lasTecken();
  const kat = fs.mkdtempSync(path.join(os.tmpdir(), 'pilot-'));
  try {
    const rapport = '## Pilotrapport (test)\n\nHandskriven text.\n\n### Underrubrik\n\n| a | b |\n| --- | --- |';
    fs.writeFileSync(path.join(kat, 'teckenko.md'), `# Gammal\n\n## Inte gröna\n\nx\n\n${rapport}\n\n## Annat\n\nförsvinner\n`);
    const kalla = path.join(rot, 'test/fixtur/lexikon-utdrag.csv');
    korKedja({ kalla, utKatalog: kat, datum: '2026-12-20', fixvarv: true });
    const md = korKedja({ kalla, utKatalog: kat, datum: '2026-12-20', fixvarv: true }).md;
    assert.strictEqual(fs.readFileSync(path.join(kat, 'teckenko.md'), 'utf8'), md);
    assert.ok(md.includes(rapport + '\n'), 'pilotrapporten ska stå kvar oförändrad');
    assert.strictEqual(md.split('## Pilotrapport').length, 2, 'avsnittet ska inte dubbleras');
    assert.doesNotMatch(md, /försvinner|# Gammal/);
    assert.ok(md.indexOf('## Parkerade (lucka-kod)') < md.indexOf('## Pilotrapport'));
  } finally {
    fs.rmSync(kat, { recursive: true, force: true });
  }
});

test('E3: tokens_per_tecken och andel_grona_utan_ai räknas rätt', async () => {
  const { tokensPerTecken, andelGronaUtanAi } = await lasTecken();
  assert.strictEqual(tokensPerTecken(0, 0), '-');
  assert.strictEqual(tokensPerTecken(1200, 0), '-');
  assert.strictEqual(tokensPerTecken(1200, 3), '400');
  assert.strictEqual(andelGronaUtanAi(0, 24), '0.00');
  assert.strictEqual(andelGronaUtanAi(18, 24), '0.75');
  assert.strictEqual(andelGronaUtanAi(0, 0), '-');
});

test('E3: en gammal logg utan de nya kolumnerna får ny rubrik och tomma fält', async () => {
  const { uppdateraLogg, LOGGRUBRIK } = await lasTecken();
  const gammal = 'datum;tecken;grona;vantar;fel;regel-tittar;tokens;fixvarv\n2026-12-20;24;0;24;0;6;0;1\n';
  const ny = uppdateraLogg(gammal, '2026-12-21;24;0;24;0;6;0;1;-;0.00').trim().split('\n');
  assert.strictEqual(ny[0], LOGGRUBRIK);
  assert.strictEqual(ny[1], '2026-12-20;24;0;24;0;6;0;1;;');
  assert.strictEqual(ny[2], '2026-12-21;24;0;24;0;6;0;1;-;0.00');
});

// E16: pilottecknen i spelet. Varje tecken har en post i data/granskning.json och en kategori ur data/omfang.json.
test('E16: tecken i spelet har granskningspost och kategori', () => {
  const tecken = JSON.parse(fs.readFileSync(path.join(rot, 'data/tecken.json'), 'utf8'));
  const gr = JSON.parse(fs.readFileSync(path.join(rot, 'data/granskning.json'), 'utf8')).tecken;
  const omfang = JSON.parse(fs.readFileSync(path.join(rot, 'data/omfang.json'), 'utf8'));
  const iKategori = new Set(omfang.kategorier.flatMap((k) => k.tecken));
  for (const id of Object.keys(tecken)) {
    assert.ok(gr[id], `${id} saknar post i granskning.json`);
    assert.ok(iKategori.has(id), `${id} saknar kategori`);
  }
});
