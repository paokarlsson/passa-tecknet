#!/usr/bin/env node
// Tåget: levererar var tionde minut det som är klart och grönt.
//
//   node verktyg/tag.mjs                 en körning: 6 tåg med 10 minuter emellan, 2 spår
//   node verktyg/tag.mjs --planera       låt bara projektledaren fylla kön, bygg och pusha ingenting
//   node verktyg/tag.mjs --tag 3 --spar 1 --ingen-push
//
// Flaggor:
//   --tag N              antal tåg (6)
//   --minuter M          minuter mellan tågen (10)
//   --spar N             utvecklare som arbetar samtidigt (2)
//   --tidsgrans M        minuter en punkt får ta innan den avbryts och räknas som för stor (2 × minuter)
//   --max-usd X          sluta starta agenter när kostnaden enligt CLI:n når X
//   --ingen-push         leverera bara lokalt på grenen
//   --utan-granskning    hoppa över granskaren i slutet
//   --modell-pl, --modell-utv, --modell-svar, --modell-granskare   modell per roll
//   --modell M           samma modell för alla roller (till exempel opus)
//   --effort N           ansträngning för alla roller: low, medium, high, xhigh eller max (CLI:ns förval)
//   --effort-pl, --effort-utv, --effort-svar, --effort-granskare   ansträngning per roll, går före --effort
//
// Stoppa mjukt: touch .tag/stopp. Då startas inga nya punkter, de pågående levereras, granskaren läser
// och ett sluttåg testar och pushar. Ctrl-C avbryter direkt och lägger påbörjade punkter tillbaka i kön.
//
// Så hänger det ihop:
//   Kön              planering/ko.json. Ordningen är prioriteten. Se verktyg/ko.mjs.
//   Projektledaren   fyller kön när den håller på att ta slut: bedömer storlek, delar och slår ihop.
//                    Läser bara, och lämnar en plan som kontrolleras av skript innan den läggs in.
//   Spåren           en utvecklare per spår tar punkt efter punkt, i en egen arbetskopia under .tag/.
//                    Varje punkt får en ny agent med liten kontext. Agenten committar inte.
//   Grinden          efter varje punkt kör skriptet punktens tester. Grönt: commit och in på grenen.
//   Tåget            var M:e minut: hela sviten i en egen arbetskopia, och push om den är grön.
//                    Finns inget nytt går tåget tomt, och det kostar ingenting.
//   Granskaren       läser hela körningens diff i slutet. Det den hittar blir nya punkter i kön.
//
// Alla agenter startas med claude -p utan anslutna tjänster, skills och inställningsfiler, och med en
// egen kort systemprompt. Mätningen kommer ur CLI:ns svar och sparas i planering/tagkorningar/.
//
// Miljövariabler: TAG_CLAUDE (sökväg till CLI:n), TAG_INSTALLNINGAR (värde till --setting-sources,
// tomt som förval; sätt user om din inloggning ligger i ~/.claude/settings.json).
import { spawn, execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, appendFileSync, existsSync, mkdirSync, symlinkSync, rmSync, statSync, readdirSync } from 'node:fs';
import { join, dirname, resolve, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { korTester } from './testa.mjs';
import * as KO from './ko.mjs';

const ROT = join(dirname(fileURLToPath(import.meta.url)), '..');
const TAGDIR = join(ROT, '.tag');
const STOPPFIL = join(TAGDIR, 'stopp');

// ------------------------------------------------------------------ inställningar
const argv = process.argv.slice(2);
const flagga = (namn) => argv.includes(`--${namn}`);
const varde = (namn, forval) => { const i = argv.indexOf(`--${namn}`); return i !== -1 && argv[i + 1] !== undefined ? argv[i + 1] : forval; };
const tal = (namn, forval) => { const v = Number(varde(namn, forval)); if (!Number.isFinite(v) || v <= 0) throw new Error(`--${namn} ska vara ett tal över noll`); return v; };

if (flagga('hjalp') || flagga('help')) {
  const rader = readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1);
  console.log(rader.slice(0, rader.findIndex((r) => !r.startsWith('//'))).map((r) => r.replace(/^\/\/ ?/, '')).join('\n'));
  process.exit(0);
}

const MINUTER = tal('minuter', 10);
const K = {
  minuter: MINUTER,
  tag: Math.round(tal('tag', 6)),
  spar: Math.round(tal('spar', 2)),
  tidsgrans: tal('tidsgrans', 2 * MINUTER),
  maxUsd: varde('max-usd') === undefined ? null : tal('max-usd'),
  push: !flagga('ingen-push'),
  granska: !flagga('utan-granskning'),
  baraPlanera: flagga('planera'),
  modell: {
    projektledare: varde('modell-pl', varde('modell', 'opus')),
    utvecklare: varde('modell-utv', varde('modell', 'sonnet')),
    svar: varde('modell-svar', varde('modell', 'opus')),
    granskare: varde('modell-granskare', varde('modell', 'sonnet')),
  },
  effort: (() => {
    const niva = (namn) => {
      const e = varde(namn);
      if (e !== undefined && !['low', 'medium', 'high', 'xhigh', 'max'].includes(e)) throw new Error(`--${namn} ska vara low, medium, high, xhigh eller max`);
      return e;
    };
    const alla = niva('effort') ?? null;
    return {
      projektledare: niva('effort-pl') ?? alla,
      utvecklare: niva('effort-utv') ?? alla,
      svar: niva('effort-svar') ?? alla,
      granskare: niva('effort-granskare') ?? alla,
    };
  })(),
  claude: process.env.TAG_CLAUDE || 'claude',
  installningar: process.env.TAG_INSTALLNINGAR ?? '',
  // Projektledaren körs högst så här ofta, så att en tom plan inte ger en slinga.
  plVilaMs: Math.min(3, MINUTER / 3) * 60 * 1000,
  // En punkt får vara större än ett tåg bara när delning kostar mer än den ger, till exempel en sats tecken.
  maxStorlek: Math.max(2, Math.floor(1.5 * MINUTER)),
};

// Filer som bara tåget skriver i. De committas av tåget och får inte ändras av en utvecklare.
const BOKFORING = ['planering/ko.json', 'planering/taglogg.csv', 'planering/manniska.md', 'planering/onskemal.md', 'planering/tagkorningar'];
// Strukturerad planeringsdata som agenter inte ska skriva fritt i (lärdom 4 i planering/lessons-learned.md).
const SKYDDADE = [...BOKFORING, 'planering/prognos.csv', 'planering/prognoslogg.csv', 'planering/sprintar.csv',
  'planering/kalibrering.json', 'docs/backlogg.csv', 'docs/backlogg.md'];
// Det som är ignorerat i git men behövs för att köra tester och verktyg i en arbetskopia.
const LANKAR = ['node_modules', 'lexicon-data.csv'];
const UTV_VERKTYG = ['Read', 'Edit', 'Write', 'Bash', 'Glob', 'Grep'];
const UTV_TILLAT = ['Bash(node:*)', 'Bash(npm run:*)', 'Bash(npm test:*)', 'Bash(python3 verktyg/:*)',
  'Bash(git status:*)', 'Bash(git diff:*)', 'Bash(git log:*)', 'Bash(git rm:*)'];
const TAGLOGG = 'planering/taglogg.csv';
const TAGLOGG_FALT = ['korning', 'tag', 'tid', 'nya_punkter', 'commit', 'tester', 'push', 'ci_forra', 'tokens', 'usd'];

// ------------------------------------------------------------------ tillstånd
const T = {
  start: Date.now(), korning: '', bas: '', startSha: '', repo: '', harGh: false,
  spar: [], agenter: [], tag: [], barn: new Set(),
  usd: 0, omatta: 0, stangt: false, slutar: false, avbryter: false, pushStopp: false,
  plRullar: false, plLofte: null, plSenast: 0, plTomma: 0, plFel: [],
  // Räknar punkter som har blivit klara eller fallit sedan förra planeringen. Efter en tom plan frågas projektledaren inte igen förrän något har hänt.
  handelser: 0,
  tagRullar: false, tagLofte: null, opushat: [], nyaSedanTag: [], pushadSha: '', ciKollad: new Set(),
  // senasteLeverans är grenens topp efter senaste punkten. testadLeverans är den topp som hela sviten senast kördes på.
  senasteLeverans: '', testadLeverans: '', grontSha: '', grontPunkter: [], vantarPaPush: false,
  // Testerna som föll vid senaste helkörningen (start eller tåg). En vanlig punkt fälls inte för dem, bara rättningen ska laga dem.
  kandaRoda: new Set(), senasteRod: null, rattningarFoll: 0, rattningLevererad: 0,
  agentfelIRad: 0, rodaIRad: 0, varnade: new Set(), klockor: [], forStora: [], misslyckade: [],
};

const tva = (n) => String(n).padStart(2, '0');
const klocka = (d = new Date()) => `${tva(d.getHours())}:${tva(d.getMinutes())}:${tva(d.getSeconds())}`;
const vanta = (ms) => new Promise((r) => setTimeout(r, ms));
const kort = (s, n) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };
const miljoner = (n) => `${(n / 1e6).toFixed(2).replace('.', ',')} M`;
let LOGGFIL = null;
function logg(text) {
  const rad = `[${klocka()}] ${text}`;
  console.log(rad);
  if (LOGGFIL) appendFileSync(LOGGFIL, `${rad}\n`);
}

// ------------------------------------------------------------------ git och kommandon
function git(args, cwd = ROT, { ra = false } = {}) {
  try {
    const ut = execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64e6 });
    return { ok: true, ut: ra ? ut : ut.trim() };
  } catch (e) {
    return { ok: false, ut: `${e.stdout ?? ''}${e.stderr ?? ''}`.trim() || String(e.message) };
  }
}
function gitKrav(args, cwd = ROT) {
  const r = git(args, cwd);
  if (!r.ok) throw new Error(`git ${args.join(' ')}: ${r.ut}`);
  return r.ut;
}
/** Kör ett kommando utan att låsa skriptet, för sådant som kan ta tid (push, gh). */
function kor(kommando, args, { cwd = ROT, tidsgransMs = 120000 } = {}) {
  return new Promise((klar) => {
    let ut = '';
    const barn = spawn(kommando, args, { cwd, stdio: ['ignore', 'pipe', 'pipe'] });
    const k = setTimeout(() => barn.kill('SIGKILL'), tidsgransMs);
    barn.stdout.on('data', (d) => { ut += d; });
    barn.stderr.on('data', (d) => { ut += d; });
    barn.on('error', (e) => { clearTimeout(k); klar({ ok: false, ut: String(e.message) }); });
    barn.on('close', (kod) => { clearTimeout(k); klar({ ok: kod === 0, ut: ut.trim() }); });
  });
}

