// Teckenkön (B30): kör lexikonkedjan utdrag -> sortering -> lex2recept -> validering
// utan nätverk och skriver planering/teckenko.md och en rad i planering/produktionslogg.csv.
// Källa: Svenskt teckenspråkslexikon, Stockholms universitet (teckensprakslexikon.su.se),
// CC BY-NC-SA 4.0. Alla recept är ogranskade utkast tills döva granskare godkänt dem.
//
// Användning: npm run tecken   (eller node verktyg/tecken.mjs)
//             npm run tecken -- --fixvarv   (E3, sprint 41: ett fixvarv, högst 1 per körning)
// Fixvarvet skriver en agentrapport i textform för tecknen i agentko() (avsnittet '## Fixvarv' i
// teckenko.md och på stdout). Inget agentanrop görs härifrån. Väntande tecken parkeras per
// lucka-kod i avsnittet '## Parkerade (lucka-kod)'. Handskrivna avsnitt som börjar med
// '## Pilotrapport' förs över oförändrade när teckenko.md skrivs om.
// Källan väljs i ordningen: miljövariabeln LEXIKON_CSV, sedan LEXIKON_DUMP (sökvägen till
// den lokala lexikondumpen), sedan test/fixtur/lexikon-utdrag.csv. Ingen sökväg är hårdkodad.
// Väntar: tecken med en väntar-etikett (lucka Bnnn från lex2recept eller en öppen regelfråga, dvs.
// en symbolrad med fältet fraga och utan regel-ok vars forekomst innehåller tecknets lex-id).
// Väntande tecken skickas aldrig till agenten: agentko(resultat) returnerar bara fel-tecken.
// Körtiden mäts med performance.now() och skrivs i teckenko.md och på stdout.
// regel_tittar är summan av fältet ark i data/lexikon/symboler.json (0 om fältet saknas),
// enligt avtalet med B29. Symboler.json läses bara, den skrivs aldrig härifrån.
// Täckning (B39): finns den lokala lexikondumpen (miljövariabeln LEXIKON_DUMP eller
// LEXIKON_CSV, som inte är fixturen) skrivs 'Täckning: X av Y (Z %)', alltså andelen av
// lexikonets tecken där alla symboler har en rad utan lucka, och de 10 vanligaste
// symbolerna som saknas. Utan dump hoppas steget tyst över. Dumpen checkas aldrig in.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';
import { resolve, dirname, join, basename } from 'node:path';
import { createRequire } from 'node:module';
import { lasCsv, utdrag, PILOTLISTA, tackning, tackningsrad } from './lexikon.mjs';
import { lex2recept } from './lex2recept.mjs';

const rot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const { valideraRecept } = require(join(rot, 'motor/validera.js'));

// Dumpsökvägen från miljön vid inläsning (tom sträng om den saknas); valjKalla läser miljön på nytt.
export const DUMP = process.env.LEXIKON_DUMP ?? '';
export const KALLVARIABLER = ['LEXIKON_CSV', 'LEXIKON_DUMP'];
export const FIXTUR = join(rot, 'test/fixtur/lexikon-utdrag.csv');
export const LOGGRUBRIK = 'datum;tecken;grona;vantar;fel;regel-tittar;tokens;fixvarv;tokens_per_tecken;andel_grona_utan_ai';

// Tokens per färdigt (grönt) tecken, '-' när inga tecken är färdiga.
export function tokensPerTecken(tokens, grona) {
  return grona > 0 ? String(Math.round(Number(tokens) / grona)) : '-';
}

// Andel gröna utan agentanrop av alla tecken, med två decimaler ('-' utan tecken).
export function andelGronaUtanAi(gronaUtanAi, tecken) {
  return tecken > 0 ? (gronaUtanAi / tecken).toFixed(2) : '-';
}
export const PARKERADRUBRIK = 'Parkerade (lucka-kod)';
export const TOM_KO = 'Inga tecken till agenten (fixvarv 1 tomt)';
export const SKYDDADE = ['## Pilotrapport'];
export const VANTARUBRIK = 'Väntar (skickas inte till agenten)';
export const MAXTID_MS = 60000;

// B36: raden för andelen omvandlade tecken i urvalet, t.ex. 'omvandlade utan AI: 4 av 24 (16,7 %)'.
function procent(x, n) {
  return n ? (Math.round((1000 * x) / n) / 10).toFixed(1).replace('.', ',') : '0,0';
}
export function omvandladeRad(x, n, fore = null) {
  const rad = `omvandlade utan AI: ${x} av ${n} (${procent(x, n)} %)`;
  return fore === null ? rad : `${rad}, före B36 (ett segment): ${fore} av ${n} (${procent(fore, n)} %)`;
}

