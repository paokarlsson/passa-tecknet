// Rörelsefacit: varje tecken, provrecept och mening spelas upp och jämförs med
// test/fixtur/facit/ (0,1 mm tolerans). Testet låser vad figuren gör, inte hur motorn är skriven,
// så det ska hålla genom en omskrivning av motor/ och data/. Se verktyg/facit.mjs.
// Är en ändring avsedd: kör npm run facit och granska diffen.
const { test } = require('node:test');
const assert = require('node:assert');

const verktyg = () => import('../verktyg/facit.mjs');

for (const [namn, vad] of [['tecken', 'alla tecken i data/tecken.json'], ['prov', 'provrecepten, kedjorna och bokstaveringen'], ['meningar', 'alla meningar i data/meningar.json']]) {
  test(`rörelsefacit: ${vad} rör sig som i facit`, async () => {
    const F = await verktyg();
    const M = F.laddaMotor();
    const res = F.jamforFallen(M, F.lasFacit(namn), F.FALL[namn](M));
    assert.strictEqual(F.rapport(res), '', '\n' + F.rapport(res));
  });
}

test('rörelsefacit: provrecepten är giltiga recept och övar varje stegtyp, tvåhandssteg, relation, fingerart och läge', async () => {
  const F = await verktyg();
  const M = F.laddaMotor();
  const T = M.Tecken;
  const sett = { typ: new Set(), tvahand: new Set(), relation: new Set(), fingrar: new Set(), lage: new Set(), del: new Set(), form: new Set(), mjuk: new Set() };
  const ga = (steg) => {
    for (const s of steg || []) {
      sett.typ.add(s.typ);
      for (const k of ['tvahand', 'relation', 'fingrar', 'del', 'andraDel', 'mjuk']) if (s[k]) sett[k === 'andraDel' ? 'del' : k].add(s[k]);
      for (const k of ['mot', 'kontakt', 'till']) if (typeof s[k] === 'string') sett.lage.add(s[k]);
      if (typeof s.form === 'string') sett.form.add(s.form);
      if (s.typ === 'form') sett.form.add(s.till);
      ga(s.steg);
    }
  };
  const falt = new Set();
  for (const [id, r] of Object.entries(M.prov)) {
    const { fel, varningar } = M.Validering.valideraReceptFull(id, r);
    assert.deepStrictEqual(fel, [], `provreceptet ${id} är ogiltigt`);
    assert.deepStrictEqual(varningar, [], `provreceptet ${id} ger varningar`);
    for (const k of Object.keys(r)) falt.add(k);
    for (const h of [r, r.V || {}]) {
      sett.form.add(h.form);
      for (const st of [h.start, r.startV]) if (st) { for (const k of ['lage', 'kontakt']) if (st[k]) sett.lage.add(st[k]); if (st.del) sett.del.add(st.del); }
      ga(h.steg);
    }
    ga(r.stegV);
  }
  const saknas = (namn, alla, har) => assert.deepStrictEqual(alla.filter((x) => !har.has(x)), [], `provrecepten övar inte ${namn}`);
  saknas('alla stegtyper', ['håll', 'för', 'kontakt', 'slå', 'vrid', 'form', 'cirkel', 'sicksack', 'spiral', 'båge', 'upprepa'], sett.typ);
  saknas('alla tvåhandssteg', T.TVAHAND, sett.tvahand);
  saknas('alla relationer', ['kors', 'hakning', 'flatas'], sett.relation);
  saknas('alla fingerarter', T.FINGERARTER, sett.fingrar);
  saknas('alla lägen', T.kontaktNycklar.concat(T.ARMLAGEN).filter((l) => l !== 'vila'), sett.lage);
  saknas('alla handdelar', Object.keys(T.handGeom([0, 0, 0], [0, 1, 0], [0, 0, 1], 1, T.HANDFORM.flat).delar), sett.del);
  saknas('alla easingar', ['lin', 'in', 'ut'], sett.mjuk);
  saknas('alla receptfält som motorn läser', ['mun', 'bryn', 'huvud', 'kropp', 'blick', 'ansikte', 'kansla', 'hander', 'vaxelvis', 'bekvam', 'V', 'stegV', 'startV', 'tempo', 'start', 'steg'], falt);
  const varden = (falt) => new Set(Object.values(M.prov).flatMap((r) => { const v = r[falt]; return v == null ? [] : Array.isArray(v) ? v : typeof v === 'object' ? v.forlopp || [] : [v]; }));
  saknas('alla tempon', T.TEMPO, varden('tempo'));
  saknas('alla känslor', Object.keys(T.KANSLA), varden('kansla'));
  saknas('alla frågeansikten', Object.keys(T.ANSIKTE), varden('ansikte'));
  saknas('alla brynlägen', Object.keys(T.BRYNLAGE).filter((l) => l !== 'neutral' && l !== 'sank'), varden('bryn'));
  saknas('alla huvudlägen', Object.keys(T.HUVUDLAGE).filter((l) => l !== 'neutral'), varden('huvud'));
  saknas('alla kroppslägen', Object.keys(T.KROPPLAGE).filter((l) => l !== 'neutral' && l !== 'luta-vanster'), varden('kropp'));
  saknas('alla blicklägen', Object.keys(T.BLICKLAGE).filter((l) => l !== 'betraktare' && l !== 'vanster' && l !== 'fram-hoger'), varden('blick'));
});

