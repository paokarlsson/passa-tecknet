// B4: receptvalidering ger begripliga fel med tecken-id och fältets sökväg.
const { test } = require('node:test');
const assert = require('node:assert');
const Tecken = require('../motor/engine.js');
const { valideraRecept, valideraAlla } = require('../motor/validera.js');
const recept = require('../data/tecken.json');
// B38: antalet tecken läses ur data/tecken.json; de 6 ursprungliga ska alltid finnas.
const URSPRUNGLIGA = ['hej', 'tack', 'bil', 'äta', 'dricka', 'kaffe'];
const ANTAL = Object.keys(recept).length;

test('alla recept i data/tecken.json är giltiga', () => {
  assert.ok(ANTAL >= URSPRUNGLIGA.length, `minst ${URSPRUNGLIGA.length} tecken (${ANTAL})`);
  for (const id of URSPRUNGLIGA) assert.ok(id in recept, `${id} saknas i data/tecken.json`);
  assert.deepStrictEqual(valideraAlla(recept), []);
  for (const id of Object.keys(recept)) assert.deepStrictEqual(valideraRecept(id, recept[id]), [], id);
});

test('motor/validera.js exporterar valideringen', () => {
  assert.strictEqual(typeof require('../motor/validera.js').valideraRecept, 'function');
});

// Varje mutation ska ge exakt ett fel som innehåller id, sökväg och beskrivning.
const fall = [
  ['okänd handform', 'tack', (r) => { r.form = 'flatt'; }, "tack: form: okänd handform 'flatt'"],
  ['okänt håll', 'tack', (r) => { r.steg[1].hall = 'framm'; }, "tack: steg[1].hall: okänt håll 'framm'"],
  ['okänt håll i lista', 'hej', (r) => { r.rikt[3] = 'vänstr'; }, "hej: rikt: okänt håll 'vänstr'"],
  ['okänt håll i vrid', 'tack', (r) => { r.vrid = 'nedåt'; }, "tack: vrid: okänt håll 'nedåt'"],
  ['okänt läge', 'tack', (r) => { r.start.lage = 'magen'; }, "tack: start.lage: okänt läge 'magen'"],
  ['okänt kontaktläge', 'hej', (r) => { r.start.kontakt = 'pannan'; }, "hej: start.kontakt: okänt läge 'pannan'"],
  ['okänd stegtyp', 'tack', (r) => { r.steg[0].typ = 'vänta'; }, "tack: steg[0].typ: okänd stegtyp 'vänta'"],
  ['tid noll', 'tack', (r) => { r.steg[0].tid = 0; }, 'tack: steg[0].tid: måste vara ett positivt tal'],
  ['tid negativ', 'tack', (r) => { r.steg[2].tid = -0.1; }, 'tack: steg[2].tid: måste vara ett positivt tal'],
  ['langd ej tal', 'tack', (r) => { r.steg[1].langd = 'lång'; }, 'tack: steg[1].langd: måste vara ett positivt tal'],
  ['saknat fält form', 'tack', (r) => { delete r.form; }, 'tack: form: saknat fält'],
  ['saknat fält steg', 'tack', (r) => { delete r.steg; }, 'tack: steg: saknat fält'],
  ['saknat håll i för-steg', 'tack', (r) => { delete r.steg[1].hall; }, 'tack: steg[1].hall: saknat fält'],
  ['steg ej lista', 'tack', (r) => { r.steg = {}; }, 'tack: steg: måste vara en lista'],
  ['okänd munform', 'tack', (r) => { r.mun.segment[0].form = 'gap'; }, "tack: mun.segment[0]: okänd munform 'gap'"],
  ['okänd munform som sträng', 'hej', (r) => { r.mun.segment[0] = 'halvöpen'; }, "hej: mun.segment[0]: okänd munform 'halvöpen'"],
  ['flytt fel', 'tack', (r) => { r.start.flytt = [0, 1]; }, 'tack: start.flytt: måste vara [x, y, z]'],
  ['form-steg med okänd form', 'tack', (r) => { r.steg.push({ typ: 'form', till: 'knytnäve' }); }, "tack: steg[3].till: okänd handform 'knytnäve'"],
  ['vrid-steg utan till', 'tack', (r) => { r.steg.push({ typ: 'vrid' }); }, 'tack: steg[3].till: saknat fält'],
  ['kontakt-steg med okänt mot', 'tack', (r) => { r.steg.push({ typ: 'kontakt', mot: 'knä' }); }, "tack: steg[3].mot: okänt läge 'knä'"],
  ['upprepa med trasigt inre steg', 'tack', (r) => { r.steg.push({ typ: 'upprepa', n: 2, steg: [{ typ: 'för', hall: 'framm' }] }); }, "tack: steg[3].steg[0].hall: okänt håll 'framm'"],
];

for (const [namn, id, mutera, vantat] of fall) {
  test(`trasigt recept: ${namn}`, () => {
    const r = structuredClone(recept[id]);
    mutera(r);
    const fel = valideraRecept(id, r);
    assert.strictEqual(fel.length, 1, JSON.stringify(fel));
    assert.ok(fel[0].startsWith(vantat), `${fel[0]} borde börja med ${vantat}`);
    const alla = structuredClone(recept);
    alla[id] = r;
    assert.deepStrictEqual(valideraAlla(alla), fel);
  });
}

test("kontakt mot 'andra' är tillåtet", () => {
  const r = structuredClone(recept.tack);
  r.steg.push({ typ: 'kontakt', mot: 'andra', andraDel: 'rygg' });
  assert.deepStrictEqual(valideraRecept('tack', r), []);
});

test('icke-objekt ger fel', () => {
  assert.deepStrictEqual(valideraRecept('x', null), ['x: (recept): måste vara ett objekt']);
});

// Testarens tillägg: fler kantfall.
const ettFel = (id, mutera) => { const r = structuredClone(recept[id]); mutera(r); return valideraRecept(id, r); };

test('stilla vänsterhand V kontrolleras', () => {
  assert.deepStrictEqual(ettFel('kaffe', (r) => { r.V.form = 'kloo'; }), ["kaffe: V.form: okänd handform 'kloo'"]);
});

test('cirkel utan u ger saknat fält', () => {
  const fel = ettFel('kaffe', (r) => { delete r.steg[0].u; });
  assert.deepStrictEqual(fel, ['kaffe: steg[0].u: saknat fält']);
});