// Allt som ändrar grenen i huvudkatalogen går i tur och ordning.
let kedja = Promise.resolve();
function medLas(fn) {
  const p = kedja.then(() => fn());
  kedja = p.catch(() => {});
  return p;
}

// ------------------------------------------------------------------ kön
const vantandeAndringar = [];
/** Läser kön, gör ändringen och skriver tillbaka i ett steg, så att handändringar i filen inte skrivs över. */
function medKo(fn, { kravs = true } = {}) {
  let ko;
  try { ko = KO.lasKo(ROT); } catch (e) {
    if (kravs) vantandeAndringar.push(fn);
    if (!T.varnade.has('kofel')) { T.varnade.add('kofel'); logg(`Kön går inte att läsa (${e.message}). Rätta ${KO.KOFIL}, tågets ändringar väntar så länge.`); }
    return false;
  }
  T.varnade.delete('kofel');
  while (vantandeAndringar.length) vantandeAndringar.shift()(ko);
  fn(ko);
  KO.skrivKo(ko, ROT);
  return true;
}
function lasKo() { try { return KO.lasKo(ROT); } catch { return null; } }

// ------------------------------------------------------------------ agenter
/**
 * Startar en agent med claude -p och väntar på svaret. Kontexten hålls liten: inga anslutna tjänster,
 * inga skills, inga inställningsfiler, egen systemprompt och bara de verktyg rollen behöver.
 */
function korAgent({ etikett, roll, modell, effort = null, system, prompt, cwd, verktyg, tillat = [], lage = null, schema = null, tidsgransMs, fortsatt = null, punkt = '' }) {
  const args = ['-p', '--model', modell, '--output-format', 'json', '--strict-mcp-config', '--disable-slash-commands',
    '--setting-sources', K.installningar, '--permission-prompts', 'none', '--system-prompt', system];
  if (effort) args.push('--effort', effort);
  if (fortsatt) args.push('--resume', fortsatt);
  if (lage) args.push('--permission-mode', lage);
  if (schema) args.push('--json-schema', JSON.stringify(schema));
  args.push('--tools', verktyg.join(','));
  if (tillat.length) args.push('--allowedTools', ...tillat);
  const start = Date.now();
  return new Promise((klar) => {
    let ut = '', err = '', timeout = false;
    // Egen processgrupp, så att agentens egna barn (testkörningar) också stoppas vid tidsgränsen.
    const barn = spawn(K.claude, args, { cwd, stdio: ['pipe', 'pipe', 'pipe'], detached: true });
    T.barn.add(barn);
    const doda = (signal) => { try { process.kill(-barn.pid, signal); } catch { try { barn.kill(signal); } catch { /* redan borta */ } } };
    const k = setTimeout(() => { timeout = true; doda('SIGTERM'); setTimeout(() => doda('SIGKILL'), 5000); }, tidsgransMs);
    barn.stdout.on('data', (d) => { ut += d; });
    barn.stderr.on('data', (d) => { err += d; });
    barn.stdin.on('error', () => {});
    barn.stdin.end(prompt);
    const fardig = (kod, startfel = '') => {
      clearTimeout(k);
      T.barn.delete(barn);
      let j = null;
      try { j = JSON.parse(ut.trim().split('\n').filter(Boolean).pop() ?? ''); } catch { /* inget svar att läsa */ }
      const u = j?.usage ?? {};
      const matt = j ? {
        in: u.input_tokens ?? 0, skapad: u.cache_creation_input_tokens ?? 0, last: u.cache_read_input_tokens ?? 0, ut: u.output_tokens ?? 0,
        varv: j.num_turns ?? 0, usd: j.total_cost_usd ?? 0,
      } : null;
      const ok = !timeout && kod === 0 && j !== null && j.is_error !== true;
      const fel = ok ? '' : timeout ? `avbruten efter ${Math.round(tidsgransMs / 60000)} min`
        : kort(startfel || (j?.is_error ? j.result : '') || err || ut || `kod ${kod}`, 300);
      const sekunder = Math.round((Date.now() - start) / 1000);
      T.agenter.push({ etikett, roll, modell, effort, punkt, start: new Date(start).toISOString(), sekunder,
        utfall: ok ? 'ok' : timeout ? 'tidsgräns' : 'fel', ...(matt ?? {}), total: matt ? matt.in + matt.skapad + matt.last + matt.ut : null,
        nekade: (j?.permission_denials ?? []).length });
      if (matt) T.usd += matt.usd; else T.omatta += 1;
      if (LOGGFIL) {
        writeFileSync(join(dirname(LOGGFIL), `${etikett}.json`), ut || '{}');
        if (err.trim()) writeFileSync(join(dirname(LOGGFIL), `${etikett}.err`), err);
      }
      klar({ ok, timeout, fel, svar: j?.structured_output ?? null, text: j?.result ?? '', session: j?.session_id ?? null, matt, sekunder,
        nekade: (j?.permission_denials ?? []).map((d) => kort(d.tool_input?.command ?? d.tool_name, 80)) });
    };
    barn.on('error', (e) => fardig(-1, `kunde inte starta ${K.claude}: ${e.message}`));
    barn.on('close', (kod) => fardig(kod));
  });
}

const ROLL_UTVECKLARE = `Du är utvecklare i Passa tecknet, ett sällskapsspel för svenskt teckenspråk. Koden är ren HTML och JavaScript utan byggsteg, och testerna körs med node --test. Du får en punkt ur kön och bygger den klar i den här arbetskopian.

Regler
- Gör bara det punkten beskriver. Håll dig till filerna under Filer. Måste du ändra något annat, gör så lite som möjligt och nämn det i sammanfattningen.
- Skriv eller uppdatera tester så att varje kriterium under Klart när kontrolleras.
- Kör tester så här: node verktyg/testa.mjs test/<fil>.test.js. Flera filer går att ange. Utskriften visar bara det som faller.
- Kör inte hela sviten. Det gör tåget efter dig. Ett kriterium om att hela sviten eller npm test ska vara grön räknas som uppfyllt när dina egna tester är gröna.
- Bash tar ett kommando per anrop. Pipes, &&, semikolon och omdirigeringar nekas. Tillåtet är node, npm run, npm test, python3 verktyg/, git status, git diff, git log och git rm. Radera filer med git rm <fil>. Läs och sök med Read, Grep och Glob.
- Committa och pusha inte. Det gör tåget när testerna är gröna.
- Ändra inte planering/ko.json, planering/taglogg.csv, planering/manniska.md, planering/prognos.csv, planering/prognoslogg.csv eller docs/backlogg.csv och docs/backlogg.md. Sådana ändringar tas bort.
- Arbeta i få och stora steg: läs det du behöver, gör ändringarna och kör testerna. Läs inte filer som punkten inte rör.
- data/tecken.json och motor/engine.js är stora. Sök i dem med Grep och läs bara de rader du behöver.
- Blir punkten tydligt större än den angivna storleken: bygg en del som är hel och grön, och skriv under kvar vad som återstår.

Repot
- app/ är spelet och pluggkorten (index.html, spel.js, plugg.html, plugg.js, design.css).
- motor/ är 3D-motorn som ritar tecknen. data/tecken.json är teckenrecepten.
- test/ har en testfil per område. verktyg/ är skript.
- docs/ beskriver konceptet (koncept.md), hur ett nytt tecken tas fram (arbetsflode.md), receptformatet (receptformat.md) och val av variant (varianter.md).

Avsluta med resultatet i det begärda formatet.
- leverera: true när det du har byggt är helt, testerna du körde är gröna och ändringen kan levereras som den är, även om något av punkten återstår. false bara när arbetskopian inte ska levereras alls. Då kastas ändringarna.
- sammanfattning: högst tre meningar om vad du gjorde.
- kvar: det av punkten som inte blev gjort. Tomt när alla kriterier är uppfyllda.`;

const ROLL_PROJEKTLEDARE = () => `Du är projektledare för Passa tecknet, ett sällskapsspel för svenskt teckenspråk som byggs av AI-utvecklare. Du skriver varken kod eller design. Du ansvarar för kön: där ska det alltid finnas lagom stora och tydliga punkter som en utvecklare kan bygga utan att fråga.

Så går arbetet till
- Ett tåg går var ${K.minuter}:e minut och levererar det som är klart och grönt. ${K.spar} utvecklare arbetar samtidigt, var och en i en egen arbetskopia, och tar punkt efter punkt ur kön.
- En utvecklare ser bara punkten du skriver och repot. Den minns inga tidigare punkter.

Storlek
- Sikta på 4–8 minuter för en utvecklare, tester inräknade. Bedöm storleken mot utfallet för klara punkter i lägesbilden: går de fortare än planerat ska varje punkt innehålla mer, inte få en lägre siffra.
- Två punkter som ändrar samma fil, till exempel app/index.html, kan vara gröna var för sig men krocka. Lägg dem efter varandra med efter, eller slå ihop dem.
- Dela en punkt som är större. Varje del ska gå att leverera för sig och lämna testerna gröna. Använd efter när delarna måste komma i ordning.
- Slå ihop småsaker som rör samma filer till en punkt.
- En punkt får vara upp till ${K.maxStorlek} minuter bara när en delning kostar mer än den ger, till exempel en sats nya tecken. Tecken görs i satser enligt docs/arbetsflode.md. Börja med cirka 10 tecken per punkt och justera efter utfallet.
- Punkter med status for_stor har slagit i tidsgränsen: stryk dem och lägg in mindre delar. För punkter med status misslyckad: läs noten, och formulera om, dela eller lämna över till människan.

Filer
- filer anger vilka filer eller mappar punkten får ändra, som sökvägar från repots rot, till exempel app/plugg.js. En mapp slutar med snedstreck.
- Två punkter med överlappande filer byggs aldrig samtidigt. Håll därför listan snäv och se till att kön har punkter med olika filer, annars står ett spår stilla.
- tester är testfiler under test/ som ska vara gröna när punkten är klar, även nya som utvecklaren ska skapa. De ska också täckas av filer.

En punkt innehåller
- beskrivning: vad som ska göras och varför, och var i koden det hör hemma. Nämn bara filer som du har sett finns, till exempel med Glob. Hänvisa till dokument i docs/ i stället för att skriva av dem.
- klart_nar: 1–4 kriterier som går att kontrollera med ett test eller genom att läsa koden. Skriv inte att hela sviten ska vara grön, det kontrollerar tåget.
- backlogg: de backloggsuppgifter punkten bidrar till.
- svar: true bara när punkten kräver svår design eller felsökning. Då används en starkare och dyrare modell.

Prioritering
- Produktägarens önskemål går först. Följ sedan backloggens ordning: listan står i prioritetsordning med störst effekt först. Hoppa över en uppgift bara om den inte går att göra här (kräver en människa, lexikondumpen eller en fysisk mobil) eller väntar på en annan. Produktens syfte står i docs/koncept.md.
- Planera inte sådant som bara en människa kan göra: granskning av tecken mot lexikonet, test med skärmläsare, användartester och produktbeslut. Lägg det under manniska, en gång. Upprepa inte det som redan står i människans kö.
- En klar punkt kan ha en rad Kvar enligt utvecklaren. Bedöm om resten behöver en egen punkt.
- Föreslå en uppgift under backlogg_klar när allt i uppgiftens Klart när är levererat.
- Ordningen i nya är prioritetsordningen. Sätt forst till true bara för det som ska före allt som redan väntar.

Arbetssätt
- Lägesbilden räcker oftast. Läs bara det du behöver för att bedöma storlek och filgränser, helst med Grep. Hela raden för en backloggsuppgift finns i docs/backlogg.csv, sök på radens början, till exempel ^K8;.
- Lämna planen i det begärda formatet och skriv kort.`;

