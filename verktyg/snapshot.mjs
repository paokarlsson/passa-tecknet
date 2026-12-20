// B21 (sprint 33): snapshot av nycklarna (keyframes) per tecken i data/tecken.json.
// `npm run snapshot` skriver test/fixtur/tecken-snapshot.json. test/snapshot.test.js jämför
// nuvarande nycklar med snapshoten och listar vilka tecken en motorändring påverkar.
// Sprint 36: forvaxlingar() varnar för tecken med olika glosa men samma nycklar (förväxlingsrisk).
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const require = createRequire(import.meta.url);
const ROT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export const SNAPSHOT = path.join(ROT, 'test', 'fixtur', 'tecken-snapshot.json');

// Motorn laddas som i de befintliga testerna: engine.js sätter globalThis.Tecken.
export function laddaMotor() {
  require(path.join(ROT, 'motor', 'engine.js'));
  return globalThis.Tecken;
}

export function lasRecept() {
  return JSON.parse(readFileSync(path.join(ROT, 'data', 'tecken.json'), 'utf8'));
}

// Tal avrundas till 6 decimaler (mikrometer) så att snapshoten inte beror på flyttalsbrus.
const avrunda = (v) => {
  if (typeof v === 'number') return Math.round(v * 1e6) / 1e6 || 0;
  if (Array.isArray(v)) return v.map(avrunda);
  if (v && typeof v === 'object') {
    const ut = {};
    for (const k of Object.keys(v).sort()) if (v[k] !== undefined) ut[k] = avrunda(v[k]);
    return ut;
  }
  return v;
};

// Nycklarna för ett tecken: hela tidslinjen från Tecken.kompilera, avrundad och med sorterade fält.
export function nycklar(Tecken, recept) {
  return avrunda(JSON.parse(JSON.stringify(Tecken.kompilera(recept))));
}

// Nycklar för alla tecken, sorterade på id.
export function allaNycklar(Tecken, recept = lasRecept()) {
  const ut = {};
  for (const id of Object.keys(recept).sort()) ut[id] = nycklar(Tecken, recept[id]);
  return ut;
}

// Vilka tecken har andra nycklar än i snapshoten (sorterad lista med id).
export function andradeTecken(fore, efter) {
  const id = [...new Set([...Object.keys(fore), ...Object.keys(efter)])].sort();
  return id.filter((k) => JSON.stringify(fore[k]) !== JSON.stringify(efter[k]));
}

// Platta ut nycklarna till en lista [sökväg, värde] i fast ordning (fälten är redan sorterade).
const platta = (v, vag = '', ut = []) => {
  if (Array.isArray(v)) v.forEach((x, i) => platta(x, `${vag}[${i}]`, ut));
  else if (v && typeof v === 'object') for (const k of Object.keys(v)) platta(v[k], `${vag}.${k}`, ut);
  else ut.push([vag, v]);
  return ut;
};

// Samma nycklar inom tolerans: samma fält i samma ordning, tal skiljer högst tol, övrigt lika.
const likaNycklar = (a, b, tol) => {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    const [va, xa] = a[i];
    const [vb, xb] = b[i];
    if (va !== vb) return false;
    if (typeof xa === 'number' && typeof xb === 'number') {
      if (!(Math.abs(xa - xb) <= tol)) return false;
    } else if (xa !== xb) return false;
  }
  return true;
};

// Förväxlingsvarning: par av tecken med olika glosa (ord) men samma nycklar inom tol.
// Deterministisk: tecknen gås igenom sorterade på id och listan sorteras på (a, b).
export function forvaxlingar(Tecken, recept = lasRecept(), tol = 1e-3) {
  const id = Object.keys(recept).sort();
  const glosa = (k) => (recept[k] && recept[k].ord) || k;
  // Glosan (ord) följer med i tidslinjen men är ingen rörelse, så den jämförs inte.
  const platt = id.map((k) => {
    const { ord, ...rorelse } = nycklar(Tecken, recept[k]);
    return platta(rorelse);
  });
  const ut = [];
  for (let i = 0; i < id.length; i++) {
    for (let j = i + 1; j < id.length; j++) {
      const ga = glosa(id[i]);
      const gb = glosa(id[j]);
      if (ga === gb) continue;
      if (!likaNycklar(platt[i], platt[j], tol)) continue;
      const [a, b] = [ga, gb].sort();
      ut.push({ a, b, varning: `${a} och ${b} har samma rörelse (förväxlingsrisk)` });
    }
  }
  return ut.sort((x, y) => (x.a < y.a ? -1 : x.a > y.a ? 1 : x.b < y.b ? -1 : x.b > y.b ? 1 : 0));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const Tecken = laddaMotor();
  const snap = allaNycklar(Tecken);
  writeFileSync(SNAPSHOT, JSON.stringify(snap, null, 1) + '\n');
  console.log(`Skrev ${path.relative(ROT, SNAPSHOT)} med ${Object.keys(snap).length} tecken.`);
  // Varningarna skrivs ut men ger ingen felkod.
  for (const f of forvaxlingar(Tecken)) console.warn(`Varning: ${f.varning}`);
}