test('upprepa med n = 0 och okänt hander', () => {
  const fel = ettFel('bil', (r) => { r.steg[1].n = 0; r.hander = 'vänster'; });
  assert.strictEqual(fel.length, 2, JSON.stringify(fel));
  assert.ok(fel.some((f) => f.startsWith('bil: steg[1].n: måste vara ett positivt tal')));
  assert.ok(fel.some((f) => f.startsWith("bil: hander: måste vara 'höger' eller 'båda'")));
});

test('flera fel i samma recept rapporteras alla, och valideraAlla samlar över recept', () => {
  const alla = structuredClone(recept);
  alla.tack.form = 'x'; alla.tack.steg[1].hall = 'framm'; delete alla.hej.rikt;
  const fel = valideraAlla(alla);
  assert.deepStrictEqual(fel.sort(), ["hej: rikt: saknat fält", "tack: form: okänd handform 'x'", "tack: steg[1].hall: okänt håll 'framm'"].sort());
});

test('steg som inte är objekt och tid som NaN-sträng', () => {
  assert.deepStrictEqual(ettFel('tack', (r) => { r.steg[0] = 'håll'; }), ['tack: steg[0]: måste vara ett objekt']);
  assert.strictEqual(ettFel('tack', (r) => { r.steg[0].tid = '0.3'; }).length, 1);
});

test('valideraAlla med icke-objekt', () => {
  assert.deepStrictEqual(valideraAlla(null), ['(recept): måste vara ett objekt med recept']);
});

// B4 (andra hälften): V.steg, V.bekvam, delaUpp och felText.
const { delaUpp, felText } = require('../motor/validera.js');

test('V.steg med okänt håll ger fel med sökväg', () => {
  const r = structuredClone(recept.tack);
  r.V = { steg: [{ typ: 'för', hall: 'framm' }] };
  assert.deepStrictEqual(valideraRecept('x', r), ["x: V.steg[0].hall: okänt håll 'framm'"]);
});

test('V.steg som inte är lista och V.bekvam som inte är tal', () => {
  const r = structuredClone(recept.tack);
  r.V = { steg: {} };
  assert.deepStrictEqual(valideraRecept('x', r), ['x: V.steg: måste vara en lista']);
  const r2 = structuredClone(recept.tack);
  r2.V = { bekvam: 'mycket' };
  const fel = valideraRecept('x', r2);
  assert.strictEqual(fel.length, 1, JSON.stringify(fel));
  assert.ok(fel[0].startsWith('x: V.bekvam: måste vara ett tal'), fel[0]);
});

test('delaUpp skiljer trasiga recept från hela', () => {
  const trasig = structuredClone(recept.tack);
  trasig.form = 'flatt';
  const indata = { tack: trasig, hej: recept.hej };
  const { giltiga, fel } = delaUpp(indata);
  assert.deepStrictEqual(Object.keys(giltiga), ['hej']);
  assert.strictEqual(giltiga.hej, recept.hej, 'samma objekt');
  assert.deepStrictEqual(fel, ["tack: form: okänd handform 'flatt'"]);
  assert.deepStrictEqual(delaUpp(recept).fel, []);
  assert.strictEqual(Object.keys(delaUpp(recept).giltiga).length, ANTAL);
  assert.deepStrictEqual(delaUpp(null).giltiga, {});
  assert.strictEqual(delaUpp(null).fel.length, 1);
});

test('B38: testlogiken klarar ett extra tecken (antal + 1)', () => {
  const kopia = structuredClone(recept);
  kopia.extra = structuredClone(recept.tack);
  kopia.extra.ord = 'extra';
  const u = delaUpp(kopia);
  assert.deepStrictEqual(u.fel, []);
  assert.strictEqual(Object.keys(u.giltiga).length, ANTAL + 1);
  assert.ok(Object.keys(u.giltiga).length >= 7);
  assert.ok('extra' in u.giltiga);
  for (const id of URSPRUNGLIGA) assert.ok(id in u.giltiga, id);
  assert.deepStrictEqual(valideraAlla(kopia), []);
  assert.strictEqual(Object.keys(recept).length, ANTAL, 'originaldatat är orört');
});

test('felText är tom utan fel och listar fel med id annars', () => {
  assert.strictEqual(felText([]), '');
  const t = felText(["tack: form: okänd handform 'flatt'", 'hej: rikt: saknat fält']);
  assert.ok(t.startsWith('Trasiga recept (2 fel):\n'), t);
  assert.ok(t.includes("tack: form: okänd handform 'flatt'"));
  assert.ok(t.includes('hej: rikt: saknat fält'));
});

// A8: valfritt variantfält { regel, varfor, granskad } i ett recept.
const variantregler = require('../data/omfang.json').variantregler.map((x) => x.id);

test('giltigt variantfält ger inga fel, med och utan regellista', () => {
  const r = structuredClone(recept.tack);
  r.variant = { regel: 'regionsneutral', varfor: 'Egen motivering för testet.', granskad: false };
  assert.deepStrictEqual(valideraRecept('tack', r), []);
  assert.deepStrictEqual(valideraRecept('tack', r, { regler: variantregler }), []);
  assert.deepStrictEqual(valideraRecept('tack', r, { regler: new Set(variantregler) }), []);
});

const variantFall = [
  ['variant ej objekt', (r) => { r.variant = 'vanligast'; }, 'tack: variant: måste vara ett objekt'],
  ['variant som lista', (r) => { r.variant = []; }, 'tack: variant: måste vara ett objekt'],
  ['tom regel', (r) => { r.variant = { regel: '', varfor: 'x', granskad: false }; }, 'tack: variant.regel: måste vara en icke-tom sträng'],
  ['saknad varfor', (r) => { r.variant = { regel: 'vanligast', granskad: false }; }, 'tack: variant.varfor: måste vara en icke-tom sträng'],
  ['granskad som sträng', (r) => { r.variant = { regel: 'vanligast', varfor: 'x', granskad: 'nej' }; }, 'tack: variant.granskad: måste vara true eller false'],
  ['okänd regel', (r) => { r.variant = { regel: 'snyggast', varfor: 'x', granskad: false }; }, "tack: variant.regel: okänd variantregel 'snyggast'"],
];

