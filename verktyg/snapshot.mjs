// B21 (sprint 33): snapshot av nycklarna (keyframes) per tecken i data/tecken.json.
// `npm run snapshot` skriver test/fixtur/tecken-snapshot.json. test/snapshot.test.js jämför
// nuvarande nycklar med snapshoten och listar vilka tecken en motorändring påverkar.
// Förväxlingsvarningen (B21:s sista 0,3) ingår inte än.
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

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const Tecken = laddaMotor();
  const snap = allaNycklar(Tecken);
  writeFileSync(SNAPSHOT, JSON.stringify(snap, null, 1) + '\n');
  console.log(`Skrev ${path.relative(ROT, SNAPSHOT)} med ${Object.keys(snap).length} tecken.`);
}