const ROLL_GRANSKARE = () => `Du är granskare i Passa tecknet, ett sällskapsspel för svenskt teckenspråk. Du läser det som har levererats under en körning och letar efter fel som testerna inte fångar.

- Läs ändringarna med git diff och git show, och källfilerna med Read och Grep. Bash tar ett kommando per anrop, utan pipes. Tillåtet är git diff, git log och git show.
- Jämför varje levererad punkt mot dess Klart när. Leta efter fel i beteendet, kriterier som inte är uppfyllda, tester som inte kontrollerar det de påstår och sådant som bryter mot docs/koncept.md.
- Rapportera bara det som är värt att rätta, högst fem fynd, det allvarligaste först. Stil och smak hör inte hit.
- Varje fynd blir en punkt i kön som en utvecklare ska kunna bygga utan att fråga: beskrivning med fil och rad, kriterier under klart_nar, filer som får ändras, tester under test/ och en storlek i minuter (heltal, högst ${K.maxStorlek}). Sätt forst till true bara för rena fel.
- Hittar du inget lämnar du nya tom. omdome är två eller tre meningar om körningens kvalitet.`;

const TEXTLISTA = { type: 'array', items: { type: 'string' } };
const SCHEMA_PUNKT = {
  type: 'object', additionalProperties: false,
  required: ['titel', 'backlogg', 'beskrivning', 'klart_nar', 'filer', 'tester', 'storlek_min', 'svar'],
  properties: {
    ref: { type: 'string', description: 'Tillfälligt namn som andra nya punkter kan ange i efter' },
    titel: { type: 'string' }, backlogg: TEXTLISTA, beskrivning: { type: 'string' }, klart_nar: TEXTLISTA,
    filer: TEXTLISTA, tester: TEXTLISTA, storlek_min: { type: 'integer' }, svar: { type: 'boolean' },
    efter: { ...TEXTLISTA, description: 'Punkter som måste vara klara först: id i kön eller ref i den här planen' },
    forst: { type: 'boolean' },
  },
};
const SCHEMA_PLAN = {
  type: 'object', additionalProperties: false, required: ['nya', 'ta_bort', 'manniska', 'backlogg_klar', 'kommentar'],
  properties: {
    nya: { type: 'array', items: SCHEMA_PUNKT },
    ta_bort: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['id', 'orsak'], properties: { id: { type: 'string' }, orsak: { type: 'string' } } } },
    manniska: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['rubrik', 'fraga'], properties: { rubrik: { type: 'string' }, fraga: { type: 'string' }, backlogg: TEXTLISTA } } },
    backlogg_klar: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['id', 'orsak'], properties: { id: { type: 'string' }, orsak: { type: 'string' } } } },
    kommentar: { type: 'string' },
  },
};
const SCHEMA_UTVECKLARE = {
  type: 'object', additionalProperties: false, required: ['leverera', 'sammanfattning', 'kvar'],
  properties: { leverera: { type: 'boolean' }, sammanfattning: { type: 'string' }, kvar: { type: 'string' } },
};
const SCHEMA_GRANSKNING = {
  type: 'object', additionalProperties: false, required: ['omdome', 'nya'],
  properties: { omdome: { type: 'string' }, nya: { type: 'array', items: SCHEMA_PUNKT } },
};