for (const [namn, mutera, vantat] of variantFall) {
  test(`ogiltigt variantfält: ${namn}`, () => {
    const r = structuredClone(recept.tack);
    mutera(r);
    const fel = valideraRecept('tack', r, { regler: variantregler });
    assert.strictEqual(fel.length, 1, JSON.stringify(fel));
    assert.ok(fel[0].startsWith(vantat), `${fel[0]} borde börja med ${vantat}`);
    const alla = structuredClone(recept);
    alla.tack = r;
    assert.deepStrictEqual(valideraAlla(alla, { regler: variantregler }), fel);
  });
}

test('okänd regel godtas bara till formen när ingen regellista finns', () => {
  const r = structuredClone(recept.tack);
  r.variant = { regel: 'snyggast', varfor: 'x', granskad: false };
  assert.deepStrictEqual(valideraRecept('tack', r), []);
});

test('variantfält som null eller med tom varfor ger fel, granskad:true godtas', () => {
  const r = structuredClone(recept.tack);
  r.variant = null;
  assert.deepStrictEqual(valideraRecept('tack', r, { regler: variantregler }), ['tack: variant: måste vara ett objekt']);
  r.variant = { regel: 'inte-takk', varfor: '   ', granskad: false };
  assert.strictEqual(valideraRecept('tack', r, { regler: variantregler }).length, 1);
  r.variant = { regel: 'granskarval', varfor: 'Granskarna valde den.', granskad: true };
  assert.deepStrictEqual(valideraRecept('tack', r, { regler: variantregler }), []);
});

test('delaUpp sorterar bort recept med okänd variantregel', () => {
  const alla = structuredClone(recept);
  alla.tack.variant = { regel: 'snyggast', varfor: 'x', granskad: false };
  const { giltiga, fel } = delaUpp(alla, { regler: variantregler });
  assert.ok(!('tack' in giltiga));
  assert.ok('hej' in giltiga);
  assert.strictEqual(fel.length, 1);
});

// B8 (sprint 19): de nya stegen sicksack, spiral och upprepa med krymp.
const b8 = (steg) => ({ form: 'flat', rikt: 'upp', vrid: 'fram', steg });
test('B8: giltiga sicksack, spiral och krympande upprepa ger inga fel', () => {
  assert.deepStrictEqual(valideraRecept('x', b8([
    { typ: 'sicksack', hall: 'höger', 'tvär': 'upp', antal: 4, langd: 0.1, bredd: 0.03, tid: 0.5 },
    { typ: 'spiral', u: 'höger', w: 'upp', varv: 2, radie: 0.04, slutradie: 0.01, fram: 'fram', langd: 0.05 },
    { typ: 'upprepa', n: 3, krymp: 0.4, steg: [{ typ: 'för', hall: 'höger' }] },
  ])), []);
});
const b8fall = [
  ['sicksack utan antal', { typ: 'sicksack', hall: 'höger', 'tvär': 'upp' }, 'x: steg[0].antal: saknat fält'],
  ['sicksack utan tvär', { typ: 'sicksack', hall: 'höger', antal: 3 }, 'x: steg[0].tvär: saknat fält'],
  ['sicksack med antal 0', { typ: 'sicksack', hall: 'höger', 'tvär': 'upp', antal: 0 }, 'x: steg[0].antal: måste vara ett heltal som är minst 1, fick 0'],
  ['sicksack med okänt tvär', { typ: 'sicksack', hall: 'höger', 'tvär': 'snett', antal: 2 }, "x: steg[0].tvär: okänt håll 'snett'"],
  ['sicksack med negativ bredd', { typ: 'sicksack', hall: 'höger', 'tvär': 'upp', antal: 2, bredd: -1 }, 'x: steg[0].bredd: måste vara ett positivt tal, fick -1'],
  ['spiral utan slutradie', { typ: 'spiral', u: 'höger', w: 'upp', radie: 0.02 }, 'x: steg[0].slutradie: saknat fält'],
  ['spiral med radie 0', { typ: 'spiral', u: 'höger', w: 'upp', radie: 0, slutradie: 0.02 }, 'x: steg[0].radie: måste vara ett positivt tal, fick 0'],
  ['krymp 1', { typ: 'upprepa', krymp: 1, steg: [{ typ: 'håll' }] }, 'x: steg[0].krymp: måste vara ett tal från 0 till under 1, fick 1'],
  ['krymp på fel steg', { typ: 'för', hall: 'höger', krymp: 0.5 }, 'x: steg[0].krymp: krymp gäller bara steget upprepa'],
];
for (const [namn, steg, vantat] of b8fall) {
  test(`B8: ${namn} ger begripligt fel`, () => {
    assert.deepStrictEqual(valideraRecept('x', b8([steg])), [vantat]);
  });
}

test('B8 (testare): spiral med okänt fram-håll och sicksack med decimalt antal ger fel', () => {
  assert.deepStrictEqual(valideraRecept('x', b8([{ typ: 'spiral', u: 'höger', w: 'upp', radie: 0.02, slutradie: 0.04, fram: 'snett' }])),
    ["x: steg[0].fram: okänt håll 'snett'"]);
  assert.deepStrictEqual(valideraRecept('x', b8([{ typ: 'sicksack', hall: 'höger', 'tvär': 'upp', antal: 2.5 }])),
    ['x: steg[0].antal: måste vara ett heltal som är minst 1, fick 2.5']);
});

// B8 (sprint 20): steget båge.
const bage = (steg) => ({ form: 'flat', rikt: 'upp', vrid: 'fram', steg: [Object.assign({ typ: 'båge' }, steg)] });
test('båge godkänns med hall och bukt, och med till, langd och hojd', () => {
  assert.deepStrictEqual(valideraRecept('x', bage({ hall: 'höger', bukt: 'upp' })), []);
  assert.deepStrictEqual(valideraRecept('x', bage({ hall: 'höger', bukt: 'fram', till: 'haka', hojd: 0.03, tid: 0.4 })), []);
  assert.deepStrictEqual(valideraRecept('x', bage({ hall: 'höger', bukt: 'upp', langd: 0.08 })), []);
});
test('båge ger svenska fel för saknade och felaktiga fält', () => {
  const fel = valideraRecept('x', bage({ hall: 'höger' }));
  assert.ok(fel.some((x) => x.includes('steg[0].bukt: saknat fält')), fel.join('\n'));
  assert.ok(valideraRecept('x', bage({ hall: 'höger', bukt: 'uppp' })).some((x) => x.includes("okänt håll 'uppp'")));
  assert.ok(valideraRecept('x', bage({ hall: 'höger', bukt: 'upp', hojd: -1 })).some((x) => x.includes('steg[0].hojd: måste vara ett positivt tal')));
  assert.ok(valideraRecept('x', bage({ hall: 'höger', bukt: 'upp', till: 'månen' })).some((x) => x.includes("steg[0].till: okänt läge 'månen'")));
  assert.ok(valideraRecept('x', bage({ hall: 'höger', bukt: 'upp', till: 'andra' })).length > 0);
});