export function valjKalla(miljo = process.env) {
  for (const namn of KALLVARIABLER) {
    const fil = miljo[namn];
    if (fil && existsSync(fil)) return fil;
  }
  return FIXTUR;
}

// Mätvärde för ett tecken som inte är grönt: antal avvikelser, 'ej mätt' eller 'lucka <id>'.
export function mattvarde({ avvikelser, saknas, lucka } = {}) {
  if (lucka) return `lucka ${lucka}`;
  if (saknas) return 'ej mätt';
  const n = avvikelser ?? 0;
  return `${n} ${n === 1 ? 'avvikelse' : 'avvikelser'}`;
}

const idag = () => new Date().toISOString().slice(0, 10);
const jfr = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

// Stabil sortering på glosa och sedan lex-id (kodpunktsordning, oberoende av locale).
export function sortera(traffar) {
  return traffar
    .map((t, i) => ({ t, i }))
    .sort((a, b) => jfr(a.t.ord, b.t.ord) || jfr(a.t.id, b.t.id) || a.i - b.i)
    .map((x) => x.t);
}

// Summan av ark i symboler.json; rader utan heltalsfältet ark räknas som 0.
export function regelTittar(symboler) {
  return (symboler?.rader ?? []).reduce((s, r) => s + (Number.isInteger(r?.ark) && r.ark > 0 ? r.ark : 0), 0);
}

// Öppna regelfrågor per lex-id: symbolrader med fraga men utan regel-ok.
// E4 (sprint 72): avgränsare (token { avgr: true }, t.ex. U+10C97C) parkerar aldrig ett tecken.
// B36 delar redan transkriptionen i segment vid avgränsaren, så frågan väntar inte på någon
// regel. Förut fylldes forekomst på avgränsarraden och 9 av pilotens gröna tecken parkerades.
export function oppnaFragor(symboler) {
  const ut = new Map();
  for (const r of symboler?.rader ?? []) {
    if (!String(r?.fraga ?? '').trim() || String(r?.['regel-ok'] ?? '').trim()) continue;
    if (r?.token?.avgr) continue;
    for (const lex of r.forekomst ?? []) if (!ut.has(lex)) ut.set(lex, r);
  }
  return ut;
}

// Kön som exporteras till agenten: bara fel-tecken, aldrig väntande.
export function agentko(resultat) {
  const vantar = new Set((resultat?.vantarLista ?? []).map((r) => r.ord + '|' + r.lex));
  return (resultat?.felLista ?? []).filter((r) => !r.lucka && !vantar.has(r.ord + '|' + r.lex));
}

// Lägger till en loggrad i en loggtext. Gamla huvuden (utan tokens eller utan de två sista
// kolumnerna) skrivs om till LOGGRUBRIK och gamla rader fylls med tomma fält. En rad som är
// identisk med den senaste loggas inte igen.
export function uppdateraLogg(text, rad) {
  const rader = String(text ?? '').split('\n').map((l) => l.trimEnd()).filter(Boolean);
  const kropp = rader.length && rader[0].startsWith('datum;') ? rader.slice(1) : rader;
  const ncol = LOGGRUBRIK.split(';').length;
  const ut = [];
  for (const l of kropp) {
    const f = l.split(';');
    while (f.length < ncol) f.push('');
    const ny = f.join(';');
    if (ut[ut.length - 1] !== ny) ut.push(ny);
  }
  if (ut[ut.length - 1] !== rad) ut.push(rad);
  return [LOGGRUBRIK, ...ut].join('\n') + '\n';
}

// Grupperar väntande tecken per lucka-kod (regelfrågor under koden 'regelfråga') till rader
// { kod, orsak, antal, tecken[] }, sorterade på antal (fallande) och sedan kod.
export function parkera(vantarLista) {
  const grupper = new Map();
  for (const r of vantarLista ?? []) {
    const kod = r.lucka || 'regelfråga';
    const orsak = r.lucka ? String(r.orsak ?? '').replace(/\s*U\+[0-9A-F]+/gi, '').trim() : 'öppen regelfråga';
    const g = grupper.get(kod) ?? { kod, orsaker: [], antal: 0, tecken: [] };
    if (orsak && !g.orsaker.includes(orsak)) g.orsaker.push(orsak);
    g.antal++;
    g.tecken.push(r.ord);
    grupper.set(kod, g);
  }
  return [...grupper.values()]
    .map(({ kod, orsaker, antal, tecken }) => ({ kod, orsak: orsaker.join('; '), antal, tecken }))
    .sort((a, b) => b.antal - a.antal || jfr(a.kod, b.kod));
}

