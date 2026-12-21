// A11: ger varje recept i data/tecken.json som saknar fältet mun en munbild ur ordet
// (Munbild.franOrd i motor/munbild.js) och markerar den som utkast med "munKalla": "auto".
// Recept som redan har mun rörs inte. Går att köra igen: recept med mun hoppas över, och
// därmed ändras inget vid en andra körning. Delar sedan om data/kategorier/ (dela-tecken.mjs).
// Körs med: node verktyg/munbild-fyll.mjs
import { readFileSync, writeFileSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { dela } from './dela-tecken.mjs';

const rot = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const data = path.join(rot, 'data');
const Munbild = createRequire(import.meta.url)('../motor/munbild.js');

export function harMun(r) {
  return r.mun !== undefined && r.mun !== null;
}

// Ger ett nytt recept där mun och munKalla står direkt efter ord/lex (samma plats som mun
// har i de handgjorda recepten). Receptet utan ord eller med mun returneras oförändrat.
export function fyllMun(recept) {
  if (!recept || typeof recept.ord !== 'string' || recept.ord.trim() === '' || harMun(recept)) return recept;
  const ut = {};
  let lagt = false;
  const lagg = () => { ut.mun = Munbild.franOrd(recept.ord); ut.munKalla = 'auto'; lagt = true; };
  for (const [k, v] of Object.entries(recept)) {
    ut[k] = v;
    if (!lagt && k === 'lex') lagg();
  }
  if (!lagt) {
    // Utan lex: lägg efter ord.
    const om = {};
    for (const [k, v] of Object.entries(ut)) {
      om[k] = v;
      if (k === 'ord') { om.mun = Munbild.franOrd(recept.ord); om.munKalla = 'auto'; }
    }
    return om;
  }
  return ut;
}

export function fyllAlla(tecken) {
  const ut = {};
  for (const [id, r] of Object.entries(tecken)) ut[id] = fyllMun(r);
  return ut;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const fil = path.join(data, 'tecken.json');
  const tecken = JSON.parse(readFileSync(fil, 'utf8'));
  const nya = fyllAlla(tecken);
  const antal = Object.keys(nya).filter((id) => nya[id] !== tecken[id]).length;
  writeFileSync(fil, JSON.stringify(nya, null, 1) + '\n');

  const omfang = JSON.parse(readFileSync(path.join(data, 'omfang.json'), 'utf8'));
  const filer = dela(nya, omfang);
  const mapp = path.join(data, 'kategorier');
  mkdirSync(mapp, { recursive: true });
  for (const f of readdirSync(mapp)) if (f.endsWith('.json')) rmSync(path.join(mapp, f));
  for (const [namn, recept] of Object.entries(filer)) {
    writeFileSync(path.join(mapp, namn + '.json'), JSON.stringify(recept, null, 1) + '\n');
  }
  console.log('Fyllde mun på ' + antal + ' recept. Skrev ' + Object.keys(filer).length + ' filer i data/kategorier/');
}