// C1 (sprint 20): ögonbrynen.
const medBryn = (bryn) => ({ form: 'flat', rikt: 'upp', vrid: 'fram', steg: [], bryn });
test('bryn godkänns som lista eller { forlopp }', () => {
  assert.deepStrictEqual(valideraRecept('x', medBryn(['lyft'])), []);
  assert.deepStrictEqual(valideraRecept('x', medBryn({ forlopp: ['ihop', 'lyft+ihop', 'sank', 'neutral'] })), []);
});
test('bryn med okänt läge eller fel form ger tydliga svenska fel', () => {
  const fel = valideraRecept('x', medBryn(['lyfta']));
  assert.ok(fel.some((x) => x.includes("bryn[0]: okänt brynläge 'lyfta'") && x.includes('tillåtna')), fel.join('\n'));
  assert.ok(valideraRecept('x', medBryn({ forlopp: ['ihop', 7] })).some((x) => x.includes('bryn.forlopp[1]: okänt brynläge')));
  assert.ok(valideraRecept('x', medBryn('lyft')).some((x) => x.startsWith('x: bryn: måste vara')));
  assert.ok(valideraRecept('x', medBryn([])).some((x) => x.includes('minst ett brynläge')));
  assert.ok(valideraRecept('x', medBryn({})).some((x) => x.includes('bryn.forlopp: måste vara en lista')));
});

test('båge (testare): hojd 0 och fel typ på langd ger fel', () => {
  assert.ok(valideraRecept('x', bage({ hall: 'höger', bukt: 'upp', hojd: 0 })).some((x) => x.includes('steg[0].hojd')));
  assert.ok(valideraRecept('x', bage({ hall: 'höger', bukt: 'upp', langd: 'lång' })).some((x) => x.includes('steg[0].langd')));
  assert.ok(valideraRecept('x', bage({ bukt: 'upp' })).some((x) => x.includes('steg[0].hall: saknat fält')));
});

// B18: vitlistor för receptfält och stegfält, och lex som femsiffrig sträng.
const kopia = (id) => JSON.parse(JSON.stringify(recept[id]));

test("B18: 'lang' i stället för 'langd' i ett steg ger svenskt fel med sökväg", () => {
  const r = kopia('tack');
  const i = r.steg.findIndex((s) => s.langd !== undefined);
  assert.ok(i >= 0, 'tack ska ha ett steg med langd');
  r.steg[i].lang = r.steg[i].langd; delete r.steg[i].langd;
  assert.deepStrictEqual(valideraRecept('tack', r), ['tack: steg[' + i + "].lang: okänt fält 'lang'"]);
});

test('B18: okänt fält i ett inre upprepa-steg ger fel', () => {
  const r = kopia('tack');
  r.steg.push({ typ: 'upprepa', n: 2, steg: [{ typ: 'för', hall: 'fram', lang: 0.1 }] });
  assert.deepStrictEqual(valideraRecept('tack', r), ['tack: steg[' + (r.steg.length - 1) + "].steg[0].lang: okänt fält 'lang'"]);
});

test('B18: okänt receptfält ger fel', () => {
  const r = kopia('kaffe');
  r.hand = 'båda';
  assert.deepStrictEqual(valideraRecept('kaffe', r), ["kaffe: hand: okänt fält 'hand'"]);
});

test("B18: lex måste vara en femsiffrig sträng", () => {
  for (const fel of ['2042', 2042, '020420', 'a2042']) {
    const r = kopia('kaffe');
    r.lex = fel;
    const f = valideraRecept('kaffe', r);
    assert.strictEqual(f.length, 1, JSON.stringify(fel) + ': ' + f.join('\n'));
    assert.ok(f[0].startsWith('kaffe: lex: lex ska vara fem siffror'), f[0]);
  }
  const r = kopia('kaffe');
  r.lex = '02042';
  assert.deepStrictEqual(valideraRecept('kaffe', r), []);
});

test('B18: avvikelse får vara sträng eller objekt', () => {
  const r = kopia('hej');
  r.avvikelse = 'teamets val';
  assert.deepStrictEqual(valideraRecept('hej', r), []);
  r.avvikelse = { varfor: 'x' };
  assert.deepStrictEqual(valideraRecept('hej', r), []);
  r.avvikelse = 3;
  assert.ok(valideraRecept('hej', r).some((x) => x.startsWith('hej: avvikelse:')));
});

test('B18: alla recept godkänns fortfarande med vitlistorna', () => {
  for (const id of URSPRUNGLIGA) assert.ok(id in recept, `${id} saknas`);
  assert.strictEqual(recept.kaffe.lex, '02042');
  assert.deepStrictEqual(valideraAlla(recept), []);
});

test('B18 (testare): vitlistan gäller per stegtyp, så ett fält från en annan stegtyp ger fel', () => {
  const r = kopia('tack');
  const i = r.steg.findIndex((s) => s.typ === 'för');
  r.steg[i].varv = 2; // varv hör till cirkel och spiral, inte till för
  assert.deepStrictEqual(valideraRecept('tack', r), ['tack: steg[' + i + "].varv: okänt fält 'varv'"]);
  const h = kopia('tack');
  h.steg[0].langd = 0.1; // håll har ingen langd
  assert.deepStrictEqual(valideraRecept('tack', h), ["tack: steg[0].langd: okänt fält 'langd'"]);
});

// B18 (sprint 29): varningar hålls isär från fel.
const { valideraReceptFull, varningText } = require('../motor/validera.js');

