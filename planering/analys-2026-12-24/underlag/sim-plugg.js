// Kördes mot appen som den var 2026-12-24 (b9bdb3a). Schemat byggdes om 2026-12-25 (L6), så skriptet går inte att köra mot nyare versioner.
// Samma mätning på det nya schemat finns i test/l6-schema.test.js.
// Fortsättning: hur länge dröjer det tills alla 215 tecken har mötts som tecken → ord (fått grundkort)?
const path = require('path');
const ROT = path.join(__dirname, '..', '..', '..');
const K = require(path.join(ROT, 'app/kort.js'));
const P = require(path.join(ROT, 'app/plugg.js'));
const recept = require(path.join(ROT, 'data/tecken.json'));
const omfang = require(path.join(ROT, 'data/omfang.json'));
const DAG = K.DAG_MS;
const tecken = P.teckenMedNiva(recept, omfang);
const kategorier = P.amnen(tecken, omfang).map((a) => a.id);
function slumpgen(fro) { let s = fro >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function kor(pRatt, perDag, maxDagar, fro, kopplad) {
  const sparat = { valda: kategorier, lador: [] };
  const slump = slumpgen(fro);
  const t0 = Date.UTC(2026, 11, 22, 18, 0, 0);
  let kort = 0, repOT = 0, repTO = 0, nyOT = 0, nyTO = 0, allaDag = null, sitter150 = null;
  for (let d = 0; d < maxDagar; d++) {
    let nu = t0 + d * DAG;
    for (let o = 0; o < perDag; o++) {
      let svarade = 0;
      let ko = P.spridNya(P.omgang(P.kortForTecken(P.lattaForst(tecken), sparat.lador, nu), nu, kategorier));
      while (ko.length && svarade < 20) {
        const a = ko.shift();
        const riktning = P.riktningIOmgang(svarade, true);
        const ratt = slump() < pRatt;
        const n = P.kortNyckel(a.id, riktning);
        const k = n === a.id ? a : (sparat.lador.find((x) => x.id === n) || K.nyttKort(n, nu));
        sparat.lador = P.uppdateraLador(sparat.lador, K.svara(k, ratt, nu));
        // Tänkt ändring ("kopplad"): svaret på ord → tecken flyttar också grundkortet.
        if (kopplad && n !== a.id) sparat.lador = P.uppdateraLador(sparat.lador, K.svara(a, ratt, nu));
        if (riktning === 'ord-tecken') { if (a.ny) nyOT++; else repOT++; } else { if (a.ny) nyTO++; else repTO++; }
        svarade++; kort++; nu += 6000;
      }
      nu += 60000;
    }
    const grund = sparat.lador.filter((x) => !x.id.includes('|')).length;
    if (allaDag === null && grund >= 215) allaDag = d + 1;
    if (sitter150 === null && P.antalSomSitter(sparat.lador, tecken) >= 150) sitter150 = d + 1;
    if (allaDag !== null && sitter150 !== null) break;
  }
  return { pRatt, perDag, kopplad: !!kopplad, allaInfordaDag: allaDag, dag150Sitter: sitter150, kort, repTO, repOT, nyTO, nyOT };
}
const rader = [];
for (const kopplad of [false, true]) for (const perDag of [1, 2]) for (const p of [1, 0.9, 0.8]) rader.push(kor(p, perDag, 600, 11, kopplad));
console.table(rader);
