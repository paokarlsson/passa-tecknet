// K4: tecken vid pannan och huvudet utan att handen går genom hatt, keps, sjal eller långt hår.
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const fs = require('fs');

const MOTOR = path.join(__dirname, '..', 'motor');
require(path.join(MOTOR, 'engine.js'));
require(path.join(MOTOR, 'signs.js'));
require(path.join(MOTOR, 'utseende.js'));
require(path.join(MOTOR, 'kontroll.js'));
const { TeckenUtseende: U, TeckenKontroll: K } = globalThis;

const data = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'tecken.json'), 'utf8'));
const FIGURER = {
  hatt: { huvudbonad: 'hatt', har: 'kort' },
  keps: { huvudbonad: 'keps', har: 'kort' },
  sjal: { huvudbonad: 'sjal', har: 'långt' },
  'långt hår under hatt': { huvudbonad: 'hatt', har: 'långt' },
  'page under keps': { huvudbonad: 'keps', har: 'page' },
};
const huvudTecken = Object.entries(data).filter(([, r]) => K.kollision(r).kontakt.includes('huvudet'));

test('figurerna använder giltiga val ur utseende.js och ger kapslar', () => {
  for (const [namn, u] of Object.entries(FIGURER)) {
    assert.ok(U.VAL.huvudbonad.includes(u.huvudbonad) && U.VAL.har.includes(u.har), namn);
    assert.ok(U.tillbehorKapslar(u).length > 0, namn);
  }
});

test('alla tecken med kontakt vid huvudet: 0 mm in i hatten och håret, för alla figurer', () => {
  assert.ok(huvudTecken.length >= 1, 'minst ett tecken vid huvudet');
  const marg = K.GRANS.kontaktMm;
  const fel = [];
  for (const [id, r] of huvudTecken) {
    for (const [namn, u] of Object.entries(FIGURER)) {
      const res = K.kollision(r, { utseende: u });
      for (const f of res.fel) if (/hatten|håret/.test(f.typ)) fel.push(`${id}/${namn}: ${f.text}`);
      assert.ok(K.kontrolleraTecken(r, { utseende: u }).fel.every((f) => !/hatten|håret/.test(f.typ) || f.varde <= marg), `${id}/${namn}`);
    }
  }
  assert.deepStrictEqual(fel, []);
});

test('huvudUndan: ren funktion, undan vid huvudet och orörd annars', () => {
  assert.deepStrictEqual(K.huvudUndan(new Set(['huvudet'])), { bratte: 0, skarm: 'upp', harBak: 0.02 });
  assert.deepStrictEqual(K.huvudUndan(['bålen']), { bratte: 1, skarm: 'fram', harBak: 0 });
  assert.deepStrictEqual(K.huvudUndan(), { bratte: 1, skarm: 'fram', harBak: 0 });
  for (const [, r] of huvudTecken) assert.strictEqual(K.huvudUndan(r).bratte, 0);
  const s = new Set(['huvudet']); K.huvudUndan(s); assert.deepStrictEqual([...s], ['huvudet'], 'ändrar inte indata');
});

test('render3d och kontroll använder samma undanflyttning', () => {
  const src = fs.readFileSync(path.join(MOTOR, 'render3d.js'), 'utf8');
  assert.match(src, /undanVidHuvud\(hv, val\.huvudUndan\)/);
  for (const nyckel of ['bratte', 'skarm', 'harBak']) assert.ok(src.includes(`d.${nyckel}`), nyckel);
  assert.match(fs.readFileSync(path.join(MOTOR, 'kontroll.js'), 'utf8'), /undan = huvudUndan\(delar\)/);
});

// K4: alla tre sidorna som ritar tecknaren (testsidan, QA-sidan och spelet) flyttar undan huvudbonaden på samma sätt.
const SIDOR = [
  { fil: path.join(MOTOR, 'index.html'), prefix: '' },
  { fil: path.join(MOTOR, 'qa.html'), prefix: '' },
  { fil: path.join(__dirname, '..', 'app', 'index.html'), prefix: '../motor/' },
];
for (const { fil, prefix } of SIDOR) {
  const namn = path.relative(path.join(__dirname, '..'), fil);
  test(`${namn} laddar kontroll.js och skickar huvudUndan till scenen`, () => {
    const html = fs.readFileSync(fil, 'utf8');
    const kontroll = html.indexOf(`<script src="${prefix}kontroll.js">`), signs = html.indexOf(`<script src="${prefix}signs.js">`);
    assert.ok(signs >= 0 && kontroll > signs, 'kontroll.js laddas efter signs.js');
    assert.match(html, /huvudUndan: TeckenKontroll\.huvudUndan\(/);
    assert.match(html, /scen\.visa\([^)]*undan/);
    // Varje anrop till scen.visa (inte visaVila/visaPoser) får undanflyttningen.
    const anrop = [...html.matchAll(/scen\.visa\(([^\n]*)/g)].map((m) => m[1]);
    assert.ok(anrop.length >= 1);
    for (const a of anrop) assert.match(a, /undan/, `scen.visa utan undan: ${a.slice(0, 60)}`);
  });
}