test('rörelsefacit: datat övar bara handformer som facit känner till, och varje handform finns i motorfacit', async () => {
  const F = await verktyg();
  const M = F.laddaMotor();
  const facit = F.lasFacit('motor');
  assert.deepStrictEqual(Object.keys(M.Tecken.HANDFORM).sort(), Object.keys(facit['~handformer']).sort());
});

// Självtest: nätet ska ge utslag när en rörelse ändras, och tiga om flyttalsbrus.
test('rörelsefacit: en handform som böjs 2° mer ger utslag i just de tecken som använder den', async () => {
  const F = await verktyg();
  const M = F.laddaMotor();
  const T = M.Tecken;
  const anvander = (v) => (Array.isArray(v) ? v.some(anvander) : !!v && typeof v === 'object' && Object.entries(v).some(([k, x]) => ((k === 'form' || k === 'till') && x === 'flat') || anvander(x)));
  const orig = T.HANDFORM.flat;
  T.HANDFORM.flat = { f: orig.f.map((f, i) => (i === 2 ? [f[0] + 2, f[1], f[2], f[3]] : f)), t: orig.t };
  let res;
  try { res = F.jamforFallen(M, F.lasFacit('tecken'), F.FALL.tecken(M)); } finally { T.HANDFORM.flat = orig; }
  const traffade = [...new Set(res.avvikelser.map((a) => a.nyckel.split('@')[0]))].sort();
  const vantade = Object.keys(M.recept).filter((id) => anvander(M.recept[id])).sort();
  assert.ok(vantade.length > 20, 'flat används av många tecken');
  assert.deepStrictEqual(traffade, vantade);
  assert.match(F.rapport(res), /handform vid /, 'rapporten säger att handformen ändrats');
  const delar = new Set(res.avvikelser.flatMap((a) => a.fel.map((f) => f.var.split(' ')[0].replace(/\.[xyz]$/, ''))));
  assert.deepStrictEqual([...delar].filter((d) => /topp/.test(d)).map((d) => d.slice(2)).filter((d, i, l) => l.indexOf(d) === i), ['ringtopp'], 'bara ringfingrets topp flyttar sig');
});

test('rörelsefacit: toleransen släpper igenom 0,04 mm men inte 0,3 mm, och en ändrad tid ger utslag', async () => {
  const F = await verktyg();
  const M = F.laddaMotor();
  const fall = F.FALL.prov(M).find((f) => f.nyckel === 'for-rak@standard');
  const spelat = F.spelaFall(M, fall), facit = F.packa(spelat);
  assert.deepStrictEqual(F.jamforFall(facit, spelat), []);
  const flyttad = (d) => Object.assign({}, spelat, { kanaler: Object.assign({}, spelat.kanaler, { H: spelat.kanaler.H.map((r) => r.map((x, i) => (i === 4 ? x + d : x))) }) });
  assert.deepStrictEqual(F.jamforFall(facit, flyttad(0.00004)), []);
  const fel = F.jamforFall(facit, flyttad(0.0003));
  assert.strictEqual(fel.length, fall.n);
  assert.match(fel[0].var, /^H\.handled\.y vid /);
  const senare = Object.assign({}, spelat, { tid: [spelat.tid[0] + 0.01, spelat.tid[1], spelat.tid[2]] });
  assert.match(F.jamforFall(facit, senare)[0].var, /^tid total/);
});

test('rörelsefacit: spegelvänd visning byter hand och vänder huvud, blick och kropp', async () => {
  const F = await verktyg();
  const M = F.laddaMotor();
  const tl = M.Tecken.kompilera(M.prov['blick-hand'], { figur: F.tecknare(M, 'standard').figur });
  const t = tl.total * 0.45;
  const a = F.bildruta(M, tl, t), b = F.bildruta(M, tl, t, { spegel: true });
  const nara = (x, y) => assert.ok(Math.abs(x - y) < 1e-9, `${x} och ${y}`);
  for (let i = 0; i < 21; i++) nara(b.H[i], (i % 3 === 0 ? -1 : 1) * a.V[i]);
  nara(b.H[21], a.V[21]);
  nara(b.huvud[2], -a.huvud[2]);
  nara(b.blick[0], -a.blick[0]);
  assert.ok(Math.abs(a.huvud[2]) > 0.05 && Math.abs(a.blick[0]) > 0.05, 'provet har lutat huvud och blick åt sidan');
});