// Agentrapport i textform för ett fixvarv: glosa, id, mätvärde och avvikelserna rad för rad.
export function agentrapport(ko) {
  if (!ko?.length) return TOM_KO;
  const ut = [`Till agenten (fixvarv 1): ${ko.length} tecken.`];
  for (const r of ko) {
    ut.push('', `### ${r.ord} (${r.lex || 'inget id'})`, `Mätvärde: ${r.matt ?? 'ej mätt'}`);
    for (const a of r.avvikelser ?? String(r.orsak ?? '').split('; ').filter(Boolean)) ut.push(`* ${a}`);
  }
  return ut.join('\n');
}

// Plockar ut handskrivna avsnitt (rubrik på nivå 2 som börjar med något i SKYDDADE) ur en
// befintlig teckenko.md. Varje avsnitt sträcker sig till nästa '## ' eller filslut.
export function skyddadeAvsnitt(text) {
  const rader = String(text ?? '').split('\n');
  const ut = [];
  let aktuell = null;
  for (const l of rader) {
    if (/^## /.test(l)) {
      if (aktuell) ut.push(aktuell.join('\n').trimEnd());
      aktuell = SKYDDADE.some((p) => l.startsWith(p)) ? [l] : null;
    } else if (aktuell) aktuell.push(l);
  }
  if (aktuell) ut.push(aktuell.join('\n').trimEnd());
  return ut;
}

const cell = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');

export function teckenkoMd({ kallnamn, grona, inteGrona, vantar, tidMs, fixvarv, bevarade = [] }) {
  const ut = [
    '# Teckenkö (B30)',
    '',
    'Källa: Svenskt teckenspråkslexikon, Stockholms universitet (teckensprakslexikon.su.se), CC BY-NC-SA 4.0.',
    'Maskinomvandlade recept. Alla tecken är ogranskade utkast tills döva granskare godkänt dem.',
    '',
    `Genererad av \`npm run tecken\` (verktyg/tecken.mjs) från ${kallnamn}. Gröna tecken: ${grona.length}.`,
    ...(tidMs === undefined ? [] : [`Körtid: ${Math.round(tidMs)} ms (gräns ${MAXTID_MS / 1000} s).`]),
    '',
    '## Inte gröna',
    '',
  ];
  if (inteGrona.length) {
    ut.push('| Glosa | Lex-id | Orsak | Mätvärde |', '| --- | --- | --- | --- |');
    for (const r of inteGrona) ut.push(`| ${cell(r.ord)} | ${cell(r.lex)} | ${cell(r.orsak)} | ${cell(r.matt ?? 'ej mätt')} |`);
  } else ut.push('Inga.');
  ut.push('', `## ${VANTARUBRIK}`, '');
  if (vantar.length) for (const r of vantar) ut.push(`- ${r.ord} (${r.lex}): ${r.lucka ? 'lucka ' + r.lucka : 'regelfråga'}${r.orsak ? ', ' + r.orsak : ''} (mätvärde: ej mätt)`);
  else ut.push('Inga.');
  const park = parkera(vantar);
  ut.push('', `## ${PARKERADRUBRIK}`, '');
  if (park.length) {
    ut.push('| Lucka-kod | Orsak | Antal | Tecken |', '| --- | --- | --- | --- |');
    for (const p of park) ut.push(`| ${cell(p.kod)} | ${cell(p.orsak)} | ${p.antal} | ${cell(p.tecken.join(', '))} |`);
    ut.push(`| Summa |  | ${vantar.length} |  |`);
  } else ut.push('Inga.');
  if (fixvarv !== undefined) ut.push('', '## Fixvarv', '', fixvarv);
  for (const a of bevarade) ut.push('', a);
  ut.push('');
  return ut.join('\n');
}

