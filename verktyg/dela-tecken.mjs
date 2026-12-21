// L6: delar data/tecken.json i en fil per kategori: data/kategorier/<kategori>.json.
// Kategorierna och deras tecken står i data/omfang.json (kategorier[].tecken). Tecken som inte
// finns i någon kategori hamnar i 'ovrigt'. Receptens ordning följer kategorins lista.
// Körs med: node verktyg/dela-tecken.mjs
import { readFileSync, writeFileSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const rot = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const data = path.join(rot, 'data');

export function dela(tecken, omfang) {
  const filer = {};
  const tagna = new Set();
  for (const k of omfang.kategorier || []) {
    const ut = {};
    for (const id of k.tecken || []) {
      if (!Object.prototype.hasOwnProperty.call(tecken, id) || tagna.has(id)) continue;
      ut[id] = tecken[id];
      tagna.add(id);
    }
    filer[k.id] = ut;
  }
  const ovrigt = {};
  for (const id of Object.keys(tecken)) if (!tagna.has(id)) ovrigt[id] = tecken[id];
  filer.ovrigt = ovrigt;
  return filer;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const tecken = JSON.parse(readFileSync(path.join(data, 'tecken.json'), 'utf8'));
  const omfang = JSON.parse(readFileSync(path.join(data, 'omfang.json'), 'utf8'));
  const filer = dela(tecken, omfang);
  const mapp = path.join(data, 'kategorier');
  mkdirSync(mapp, { recursive: true });
  for (const f of readdirSync(mapp)) if (f.endsWith('.json')) rmSync(path.join(mapp, f));
  for (const [namn, recept] of Object.entries(filer)) {
    writeFileSync(path.join(mapp, namn + '.json'), JSON.stringify(recept, null, 1) +'\n');
  }
  console.log('Skrev ' + Object.keys(filer).length + ' filer i data/kategorier/');
}
