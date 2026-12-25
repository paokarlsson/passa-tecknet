// B: balans. Skicklighet mot tur, dominerande strategier, Se igen, frikort, vem smällarna träffar.
// Kör: node b-strategi.js <experiment> [N]
// Tiderna i profilerna är ANTAGANDEN om mänskligt tempo (inga provspel finns).
const { spelaMatch, medel, pct, S } = require('./sim.js');
const exp = process.argv[2] || 'C';
const N = Number(process.argv[3] || 600);

const P = {
  // överlämning h, fråga->svar a, facit->Nästa r (sekunder), andel rätt p
  normal: { h: [2, 4], a: [4.5, 7.5], r: [1.5, 3.5], p: 0.7 },              // ca 11,5 s per tur
  snabbgissare: { h: [2, 4], a: [0.8, 1.5], r: [0.5, 1.0], p: 0.25 },       // tittar inte på tecknet, ca 4,9 s
  tittarSnabbt: { h: [2, 4], a: [3, 4], r: [0.5, 1.0], p: 0.6 },            // ser tecknet en gång, svarar direkt, ca 7,3 s
  eftertanksam: { h: [2, 4], a: [6, 10], r: [3, 5], p: 0.8 },               // läser facit ordentligt, ca 15 s
  proffs: { h: [2, 4], a: [3, 4.5], r: [1, 2], p: 0.95 },                   // kan tecknen, ca 8,3 s
  seIgen: { h: [2, 4], a: [4.5, 7.5], r: [1.5, 3.5], p: 0.7, seIgen: { extra: [5.5, 8.2], p: 0.85 } }, // alltid Se igen
  seIgenIbland: { h: [2, 4], a: [4.5, 7.5], r: [1.5, 3.5], p: 0.7, seIgen: { extra: [5.5, 8.2], p: 0.85, andel: 0.3 } },
  frikortDirekt: { h: [2, 4], a: [4.5, 7.5], r: [1.5, 3.5], p: 0.7, frikort: 'direkt' },
};
const med = (pr, extra) => Object.assign({}, pr, extra);

function kor(namn, bygg, { tidsgrans = 'vanlig', grupp = 'Medel' } = {}) {
  // bygg(k) -> { profiler, etiketter }
  const stat = {};
  let annanAnLedare = 0, ensamVinnareMedFarrePoang = 0, utsl = 0, tid = 0, fragor = 0;
  const fas = { passa: 0, fraga: 0, facit: 0, facitRatt: 0, tot: 0 };
  for (let k = 0; k < N; k++) {
    const { profiler, etiketter } = bygg(k);
    const m = spelaMatch({ profiler, grupper: profiler.map(() => grupp), tidsgrans, fro: 5000 + k });
    const sp = m.spel.spelare;
    tid += m.tid; fragor += m.logg.fragor; if (m.slutPaUtslagning) utsl++;
    sp.forEach((s, i) => {
      const e = etiketter[i];
      const st = stat[e] || (stat[e] = { n: 0, vinst: 0, poang: 0, liv: 0, ute: 0, turer: 0, ratt: 0 });
      st.n++; st.poang += s.poang; st.ratt += s.ratt; st.turer += m.logg.turer[i];
      if (m.spel.bomb) { st.liv += 3 - s.liv; if (s.ute) st.ute++; }
      if (m.vinnare.includes(s.namn)) st.vinst += 1 / m.vinnare.length;
    });
    if (!m.vinnare.some((v) => m.poangLedare.includes(v))) annanAnLedare++;
    if (m.vinnare.length === 1) {
      const v = sp.find((s) => s.namn === m.vinnare[0]);
      if (sp.some((s) => s.poang > v.poang)) ensamVinnareMedFarrePoang++;
    }
    for (const s of m.logg.smallar) { fas.tot++; fas[s.fas]++; if (s.fas === 'facit' && s.hadeSvaratRatt) fas.facitRatt++; }
  }
  console.log(`\n--- ${namn} (N=${N}, ${grupp}, tidsgräns ${tidsgrans}) ---`);
  console.log(`matchtid ${(tid / N / 60000).toFixed(1)} min, frågor ${(fragor / N).toFixed(1)}, slut på utslagning ${pct(utsl / N)}`);
  console.log(`vinnaren är inte (en av) poängledarna: ${pct(annanAnLedare / N)}; ensam vinnare med färre poäng än någon annan: ${pct(ensamVinnareMedFarrePoang / N)}`);
  if (fas.tot) console.log(`smällar: ${(fas.tot / N).toFixed(1)}/match; på passa-skärmen ${pct(fas.passa / fas.tot)}, under frågan ${pct(fas.fraga / fas.tot)}, medan facit visas ${pct(fas.facit / fas.tot)} (varav efter rätt svar ${pct(fas.facitRatt / fas.tot)} av alla)`);
  console.log('profil | vinstandel | poäng (medel) | rätt/tur | liv förlorade (medel) | utslagen | turer');
  for (const [e, st] of Object.entries(stat)) {
    console.log(`${e} | ${pct(st.vinst / st.n)} | ${(st.poang / st.n).toFixed(1)} | ${pct(st.ratt / st.turer)} | ${(st.liv / st.n).toFixed(2)} | ${pct(st.ute / st.n)} | ${(st.turer / st.n).toFixed(1)}`);
  }
}

// Sätter specialspelaren på slumpad plats (k styr), övriga är 'ovr'.
function enMot(special, ovr, n, etikett) {
  return (k) => {
    const plats = k % n;
    const profiler = Array.from({ length: n }, (_, i) => (i === plats ? special : ovr));
    const etiketter = profiler.map((_, i) => (i === plats ? etikett : 'övriga (per spelare)'));
    return { profiler, etiketter };
  };
}
function rotera(lista, namn) {
  return (k) => {
    const n = lista.length, s = k % n;
    return { profiler: lista.map((_, i) => lista[(i + s) % n]), etiketter: lista.map((_, i) => namn[(i + s) % n]) };
  };
}

