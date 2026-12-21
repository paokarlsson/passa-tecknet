#!/usr/bin/env node
// Granskning-inläsning (F2): slår ihop delade granskningsfiler med data/granskning.json.
//
//   node verktyg/granskning-in.mjs fil1.json fil2.json        slår ihop och skriver målfilen
//   node verktyg/granskning-in.mjs --mal annan.json fil.json  använder en annan målfil
//   node verktyg/granskning-in.mjs --rattning [fil.json ...]  skriver ut underkända tecken med
//                                                             kommentarer (hand och mun) och
//                                                             skriver ingenting till målfilen
//
// Filerna kommer från Granska.exportera (app/granska.js). Sammanslagningen görs av
// Granska.slaIhop. Alla filer läses och kontrolleras innan något skrivs: en trasig fil ger
// ett fel och exit-kod 1, och målfilen lämnas orörd.

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const Granska = require('../app/granska.js');

const ROT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const STANDARDMAL = path.join(ROT, 'data', 'granskning.json');
const STATUSAR = ['utkast', 'granskat', 'godkant', 'underkant'];

/** Kontrollerar formatet { version: 1, tecken: { id: post } }. Kastar ett fel med filnamnet. */
export function kontrollera(g, namn) {
  const fel = (t) => new Error(namn + ': ' + t);
  if (!g || typeof g !== 'object' || Array.isArray(g)) throw fel('inte en granskning (förväntade ett objekt)');
  if (g.version !== 1) throw fel('version ' + JSON.stringify(g.version) + ' stöds inte, förväntade 1');
  if (!g.tecken || typeof g.tecken !== 'object' || Array.isArray(g.tecken)) throw fel('saknar "tecken"');
  for (const id of Object.keys(g.tecken)) {
    const p = g.tecken[id];
    if (!p || typeof p !== 'object' || Array.isArray(p)) throw fel('tecknet ' + JSON.stringify(id) + ' är ingen post');
    if (!STATUSAR.includes(p.status)) throw fel('tecknet ' + JSON.stringify(id) + ' har ogiltig status ' + JSON.stringify(p.status));
    if (p.historik !== undefined && !Array.isArray(p.historik)) throw fel('tecknet ' + JSON.stringify(id) + ' har ogiltig historik');
    if (p.mun !== undefined && (!p.mun || typeof p.mun !== 'object' || Array.isArray(p.mun))) throw fel('tecknet ' + JSON.stringify(id) + ' har ogiltig mun');
  }
  return g;
}

/** Läser och kontrollerar en granskningsfil. */
export function lasFil(fil) {
  let text;
  try {
    text = fs.readFileSync(fil, 'utf8');
  } catch (e) {
    throw new Error(fil + ': kan inte läsas (' + (e.code || e.message) + ')');
  }
  let g;
  try {
    g = JSON.parse(text);
  } catch (e) {
    throw new Error(fil + ': ogiltig JSON (' + e.message + ')');
  }
  return kontrollera(g, fil);
}

/** Slår ihop målfilen med indatafilerna. Skriver inget. */
export function slaIhopFiler(mal, filer) {
  const lista = [lasFil(mal), ...filer.map(lasFil)];
  return Granska.slaIhop(lista);
}

/** Underkända tecken: status underkant eller en mun som inte är ok. Sorterade på id. */
export function rattningslista(g) {
  const rader = [];
  for (const id of Object.keys(g.tecken).sort((a, b) => a.localeCompare(b, 'sv'))) {
    const p = g.tecken[id];
    const hand = p.status === 'underkant';
    const mun = !!p.mun && p.mun.ok === false;
    if (!hand && !mun) continue;
    rader.push({
      id,
      hand: hand ? { granskare: p.av || '', datum: p.datum || '', kommentar: p.kommentar || '' } : null,
      mun: mun ? { granskare: p.mun.av || '', datum: p.mun.datum || '', kommentar: p.mun.kommentar || '' } : null,
    });
  }
  return rader;
}

/** Rättningslistan som text. */
export function rattningstext(rader) {
  if (!rader.length) return 'Inga underkända tecken.\n';
  const ut = ['Underkända tecken (' + rader.length + '):', ''];
  for (const r of rader) {
    ut.push(r.id);
    if (r.hand) ut.push('  hand – granskare: ' + r.hand.granskare + (r.hand.datum ? ' (' + r.hand.datum + ')' : '') + ' – ' + r.hand.kommentar);
    if (r.mun) ut.push('  mun – granskare: ' + r.mun.granskare + (r.mun.datum ? ' (' + r.mun.datum + ')' : '') + ' – ' + r.mun.kommentar);
    ut.push('');
  }
  return ut.join('\n');
}

/** Tolkar argumenten. Kastar ett fel vid okänd flagga eller --mal utan värde. */
export function tolka(argv) {
  const ut = { mal: STANDARDMAL, rattning: false, filer: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--mal') {
      if (i + 1 >= argv.length) throw new Error('--mal kräver en filväg');
      ut.mal = path.resolve(argv[++i]);
    } else if (a === '--rattning') ut.rattning = true;
    else if (a.startsWith('--')) throw new Error('Okänd flagga ' + a);
    else ut.filer.push(a);
  }
  if (!ut.rattning && !ut.filer.length) throw new Error('Ange minst en granskningsfil att läsa in (eller --rattning)');
  return ut;
}

/** Kör verktyget. Returnerar { kod, ut } och skriver bara till målfilen vid lyckad inläsning. */
export function kor(argv) {
  try {
    const o = tolka(argv);
    const g = slaIhopFiler(o.mal, o.filer);
    if (o.rattning) return { kod: 0, ut: rattningstext(rattningslista(g)) };
    fs.writeFileSync(o.mal, JSON.stringify(g, null, 1) + '\n');
    return { kod: 0, ut: 'Läste in ' + o.filer.length + ' fil(er) till ' + o.mal + ' (' + Object.keys(g.tecken).length + ' tecken).\n' };
  } catch (e) {
    return { kod: 1, fel: 'Fel: ' + e.message + '\n' };
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const r = kor(process.argv.slice(2));
  if (r.ut) process.stdout.write(r.ut);
  if (r.fel) process.stderr.write(r.fel);
  process.exitCode = r.kod;
}