test('B18: parallella rikt och vrid i ett steg ger varning, inte fel, och delaUpp behåller receptet', () => {
  const r = kopia('tack');
  r.steg[1].rikt = 'fram';
  r.steg[1].vrid = 'fram';
  const { fel, varningar } = valideraReceptFull('tack', r);
  assert.deepStrictEqual(fel, []);
  assert.deepStrictEqual(varningar, ['tack: steg[1]: rikt och vrid är parallella, handens vridning blir obestämd']);
  assert.deepStrictEqual(valideraRecept('tack', r), []);
  const u = delaUpp(Object.assign({}, recept, { tack: r }));
  assert.deepStrictEqual(u.fel, []);
  assert.strictEqual(u.giltiga.tack, r);
  assert.strictEqual(u.varningar.length, 1);
  assert.match(varningText(u.varningar), /^Varningar i recept \(1\):\ntack: steg\[1\]: rikt och vrid/);
  assert.strictEqual(varningText([]), '');
});

test('B18: motsatta vektorer räknas som parallella, vinkelräta inte', () => {
  const r = kopia('tack');
  r.steg[1].rikt = [0, 0, 1];
  r.steg[1].vrid = [0, 0, -2];
  assert.strictEqual(valideraReceptFull('tack', r).varningar.length, 1);
  r.steg[1].vrid = 'upp';
  assert.deepStrictEqual(valideraReceptFull('tack', r).varningar, []);
});

test('B18: fel plus varning tar bort receptet och båda rapporteras', () => {
  const r = kopia('tack');
  r.steg[1].rikt = 'fram';
  r.steg[1].vrid = 'fram';
  r.steg[1].hall = 'framm';
  const u = delaUpp(Object.assign({}, recept, { tack: r }));
  assert.ok(!('tack' in u.giltiga));
  assert.deepStrictEqual(u.fel, ["tack: steg[1].hall: okänt håll 'framm'"]);
  assert.strictEqual(u.varningar.length, 1);
});

test('B18: alla recept ger 0 fel och 0 varningar', () => {
  const u = delaUpp(recept);
  assert.deepStrictEqual(u.fel, []);
  assert.deepStrictEqual(u.varningar, []);
  assert.strictEqual(Object.keys(u.giltiga).length, ANTAL);
  for (const id of Object.keys(recept)) assert.deepStrictEqual(valideraReceptFull(id, recept[id]), { fel: [], varningar: [] }, id);
});

test('B18: del är inte tillåtet på ett håll-steg', () => {
  const r = kopia('tack');
  r.steg[0].del = 'pek';
  assert.deepStrictEqual(valideraRecept('tack', r), ["tack: steg[0].del: okänt fält 'del'"]);
});

// Sprint 30 (B18): handdelar, orimliga tider och fält per stegtyp, före kompilera.
const RV = require('../motor/validera.js');
const T = Tecken;

test('B18: DELAR stämmer med engine.js handGeom().delar', () => {
  const g = T.handGeom([0, 0, 0], [0, 1, 0], [0, 0, 1], 1, T.handform('flat'));
  assert.deepStrictEqual([...RV.DELAR].sort(), Object.keys(g.delar).sort());
});

test("B18: del 'pektop' i start ger svenskt fel och inget TypeError, före kompilera", () => {
  const r = kopia('hej');
  r.start.del = 'pektop';
  let fel;
  assert.doesNotThrow(() => { fel = RV.valideraReceptFull('hej', r).fel; });
  assert.strictEqual(fel.length, 1, fel.join('\n'));
  assert.match(fel[0], /^hej: start\.del: okänd handdel "pektop" \(giltiga: handled, .*pektopp.*\)$/);
  assert.ok(!('hej' in delaUpp(Object.assign({}, recept, { hej: r })).giltiga));
});

test('B18: fel del i ett kontaktsteg ger fel', () => {
  const r = kopia('tack');
  r.steg.push({ typ: 'kontakt', mot: 'mun', del: 'pektop' });
  const fel = valideraRecept('tack', r);
  assert.deepStrictEqual(fel, ['tack: steg[' + (r.steg.length - 1) + '].del: okänd handdel "pektop" (giltiga: ' + RV.DELAR.join(', ') + ')']);
});

test('B18: andraDel med fel namn ger fel i start och i steg', () => {
  const r = kopia('kaffe');
  r.start.andraDel = 'peksidan';
  assert.deepStrictEqual(valideraRecept('kaffe', r).map((x) => x.split(' (')[0]), ['kaffe: start.andraDel: okänd handdel "peksidan"']);
  const s = kopia('tack');
  s.steg.push({ typ: 'kontakt', mot: 'andra', andraDel: 'ryggen' });
  const fel = valideraRecept('tack', s);
  assert.strictEqual(fel.length, 1);
  assert.match(fel[0], /andraDel: okänd handdel "ryggen"/);
  assert.doesNotThrow(() => valideraRecept('tack', Object.assign(kopia('tack'), { start: { kontakt: 'mun', del: 7 } })));
});

test('B18: tid 60 s ger fel, 5 s går bra', () => {
  const r = kopia('tack');
  r.steg[0].tid = 60;
  assert.deepStrictEqual(valideraRecept('tack', r), ['tack: steg[0].tid: orimlig tid 60 s (högst 5 s)']);
  r.steg[0].tid = 5;
  assert.deepStrictEqual(valideraRecept('tack', r), []);
});

test('B18: inget av recepten har ett steg över MAXTID', () => {
  const max = (lista) => (lista || []).reduce((m, s) => Math.max(m, s.tid || 0, max(s.steg)), 0);
  for (const id of Object.keys(recept)) {
    assert.ok(max(recept[id].steg) <= RV.MAXTID, id);
    if (recept[id].V) assert.ok(max(recept[id].V.steg) <= RV.MAXTID, id);
  }
});