if (exp === 'C') {
  // Skicklighet mot tur: samma tempo, olika andel rätt.
  kor('C1: 4 spelare, samma tempo, 95/70/50/25 % rätt',
    rotera([med(P.normal, { p: 0.95 }), med(P.normal, { p: 0.7 }), med(P.normal, { p: 0.5 }), med(P.normal, { p: 0.25 })], ['95 % rätt', '70 % rätt', '50 % rätt', '25 % rätt (gissar)']));
  kor('C2: 2 spelare, samma tempo, 90 % mot 30 % rätt',
    rotera([med(P.normal, { p: 0.9 }), med(P.normal, { p: 0.3 })], ['90 % rätt', '30 % rätt']));
  kor('C3: 4 spelare, samma tempo, BOMB AV, 95/70/50/25 % rätt',
    rotera([med(P.normal, { p: 0.95 }), med(P.normal, { p: 0.7 }), med(P.normal, { p: 0.5 }), med(P.normal, { p: 0.25 })], ['95 % rätt', '70 % rätt', '50 % rätt', '25 % rätt (gissar)']), { tidsgrans: 'av' });
  kor('C4: 4 spelare, samma tempo, MER TID, 95/70/50/25 % rätt',
    rotera([med(P.normal, { p: 0.95 }), med(P.normal, { p: 0.7 }), med(P.normal, { p: 0.5 }), med(P.normal, { p: 0.25 })], ['95 % rätt', '70 % rätt', '50 % rätt', '25 % rätt (gissar)']), { tidsgrans: 'mer' });
}
if (exp === 'D') {
  for (const n of [2, 4, 8]) kor(`D1: 1 snabbgissare (25 % rätt, ca 5 s) mot ${n - 1} normala (70 % rätt, ca 11,5 s)`, enMot(P.snabbgissare, P.normal, n, 'snabbgissare'));
  kor('D2: 1 eftertänksam (80 % rätt, ca 15 s) mot 3 normala', enMot(P.eftertanksam, P.normal, 4, 'eftertänksam'));
  kor('D3: 1 som tittar en gång och svarar direkt (60 % rätt, ca 7 s) mot 3 normala', enMot(P.tittarSnabbt, P.normal, 4, 'tittar snabbt'));
  kor('D4: 1 kunnig (95 % rätt, ca 8 s) mot 3 normala', enMot(P.proffs, P.normal, 4, 'kunnig'));
  kor('D5: 1 kunnig (95 % rätt, ca 8 s) mot 1 snabbgissare (25 %, ca 5 s)', rotera([P.proffs, P.snabbgissare], ['kunnig', 'snabbgissare']));
  kor('D6: 1 snabbgissare mot 3 normala, MER TID', enMot(P.snabbgissare, P.normal, 4, 'snabbgissare'), { tidsgrans: 'mer' });
}
if (exp === 'E') {
  kor('E1: 1 spelare som alltid tar Se igen (85 % rätt, 1 p, +5,5–8,2 s) mot 3 normala', enMot(P.seIgen, P.normal, 4, 'Se igen alltid'));
  kor('E2: som E1 men BOMB AV', enMot(P.seIgen, P.normal, 4, 'Se igen alltid'), { tidsgrans: 'av' });
  kor('E3: 1 spelare som tar Se igen var tredje fråga mot 3 normala', enMot(P.seIgenIbland, P.normal, 4, 'Se igen ibland'));
  kor('E4: 1 spelare som använder frikortet direkt mot 3 normala', enMot(P.frikortDirekt, P.normal, 4, 'frikort direkt'));
}
if (exp === 'G') {
  for (const n of [2, 3, 4, 6, 8]) kor(`G: ${n} lika spelare (normala, 70 % rätt)`, (k) => ({ profiler: Array(n).fill(P.normal), etiketter: Array(n).fill('normal') }));
}
if (exp === 'H') {
  // Spelare 1 dröjer 3 s extra med att räcka över mobilen efter Nästa. Spelare 2 är mottagaren.
  kor('H: 4 normala, spelare A dröjer 3 s med att lämna över (drabbar B)', (k) => ({
    profiler: [med(P.normal, { drojer: 3 }), P.normal, P.normal, P.normal],
    etiketter: ['A (dröjer)', 'B (tar emot av A)', 'C', 'D'],
  }));
  kor('H0: jämförelse, 4 normala utan dröjsmål', (k) => ({ profiler: [P.normal, P.normal, P.normal, P.normal], etiketter: ['A', 'B', 'C', 'D'] }));
}
if (exp === 'J') {
  // Långa turer i Udda fågeln och Snabbare och snabbare: visningen tar ca 12–15 s innan man kan svara med hela underlaget.
  const lang = { h: [2, 4], a: [14, 18], r: [1.5, 3.5], p: 0.6 };
  for (const n of [2, 4]) kor(`J1: ${n} spelare, tur med 14–18 s till svar (Udda fågeln, Snabbare och snabbare)`, (k) => ({ profiler: Array(n).fill(lang), etiketter: Array(n).fill('lång tur') }));
  const mening = { h: [2, 4], a: [7, 12], r: [2, 4], p: 0.6 };
  for (const n of [2, 4]) kor(`J2: ${n} spelare, meningssort (7–12 s till svar)`, (k) => ({ profiler: Array(n).fill(mening), etiketter: Array(n).fill('mening') }));
}