// Kör hela kedjan. Returnerar { tecken, grona, vantar, fel, regelTittar, md, loggrad, tidMs,
// felLista, vantarLista, inteGrona }. tokens är 0 eftersom ingen agent körs härifrån.
export function korKedja({ kalla, symbolerSokvag, utKatalog, datum, tokens = 0, fixvarv = false } = {}) {
  const start = performance.now();
  const kallfil = kalla ?? valjKalla();
  const symboler = JSON.parse(readFileSync(symbolerSokvag ?? join(rot, 'data/lexikon/symboler.json'), 'utf8'));
  const ut = utKatalog ?? join(rot, 'planering');
  const dag = datum ?? idag();

  const rader = lasCsv(readFileSync(kallfil, 'utf8'));
  const { traffar, saknas } = utdrag(rader, PILOTLISTA);
  const fragor = oppnaFragor(symboler);
  const grona = [], inteGrona = [], vantar = [], felLista = [];
  let omvandladeFore = 0; // B36: samma urval före segmentdelningen
  let fel = 0;
  for (const t of sortera(traffar)) {
    const r = lex2recept([t.id, t.transkription, t.ord], symboler);
    if (!lex2recept([t.id, t.transkription, t.ord], symboler, { segment: false }).lucka) omvandladeFore++;
    if (r.lucka) { vantar.push({ ord: t.ord, lex: t.id, lucka: r.lucka, orsak: r.orsak ?? '', matt: mattvarde({ lucka: r.lucka }) }); continue; }
    const fraga = fragor.get(t.id);
    if (fraga) { vantar.push({ ord: t.ord, lex: t.id, lucka: '', orsak: `${fraga.kod}: ${fraga.fraga}`, matt: 'ej mätt' }); continue; }
    const f = valideraRecept(t.ord + '-utkast', r);
    if (f.length) { fel++; const rad = { ord: t.ord, lex: t.id, avvikelser: f, orsak: f.join('; '), matt: mattvarde({ avvikelser: f.length }) }; inteGrona.push(rad); felLista.push(rad); continue; }
    grona.push({ ord: t.ord, lex: t.id });
  }
  for (const o of [...saknas].sort(jfr)) inteGrona.push({ ord: o, lex: '', orsak: 'saknas i källan', matt: mattvarde({ saknas: true }) });

  const tecken = traffar.length;
  const tittar = regelTittar(symboler);
  const fixvarvAntal = fixvarv ? 1 : 0; // högst ett fixvarv per körning
  // Ingen agent körs härifrån, så alla gröna tecken är gröna utan AI.
  const loggrad = [dag, tecken, grona.length, vantar.length, fel, tittar, tokens, fixvarvAntal,
    tokensPerTecken(tokens, grona.length), andelGronaUtanAi(grona.length, tecken)].join(';');
  const ko = agentko({ felLista, vantarLista: vantar });
  const rapport = fixvarv ? agentrapport(ko) : undefined;
  const tidMs = performance.now() - start;
  const kofil = join(ut, 'teckenko.md');
  const bevarade = skyddadeAvsnitt(existsSync(kofil) ? readFileSync(kofil, 'utf8') : '');
  const md = teckenkoMd({ kallnamn: kallfil === FIXTUR ? 'test/fixtur/lexikon-utdrag.csv' : basename(kallfil), grona, inteGrona, vantar, tidMs, fixvarv: rapport, bevarade });
  mkdirSync(ut, { recursive: true });
  writeFileSync(kofil, md);
  const logg = join(ut, 'produktionslogg.csv');
  writeFileSync(logg, uppdateraLogg(existsSync(logg) ? readFileSync(logg, 'utf8') : '', loggrad));
  // B36: omvandlade = tecken som lex2recept gav ett recept (ingen lucka), utan AI.
  const omvandlade = tecken - vantar.filter((v) => v.lucka).length;
  return { omvandlade, omvandladeFore, rapport, fixvarv: fixvarvAntal, parkerade: parkera(vantar), tecken, grona: grona.length, vantar: vantar.length, fel, regelTittar: tittar, md, loggrad, inteGrona, felLista, vantarLista: vantar, tidMs, kalla: kallfil };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const r = korKedja({ fixvarv: process.argv.includes('--fixvarv') });
  console.log(`Teckenkö: ${r.tecken} tecken, ${r.grona} gröna, ${r.vantar} väntar, ${r.fel} med fel, regel_tittar ${r.regelTittar}.`);
  console.log(omvandladeRad(r.omvandlade, r.tecken, r.omvandladeFore));
  console.log(`Körtid: ${Math.round(r.tidMs)} ms (gräns ${MAXTID_MS / 1000} s). Till agenten: ${agentko(r).length} tecken.`);
  if (r.rapport !== undefined) console.log(`\nFixvarv (agentrapport):\n${r.rapport}\n`);
  for (const p of r.parkerade) console.log(`Parkerad ${p.kod}: ${p.antal} (${p.tecken.join(', ')})`);
  if (r.tidMs >= MAXTID_MS) process.exitCode = 1;
  console.log('Skrev planering/teckenko.md och en rad i planering/produktionslogg.csv.');
  const dump = valjKalla();
  if (dump !== FIXTUR) {
    const symboler = JSON.parse(readFileSync(join(rot, 'data/lexikon/symboler.json'), 'utf8'));
    const t = tackning(lasCsv(readFileSync(dump, 'utf8')), symboler);
    console.log(tackningsrad(t));
    console.log('Vanligast saknade: ' + t.saknas.slice(0, 10).map(([k, n]) => `${k} (${n})`).join(', '));
  }
}
