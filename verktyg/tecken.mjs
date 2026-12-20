// Teckenkön (B30): kör lexikonkedjan utdrag -> sortering -> lex2recept -> validering
// utan nätverk och skriver planering/teckenko.md och en rad i planering/produktionslogg.csv.
// Källa: Svenskt teckenspråkslexikon, Stockholms universitet (teckensprakslexikon.su.se),
// CC BY-NC-SA 4.0. Alla recept är ogranskade utkast tills döva granskare godkänt dem.
//
// Användning: npm run tecken   (eller node verktyg/tecken.mjs)
// Källan är den lokala lexikondumpen om den finns (miljövariabeln LEXIKON_CSV eller
// scratchpad-sökvägen nedan), annars test/fixtur/lexikon-utdrag.csv.
// regel_tittar är summan av fältet ark i data/lexikon/symboler.json (0 om fältet saknas),
// enligt avtalet med B29. Symboler.json läses bara, den skrivs aldrig härifrån.
import { readFileSync, writeFileSync, existsSync, mkdirSync, appendFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve, dirname, join, basename } from 'node:path';
import { createRequire } from 'node:module';
import { lasCsv, utdrag, PILOTLISTA } from './lexikon.mjs';
import { lex2recept } from './lex2recept.mjs';

const rot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const { valideraRecept } = require(join(rot, 'motor/validera.js'));

export const DUMP = '/tmp/claude-0/s/110202904289/scratchpad/lexikon/lexicon-data.csv';
export const FIXTUR = join(rot, 'test/fixtur/lexikon-utdrag.csv');
export const LOGGRUBRIK = 'datum;tecken;grona;vantar;fel;regel-tittar';
export const VANTARUBRIK = 'Väntar (skickas aldrig till agenten)';

export function valjKalla() {
  const env = process.env.LEXIKON_CSV;
  if (env && existsSync(env)) return env;
  if (existsSync(DUMP)) return DUMP;
  return FIXTUR;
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

const cell = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');

export function teckenkoMd({ kallnamn, grona, inteGrona, vantar }) {
  const ut = [
    '# Teckenkö (B30)',
    '',
    'Källa: Svenskt teckenspråkslexikon, Stockholms universitet (teckensprakslexikon.su.se), CC BY-NC-SA 4.0.',
    'Maskinomvandlade recept. Alla tecken är ogranskade utkast tills döva granskare godkänt dem.',
    '',
    `Genererad av \`npm run tecken\` (verktyg/tecken.mjs) från ${kallnamn}. Gröna tecken: ${grona.length}.`,
    '',
    '## Inte gröna',
    '',
  ];
  if (inteGrona.length) {
    ut.push('| Glosa | Lex-id | Orsak |', '| --- | --- | --- |');
    for (const r of inteGrona) ut.push(`| ${cell(r.ord)} | ${cell(r.lex)} | ${cell(r.orsak)} |`);
  } else ut.push('Inga.');
  ut.push('', `## ${VANTARUBRIK}`, '');
  if (vantar.length) for (const r of vantar) ut.push(`- ${r.ord} (${r.lex}): lucka ${r.lucka}${r.orsak ? ', ' + r.orsak : ''}`);
  else ut.push('Inga.');
  ut.push('');
  return ut.join('\n');
}

// Kör hela kedjan. Returnerar { tecken, grona, vantar, fel, regelTittar, md, loggrad }.
export function korKedja({ kalla, symbolerSokvag, utKatalog, datum } = {}) {
  const kallfil = kalla ?? valjKalla();
  const symboler = JSON.parse(readFileSync(symbolerSokvag ?? join(rot, 'data/lexikon/symboler.json'), 'utf8'));
  const ut = utKatalog ?? join(rot, 'planering');
  const dag = datum ?? idag();

  const rader = lasCsv(readFileSync(kallfil, 'utf8'));
  const { traffar, saknas } = utdrag(rader, PILOTLISTA);
  const grona = [], inteGrona = [], vantar = [];
  let fel = 0;
  for (const t of sortera(traffar)) {
    const r = lex2recept([t.id, t.transkription, t.ord], symboler);
    if (r.lucka) { vantar.push({ ord: t.ord, lex: t.id, lucka: r.lucka, orsak: r.orsak ?? '' }); continue; }
    const f = valideraRecept(t.ord + '-utkast', r);
    if (f.length) { fel++; inteGrona.push({ ord: t.ord, lex: t.id, orsak: f.join('; ') }); continue; }
    grona.push({ ord: t.ord, lex: t.id });
  }
  for (const o of [...saknas].sort(jfr)) inteGrona.push({ ord: o, lex: '', orsak: 'saknas i källan' });

  const md = teckenkoMd({ kallnamn: kallfil === FIXTUR ? 'test/fixtur/lexikon-utdrag.csv' : basename(kallfil), grona, inteGrona, vantar });
  mkdirSync(ut, { recursive: true });
  writeFileSync(join(ut, 'teckenko.md'), md);

  const tecken = traffar.length;
  const tittar = regelTittar(symboler);
  const loggrad = [dag, tecken, grona.length, vantar.length, fel, tittar].join(';');
  const logg = join(ut, 'produktionslogg.csv');
  if (!existsSync(logg)) writeFileSync(logg, LOGGRUBRIK + '\n');
  appendFileSync(logg, loggrad + '\n');
  return { tecken, grona: grona.length, vantar: vantar.length, fel, regelTittar: tittar, md, loggrad };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const r = korKedja();
  console.log(`Teckenkö: ${r.tecken} tecken, ${r.grona} gröna, ${r.vantar} väntar, ${r.fel} med fel, regel_tittar ${r.regelTittar}.`);
  console.log('Skrev planering/teckenko.md och en rad i planering/produktionslogg.csv.');
}
