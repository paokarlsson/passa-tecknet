// Teckenkön (B30): kör lexikonkedjan utdrag -> sortering -> lex2recept -> validering
// utan nätverk och skriver planering/teckenko.md och en rad i planering/produktionslogg.csv.
// Källa: Svenskt teckenspråkslexikon, Stockholms universitet (teckensprakslexikon.su.se),
// CC BY-NC-SA 4.0. Alla recept är ogranskade utkast tills döva granskare godkänt dem.
//
// Användning: npm run tecken   (eller node verktyg/tecken.mjs)
// Källan väljs i ordningen: miljövariabeln LEXIKON_CSV, sedan LEXIKON_DUMP (sökvägen till
// den lokala lexikondumpen), sedan test/fixtur/lexikon-utdrag.csv. Ingen sökväg är hårdkodad.
// Väntar: tecken med en väntar-etikett (lucka Bnnn från lex2recept eller en öppen regelfråga, dvs.
// en symbolrad med fältet fraga och utan regel-ok vars forekomst innehåller tecknets lex-id).
// Väntande tecken skickas aldrig till agenten: agentko(resultat) returnerar bara fel-tecken.
// Körtiden mäts med performance.now() och skrivs i teckenko.md och på stdout.
// regel_tittar är summan av fältet ark i data/lexikon/symboler.json (0 om fältet saknas),
// enligt avtalet med B29. Symboler.json läses bara, den skrivs aldrig härifrån.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';
import { resolve, dirname, join, basename } from 'node:path';
import { createRequire } from 'node:module';
import { lasCsv, utdrag, PILOTLISTA } from './lexikon.mjs';
import { lex2recept } from './lex2recept.mjs';

const rot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const { valideraRecept } = require(join(rot, 'motor/validera.js'));

// Dumpsökvägen från miljön vid inläsning (tom sträng om den saknas); valjKalla läser miljön på nytt.
export const DUMP = process.env.LEXIKON_DUMP ?? '';
export const KALLVARIABLER = ['LEXIKON_CSV', 'LEXIKON_DUMP'];
export const FIXTUR = join(rot, 'test/fixtur/lexikon-utdrag.csv');
export const LOGGRUBRIK = 'datum;tecken;grona;vantar;fel;regel-tittar;tokens';
export const VANTARUBRIK = 'Väntar (skickas inte till agenten)';
export const MAXTID_MS = 60000;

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
export function oppnaFragor(symboler) {
  const ut = new Map();
  for (const r of symboler?.rader ?? []) {
    if (!String(r?.fraga ?? '').trim() || String(r?.['regel-ok'] ?? '').trim()) continue;
    for (const lex of r.forekomst ?? []) if (!ut.has(lex)) ut.set(lex, r);
  }
  return ut;
}

// Kön som exporteras till agenten: bara fel-tecken, aldrig väntande.
export function agentko(resultat) {
  const vantar = new Set((resultat?.vantarLista ?? []).map((r) => r.ord + '|' + r.lex));
  return (resultat?.felLista ?? []).filter((r) => !r.lucka && !vantar.has(r.ord + '|' + r.lex));
}

// Lägger till en loggrad i en loggtext. Gamla huvuden utan tokens uppgraderas (tomt tokens-fält
// på gamla rader) och en rad som är identisk med den senaste loggas inte igen.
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

const cell = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');

export function teckenkoMd({ kallnamn, grona, inteGrona, vantar, tidMs }) {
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
  ut.push('');
  return ut.join('\n');
}

// Kör hela kedjan. Returnerar { tecken, grona, vantar, fel, regelTittar, md, loggrad, tidMs,
// felLista, vantarLista, inteGrona }. tokens är 0 eftersom ingen agent körs härifrån.
export function korKedja({ kalla, symbolerSokvag, utKatalog, datum, tokens = 0 } = {}) {
  const start = performance.now();
  const kallfil = kalla ?? valjKalla();
  const symboler = JSON.parse(readFileSync(symbolerSokvag ?? join(rot, 'data/lexikon/symboler.json'), 'utf8'));
  const ut = utKatalog ?? join(rot, 'planering');
  const dag = datum ?? idag();

  const rader = lasCsv(readFileSync(kallfil, 'utf8'));
  const { traffar, saknas } = utdrag(rader, PILOTLISTA);
  const fragor = oppnaFragor(symboler);
  const grona = [], inteGrona = [], vantar = [], felLista = [];
  let fel = 0;
  for (const t of sortera(traffar)) {
    const r = lex2recept([t.id, t.transkription, t.ord], symboler);
    if (r.lucka) { vantar.push({ ord: t.ord, lex: t.id, lucka: r.lucka, orsak: r.orsak ?? '', matt: mattvarde({ lucka: r.lucka }) }); continue; }
    const fraga = fragor.get(t.id);
    if (fraga) { vantar.push({ ord: t.ord, lex: t.id, lucka: '', orsak: `${fraga.kod}: ${fraga.fraga}`, matt: 'ej mätt' }); continue; }
    const f = valideraRecept(t.ord + '-utkast', r);
    if (f.length) { fel++; const rad = { ord: t.ord, lex: t.id, orsak: f.join('; '), matt: mattvarde({ avvikelser: f.length }) }; inteGrona.push(rad); felLista.push(rad); continue; }
    grona.push({ ord: t.ord, lex: t.id });
  }
  for (const o of [...saknas].sort(jfr)) inteGrona.push({ ord: o, lex: '', orsak: 'saknas i källan', matt: mattvarde({ saknas: true }) });

  const tecken = traffar.length;
  const tittar = regelTittar(symboler);
  const loggrad = [dag, tecken, grona.length, vantar.length, fel, tittar, tokens].join(';');
  const tidMs = performance.now() - start;
  const md = teckenkoMd({ kallnamn: kallfil === FIXTUR ? 'test/fixtur/lexikon-utdrag.csv' : basename(kallfil), grona, inteGrona, vantar, tidMs });
  mkdirSync(ut, { recursive: true });
  writeFileSync(join(ut, 'teckenko.md'), md);
  const logg = join(ut, 'produktionslogg.csv');
  writeFileSync(logg, uppdateraLogg(existsSync(logg) ? readFileSync(logg, 'utf8') : '', loggrad));
  return { tecken, grona: grona.length, vantar: vantar.length, fel, regelTittar: tittar, md, loggrad, inteGrona, felLista, vantarLista: vantar, tidMs, kalla: kallfil };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const r = korKedja();
  console.log(`Teckenkö: ${r.tecken} tecken, ${r.grona} gröna, ${r.vantar} väntar, ${r.fel} med fel, regel_tittar ${r.regelTittar}.`);
  console.log(`Körtid: ${Math.round(r.tidMs)} ms (gräns ${MAXTID_MS / 1000} s). Till agenten: ${agentko(r).length} tecken.`);
  if (r.tidMs >= MAXTID_MS) process.exitCode = 1;
  console.log('Skrev planering/teckenko.md och en rad i planering/produktionslogg.csv.');
}
