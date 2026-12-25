// A: risk att förlora ett liv per tur vid olika turlängd, och matchens form, 2/4/8 spelare.
// Kör: node a-risk.js <grupp> <tidsgräns> <N> <T-lista>
const { spelaMatch, medel, pct, kvantil } = require('./sim.js');
const [grupp = 'Medel', tg = 'vanlig', Ns = '600', Ts = '5,8,12,16,20'] = process.argv.slice(2);
const N = Number(Ns);
function profil(T) {
  // T = total tid man "håller bomben" per tur: överlämning 25 %, fråga 55 %, facit 20 %
  return { h: [0.25 * T, 0.25 * T], a: [0.55 * T, 0.55 * T], r: [0.20 * T, 0.20 * T], p: 0.7 };
}
console.log(`=== ${grupp}, tidsgräns ${tg}, N=${N} matcher per rad. Alla spelare lika, 70 % rätt ===`);
console.log('spelare | tur s | liv förlorat per tur | smällar/match | slut på utslagning | frågor spelade (medel) | matchtid min (medel, p10–p90) | väntan mellan egna turer s | första utslagning min (medel) | andel av matchtiden som en utslagen sitter över (medel)');
for (const n of [2, 4, 8]) {
  for (const T of Ts.split(',').map(Number)) {
    let sm = 0, turer = 0, utsl = 0; const fr = [], tid = [], forst = [], sitter = [];
    for (let k = 0; k < N; k++) {
      const m = spelaMatch({ profiler: Array.from({ length: n }, () => profil(T)), grupper: Array(n).fill(grupp), tidsgrans: tg, fro: 1000 + k });
      sm += m.logg.smallar.length; turer += m.logg.fragor; if (m.slutPaUtslagning) utsl++;
      fr.push(m.logg.fragor); tid.push(m.tid / 60000);
      if (m.logg.forstUte !== null) forst.push(m.logg.forstUte / 60000);
      for (const u of m.logg.uteTid) if (u !== null) sitter.push((m.tid - u) / 60000);
    }
    console.log(`${n} | ${T} | ${pct(sm / turer)} | ${(sm / N).toFixed(1)} | ${pct(utsl / N)} | ${medel(fr).toFixed(1)} av ${10 * n} | ${medel(tid).toFixed(1)} (${kvantil(tid, 0.1).toFixed(1)}–${kvantil(tid, 0.9).toFixed(1)}) | ${(T * (n - 1)).toFixed(0)} | ${forst.length ? medel(forst).toFixed(1) + ' (i ' + pct(forst.length / N) + ' av matcherna)' : '–'} | ${sitter.length ? medel(sitter).toFixed(1) + ' min, ' + (sitter.length / N).toFixed(1) + ' utslagna/match' : '–'}`);
  }
}
