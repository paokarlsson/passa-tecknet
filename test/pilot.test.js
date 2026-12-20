// Pilot E3 (sprint 40): pilotrapporten i teckenko.md stämmer med kön i samma fil,
// och produktionsloggens sista rad har ett tokens-värde.
// `npm run tecken` skriver om teckenko.md och tar då bort rapporten; finns den inte
// kontrolleras bara loggen.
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