test('B18: fält som inte hör till stegtypen ger fel', () => {
  const fall = [
    [{ typ: 'håll', del: 'toppar' }, 'del'],
    [{ typ: 'för', hall: 'fram', mot: 'mun' }, 'mot'],
    [{ typ: 'för', hall: 'fram', lyft: 0.02 }, 'lyft'],
    [{ typ: 'cirkel', u: 'upp', w: 'höger', langd: 0.1 }, 'langd'],
    [{ typ: 'form', till: 'flat', andraDel: 'rygg' }, 'andraDel'],
    [{ typ: 'slå', hall: 'fram', kontakt: 'mun' }, 'kontakt'],
  ];
  for (const [steg, falt] of fall) {
    const r = kopia('tack');
    r.steg.push(steg);
    assert.deepStrictEqual(valideraRecept('tack', r), ['tack: steg[' + (r.steg.length - 1) + '].' + falt + ": okänt fält '" + falt + "'"], steg.typ + '.' + falt);
  }
});

test('B18: fälten finns kvar där byggHand läser dem', () => {
  const r = kopia('tack');
  r.steg.push({ typ: 'kontakt', mot: 'mun', del: 'toppar', lyft: 0.02, lyftHall: 'fram', form: 'flat' });
  r.steg.push({ typ: 'för', hall: 'fram', form: 'flat' }, { typ: 'slå', hall: 'ned', form: 'flat' }, { typ: 'vrid', till: 'upp', form: 'flat' });
  assert.deepStrictEqual(valideraRecept('tack', r), []);
  assert.doesNotThrow(() => T.kompilera(r));
});

test("B18: alla recept godkänns, kaffe med lex '02042' inräknat", () => {
  assert.strictEqual(recept.kaffe.lex, '02042');
  const u = delaUpp(recept);
  assert.deepStrictEqual(u.fel, []);
  assert.deepStrictEqual(Object.keys(u.giltiga).sort(), Object.keys(recept).sort());
  for (const id of Object.keys(recept)) assert.doesNotThrow(() => T.kompilera(recept[id]), id);
});

test('B18: recept med bara varningar finns kvar i delaUpp().giltiga', () => {
  const r = kopia('tack');
  r.steg[1].rikt = 'fram';
  r.steg[1].vrid = 'fram';
  const u = delaUpp(Object.assign({}, recept, { tack: r }));
  assert.deepStrictEqual(u.fel, []);
  assert.strictEqual(u.giltiga.tack, r);
  assert.ok(u.varningar.length >= 1);
});

// Testaren s30: orimlig tid och fel handdel fångas även i nästlade upprepa-steg,
// och del på ett cirkelsteg (som inte läser del) ger 'okänt fält'.
test('B18: nästlade steg i upprepa kontrolleras för tid och handdel', () => {
  const r = kopia('tack');
  r.steg.push({ typ: 'upprepa', n: 2, steg: [{ typ: 'för', tid: 60, hall: [0, 1, 0] }] });
  assert.deepStrictEqual(valideraRecept('tack', r), [`tack: steg[${r.steg.length - 1}].steg[0].tid: orimlig tid 60 s (högst 5 s)`]);
  const k = kopia('tack');
  k.steg.push({ typ: 'upprepa', n: 2, steg: [{ typ: 'kontakt', tid: 0.3, kontakt: 'andra', del: 'pektop' }] });
  const fel = valideraRecept('tack', k);
  assert.ok(fel.some((t) => t.includes(`steg[${k.steg.length - 1}].steg[0].del: okänd handdel "pektop"`)), fel.join('\n'));
  const c = kopia('tack');
  c.steg.push({ typ: 'cirkel', tid: 0.5, u: [1, 0, 0], w: [0, 1, 0], radie: 0.05, del: 'flata' });
  assert.deepStrictEqual(valideraRecept('tack', c), [`tack: steg[${c.steg.length - 1}].del: okänt fält 'del'`]);
});

// B10: vänsterhandens stegV och startV valideras med samma stegfält som steg.
test('B10: giltig stegV och startV godkänns', () => {
  const r = JSON.parse(JSON.stringify(recept.tack));
  r.hander = 'båda';
  r.startV = { lage: 'neutral', flytt: [0, -0.04, 0] };
  r.stegV = [{ typ: 'håll', tid: 0.2 }, { typ: 'för', hall: 'upp', langd: 0.08, tid: 0.3 }];
  assert.deepStrictEqual(valideraRecept('tack', r), []);
});

test('B10: okänt fält och okänt håll i stegV samt okänt läge i startV ger fel', () => {
  const r = JSON.parse(JSON.stringify(recept.tack));
  r.hander = 'båda';
  r.stegV = [{ typ: 'för', hall: 'upp', fart: 2 }];
  assert.deepStrictEqual(valideraRecept('tack', r), ["tack: stegV[0].fart: okänt fält 'fart'"]);
  r.stegV = [{ typ: 'för', hall: 'uppp' }];
  assert.deepStrictEqual(valideraRecept('tack', r), ["tack: stegV[0].hall: okänt håll 'uppp'"]);
  r.stegV = [{ typ: 'håll', tid: 0.2 }];
  r.startV = { lage: 'magen' };
  assert.deepStrictEqual(valideraRecept('tack', r), ["tack: startV.lage: okänt läge 'magen'"]);
  r.startV = undefined; delete r.startV;
  r.stegV = {};
  assert.deepStrictEqual(valideraRecept('tack', r), ['tack: stegV: måste vara en lista']);
});

// B7: cirkel tar form (handform att byta till under rörelsen) och en okänd handform larmar.
test('B7: cirkel med form godkänns', () => {
  const r = kopia('tack');
  r.steg.push({ typ: 'cirkel', u: 'upp', w: 'höger', form: 'pek' });
  assert.deepStrictEqual(valideraRecept('tack', r), []);
  assert.doesNotThrow(() => T.kompilera(r));
});

test('B7: cirkel med okänd form ger fel med sökväg', () => {
  const r = kopia('tack');
  r.steg.push({ typ: 'cirkel', u: 'upp', w: 'höger', form: 'okänd' });
  const i = r.steg.length - 1;
  assert.deepStrictEqual(valideraRecept('tack', r), ['tack: steg[' + i + "].form: okänd handform 'okänd'"]);
});

