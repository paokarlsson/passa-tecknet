// Pilot E3 (sprint 40): pilotrapporten i teckenko.md stämmer med kön i samma fil,
// och produktionsloggens sista rad har ett tokens-värde.
// Sedan sprint 41 förs avsnittet '## Pilotrapport' över oförändrat när `npm run tecken`
// skriver om teckenko.md; finns det inte kontrolleras bara loggen.
// Pilot E3 (sprint 41): fixvarvet (--fixvarv), parkeringen per lucka-kod och fixvarv-kolumnen.
const os = require('node:os');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const rot = path.join(__dirname, '..');
const RUBRIK = '## Pilotrapport (sprint 40)';

test('pilotrapporten: antal per lucka-kod summerar till väntelistan i teckenko.md', () => {
  const md = fs.readFileSync(path.join(rot, 'planering/teckenko.md'), 'utf8');
  if (!md.includes(RUBRIK)) return; // omskriven av npm run tecken
  const [ko, rapport] = md.split(RUBRIK);
  const vantande = [...ko.matchAll(/^- (.+?) \((\d+)\): (lucka (B\d+)|regelfråga)/gm)];
  const perKod = {};
  for (const m of vantande) {
    const kod = m[4] ?? 'regelfråga';
    perKod[kod] = (perKod[kod] ?? 0) + 1;
  }
  const tabell = rapport.split('### Antal tecken per lucka-kod')[1];
  assert.ok(tabell, 'tabellen per lucka-kod saknas');
  const radKod = {};
  let summa = null;
  for (const l of tabell.split('\n')) {
    const c = l.split('|').map((s) => s.trim());
    if (c.length < 5 || c[1] === 'Lucka-kod' || c[1].startsWith('---')) continue;
    if (c[1] === 'Summa') { summa = Number(c[3]); continue; }
    radKod[c[1]] = (radKod[c[1]] ?? 0) + Number(c[3]);
    // Varje uppräknat tecken står i väntelistan med samma kod.
    for (const ord of c[4].split(',').map((s) => s.replace(/\s*\(.*\)$/, '').trim())) {
      const traff = vantande.find((m) => m[1] === ord);
      assert.ok(traff, ord + ' saknas i väntelistan');
      assert.strictEqual(traff[4] ?? 'regelfråga', c[1], ord);
    }
  }
  assert.deepStrictEqual(radKod, perKod);
  assert.strictEqual(summa, vantande.length);
  const totalt = Number(/Tecken totalt[^|]*\| (\d+)/.exec(rapport)?.[1]);
  const inteGronaDel = ko.split('## Inte gröna')[1].split('## Väntar')[0];
  const skickade = (inteGronaDel.match(/^\| (?!Glosa|---)/gm) ?? []).length;
  const gronaUtanAI = Number(/Gröna tecken: (\d+)\./.exec(ko)[1]);
  assert.strictEqual(totalt, gronaUtanAI + skickade + vantande.length);
  assert.strictEqual(Number(/Skickade till receptagenten \| (\d+)/.exec(rapport)[1]), skickade);
});

test('pilot: produktionsloggens sista rad har tokens (0 om inget skickades)', () => {
  const rader = fs.readFileSync(path.join(rot, 'planering/produktionslogg.csv'), 'utf8').trim().split('\n');
  const huvud = rader[0].split(';');
  const sista = rader[rader.length - 1].split(';');
  const tokens = sista[huvud.indexOf('tokens')];
  assert.match(tokens, /^\d+$/);
  if (Number(sista[huvud.indexOf('fel')]) === 0) assert.strictEqual(tokens, '0');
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

test('pilot: produktionsloggen har fixvarv högst 1 per rad', () => {
  const rader = fs.readFileSync(path.join(rot, 'planering/produktionslogg.csv'), 'utf8').trim().split('\n');
  const i = rader[0].split(';').indexOf('fixvarv');
  assert.ok(i >= 0, 'kolumnen fixvarv saknas');
  for (const r of rader.slice(1)) {
    const v = r.split(';')[i];
    assert.ok(v === '' || ['0', '1'].includes(v), r);
  }
  assert.strictEqual(rader[rader.length - 1].split(';')[i], '1', 'sista körningen var ett fixvarv');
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

test('E3: pilotens slutrad: 24 tecken, 0 gröna, 24 väntar, fixvarv 1, andel 0', () => {
  const rader = fs.readFileSync(path.join(rot, 'planering/produktionslogg.csv'), 'utf8').trim().split('\n');
  const huvud = rader[0].split(';');
  for (const r of rader.slice(1)) assert.strictEqual(r.split(';').length, huvud.length, r);
  const sista = Object.fromEntries(rader[rader.length - 1].split(';').map((v, i) => [huvud[i], v]));
  assert.strictEqual(sista.tecken, '24');
  assert.strictEqual(sista.grona, '0');
  assert.strictEqual(sista.vantar, '24');
  assert.strictEqual(sista.fixvarv, '1');
  assert.strictEqual(sista.tokens_per_tecken, '-');
  assert.strictEqual(Number(sista.andel_grona_utan_ai), 0);
});
