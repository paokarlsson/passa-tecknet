// E16 (sprint 52): pilotens gröna tecken och deras tokens, och (med --skriv) införsel i
// data/tecken.json som ogranskade utkast.
// Kör samma kedja som npm run tecken (lex2recept + validering) mot lexikondumpen och lägger till
// de gröna recepten som saknas i data/tecken.json. Befintliga recept skrivs aldrig över.
// Varje nytt recept har lex (lexikon-id), så spelet visar utkastmärket (ingen post i
// data/granskning.json) och länken till teckensprakslexikon.su.se/ord/<lex>.
// Källa: Svenskt teckenspråkslexikon, Stockholms universitet, CC BY-NC-SA 4.0. Ogranskade utkast.
// Körning: LEXIKON_DUMP=<sökväg till lexicon-data.csv> node verktyg/pilot-till-tecken.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { lasCsv, utdrag, PILOTLISTA } from './lexikon.mjs';
import { lex2recept } from './lex2recept.mjs';
import { createRequire } from 'node:module';
import { valjKalla, oppnaFragor, FIXTUR } from './tecken.mjs';

const rot = join(dirname(fileURLToPath(import.meta.url)), '..');

// Ren funktion: lägger till gröna recept (lista med { ord, recept }) som saknas i tecken.
export function laggTillGrona(tecken, grona) {
  const ut = { ...tecken };
  const tillagda = [];
  for (const { ord, recept } of grona) {
    if (Object.hasOwn(ut, ord)) continue;
    ut[ord] = recept;
    tillagda.push(ord);
  }
  return { tecken: ut, tillagda };
}

const { valideraRecept } = createRequire(import.meta.url)(join(rot, 'motor/validera.js'));

// Pilotens gröna recept, med samma regler som korKedja i tecken.mjs: ingen lucka, ingen
// öppen regelfråga och inga valideringsfel.
export function gronaRecept(rader, symboler) {
  const fragor = oppnaFragor(symboler);
  const ut = [];
  for (const t of utdrag(rader, PILOTLISTA).traffar) {
    const r = lex2recept([t.id, t.transkription, t.ord], symboler);
    if (r.lucka || fragor.get(t.id) || valideraRecept(t.ord + '-utkast', r).length) continue;
    ut.push({ ord: t.ord, recept: r });
  }
  return ut;
}

// Tokens i ett recept: textlängden i kompakt JSON delat med 4, uppåt avrundat (en vanlig
// tumregel för språkmodellstokens). Ingen agent körs i kedjan, så tokens i produktionsloggen
// mäts som storleken på de färdiga recepten i stället.
export function receptTokens(recept) {
  return Math.ceil(JSON.stringify(recept).length / 4);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const kalla = valjKalla();
  if (kalla === FIXTUR) { console.error('Ange LEXIKON_DUMP (lexicon-data.csv). Dumpen checkas aldrig in.'); process.exit(1); }
  const symboler = JSON.parse(readFileSync(join(rot, 'data/lexikon/symboler.json'), 'utf8'));
  const grona = gronaRecept(lasCsv(readFileSync(kalla, 'utf8')), symboler);
  const tokens = grona.reduce((s, g) => s + receptTokens(g.recept), 0);
  console.log(`Gröna pilottecken: ${grona.length}. Tokens i recepten: ${tokens} (${Math.round(tokens / Math.max(1, grona.length))} per tecken).`);
  if (process.argv.includes('--skriv')) {
    // Skriver in de gröna recept som saknas i data/tecken.json. Sprint 52: körs inte än, eftersom
    // kategorierna, granskningen och kontrolltesterna förutsätter de 6 handgjorda recepten.
    const fil = join(rot, 'data/tecken.json');
    const { tecken, tillagda } = laggTillGrona(JSON.parse(readFileSync(fil, 'utf8')), grona);
    writeFileSync(fil, JSON.stringify(tecken, null, 1) + '\n');
    console.log(`Tillagda i data/tecken.json: ${tillagda.length} (${tillagda.join(', ')}).`);
  }
}