// B7 (sprint 40): form på för, båge och cirkel ska vara en känd handform, och form på en
// stegtyp utan formbyte ger ett eget svenskt fel. Testerna räknar inte antalet tecken (B38).
test('B7: okänd handform i form på för, båge och cirkel ger svenskt fel', () => {
  for (const steg of [
    { typ: 'för', hall: 'höger', form: 'xyz' },
    { typ: 'båge', hall: 'höger', bukt: 'upp', form: 'xyz' },
    { typ: 'cirkel', u: 'upp', w: 'höger', form: 'xyz' },
  ]) {
    const r = { form: 'flat', rikt: 'upp', vrid: 'fram', steg: [{ typ: 'håll' }, steg] };
    assert.deepStrictEqual(valideraRecept('prov', r), ["prov: steg[1].form: okänd handform 'xyz'"], steg.typ);
  }
  // Samma kontroll i vänsterhandens stegV.
  const r2 = { hander: 'båda', form: 'flat', rikt: 'upp', vrid: 'fram', steg: [{ typ: 'håll' }], stegV: [{ typ: 'cirkel', u: 'upp', w: 'vänster', form: 'xyz' }] };
  assert.deepStrictEqual(valideraRecept('prov', r2), ["prov: stegV[0].form: okänd handform 'xyz'"]);
});

test('B7: känd form på för, båge och cirkel är giltig, och fristående formsteg likaså', () => {
  const r = { form: 'flat', rikt: 'upp', vrid: 'fram', steg: [
    { typ: 'för', hall: 'höger', form: 'pek' },
    { typ: 'båge', hall: 'höger', bukt: 'upp', form: 'flat' },
    { typ: 'cirkel', u: 'upp', w: 'höger', form: 'pek' },
    { typ: 'form', till: 'flat' },
  ] };
  assert.deepStrictEqual(valideraRecept('prov', r), []);
});

test('B7: form på en stegtyp utan formbyte ger svenskt fel', () => {
  for (const steg of [
    { typ: 'sicksack', hall: 'höger', 'tvär': 'upp', antal: 3, form: 'pek' },
    { typ: 'spiral', u: 'upp', w: 'höger', radie: 0.03, slutradie: 0.01, form: 'pek' },
    { typ: 'håll', form: 'pek' },
  ]) {
    const r = { form: 'flat', rikt: 'upp', vrid: 'fram', steg: [steg] };
    const fel = valideraRecept('prov', r);
    assert.deepStrictEqual(fel, ["prov: steg[0].form: formbyte under rörelse är bara tillåtet på för, båge, cirkel (steget är '" + steg.typ + "')"], steg.typ);
  }
});

test('testaren: form på stegtyp utan formbyte ger samma fel i stegV', () => {
  const r = { hander: 'båda', form: 'flat', rikt: 'upp', vrid: 'fram', steg: [{ typ: 'håll' }], stegV: [{ typ: 'håll', form: 'pek' }] };
  assert.deepStrictEqual(valideraRecept('prov', r), ["prov: stegV[0].form: formbyte under rörelse är bara tillåtet på för, båge, cirkel (steget är 'håll')"]);
});

// B34: fingrar ('spela', 'strö', 'vinka') och takt på för, båge och cirkel.
const fstag = (steg) => ({ form: 'flat', rikt: 'upp', vrid: 'fram', start: { lage: 'neutral' }, steg: [steg] });
test('B34: giltiga recept med fingrar och takt ger inga fel', () => {
  assert.deepStrictEqual(valideraRecept('x', fstag({ typ: 'för', hall: 'höger', fingrar: 'spela' })), []);
  assert.deepStrictEqual(valideraRecept('x', fstag({ typ: 'båge', hall: 'höger', bukt: 'upp', fingrar: 'strö', takt: 2 })), []);
  assert.deepStrictEqual(valideraRecept('x', fstag({ typ: 'cirkel', u: 'upp', w: 'höger', fingrar: 'vinka', takt: 6, form: 'pek' })), []);
  assert.deepStrictEqual(valideraRecept('x', fstag({ typ: 'för', hall: 'höger', fingrar: 'vinka', takt: 1 })), []);
});
const b34fall = [
  ['okänd fingerrörelse', { typ: 'för', hall: 'höger', fingrar: 'trumma' }, "x: steg[0].fingrar: okänd fingerrörelse: 'trumma' (spela, strö eller vinka)"],
  ['fingrar på slå', { typ: 'slå', hall: 'fram', fingrar: 'spela' }, "x: steg[0].fingrar: fingrar får bara användas på för, båge eller cirkel (steget är 'slå')"],
  ['fingrar på håll', { typ: 'håll', fingrar: 'vinka' }, "x: steg[0].fingrar: fingrar får bara användas på för, båge eller cirkel (steget är 'håll')"],
  ['takt 0', { typ: 'cirkel', u: 'upp', w: 'höger', fingrar: 'spela', takt: 0 }, 'x: steg[0].takt: takt måste vara ett tal mellan 1 och 8, fick 0'],
  ['takt 9', { typ: 'båge', hall: 'höger', bukt: 'upp', fingrar: 'strö', takt: 9 }, 'x: steg[0].takt: takt måste vara ett tal mellan 1 och 8, fick 9'],
  ['takt som text', { typ: 'för', hall: 'höger', fingrar: 'vinka', takt: '3' }, "x: steg[0].takt: takt måste vara ett tal mellan 1 och 8, fick '3'"],
  ['takt utan fingrar', { typ: 'för', hall: 'höger', takt: 3 }, 'x: steg[0].takt: takt kräver fingrar'],
];
for (const [namn, steg, vantat] of b34fall) {
  test(`B34: ${namn} ger svenskt fel`, () => {
    assert.deepStrictEqual(valideraRecept('x', fstag(steg)), [vantat]);
  });
}

test('testaren B34: fingrar-felen gäller också i stegV och i upprepa', () => {
  const r = { hander: 'båda', form: 'flat', rikt: 'upp', vrid: 'fram', start: { lage: 'neutral' },
    steg: [{ typ: 'upprepa', n: 2, steg: [{ typ: 'för', hall: 'höger', fingrar: 'trumma' }] }],
    stegV: [{ typ: 'vrid', till: 'fram', fingrar: 'spela' }] };
  const fel = valideraRecept('x', r);
  assert.ok(fel.includes("x: steg[0].steg[0].fingrar: okänd fingerrörelse: 'trumma' (spela, strö eller vinka)"), fel.join('\n'));
  assert.ok(fel.includes("x: stegV[0].fingrar: fingrar får bara användas på för, båge eller cirkel (steget är 'vrid')"), fel.join('\n'));
});