// ------------------------------------------------------------------ människans kö
function tillManniska(rubrik, text, { fran = 'projektledaren', galler = [] } = {}) {
  const fil = join(ROT, 'planering/manniska.md');
  const nu = new Date();
  let md = existsSync(fil) ? readFileSync(fil, 'utf8') : '# Människans kö\n\nSådant som tåget inte kan avgöra eller göra själv. Skriv svaret under frågan. Projektledaren läser filen inför varje planering.\n';
  const nr = (md.match(/^## M-\d+/gm) ?? []).length + 1;
  md = `${md.trimEnd()}\n\n## M-${String(nr).padStart(3, '0')}: ${kort(rubrik, 120)}\n\n- Från: ${fran}, ${nu.toISOString().slice(0, 10)} ${klocka(nu).slice(0, 5)}\n`
    + `${galler.length ? `- Gäller: ${galler.join(', ')}\n` : ''}\n${String(text).trim()}\n\n**Svar:**\n`;
  writeFileSync(fil, md);
}

// ------------------------------------------------------------------ projektledaren
function csvRader(fil) {
  const [h, ...r] = readFileSync(join(ROT, fil), 'utf8').trim().split('\n');
  const f = h.split(';');
  return r.map((x) => { const v = x.split(';'); return Object.fromEntries(f.map((k, i) => [k, v[i] ?? ''])); });
}
function lasText(fil, max) {
  const p = join(ROT, fil);
  if (!existsSync(p)) return '';
  const t = readFileSync(p, 'utf8').trim();
  return t.length > max ? `${t.slice(0, max)}\n… (avkortat, läs ${fil} för resten)` : t;
}

/** Det produktägaren har skrivit under strecket i planering/onskemal.md. */
function onskemalText() {
  const t = lasText('planering/onskemal.md', 4000);
  const i = t.search(/^---\s*$/m);
  return (i === -1 ? t : t.slice(i).replace(/^---\s*/, '')).trim();
}

function lagesbild(ko) {
  const kvarMin = Math.max(0, Math.round((T.start + K.tag * K.minuter * 60000 - Date.now()) / 60000));
  const redo = KO.redoPunkter(ko);
  const behov = Math.min(10, Math.max(K.spar * 2, Math.ceil((kvarMin * K.spar) / 7) - redo.length));
  const klara = ko.punkter.filter((p) => p.status === 'klar').slice(-15);
  const fastnade = ko.punkter.filter((p) => ['for_stor', 'misslyckad'].includes(p.status) && !p.pl_sedd);
  const perUppgift = {};
  for (const p of ko.punkter.filter((x) => x.status === 'klar')) for (const b of p.backlogg ?? []) perUppgift[b] = (perUppgift[b] ?? 0) + 1;
  const d = [];
  d.push(`Läge ${new Date().toISOString().slice(0, 16).replace('T', ' ')}: ${kvarMin} minuter kvar av körningen, ${K.spar} spår, tåg var ${K.minuter}:e minut.`);
  d.push(`Kön har ${redo.length} väntande punkter. Lägg in ungefär ${behov} nya, eller färre om det inte finns mer som går att bygga.`);

  const onskemal = onskemalText();
  if (onskemal) d.push(`## Produktägarens önskemål (planering/onskemal.md)\n${onskemal}`);
  if (T.plFel.length) d.push(`## Fel i din förra plan (de punkterna lades inte in)\n${T.plFel.map((f) => `- ${f}`).join('\n')}`);

  if (klara.length) {
    d.push(`## Senast klara punkter: plan mot utfall\n${klara.map((p) => `- ${p.id} [${(p.backlogg ?? []).join(',')}] plan ${p.storlek_min} min, utfall ${p.minuter ?? '?'} min, ${p.varv ?? '?'} varv, ${p.modell ?? ''}: ${p.titel}${p.kvar ? ` | Kvar enligt utvecklaren: ${kort(p.kvar, 200)}` : ''}`).join('\n')}`);
  } else d.push('## Senast klara punkter\nInga än. De gamla sprintarna gav 1–5 tecken eller en liten funktionsdel per utvecklare på cirka 5 minuter.');
  if (Object.keys(perUppgift).length) d.push(`## Klara punkter per backloggsuppgift\n${Object.entries(perUppgift).map(([b, n]) => `${b}: ${n}`).join(', ')}`);
  if (fastnade.length) d.push(`## Fastnade punkter (ta ställning till var och en)\n${fastnade.map((p) => `- ${p.id} ${p.status}, plan ${p.storlek_min} min: ${p.titel} | ${kort(p.not, 300)}`).join('\n')}`);
  const pagar = ko.punkter.filter((p) => p.status === 'pagar');
  if (pagar.length) d.push(`## Byggs just nu\n${pagar.map((p) => `- ${p.id} ${p.storlek_min} min [${p.filer.join(', ')}]: ${p.titel}`).join('\n')}`);
  if (redo.length) d.push(`## Väntar i kön, i prioritetsordning\n${redo.map((p) => `- ${p.id} ${p.storlek_min} min [${p.filer.join(', ')}]: ${p.titel}`).join('\n')}`);

  const prognos = Object.fromEntries(csvRader('planering/prognos.csv').map((r) => [r.id, r]));
  // Ordningen i backlogg.csv är produktägarens prioritet: störst effekt först.
  const oppna = csvRader('docs/backlogg.csv').filter((b) => ['Att göra', 'Pågår'].includes(b.Status));
  d.push(`## Öppna backloggsuppgifter i prioritetsordning, störst effekt först (${oppna.length})\nID | prio | status | storlek | kvar | AI kan | uppgift | klart när (avkortat) | beror på\n${oppna.map((b) => {
    const p = prognos[b.ID] ?? {};
    return `${b.ID} | ${b.Prio} | ${b.Status} | ${b.Storlek} | ${p.kvar_andel ?? '?'} | ${p.ai_genomforbarhet ?? '?'} | ${b.Uppgift} | ${kort(b['Klart när'], 220)} | ${b['Beror på'] || '-'}`;
  }).join('\n')}`);

  const manniska = lasText('planering/manniska.md', 6000);
  if (manniska) d.push(`## Människans kö (planering/manniska.md), med eventuella svar\n${manniska}`);
  return d.join('\n\n');
}

function planeraVidBehov() {
  if (T.plRullar || T.stangt || T.slutar) return;
  if (T.plSenast && Date.now() - T.plSenast < K.plVilaMs) return;
  const ko = lasKo();
  if (!ko) return;
  const kvarMs = T.start + K.tag * K.minuter * 60000 - Date.now();
  const fattas = KO.redoPunkter(ko).length < K.spar * 2 && kvarMs > K.plVilaMs && (T.plTomma === 0 || T.handelser > 0);
  const fastnade = ko.punkter.some((p) => ['for_stor', 'misslyckad'].includes(p.status) && !p.pl_sedd);
  const fil = join(ROT, 'planering/onskemal.md');
  const onskemal = existsSync(fil) && statSync(fil).mtimeMs > T.plSenast && T.plSenast > 0 && onskemalText() !== '';
  if (fattas || fastnade || onskemal || K.baraPlanera) T.plLofte = planera(ko).catch((e) => logg(`Projektledaren: ${e.message}`));
}

async function planera(ko) {
  T.plRullar = true;
  T.handelser = 0;
  const nr = T.agenter.filter((a) => a.roll === 'projektledare').length + 1;
  logg(`Projektledaren planerar (${K.modell.projektledare}) …`);
  try {
    const visade = ko.punkter.filter((p) => ['for_stor', 'misslyckad'].includes(p.status) && !p.pl_sedd).map((p) => p.id);
    let r = await korAgent({ etikett: `projektledare-${nr}`, roll: 'projektledare', modell: K.modell.projektledare, effort: K.effort.projektledare, system: ROLL_PROJEKTLEDARE(),
      prompt: lagesbild(ko), cwd: ROT, verktyg: ['Read', 'Glob', 'Grep'], schema: SCHEMA_PLAN, tidsgransMs: 8 * 60000 });
    if (!r.ok || !r.svar) { raknaAgentfel(`projektledaren: ${r.fel || 'inget svar i rätt format'}`); return; }
    T.agentfelIRad = 0;
    let utfall = laggInPlan(r.svar, 'projektledare');
    // Fel i planen går tillbaka en gång i samma samtal. Det som fortfarande är fel följer med till nästa planering.
    if (utfall.fel.length && r.session && !T.stangt) {
      logg(`Projektledarens plan hade ${utfall.fel.length} fel, ber om rättning`);
      const r2 = await korAgent({ etikett: `projektledare-${nr}-rattning`, roll: 'projektledare', modell: K.modell.projektledare, effort: K.effort.projektledare, system: ROLL_PROJEKTLEDARE(), fortsatt: r.session,
        prompt: `De här delarna av planen lades inte in:\n${utfall.fel.map((f) => `- ${f}`).join('\n')}\n\nLämna en ny plan som bara innehåller rättade versioner av dem. Allt annat i din förra plan är redan inlagt och ska inte upprepas. Lämna ta_bort, manniska och backlogg_klar tomma.`,
        cwd: ROT, verktyg: ['Read', 'Glob', 'Grep'], schema: SCHEMA_PLAN, tidsgransMs: 5 * 60000 });
      if (r2.ok && r2.svar) {
        const u2 = laggInPlan({ ...r2.svar, ta_bort: [], manniska: [], backlogg_klar: [] }, 'projektledare');
        utfall = { tillagda: [...utfall.tillagda, ...u2.tillagda], strukna: utfall.strukna, fel: u2.fel };
      }
      r = r2.matt ? r2 : r;
    }
    T.plFel = utfall.fel;
    medKo((k) => { for (const p of k.punkter) if (visade.includes(p.id) && p.status !== 'struken') p.pl_sedd = true; });
    T.plTomma = utfall.tillagda.length ? 0 : T.plTomma + 1;
    logg(`Projektledaren: ${utfall.tillagda.length} nya punkter${utfall.strukna.length ? `, ${utfall.strukna.length} strukna` : ''}${utfall.fel.length ? `, ${utfall.fel.length} fel kvar` : ''}. ${kort(r.svar?.kommentar, 160)}`);
  } finally {
    T.plRullar = false;
    T.plSenast = Date.now();
    tick();
  }
}

function laggInPlan(plan, kalla) {
  let utfall = { tillagda: [], strukna: [], fel: ['kön gick inte att läsa'] };
  medKo((ko) => { utfall = KO.tillampaPlan(ko, plan, { kalla, maxMin: K.maxStorlek }); }, { kravs: false });
  for (const m of plan.manniska ?? []) tillManniska(m.rubrik, m.fraga, { fran: kalla === 'granskare' ? 'granskaren' : 'projektledaren', galler: m.backlogg ?? [] });
  for (const b of plan.backlogg_klar ?? []) tillManniska(`Förslag: markera ${b.id} som klar`, `${b.orsak}\n\nStämmer det ändras statusen med: node verktyg/prognos.mjs justera ${b.id} status Klar --orsak "…"`, { galler: [b.id] });
  return utfall;
}

function raknaAgentfel(text) {
  if (T.avbryter) return;
  T.agentfelIRad += 1;
  logg(`Agentfel: ${text}`);
  if (T.agentfelIRad >= 3) avsluta(`tre agentfel i rad, senast: ${text}`);
}

// ------------------------------------------------------------------ arbetskopior
function forberedArbetskopia(namn, gren) {
  const wt = join(TAGDIR, namn);
  git(['worktree', 'remove', '--force', wt]);
  rmSync(wt, { recursive: true, force: true });
  git(['worktree', 'prune']);
  if (gren) gitKrav(['worktree', 'add', '-q', '-f', '-B', gren, wt, T.bas]);
  else gitKrav(['worktree', 'add', '-q', '-f', '--detach', wt, T.bas]);
  for (const l of LANKAR) if (existsSync(join(ROT, l)) && !existsSync(join(wt, l))) symlinkSync(join(ROT, l), join(wt, l));
  return wt;
}
function stadaArbetskopior() {
  for (const s of T.spar) { git(['worktree', 'remove', '--force', s.wt]); git(['branch', '-D', s.gren]); }
  git(['worktree', 'remove', '--force', join(TAGDIR, 'prov')]);
  git(['worktree', 'prune']);
}
const arSkyddad = (fil) => SKYDDADE.some((s) => fil === s || fil.startsWith(`${s}/`));
const arTestfil = (f) => /^test\/.+\.test\.js$/.test(f);

/**
 * Testerna som berörs av en ändring: punktens egna, de ändrade testfilerna och alla testfiler som nämner
 * en ändrad fil vid namn. En ny fil kan dessutom fångas av tester som går igenom hela mappar, så då
 * körs även de. Så hittar grinden krockar mellan punkter som var gröna var för sig (körning 20261221-0947).
 */
function relateradeTester(wt, andrade, egna = []) {
  // Även borttagna och omdöpta filer letar upp testerna som nämner dem (det gamla namnet ligger i x.gammal).
  const kod = andrade.filter((x) => !arTestfil(x.fil) && !arSkyddad(x.fil));
  const namn = [...new Set(kod.flatMap((x) => [x.fil, x.gammal].filter(Boolean).map((f) => basename(f))))];
  const nya = kod.some((x) => x.kod.trim() === '??' || x.kod.trim().startsWith('A'));
  const hittade = new Set(andrade.filter((x) => x.kod.trim() !== 'D' && arTestfil(x.fil)).map((x) => x.fil));
  for (const f of readdirSync(join(wt, 'test')).filter((n) => n.endsWith('.test.js'))) {
    const t = readFileSync(join(wt, 'test', f), 'utf8');
    if (namn.some((n) => t.includes(n)) || (nya && /readdirSync|globSync/.test(t))) hittade.add(`test/${f}`);
  }
  // Punktens egna tester följer alltid med, även om de saknas: då blir grinden röd i stället för att släppa igenom punkten.
  return [...new Set([...egna, ...[...hittade].filter((f) => existsSync(join(wt, f)))])];
}

/**
 * Bedömer en testkörning för en punkt. En vanlig punkt fälls bara för tester som inte redan var röda på grenen.
 * Tågets rättning måste däremot göra allt grönt.
 */
function bedom(t, p) {
  if (t.ok || p.kalla === 'taget' || !T.kandaRoda.size || !t.fel.length || t.saknas?.length) return { ok: t.ok, text: t.text };
  const nya = t.fel.filter((f) => !T.kandaRoda.has(f.namn));
  if (nya.length) return { ok: false, text: t.text };
  return { ok: true, text: `grönt utom ${t.fel.length} tester som redan var röda på grenen` };
}

/** Filerna som punktens commit ändrar, i samma form som andradeFiler. */
function filerICommit(wt) {
  const r = git(['diff', '-z', '--name-status', '--no-renames', 'HEAD~1', 'HEAD'], wt, { ra: true });
  if (!r.ok) return [];
  const d = r.ut.split('\0').filter(Boolean);
  const ut = [];
  for (let i = 0; i + 1 < d.length; i += 2) ut.push({ kod: `${d[i]} `, fil: d[i + 1] });
  return ut;
}
/** Ändrade och nya filer i en katalog, som sökvägar från roten. Utskriften läses orörd: statuskoden kan börja med ett blanksteg. */
function andradeFiler(wt) {
  const r = git(['status', '--porcelain', '-z', '--untracked-files=all'], wt, { ra: true });
  if (!r.ok) throw new Error(`git status: ${r.ut}`);
  const delar = r.ut.split('\0').filter(Boolean);
  const filer = [];
  for (let i = 0; i < delar.length; i++) {
    const kod = delar[i].slice(0, 2);
    const post = { kod, fil: delar[i].slice(3) };
    if (kod[0] === 'R' || kod[0] === 'C') { i += 1; post.gammal = delar[i]; } // nästa del är det gamla namnet
    filer.push(post);
  }
  return filer;
}

// ------------------------------------------------------------------ spåren
function promptForPunkt(p) {
  const d = [`Punkt ${p.id}: ${p.titel}`];
  if (p.backlogg?.length) d.push(`Backloggsuppgift: ${p.backlogg.join(', ')}`);
  d.push(`Storlek: cirka ${p.storlek_min} minuter`);
  d.push(`\nBeskrivning\n${p.beskrivning}`);
  d.push(`\nKlart när\n${p.klart_nar.map((k) => `- ${k}`).join('\n')}`);
  d.push(`\nFiler\n${p.filer.map((f) => `- ${f}`).join('\n')}`);
  if (p.tester?.length) d.push(`\nTester som ska vara gröna\n${p.tester.map((t) => `- ${t}`).join('\n')}`);
  if (p.forsok > 0 && p.not) d.push(`\nFörra försöket gick inte igenom\n${kort(p.not, 1500)}`);
  return d.join('\n');
}

function startaNasta(s) {
  if (s.punkt || T.stangt || T.slutar || (s.vila && Date.now() < s.vila)) return;
  if (K.maxUsd !== null && T.usd >= K.maxUsd) { avsluta(`kostnaden har nått ${K.maxUsd} USD`); return; }
  let vald = null;
  medKo((ko) => {
    // Stoppa bandet: är grenen röd byggs bara tågets rättning, så att den inte väntar på nya krockar.
    const rattning = ko.punkter.find((x) => x.kalla === 'taget' && KO.OPPNA.includes(x.status));
    if (T.rodaIRad > 0 && rattning) {
      if (rattning.status !== 'redo' || ko.punkter.some((x) => x.status === 'pagar' && KO.overlappar(x, rattning))) return;
    }
    const p = T.rodaIRad > 0 && rattning ? rattning : KO.nastaPunkt(ko);
    if (!p) return;
    p.status = 'pagar'; p.start = new Date().toISOString(); p.spar = s.nr;
    p.modell = p.svar ? K.modell.svar : K.modell.utvecklare;
    vald = structuredClone(p);
  }, { kravs: false });
  if (!vald) return;
  s.punkt = vald.id;
  s.lofte = korPunkt(s, vald).catch((e) => {
    logg(`Spår ${s.nr}: oväntat fel i ${vald.id}: ${e.message}`);
    medKo((ko) => { const p = ko.punkter.find((x) => x.id === vald.id); if (p && p.status === 'pagar') { p.status = 'redo'; p.not = `Tågets fel: ${e.message}`; } });
  }).finally(() => { s.punkt = null; s.lofte = null; tick(); });
}

async function korPunkt(s, p) {
  const start = Date.now();
  const slutTid = start + K.tidsgrans * 60000;
  logg(`Spår ${s.nr} börjar ${p.id} (${p.modell}, ${p.storlek_min} min): ${p.titel}`);
  gitKrav(['reset', '-q', '--hard'], s.wt);
  gitKrav(['clean', '-fdq'], s.wt);
  gitKrav(['checkout', '-q', '-B', s.gren, T.bas], s.wt);
  const matt = { in: 0, skapad: 0, last: 0, ut: 0, varv: 0, usd: 0 };
  const lagg = (m) => { if (m) for (const k of Object.keys(matt)) matt[k] += m[k]; };
  const kasta = () => { git(['reset', '-q', '--hard', T.bas], s.wt); git(['clean', '-fdq'], s.wt); };
  // Skriver utfallet i kön. forsok räknas bara upp när punkten själv gick fel, inte när agenten eller tåget strulade.
  const avsluta_ = (status, not, extra = {}) => {
    const minuter = Math.round((Date.now() - start) / 6000) / 10;
    T.handelser += 1;
    let rattningFoll = false;
    medKo((ko) => {
      const x = ko.punkter.find((y) => y.id === p.id);
      if (!x) return;
      const forsok = (x.forsok ?? 0) + (extra.raknaForsok ? 1 : 0);
      Object.assign(x, { status: status === 'redo' && forsok >= KO.MAX_FORSOK ? 'misslyckad' : status, forsok, not,
        varv: (x.varv ?? 0) + matt.varv, usd: Math.round(((x.usd ?? 0) + matt.usd) * 10000) / 10000,
        tokens: Object.fromEntries(['in', 'skapad', 'last', 'ut'].map((k) => [k, (x.tokens?.[k] ?? 0) + matt[k]])) });
      if (status === 'klar') Object.assign(x, { minuter, commit: extra.commit, kvar: extra.kvar || undefined });
      if (x.status === 'redo') { delete x.start; delete x.spar; } else x.slut = new Date().toISOString();
      if (x.status === 'for_stor') T.forStora.push(x.id);
      if (x.status === 'misslyckad') T.misslyckade.push(x.id);
      if (x.kalla === 'taget' && ['misslyckad', 'for_stor'].includes(x.status) && T.rodaIRad > 0) rattningFoll = true;
    });
    // En rättning som gav upp medan grenen är röd ersätts direkt av en ny, en gång. Ger även den upp avslutas körningen,
    // för då kan inget levereras.
    if (rattningFoll) {
      T.rattningarFoll += 1;
      if (T.rattningarFoll >= 2) avsluta('rättningen av den röda grenen har gett upp två gånger');
      else if (T.senasteRod) { rattningspunkt(T.senasteRod.nr, T.senasteRod.provning, T.senasteRod.wt); logg('Rättningen gav upp. En ny rättning ligger först i kön.'); }
    }
    return minuter;
  };

  let r = await korAgent({ etikett: `${p.id}-forsok${p.forsok + 1}`, roll: 'utvecklare', modell: p.modell, effort: p.svar ? K.effort.svar : K.effort.utvecklare, system: ROLL_UTVECKLARE, prompt: promptForPunkt(p),
    cwd: s.wt, verktyg: UTV_VERKTYG, tillat: UTV_TILLAT, lage: 'acceptEdits', schema: SCHEMA_UTVECKLARE, tidsgransMs: K.tidsgrans * 60000, punkt: p.id });
  lagg(r.matt);
  if (r.timeout) {
    kasta();
    avsluta_('for_stor', `Avbröts efter ${K.tidsgrans} minuter (plan ${p.storlek_min}). Behöver delas.`);
    logg(`Spår ${s.nr}: ${p.id} slog i tidsgränsen och räknas som för stor`);
    return;
  }
  if (!r.ok) {
    kasta();
    avsluta_('redo', `Agenten gick inte att köra: ${r.fel}`);
    s.vila = Date.now() + 30000;
    raknaAgentfel(`${p.id}: ${r.fel}`);
    return;
  }
  T.agentfelIRad = 0;
  // Utvecklaren avgör bara om ändringen alls ska levereras. Om den håller avgör grinden, inte agentens egen bedömning.
  if (r.svar && r.svar.leverera === false) {
    kasta();
    avsluta_('redo', `Utvecklaren hade inget att leverera: ${kort(`${r.svar.sammanfattning} ${r.svar.kvar}`, 600)}`, { raknaForsok: true });
    logg(`Spår ${s.nr}: ${p.id} gav ingen leverans: ${kort(r.svar.sammanfattning, 140)}`);
    return;
  }

  // Grinden: skyddade filer återställs, punktens tester och alla ändrade testfiler ska vara gröna.
  const grind = async () => {
    const aterstallda = [];
    for (const f of andradeFiler(s.wt).filter((x) => arSkyddad(x.fil))) {
      if (!git(['checkout', '-q', T.bas, '--', f.fil], s.wt).ok) rmSync(join(s.wt, f.fil), { force: true, recursive: true });
      git(['reset', '-q', '--', f.fil], s.wt);
      aterstallda.push(f.fil);
    }
    const andrade = andradeFiler(s.wt);
    if (!andrade.length) return { ok: false, tomt: true, text: 'Inga ändringar gjordes i arbetskopian.', aterstallda };
    if (p.kalla === 'taget') {
      // Rättningen ska göra hela grenen grön, så dess grind är hela sviten och sajtbygget.
      const t = await korTester([], { cwd: s.wt });
      if (!t.ok) return { ok: false, text: t.text, aterstallda };
      const b = await kor(process.execPath, ['verktyg/bygg-sajt.mjs', join(s.wt, '.tag-site')], { cwd: s.wt });
      rmSync(join(s.wt, '.tag-site'), { recursive: true, force: true });
      return { ok: b.ok, text: b.ok ? t.text : `Sajtbygget föll: ${kort(b.ut, 1500)}`, aterstallda };
    }
    const tester = relateradeTester(s.wt, andrade, p.tester ?? []);
    if (!tester.length) return { ok: true, text: 'inga tester att köra', aterstallda, antal: 0 };
    const t = await korTester(tester, { cwd: s.wt, tidsgransMs: 5 * 60000 });
    return { ...bedom(t, p), aterstallda, antal: tester.length };
  };
  let g = await grind();
  if (!g.ok && !g.tomt && r.session && slutTid - Date.now() > Math.min(2, K.tidsgrans / 4) * 60000) {
    logg(`Spår ${s.nr}: ${p.id} är röd i grinden, utvecklaren får rätta en gång`);
    r = await korAgent({ etikett: `${p.id}-forsok${p.forsok + 1}-rattning`, roll: 'utvecklare', modell: p.modell, effort: p.svar ? K.effort.svar : K.effort.utvecklare, system: ROLL_UTVECKLARE, fortsatt: r.session,
      prompt: `Tågets grind körde testerna efter dig och de är röda:\n\n${kort(g.text, 3000)}\n\nRätta det och svara i samma format som förut.`,
      cwd: s.wt, verktyg: UTV_VERKTYG, tillat: UTV_TILLAT, lage: 'acceptEdits', schema: SCHEMA_UTVECKLARE, tidsgransMs: Math.max(60000, slutTid - Date.now()), punkt: p.id });
    lagg(r.matt);
    if (r.ok) g = await grind();
  }
  if (!g.ok) {
    kasta();
    avsluta_('redo', `Grinden: ${kort(g.text, 1200)}`, { raknaForsok: true });
    logg(`Spår ${s.nr}: ${p.id} kom inte igenom grinden: ${kort(g.text, 140)}`);
    return;
  }

  // Leverans: commit i arbetskopian, sedan in på grenen i tur och ordning.
  gitKrav(['add', '-A'], s.wt);
  const meddelande = `${p.id}: ${p.titel}${p.backlogg?.length ? `\n\nBacklogg: ${p.backlogg.join(', ')}` : ''}`;
  const c = git(['commit', '-q', '-m', meddelande], s.wt);
  if (!c.ok) { kasta(); avsluta_('redo', `Commit gick inte: ${kort(c.ut, 300)}`); return; }
  // Har grenen fått nya leveranser sedan punkten började körs de berörda testerna igen på den sammanslagna koden.
  // Testerna körs utanför låset. Har grenen flyttat sig igen under tiden görs det om, sista gången inne i låset.
  const sla = async (iLas) => {
    const topp = gitKrav(['rev-parse', T.bas], ROT);
    const fore = gitKrav(['rev-parse', 'HEAD~1'], s.wt);
    if (fore !== topp) {
      const rb = git(['rebase', '-q', topp], s.wt);
      if (!rb.ok) { git(['rebase', '--abort'], s.wt); return { ok: false, text: `Ändringen krockade med något som levererades under tiden: ${kort(rb.ut, 400)}` }; }
      const lista = relateradeTester(s.wt, filerICommit(s.wt), p.tester ?? []);
      if (lista.length || p.kalla === 'taget') {
        const t = await korTester(lista, { cwd: s.wt, tidsgransMs: 5 * 60000 });
        const b = bedom(t, p);
        if (!b.ok) return { ok: false, text: `Grön för sig men röd ihop med det som levererades under tiden: ${kort(b.text, 1200)}` };
      }
    }
    if (!iLas && gitKrav(['rev-parse', T.bas], ROT) !== topp) return { ok: false, igen: true };
    return { ok: true, topp };
  };
  let lev = null;
  for (let forsok = 0; forsok < 3 && !lev; forsok++) {
    const sista = forsok === 2;
    const fore = sista ? null : await sla(false);
    if (fore && !fore.ok && !fore.igen) { lev = fore; break; }
    if (fore && fore.igen) continue;
    lev = await medLas(async () => {
      if (sista) { const x = await sla(true); if (!x.ok) return x; }
      const m = git(['merge', '-q', '--ff-only', s.gren], ROT);
      if (!m.ok) return { ok: false, igen: !sista, text: `Grenen gick inte att spola fram: ${kort(m.ut, 400)}` };
      return { ok: true, sha: gitKrav(['rev-parse', 'HEAD'], ROT) };
    });
    if (lev.igen) lev = null;
  }
  if (!lev.ok) {
    kasta();
    avsluta_('redo', lev.text, { raknaForsok: true });
    logg(`Spår ${s.nr}: ${p.id} gick inte att slå ihop: ${kort(lev.text, 140)}`);
    return;
  }
  const noter = [kort(r.svar?.sammanfattning ?? r.text, 400)];
  if (g.aterstallda.length) noter.push(`Tåget återställde skyddade filer: ${g.aterstallda.join(', ')}.`);
  const minuter = avsluta_('klar', noter.join(' '), { commit: lev.sha.slice(0, 7), kvar: kort(r.svar?.kvar, 500) });
  T.senasteLeverans = lev.sha;
  // Rättningens grind har kört hela sviten grön på den sammanslagna koden, så inga tester är kända som röda längre.
  if (p.kalla === 'taget') { T.kandaRoda = new Set(); T.rattningLevererad = Date.now(); }
  T.opushat.push(p.id);
  T.nyaSedanTag.push(p.id);
  logg(`Spår ${s.nr}: ${p.id} levererad på ${String(minuter).replace('.', ',')} min (plan ${p.storlek_min}), ${matt.varv} varv, ${miljoner(matt.in + matt.skapad + matt.last + matt.ut)} tokens${r.svar?.kvar ? `. Kvar: ${kort(r.svar.kvar, 120)}` : ''}`);
}

// ------------------------------------------------------------------ tåget
function bokfor(meddelande) {
  const finns = BOKFORING.filter((f) => existsSync(join(ROT, f)));
  if (!finns.length) return false;
  gitKrav(['add', '--', ...finns]);
  if (git(['diff', '--cached', '--quiet']).ok) return false;
  gitKrav(['commit', '-q', '-m', meddelande]);
  return true;
}

async function pusha(sha) {
  let ut = '';
  for (let i = 0; i < 5; i++) {
    const r = await kor('git', ['push', '-q', 'origin', `${sha}:refs/heads/${T.bas}`]);
    if (r.ok) return { ok: true };
    ut = r.ut;
    if (/non-fast-forward|fetch first|\[rejected\]/i.test(ut)) return { ok: false, avvisad: true, ut };
    if (i < 4) await vanta(2000 * 2 ** i);
  }
  return { ok: false, ut };
}

async function ciStatus(sha) {
  if (!T.harGh || !T.repo || !sha) return '';
  const r = await kor('gh', ['api', `repos/${T.repo}/commits/${sha}/check-runs`, '--jq', '[.check_runs[] | (.conclusion // .status)] | join(",")'], { tidsgransMs: 30000 });
  if (!r.ok) return '';
  const v = r.ut.split(',').filter(Boolean);
  if (!v.length) return 'ingen';
  if (v.some((x) => ['failure', 'timed_out', 'cancelled'].includes(x))) return 'fel';
  return v.every((x) => ['success', 'skipped', 'neutral'].includes(x)) ? 'ok' : 'pågår';
}

function skrivTagrad(rad) {
  const fil = join(ROT, TAGLOGG);
  if (!existsSync(fil)) writeFileSync(fil, `${TAGLOGG_FALT.join(';')}\n`);
  appendFileSync(fil, `${TAGLOGG_FALT.map((f) => String(rad[f] ?? '').replace(/[;\n]/g, ',')).join(';')}\n`);
  T.tag.push(rad);
}

/** Rättningar som väntar men inte behövs längre, eftersom grenen är grön. */
function strykInaktuellaRattningar(orsak) {
  medKo((ko) => {
    for (const p of ko.punkter.filter((x) => x.kalla === 'taget' && x.status === 'redo')) {
      p.status = 'struken'; p.slut = new Date().toISOString(); p.not = `Struken av tåget: ${orsak}`;
    }
  });
}

function rattningspunkt(nr, provning, wt) {
  const filer = [...new Set(provning.fel.map((f) => f.plats.replace(`${resolve(wt)}/`, '').replace(/:\d+:\d+$/, '')).filter((f) => /^test\/.+\.test\.js$/.test(f)))];
  const falt = {
    titel: nr === 'start' ? 'Rätta röda tester från förra körningen' : `Rätta röda tester efter tåg ${nr}`,
    beskrivning: `Hela sviten är röd på grenen, så ingenting kan levereras förrän det är rättat. Var och en av de senaste punkterna var grön för sig, så felet ligger troligen i hur de samverkar. Se git log för de senaste ändringarna. Utskrift från tåget:\n\n${kort(provning.text, 3000)}`,
    klart_nar: ['De tester som föll är gröna', 'Inget test är borttaget eller avstängt för att bli grönt'],
    filer: ['app/', 'motor/', 'data/', 'test/', 'verktyg/', 'docs/'], tester: filer, storlek_min: Math.min(8, K.maxStorlek), svar: true, backlogg: [],
  };
  medKo((ko) => {
    const finns = ko.punkter.find((p) => p.kalla === 'taget' && KO.OPPNA.includes(p.status));
    if (finns) {
      if (finns.status === 'redo') {
        Object.assign(finns, { beskrivning: falt.beskrivning, tester: falt.tester, filer: falt.filer, forsok: 0 });
        // Rättningen ska alltid ligga först bland de väntande.
        ko.punkter.splice(ko.punkter.indexOf(finns), 1);
        const i = ko.punkter.findIndex((x) => x.status === 'redo');
        ko.punkter.splice(i === -1 ? ko.punkter.length : i, 0, finns);
      }
      return;
    }
    const r = KO.laggTill(ko, falt, { kalla: 'taget', forst: true, maxMin: 60 });
    if (r.fel) logg(`Rättningspunkten gick inte att lägga in: ${r.fel.join('; ')}`);
  });
}

async function korTag(nr, { slut = false } = {}) {
  if (T.tagRullar) { logg(`Tåg ${nr} ställs in, förra tåget är inte framme än`); return; }
  T.tagRullar = true;
  const rad = { korning: T.korning, tag: nr, tid: `${new Date().toISOString().slice(0, 19)}Z`, nya_punkter: T.nyaSedanTag.splice(0).join(' '),
    commit: '', tester: '', push: '', ci_forra: '', tokens: '', usd: '' };
  try {
    const sedan = T.agenter.filter((a) => !a.raknadITag);
    for (const a of sedan) a.raknadITag = true;
    rad.tokens = sedan.reduce((s, a) => s + (a.total ?? 0), 0);
    rad.usd = sedan.reduce((s, a) => s + (a.usd ?? 0), 0).toFixed(2);
    if (T.pushadSha && !T.ciKollad.has(T.pushadSha)) {
      rad.ci_forra = await ciStatus(T.pushadSha);
      if (rad.ci_forra === 'fel') {
        tillManniska(`CI är rött för ${T.pushadSha.slice(0, 7)}`, `Testerna var gröna lokalt men CI föll för commit ${T.pushadSha}. Titta på körningen under Actions i GitHub. Main spolas inte fram förrän en senare commit är grön.`, { fran: 'tåget' });
        logg(`CI är rött för ${T.pushadSha.slice(0, 7)}, se planering/manniska.md`);
      }
      if (['fel', 'ok'].includes(rad.ci_forra)) T.ciKollad.add(T.pushadSha);
    }
    const nyKod = T.senasteLeverans !== T.testadLeverans;
    const kanPusha = K.push && !T.pushStopp;
    if (!nyKod && !(kanPusha && T.vantarPaPush)) {
      rad.tester = T.rodaIRad ? 'rött, oförändrat' : '-'; rad.push = T.rodaIRad ? 'nej' : 'tomt';
      skrivTagrad(rad);
      logg(T.rodaIRad ? `Tåg ${nr} står kvar: grenen är röd och rättningen är inte levererad än` : `Tåg ${nr} går tomt`);
      return;
    }
    let sha = T.grontSha;
    let lastade = T.grontPunkter;
    if (nyKod) {
      // Vad som är med på tåget avgörs i samma steg som commiten väljs. Det som levereras under testerna åker med nästa tåg.
      let leverans = '';
      const avgang = Date.now();
      sha = await medLas(() => { leverans = T.senasteLeverans; lastade = [...T.opushat]; bokfor(`Tåg ${nr}: bokföring`); return gitKrav(['rev-parse', 'HEAD']); });
      // Hela sviten och sajtbygget körs i en egen arbetskopia, så att spåren kan fortsätta under tiden.
      const prov = join(TAGDIR, 'prov');
      gitKrav(['checkout', '-q', '--detach', sha], prov);
      git(['clean', '-fdq'], prov);
      const t = await korTester([], { cwd: prov });
      let bygge = { ok: true, ut: '' };
      if (t.ok && existsSync(join(prov, 'verktyg/bygg-sajt.mjs'))) bygge = await kor(process.execPath, ['verktyg/bygg-sajt.mjs', '_site'], { cwd: prov });
      T.testadLeverans = leverans;
      rad.commit = sha.slice(0, 7);
      // Har en rättning levererats medan tåget testade gäller resultatet en gammal version och räknas inte.
      const rattadUnderTiden = T.rattningLevererad > avgang;
      if (!rattadUnderTiden) T.kandaRoda = new Set(t.ok ? [] : t.fel.map((f) => f.namn));
      if ((!t.ok || !bygge.ok) && rattadUnderTiden) {
        T.testadLeverans = '';
        rad.tester = t.ok ? 'bygget föll' : `rött ${t.fail}`; rad.push = 'nej';
        skrivTagrad(rad);
        logg(`Tåg ${nr} var rött, men en rättning levererades medan det testade. Nästa tåg testar igen.`);
        return;
      }
      if (!t.ok || !bygge.ok) {
        T.rodaIRad += 1; T.grontSha = ''; T.grontPunkter = []; T.vantarPaPush = false;
        rad.tester = t.ok ? 'bygget föll' : `rött ${t.fail}`; rad.push = 'nej';
        skrivTagrad(rad);
        const provning = t.ok ? { fel: [], text: `Sajtbygget föll: ${kort(bygge.ut, 1500)}` } : t;
        T.senasteRod = { nr, provning, wt: prov };
        rattningspunkt(nr, provning, prov);
        logg(`Tåg ${nr} står kvar: ${kort(provning.text, 200)}. En rättning ligger först i kön.`);
        if (T.rodaIRad >= 3) avsluta('tre röda tåg i rad');
        return;
      }
      T.rodaIRad = 0; T.grontSha = sha; T.grontPunkter = lastade; T.vantarPaPush = true; T.senasteRod = null; T.rattningarFoll = 0;
      strykInaktuellaRattningar('tåget är grönt');
      rad.tester = `grönt ${t.pass}`;
    } else rad.tester = 'grönt sedan förra tåget';
    rad.commit = sha.slice(0, 7);
    const antal = lastade.length;
    if (!sha) {
      rad.push = 'nej';
      logg(`Tåg ${nr}: inget grönt att pusha`);
    } else if (!kanPusha) {
      rad.push = 'av';
      logg(`Tåg ${nr}: ${antal} punkter gröna på grenen (${rad.commit}), push är av`);
    } else {
      const p = await pusha(sha);
      if (p.ok) {
        rad.push = 'ja'; T.pushadSha = sha; T.opushat = T.opushat.filter((id) => !lastade.includes(id)); T.vantarPaPush = false;
        logg(`Tåg ${nr} har gått: ${antal} punkter, ${rad.tester}, ${rad.commit} pushad`);
      } else {
        rad.push = p.avvisad ? 'avvisad' : 'fel';
        if (p.avvisad) {
          T.pushStopp = true;
          tillManniska('Pushen avvisades', `Grenen ${T.bas} har commits på GitHub som saknas lokalt. Tåget pushar inte mer under den här körningen. Slå ihop med: git pull --no-rebase origin ${T.bas}, och pusha sedan.`, { fran: 'tåget' });
        }
        logg(`Tåg ${nr}: pushen gick inte (${kort(p.ut, 160)}). Arbetet ligger kvar på grenen.`);
      }
    }
    skrivTagrad(rad);
  } catch (e) {
    rad.tester = rad.tester || 'fel'; rad.push = rad.push || 'fel';
    skrivTagrad(rad);
    logg(`Tåg ${nr}: oväntat fel: ${e.message}`);
  } finally {
    T.tagRullar = false;
    if (!slut) tick();
  }
}

// ------------------------------------------------------------------ granskaren
async function granska() {
  const commits = git(['log', '--format=%h %s', `${T.startSha}..HEAD`]).ut.split('\n').filter((r) => /^[0-9a-f]+ K-\d+:/.test(r));
  if (!commits.length) return;
  const ko = lasKo();
  if (!ko) return;
  const levererade = ko.punkter.filter((p) => p.status === 'klar' && p.slut && Date.parse(p.slut) >= T.start);
  logg(`Granskaren läser ${commits.length} leveranser (${K.modell.granskare}) …`);
  const prompt = `Granska det som levererades mellan ${T.startSha.slice(0, 7)} och HEAD. Börja med: git diff --stat ${T.startSha.slice(0, 7)} HEAD\n\n`
    + `Levererade punkter\n${levererade.map((p) => `- ${p.id} (${p.commit}): ${p.titel}\n  Klart när: ${p.klart_nar.join(' | ')}\n  Utvecklarens sammanfattning: ${kort(p.not, 300)}`).join('\n')}`;
  const r = await korAgent({ etikett: 'granskare', roll: 'granskare', modell: K.modell.granskare, effort: K.effort.granskare, system: ROLL_GRANSKARE(), prompt, cwd: ROT,
    verktyg: ['Read', 'Glob', 'Grep', 'Bash'], tillat: ['Bash(git diff:*)', 'Bash(git log:*)', 'Bash(git show:*)'], schema: SCHEMA_GRANSKNING, tidsgransMs: 10 * 60000 });
  if (!r.ok || !r.svar) { logg(`Granskaren gav inget resultat: ${r.fel || 'fel format'}`); return; }
  let u = laggInPlan({ nya: r.svar.nya ?? [] }, 'granskare');
  // Fynd som inte gick att lägga in går tillbaka en gång, som för projektledaren. Annars tappas de.
  if (u.fel.length && r.session) {
    logg(`Granskarens fynd hade ${u.fel.length} fel, ber om rättning`);
    const r2 = await korAgent({ etikett: 'granskare-rattning', roll: 'granskare', modell: K.modell.granskare, effort: K.effort.granskare, system: ROLL_GRANSKARE(), fortsatt: r.session,
      prompt: `De här fynden gick inte att lägga in i kön:\n${u.fel.map((f) => `- ${f}`).join('\n')}\n\nLämna bara rättade versioner av dem under nya. storlek_min är ett heltal från 1 till ${K.maxStorlek}; dela fyndet om det är större. Upprepa inte fynd som redan är inlagda.`,
      cwd: ROT, verktyg: ['Read', 'Glob', 'Grep'], schema: SCHEMA_GRANSKNING, tidsgransMs: 5 * 60000 });
    if (r2.ok && r2.svar) { const u2 = laggInPlan({ nya: r2.svar.nya ?? [] }, 'granskare'); u = { tillagda: [...u.tillagda, ...u2.tillagda], strukna: [], fel: u2.fel }; }
  }
  T.granskning = { omdome: r.svar.omdome, fynd: u.tillagda, fel: u.fel };
  logg(`Granskaren: ${u.tillagda.length} fynd lagda i kön${u.fel.length ? `, ${u.fel.length} gick inte att lägga in` : ''}. ${kort(r.svar.omdome, 240)}`);
}

// ------------------------------------------------------------------ rapport
function summera() {
  const perRoll = {};
  for (const a of T.agenter) {
    const r = perRoll[a.roll] ??= { agenter: 0, varv: 0, in: 0, skapad: 0, last: 0, ut: 0, total: 0, usd: 0, sekunder: 0 };
    r.agenter += 1; r.sekunder += a.sekunder;
    for (const k of ['varv', 'in', 'skapad', 'last', 'ut', 'total', 'usd']) r[k] += a[k] ?? 0;
  }
  const allt = { agenter: 0, varv: 0, in: 0, skapad: 0, last: 0, ut: 0, total: 0, usd: 0, sekunder: 0 };
  for (const r of Object.values(perRoll)) for (const k of Object.keys(allt)) allt[k] += r[k];
  for (const r of [...Object.values(perRoll), allt]) r.usd = Math.round(r.usd * 100) / 100;
  return { perRoll, allt };
}

function skrivRapport(orsak) {
  const ko = lasKo() ?? KO.tomKo();
  const mina = ko.punkter.filter((p) => p.slut && Date.parse(p.slut) >= T.start);
  const { perRoll, allt } = summera();
  const rapport = {
    korning: T.korning, start: new Date(T.start).toISOString(), slut: new Date().toISOString(),
    minuter: Math.round((Date.now() - T.start) / 6000) / 10, avslutad: orsak, gren: T.bas, start_commit: T.startSha.slice(0, 7),
    slut_commit: git(['rev-parse', '--short', 'HEAD']).ut,
    installningar: { tag: K.tag, minuter: K.minuter, spar: K.spar, tidsgrans: K.tidsgrans, push: K.push, modell: K.modell, effort: K.effort },
    punkter: {
      klara: mina.filter((p) => p.status === 'klar').map((p) => ({ id: p.id, titel: p.titel, backlogg: p.backlogg, plan_min: p.storlek_min, minuter: p.minuter, varv: p.varv, usd: p.usd, commit: p.commit })),
      for_stora: T.forStora, misslyckade: T.misslyckade,
      kvar_i_kon: KO.redoPunkter(ko).length,
    },
    tag: T.tag, granskning: T.granskning ?? null,
    tokens: { per_roll: perRoll, summa: allt, agenter_utan_matning: T.omatta },
    agenter: T.agenter.map(({ raknadITag, ...a }) => a),
  };
  mkdirSync(join(ROT, 'planering/tagkorningar'), { recursive: true });
  writeFileSync(join(ROT, 'planering/tagkorningar', `${T.korning}.json`), `${JSON.stringify(rapport, null, 1)}\n`);
  return rapport;
}

function skrivSammanfattning(rapport) {
  const s = rapport.tokens.summa;
  const rader = ['', `Körningen ${rapport.korning} är klar efter ${String(rapport.minuter).replace('.', ',')} minuter: ${rapport.avslutad}.`,
    `Levererat: ${rapport.punkter.klara.length} punkter. Tåg som pushade: ${T.tag.filter((t) => t.push === 'ja').length} av ${T.tag.length}. För stora: ${rapport.punkter.for_stora.length}. Misslyckade: ${rapport.punkter.misslyckade.length}. Kvar i kön: ${rapport.punkter.kvar_i_kon}.`,
    `Tokens: ${miljoner(s.total)} (cache skapad ${miljoner(s.skapad)}, cache läst ${miljoner(s.last)}, ut ${miljoner(s.ut)}). Kostnad enligt CLI:n: ${s.usd.toFixed(2)} USD.`];
  for (const [roll, r] of Object.entries(rapport.tokens.per_roll)) rader.push(`  ${roll.padEnd(14)} ${String(r.agenter).padStart(2)} agenter, ${String(r.varv).padStart(3)} varv, ${miljoner(r.total)}, ${r.usd.toFixed(2)} USD`);
  const omatta = rapport.tokens.agenter_utan_matning;
  if (omatta) rader.push(`  ${omatta === 1 ? '1 agent avbröts och saknar' : `${omatta} agenter avbröts och saknar`} mätning.`);
  if (T.opushat.length) rader.push(`${T.opushat.length} punkter ligger kvar lokalt på ${T.bas} och är inte pushade: ${T.opushat.join(', ')}.`);
  rader.push(`Rapport: planering/tagkorningar/${rapport.korning}.json. Agenternas svar: .tag/logg/${rapport.korning}/`);
  console.log(rader.join('\n'));
  if (LOGGFIL) appendFileSync(LOGGFIL, `${rader.join('\n')}\n`);
}

// ------------------------------------------------------------------ styrning
function tick() {
  if (T.slutar || T.avbryter || K.baraPlanera) return;
  if (existsSync(STOPPFIL)) { rmSync(STOPPFIL, { force: true }); avsluta('stoppad med .tag/stopp'); return; }
  planeraVidBehov();
  for (const s of T.spar) startaNasta(s);
  const ko = lasKo();
  if (!ko || T.plRullar || T.stangt || T.spar.some((s) => s.punkt)) return;
  for (const p of ko.punkter.filter((x) => x.status === 'redo')) {
    const fel = KO.kollaInnehall(p, { maxMin: 60 });
    if (fel.length && !T.varnade.has(p.id)) { T.varnade.add(p.id); logg(`${p.id} hoppas över tills den är rättad i ${KO.KOFIL}: ${fel.join('; ')}`); }
  }
  // Ingenting byggs, ingenting går att starta, projektledaren hade inget nytt och allt som är levererat är testat grönt.
  // Är grenen röd eller otestad fortsätter körningen, så att nästa tåg kan lägga in en rättning.
  const alltTestat = !T.tagRullar && T.senasteLeverans === T.testadLeverans && T.rodaIRad === 0;
  if (!KO.nastaPunkt(ko) && T.plTomma >= 1 && T.handelser === 0 && alltTestat) avsluta('kön är tom och projektledaren har inget mer att lägga in');
}

async function avsluta(orsak) {
  if (T.slutar) return;
  T.slutar = true; T.stangt = true;
  for (const k of T.klockor) { clearTimeout(k); clearInterval(k); }
  const igang = T.spar.filter((s) => s.punkt);
  logg(`Avslutar: ${orsak}.${igang.length ? ` Väntar på ${igang.map((s) => s.punkt).join(' och ')}.` : ''}`);
  await Promise.allSettled([...T.spar.map((s) => s.lofte), T.plLofte, T.tagLofte].filter(Boolean));
  try {
    if (K.granska) await granska();
    await korTag('slut', { slut: true });
    const rapport = skrivRapport(orsak);
    // Sista bokföringen pushas bara om all kod redan är testad och pushad. Annars ligger den kvar lokalt.
    const bokford = await medLas(() => bokfor(`Tåg ${T.korning}: slutbokföring`));
    if (bokford && K.push && !T.pushStopp && !T.opushat.length && !T.vantarPaPush && T.pushadSha) {
      const t = await korTester(['test/ko.test.js', 'test/planering.test.js'].filter((f) => existsSync(join(ROT, f))), { cwd: ROT });
      if (t.ok) { const p = await pusha(gitKrav(['rev-parse', 'HEAD'])); logg(p.ok ? 'Slutbokföringen är pushad' : `Slutbokföringen gick inte att pusha: ${kort(p.ut, 160)}`); }
      else logg(`Slutbokföringen pushas inte: ${kort(t.text, 200)}`);
    }
    stadaArbetskopior();
    skrivSammanfattning(rapport);
  } catch (e) {
    logg(`Fel under avslutningen: ${e.message}`);
    process.exitCode = 1;
  }
  process.exit();
}

function avbryt() {
  if (T.avbryter) process.exit(130);
  T.avbryter = true; T.stangt = true;
  logg('Avbryter: stoppar agenterna. Ingenting pushas. Påbörjade punkter läggs tillbaka i kön.');
  for (const b of T.barn) { try { process.kill(-b.pid, 'SIGTERM'); } catch { /* redan borta */ } }
  setTimeout(() => {
    medKo((ko) => { for (const p of ko.punkter) if (p.status === 'pagar') { p.status = 'redo'; delete p.start; delete p.spar; } });
    try { if (!K.baraPlanera) skrivRapport('avbruten för hand'); stadaArbetskopior(); } catch (e) { logg(e.message); }
    process.exit(130);
  }, 1500);
}

function forkontroll() {
  if (!git(['rev-parse', '--is-inside-work-tree']).ok) throw new Error('Det här är inget git-repo.');
  T.bas = gitKrav(['rev-parse', '--abbrev-ref', 'HEAD']);
  if (T.bas === 'HEAD') throw new Error('Checka ut en gren först, tåget levererar till den gren du står på.');
  const smuts = andradeFiler(ROT).map((x) => x.fil).filter((f) => !BOKFORING.some((b) => f === b || f.startsWith(`${b}/`)));
  if (smuts.length) throw new Error(`Arbetskatalogen har ändringar som inte är committade: ${smuts.slice(0, 5).join(', ')}. Committa eller lägg undan dem först.`);
  if (!git(['config', 'user.name']).ok || !git(['config', 'user.email']).ok) throw new Error('Git saknar user.name eller user.email. Sätt dem med git config.');
  if (!existsSync(join(ROT, 'node_modules'))) throw new Error('node_modules saknas. Kör npm ci först.');
  try { execFileSync(K.claude, ['--version'], { stdio: 'ignore' }); } catch { throw new Error(`Hittar inte Claude Code (${K.claude}). Installera CLI:n eller sätt TAG_CLAUDE.`); }
  const fel = KO.kollaKo(KO.lasKo(ROT));
  if (fel.length) throw new Error(`${KO.KOFIL} har fel:\n${fel.join('\n')}`);
  T.startSha = gitKrav(['rev-parse', 'HEAD']);
  T.senasteLeverans = T.startSha;
  if (!K.push) T.testadLeverans = T.startSha;
  if (K.push) {
    const url = git(['remote', 'get-url', 'origin']);
    if (!url.ok) throw new Error('Det finns ingen remote som heter origin. Lägg till en eller kör med --ingen-push.');
    T.repo = (url.ut.replace(/\.git$/, '').match(/([^/:]+\/[^/:]+)$/) ?? [])[1] ?? '';
    T.harGh = (() => { try { execFileSync('gh', ['--version'], { stdio: 'ignore' }); return true; } catch { return false; } })();
    const fjarr = git(['rev-parse', '-q', '--verify', `refs/remotes/origin/${T.bas}`]);
    // Ligger det redan opushade commits på grenen testas och pushas de med första tåget.
    if (fjarr.ok && fjarr.ut === T.startSha) { T.testadLeverans = T.startSha; T.pushadSha = T.startSha; }
    if (!/^claude\//.test(T.bas) && T.bas !== 'main') logg(`Obs: CI testar bara main och grenar som börjar med claude/. Grenen ${T.bas} pushas men befordras inte till main.`);
  }
}

async function main() {
  T.korning = new Date(T.start).toISOString().slice(0, 16).replace(/[-:]/g, '').replace('T', '-');
  forkontroll();
  const loggdir = join(TAGDIR, 'logg', T.korning);
  mkdirSync(loggdir, { recursive: true });
  LOGGFIL = join(loggdir, 'tag.log');
  // .tag/ och länken till node_modules ska aldrig följa med i en commit, inte heller från en arbetskopia.
  const undantag = join(resolve(ROT, gitKrav(['rev-parse', '--git-common-dir'])), 'info', 'exclude');
  mkdirSync(dirname(undantag), { recursive: true });
  const nu = existsSync(undantag) ? readFileSync(undantag, 'utf8') : '';
  const saknas = ['.tag/', ...LANKAR].filter((r) => !nu.split('\n').includes(r));
  if (saknas.length) appendFileSync(undantag, `${nu.endsWith('\n') || !nu ? '' : '\n'}${saknas.join('\n')}\n`);
  // Punkter som stod som pågående när en tidigare körning dog läggs tillbaka.
  medKo((ko) => { for (const p of ko.punkter) if (p.status === 'pagar') { p.status = 'redo'; delete p.start; delete p.spar; } });

  // Agenterna körs i egna processgrupper och måste stoppas uttryckligen när körningen avbryts.
  process.on('SIGINT', avbryt);
  process.on('SIGTERM', avbryt);

  if (K.baraPlanera) {
    logg(`Planering utan bygge på ${T.bas}. Projektledare: ${K.modell.projektledare}.`);
    planeraVidBehov();
    await T.plLofte;
    const { allt } = summera();
    logg(`Klart: ${miljoner(allt.total)} tokens, ${allt.usd.toFixed(2)} USD enligt CLI:n. Kön står i ${KO.KOFIL} och är inte committad. Visa den med: npm run ko`);
    process.exit(T.agenter.some((a) => a.utfall !== 'ok') ? 1 : 0);
  }

  rmSync(STOPPFIL, { force: true });
  for (let i = 1; i <= K.spar; i++) T.spar.push({ nr: i, gren: `tag/spar-${i}`, wt: forberedArbetskopia(`spar-${i}`, `tag/spar-${i}`), punkt: null, lofte: null });
  forberedArbetskopia('prov', null);
  logg(`Körning ${T.korning} på ${T.bas}: ${K.tag} tåg med ${K.minuter} minuter emellan, ${K.spar} spår, push ${K.push ? 'på' : 'av'}.`);
  // Är grenen redan röd från en tidigare körning ska rättningen gå först och bandet stå still tills den är levererad.
  logg('Kör hela sviten på grenen innan spåren startar …');
  const fore = await korTester([], { cwd: join(TAGDIR, 'prov') });
  // Starten räknas som en helkörning av startcommiten, så första tåget testar bara det som har levererats sedan dess.
  T.testadLeverans = T.startSha;
  T.kandaRoda = new Set(fore.ok ? [] : fore.fel.map((f) => f.namn));
  if (!fore.ok) {
    T.rodaIRad = 1;
    T.senasteRod = { nr: 'start', provning: fore, wt: join(TAGDIR, 'prov') };
    rattningspunkt('start', fore, join(TAGDIR, 'prov'));
    logg(`Grenen är röd från start: ${kort(fore.text, 200)}. Rättningen går först.`);
  } else {
    logg(`Grenen är grön: ${fore.pass} tester`);
    strykInaktuellaRattningar('grenen var grön vid start');
    // Opushade commits från en tidigare körning är nu testade och pushas med första tåget.
    if (K.push && T.pushadSha !== T.startSha) { T.grontSha = T.startSha; T.vantarPaPush = true; }
  }
  const roll = (r) => `${K.modell[r]}${K.effort[r] ? ` ${K.effort[r]}` : ''}`;
  logg(`Modeller: projektledare ${roll('projektledare')}, utvecklare ${roll('utvecklare')} (svåra punkter ${roll('svar')}), granskare ${K.granska ? roll('granskare') : 'av'}. Stoppa mjukt med: touch .tag/stopp. Avbryt direkt med Ctrl-C.`);
  for (let n = 1; n <= K.tag; n++) {
    T.klockor.push(setTimeout(() => {
      T.tagLofte = korTag(n).then(() => { if (n === K.tag) avsluta('sista tåget har gått'); });
      // Efter sista tåget startas inget nytt. Det som redan byggs åker med sluttåget.
      if (n === K.tag) T.stangt = true;
    }, n * K.minuter * 60000));
  }
  T.klockor.push(setInterval(tick, 15000));
  tick();
}

main().catch((e) => { console.error(`Tåget kan inte starta: ${e.message}`); process.exit(1); });