// B34 (sprint 42): fingrar och takt i stegV har samma regler som i steg, och takt är ett tal 1–8.
const fstagV = (stegV) => ({ hander: 'båda', form: 'flat', rikt: 'upp', vrid: 'fram', start: { lage: 'neutral' },
  steg: [{ typ: 'för', hall: 'höger', langd: 0.1 }], stegV: [stegV] });
test('B34: okänd fingrar i stegV ger svenskt fel med sökvägen stegV[0].fingrar', () => {
  assert.deepStrictEqual(valideraRecept('x', fstagV({ typ: 'cirkel', u: 'upp', w: 'vänster', fingrar: 'trumma' })),
    ["x: stegV[0].fingrar: okänd fingerrörelse: 'trumma' (spela, strö eller vinka)"]);
  assert.deepStrictEqual(valideraRecept('x', fstagV({ typ: 'slå', hall: 'fram', fingrar: 'spela' })),
    ["x: stegV[0].fingrar: fingrar får bara användas på för, båge eller cirkel (steget är 'slå')"]);
});
test("B34: takt 0 och takt 'snabb' ger felet 'takt måste vara ett tal mellan 1 och 8' i steg och stegV", () => {
  for (const takt of [0, 'snabb', 8.5, NaN]) {
    const steg = { typ: 'för', hall: 'höger', fingrar: 'spela', takt };
    const fel = valideraRecept('x', fstag(steg));
    assert.strictEqual(fel.length, 1, fel.join('\n'));
    assert.match(fel[0], /^x: steg\[0\]\.takt: takt måste vara ett tal mellan 1 och 8/);
    const felV = valideraRecept('x', fstagV(Object.assign({}, steg, { hall: 'vänster' })));
    assert.strictEqual(felV.length, 1, felV.join('\n'));
    assert.match(felV[0], /^x: stegV\[0\]\.takt: takt måste vara ett tal mellan 1 och 8/);
  }
  // Gränserna 1 och 8 är tillåtna, också i stegV.
  for (const takt of [1, 8, 2.5]) {
    assert.deepStrictEqual(valideraRecept('x', fstag({ typ: 'cirkel', u: 'upp', w: 'höger', fingrar: 'vinka', takt })), []);
    assert.deepStrictEqual(valideraRecept('x', fstagV({ typ: 'båge', hall: 'vänster', bukt: 'upp', fingrar: 'strö', takt })), []);
  }
});

// B35: tvåhandssteg (tvahand på ett för-steg). Svenska fel vid okänt värde, utan vänsterhand,
// utan handform för vänsterhanden och vid krock med ett eget steg i stegV.
const tvaFor = (tvahand) => ({ typ: 'för', tvahand, langd: 0.07, tid: 0.4 });
const tvaBada = (tvahand, stegV) => ({ ord: 'x', hander: 'båda', form: 'flat', rikt: 'upp', vrid: 'fram',
  start: { lage: 'neutral' }, stegV: stegV || [{ typ: 'håll', tid: 0.5 }], steg: [tvaFor(tvahand)] });

test('B35: giltiga tvåhandssteg ger inga fel', () => {
  for (const v of ['divergera', 'konvergera', 'studs']) assert.deepStrictEqual(valideraRecept('x', tvaBada(v)), [], v);
});

test('B35: okänt tvahand-värde ger svenskt fel', () => {
  const fel = valideraRecept('x', tvaBada('isär'));
  assert.ok(fel.some((f) => f.includes('steg[0].tvahand') && f.includes('tvahand måste vara divergera, konvergera eller studs')), fel.join('\n'));
});

test('B35: tvahand utan vänsterhand eller utan vänsterhandens handform ger fel', () => {
  const utan = { ord: 'x', form: 'flat', rikt: 'upp', vrid: 'fram', start: { lage: 'neutral' }, steg: [tvaFor('konvergera')] };
  const fel1 = valideraRecept('x', utan);
  assert.ok(fel1.some((f) => f.includes('steg[0].tvahand') && f.includes('tvahand kräver en vänsterhand')), fel1.join('\n'));
  const utanForm = Object.assign({}, utan, { V: { rikt: 'upp', vrid: 'fram', start: { lage: 'neutral' } } });
  const fel2 = valideraRecept('x', utanForm);
  assert.ok(fel2.some((f) => f.includes('tvahand kräver en handform för vänsterhanden')), fel2.join('\n'));
  assert.deepStrictEqual(valideraRecept('x', Object.assign({}, utan, { V: { form: 'flat', rikt: 'upp', vrid: 'fram', start: { lage: 'neutral' } } })), []);
});

test('B35: tvahand som krockar med ett eget steg i stegV ger fel', () => {
  const fel = valideraRecept('x', tvaBada('studs', [{ typ: 'för', hall: 'upp', tid: 0.5 }]));
  assert.ok(fel.some((f) => f.includes('steg[0].tvahand') && f.includes('krockar med ett eget steg i stegV')), fel.join('\n'));
});

// B16: arver godtas, men okänt grundrecept och cirkulärt arv ger fel.
test('B16: arver godtas och okänt grundrecept och cirkulärt arv ger fel', () => {
  const med = Object.assign({}, recept, { tack2: { arver: 'tack', form: 'flat' } });
  const u = delaUpp(med);
  assert.deepStrictEqual(u.fel, []);
  assert.strictEqual(u.giltiga.tack2.form, 'flat');
  assert.deepStrictEqual(u.giltiga.tack2.steg, recept.tack.steg);
  const fel = valideraAlla(Object.assign({}, recept, { x: { arver: 'finnsinte' }, p: { arver: 'q' }, q: { arver: 'p' } }));
  assert.ok(fel.includes("x: arver: okänt grundrecept 'finnsinte'"), fel.join('\n'));
  assert.ok(fel.some((f) => /^[pq]: arver: cirkulärt arv (p -> q -> p|q -> p -> q)$/.test(f)), fel.join('\n'));
});

test('B35: tvahand gäller bara högerhandens steg', () => {
  const r = tvaBada('konvergera', [tvaFor('konvergera')]);
  r.steg = [{ typ: 'håll', tid: 0.4 }];
  const fel = valideraRecept('x', r);
  assert.ok(fel.some((f) => f.includes('stegV[0].tvahand') && f.includes('gäller bara högerhandens steg')), fel.join('\n'));
});
