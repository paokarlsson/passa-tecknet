#!/usr/bin/env node
// Tokenprognoser per backloggsuppgift, med logg över varje ändring.
//
//   node verktyg/prognos.mjs init <skattning.json> --tid <ISO>
//   node verktyg/prognos.mjs justera <ID> <falt> <värde> --sprint N --orsak "..." --tid <ISO>
//   node verktyg/prognos.mjs sprint --sprint N --matning <fil.json> --start <ISO> --slut <ISO>
//        --plan ID[:andel],... --klara ID,... [--delvis ID:andel,...] --mal "..." [--commit sha] [--tid <ISO>]
//   node verktyg/prognos.mjs kvittera --sprint N --commit sha --ci ok|fel
//   node verktyg/prognos.mjs sammanfatta
//
// Filer i planering/:
//   prognos.csv      Gällande prognos per uppgift. ursprung_* ändras aldrig (teamets första skattning),
//                    bas_* är teamets bedömning (ändras bara med «justera»), est_* = bas × kalibreringsfaktor.
//   prognoslogg.csv  Bara tillägg. En rad per ändrat fält per uppgift, med gammalt och nytt värde,
//                    faktor, metod och orsak. Raden TOTAL loggar hur hela restprognosen rör sig.
//   kalibrering.json Kalibreringsfaktorer (globalt och per epos) och deras historik.
//   sprintar.csv     En rad per sprint: tid, plan, utfall, prognos mot faktiskt.
//
// Kalibrering: efter varje sprint räknas kvoten k = faktiskt / prognos för det arbete som blev klart.
// Faktorn uppdateras som glidande medel: f_ny = f_gammal × (1 - ALFA) + f_gammal × k × ALFA,
// globalt och för varje epos som arbetades med (viktat efter andel). Epos utan egna mätningar använder
// den globala faktorn. Alla kvarvarande uppgifter räknas om: est = bas × f.
// Tid kalibreras på samma sätt: kvar_minuter = Σ est_sprintar × kvar_andel × 10 × faktor_tid.
import { readFileSync, writeFileSync, existsSync, appendFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROT = join(dirname(fileURLToPath(import.meta.url)), '..');
const P = (f) => join(ROT, 'planering', f);
const ALFA = 0.5;
const FALT_P = ['id', 'uppgift', 'epos', 'prio', 'status', 'ai_genomforbarhet', 'osakerhet', 'kvar_andel',
  'est_sprintar', 'ursprung_output', 'ursprung_total', 'bas_output', 'bas_total', 'est_output', 'est_total',
  'faktisk_output', 'faktisk_total', 'version', 'andrad_sprint', 'motivering'];
const FALT_L = ['nr', 'tid', 'sprint', 'id', 'falt', 'gammalt', 'nytt', 'faktor', 'metod', 'orsak'];
const FALT_S = ['sprint', 'start', 'slut', 'minuter', 'mal', 'plan', 'klart', 'prognos_plan_total', 'prognos_klart_output',
  'prognos_klart_total', 'faktisk_output', 'faktisk_total', 'kvot_output', 'kvot_total', 'faktor_output', 'faktor_total',
  'kvar_total_fore', 'kvar_total_efter', 'kvar_sprintar', 'commit', 'prognos_minuter', 'kvot_tid', 'faktor_tid', 'kvar_minuter', 'ci'];

// ------------------------------------------------------------------ csv
const ren = (v) => String(v ?? '').replace(/\s*[;\r\n]+\s*/g, ', ').trim();
function lasCsv(fil) {
  if (!existsSync(fil)) return [];
  const [huvud, ...rader] = readFileSync(fil, 'utf8').replace(/\n+$/, '').split('\n');
  const f = huvud.split(';');
  return rader.filter(Boolean).map((r) => Object.fromEntries(r.split(';').map((v, i) => [f[i], v])));
}
function skrivCsv(fil, falt, rader) {
  writeFileSync(fil, [falt.join(';'), ...rader.map((r) => falt.map((k) => ren(r[k])).join(';'))].join('\n') + '\n');
}
function laggTill(fil, falt, rad) {
  if (!existsSync(fil)) writeFileSync(fil, falt.join(';') + '\n');
  else if (readFileSync(fil, 'utf8').split('\n')[0] !== falt.join(';')) skrivCsv(fil, falt, lasCsv(fil)); // nya kolumner läggs till sist
  appendFileSync(fil, falt.map((k) => ren(rad[k])).join(';') + '\n');
}

// ------------------------------------------------------------------ argument
const [kommando, ...rest] = process.argv.slice(2);
const pos = [], opt = {};
for (let i = 0; i < rest.length; i++) {
  if (rest[i].startsWith('--')) opt[rest[i].slice(2)] = rest[i + 1] && !rest[i + 1].startsWith('--') ? rest[++i] : true;
  else pos.push(rest[i]);
}
const tid = opt.tid || new Date().toISOString();
const lista = (s) => (s && s !== true ? String(s).split(',').map((x) => x.trim()).filter(Boolean) : []);
const andelar = (s) => Object.fromEntries(lista(s).map((x) => { const [id, a] = x.split(':'); return [id, a === undefined ? 1 : Number(a)]; }));
const tal = (x) => Number(x) || 0;
const rund = (x) => Math.round(x);

let logg = lasCsv(P('prognoslogg.csv'));
let nr = logg.length ? tal(logg[logg.length - 1].nr) : 0;
function logga(rad) { nr++; laggTill(P('prognoslogg.csv'), FALT_L, { nr, tid, ...rad }); }

function kvarTotal(rader, falt = 'est_total') {
  return rader.filter((r) => r.status !== 'Klar').reduce((s, r) => s + tal(r[falt]) * tal(r.kvar_andel), 0);
}
function kvarSprintar(rader) {
  return rader.filter((r) => r.status !== 'Klar').reduce((s, r) => s + tal(r.est_sprintar) * tal(r.kvar_andel), 0);
}
function lasKal() {
  return existsSync(P('kalibrering.json')) ? JSON.parse(readFileSync(P('kalibrering.json'), 'utf8'))
    : { alfa: ALFA, global: { output: 1, total: 1 }, epos: {}, historik: [] };
}
const faktorFor = (kal, epos) => kal.epos[epos] || kal.global;
const tidFaktor = (kal) => kal.tid ?? 1;
const kvarMinuter = (rader, kal) => kvarSprintar(rader) * 10 * tidFaktor(kal);

// ------------------------------------------------------------------ backloggen
function sattBackloggStatus(id, status) {
  const csv = join(ROT, 'docs/backlogg.csv');
  const rader = readFileSync(csv, 'utf8').split('\n').map((r) => {
    const f = r.split(';');
    if (f[0] === id) f[5] = status;
    return f.join(';');
  });
  writeFileSync(csv, rader.join('\n'));
  const md = join(ROT, 'docs/backlogg.md');
  const mdRader = readFileSync(md, 'utf8').split('\n').map((r) => {
    if (!r.startsWith(`| ${id} |`)) return r;
    const f = r.split(' | ');
    f[4] = status; // | ID | Uppgift | Fas | Prio | Status | ...
    return f.join(' | ');
  });
  writeFileSync(md, mdRader.join('\n'));
}

// ------------------------------------------------------------------ kommandon
function init() {
  if (existsSync(P('prognos.csv'))) throw new Error('planering/prognos.csv finns redan. Använd justera.');
  const skattning = JSON.parse(readFileSync(pos[0], 'utf8'));
  const perId = Object.fromEntries((skattning.merged || skattning).map((u) => [u.id, u]));
  const backlogg = lasCsv(join(ROT, 'docs/backlogg.csv'));
  const rader = backlogg.map((b) => {
    const u = perId[b.ID];
    if (!u) throw new Error(`Skattning saknas för ${b.ID}`);
    const klar = b.Status === 'Klar';
    return {
      id: b.ID, uppgift: b.Uppgift, epos: b.Epos, prio: b.Prio, status: b.Status,
      ai_genomforbarhet: u.ai_genomforbarhet, osakerhet: u.osakerhet, kvar_andel: klar ? 0 : 1,
      est_sprintar: u.est_sprintar, ursprung_output: rund(u.est_output_tokens), ursprung_total: rund(u.est_total_tokens),
      bas_output: rund(u.est_output_tokens), bas_total: rund(u.est_total_tokens),
      est_output: rund(u.est_output_tokens), est_total: rund(u.est_total_tokens),
      faktisk_output: 0, faktisk_total: 0, version: 0, andrad_sprint: 0, motivering: `${u.kalla}: ${u.motivering}`,
    };
  });
  skrivCsv(P('prognos.csv'), FALT_P, rader);
  for (const r of rader) {
    logga({ sprint: 0, id: r.id, falt: 'est_total', gammalt: '', nytt: r.est_total, faktor: 1, metod: 'initial skattning', orsak: 'Teamets första skattning före sprint 1' });
    logga({ sprint: 0, id: r.id, falt: 'est_output', gammalt: '', nytt: r.est_output, faktor: 1, metod: 'initial skattning', orsak: 'Teamets första skattning före sprint 1' });
  }
  logga({ sprint: 0, id: 'TOTAL', falt: 'kvar_total', gammalt: '', nytt: rund(kvarTotal(rader)), faktor: 1, metod: 'initial skattning', orsak: `Kvar: ${kvarSprintar(rader)} sprintar` });
  writeFileSync(P('kalibrering.json'), JSON.stringify(lasKal(), null, 1) + '\n');
  console.log(`${rader.length} uppgifter, kvar ${rund(kvarTotal(rader)).toLocaleString('sv')} tokens, ${kvarSprintar(rader)} sprintar`);
}

function justera() {
  const [id, falt, varde] = pos;
  const tillatna = ['bas_output', 'bas_total', 'est_sprintar', 'ai_genomforbarhet', 'osakerhet', 'kvar_andel', 'status'];
  if (!tillatna.includes(falt)) throw new Error(`Fältet ${falt} går inte att justera. Tillåtna: ${tillatna.join(', ')}`);
  if (!opt.orsak) throw new Error('--orsak krävs: varje justering ska kunna analyseras i efterhand');
  const sprint = tal(opt.sprint);
  const rader = lasCsv(P('prognos.csv'));
  const r = rader.find((x) => x.id === id);
  if (!r) throw new Error(`Okänd uppgift ${id}`);
  const fore = rund(kvarTotal(rader));
  const kal = lasKal();
  const metod = opt.metod || 'teambedömning';
  const andra = (f, v) => { if (String(r[f]) !== String(v)) { logga({ sprint, id, falt: f, gammalt: r[f], nytt: v, faktor: '', metod, orsak: opt.orsak }); r[f] = v; } };
  andra(falt, varde);
  if (falt === 'bas_output' || falt === 'bas_total') {
    const f = faktorFor(kal, r.epos);
    andra(falt.replace('bas_', 'est_'), rund(tal(r[falt]) * (falt === 'bas_output' ? f.output : f.total)));
  }
  r.version = tal(r.version) + 1; r.andrad_sprint = sprint;
  skrivCsv(P('prognos.csv'), FALT_P, rader);
  const efter = rund(kvarTotal(rader));
  if (fore !== efter) logga({ sprint, id: 'TOTAL', falt: 'kvar_total', gammalt: fore, nytt: efter, faktor: '', metod, orsak: `Justering av ${id}: ${opt.orsak}` });
  if (falt === 'status' && ['Klar', 'Pågår', 'Att göra'].includes(varde)) sattBackloggStatus(id, varde);
  console.log(`${id}.${falt} = ${varde}`);
}

function sprint() {
  const n = tal(opt.sprint);
  if (!n) throw new Error('--sprint N krävs');
  if (lasCsv(P('sprintar.csv')).some((s) => tal(s.sprint) === n)) throw new Error(`Sprint ${n} är redan registrerad`);
  const matning = JSON.parse(readFileSync(opt.matning, 'utf8'));
  const faktiskOut = tal(matning.totalt.output), faktiskTot = tal(matning.totalt.total);
  const rader = lasCsv(P('prognos.csv'));
  const perId = Object.fromEntries(rader.map((r) => [r.id, r]));
  const plan = andelar(opt.plan);
  const klart = { ...andelar(opt.delvis) };
  for (const id of lista(opt.klara)) klart[id] = 'rest';
  for (const id of [...Object.keys(plan), ...Object.keys(klart)]) if (!perId[id]) throw new Error(`Okänd uppgift ${id}`);

  const fore = rund(kvarTotal(rader));
  const kal = lasKal();
  // Hur stor del av varje uppgift som blev klar i sprinten (andel av hela uppgiften).
  const gjort = Object.entries(klart).map(([id, a]) => {
    const r = perId[id];
    const andel = a === 'rest' ? tal(r.kvar_andel) : Math.min(tal(r.kvar_andel), a);
    return { id, r, andel, progOut: tal(r.est_output) * andel, progTot: tal(r.est_total) * andel };
  });
  const progOut = gjort.reduce((s, g) => s + g.progOut, 0), progTot = gjort.reduce((s, g) => s + g.progTot, 0);
  const progPlan = Object.entries(plan).reduce((s, [id, a]) => s + tal(perId[id].est_total) * Math.min(a, tal(perId[id].kvar_andel)), 0);
  const kOut = progOut > 0 ? faktiskOut / progOut : null, kTot = progTot > 0 ? faktiskTot / progTot : null;
  // Tid: est_sprintar är teamets skattning i 10-minuterssprintar. Faktorn tid kalibreras mot uppmätta minuter.
  if (kal.tid === undefined) {
    kal.tid = 1;
    for (const s of lasCsv(P('sprintar.csv'))) {
      const rawMin = s.klart.split(' ').filter(Boolean).reduce((a, x) => { const [id, an] = x.split(':'); return a + tal(perId[id]?.est_sprintar) * (an === undefined ? 1 : Number(an)); }, 0) * 10;
      if (!rawMin || !tal(s.minuter)) continue;
      const k = tal(s.minuter) / (rawMin * kal.tid), fore = kal.tid;
      kal.tid = kal.tid * (1 - ALFA + ALFA * k);
      logga({ sprint: n, id: 'TOTAL', falt: 'faktor_tid', gammalt: fore.toFixed(4), nytt: kal.tid.toFixed(4), faktor: kal.tid.toFixed(4), metod: `efterhandskalibrering av tid (sprint ${s.sprint})`, orsak: `Tidskalibrering infördes i sprint ${n}. Sprint ${s.sprint}: ${s.minuter} min mot prognos ${rawMin} min, kvot ${k.toFixed(3)}` });
    }
  }
  const minFore = kvarMinuter(rader, kal);
  const minuterFaktiskt = opt.start && opt.slut ? (new Date(opt.slut) - new Date(opt.start)) / 60000 : 0;
  const progMin = gjort.reduce((s, g) => s + tal(g.r.est_sprintar) * g.andel, 0) * 10 * tidFaktor(kal);
  const kTid = progMin > 0 && minuterFaktiskt > 0 ? minuterFaktiskt / progMin : null;

  // 1. Fördela det faktiska utfallet på uppgifterna efter deras andel av prognosen.
  for (const g of gjort) {
    const delTot = progTot > 0 ? g.progTot / progTot : 1 / gjort.length;
    const delOut = progOut > 0 ? g.progOut / progOut : 1 / gjort.length;
    g.r.faktisk_output = rund(tal(g.r.faktisk_output) + faktiskOut * delOut);
    g.r.faktisk_total = rund(tal(g.r.faktisk_total) + faktiskTot * delTot);
    const nyKvar = Math.max(0, Math.round((tal(g.r.kvar_andel) - g.andel) * 1000) / 1000);
    logga({ sprint: n, id: g.id, falt: 'kvar_andel', gammalt: g.r.kvar_andel, nytt: nyKvar, faktor: '', metod: 'sprintutfall', orsak: `${Math.round(g.andel * 100)} % av uppgiften klar i sprint ${n}` });
    g.r.kvar_andel = nyKvar;
    if (nyKvar === 0 && g.r.status !== 'Klar') {
      logga({ sprint: n, id: g.id, falt: 'status', gammalt: g.r.status, nytt: 'Klar', faktor: '', metod: 'sprintutfall', orsak: `Levererad i sprint ${n}` });
      g.r.status = 'Klar'; sattBackloggStatus(g.id, 'Klar');
    } else if (nyKvar > 0 && g.r.status === 'Att göra') {
      logga({ sprint: n, id: g.id, falt: 'status', gammalt: g.r.status, nytt: 'Pågår', faktor: '', metod: 'sprintutfall', orsak: `Påbörjad i sprint ${n}` });
      g.r.status = 'Pågår'; sattBackloggStatus(g.id, 'Pågår');
    }
  }

  // 2. Kalibrera faktorerna.
  const gammalGlobal = { ...kal.global };
  if (kOut !== null && kTot !== null) {
    kal.global = { output: kal.global.output * (1 - ALFA + ALFA * kOut), total: kal.global.total * (1 - ALFA + ALFA * kTot) };
    const vikt = {};
    for (const g of gjort) vikt[g.r.epos] = (vikt[g.r.epos] || 0) + (progTot > 0 ? g.progTot / progTot : 0);
    for (const [epos, w] of Object.entries(vikt)) {
      const f0 = kal.epos[epos] || gammalGlobal;
      const a = ALFA * w;
      kal.epos[epos] = { output: f0.output * (1 - a + a * kOut), total: f0.total * (1 - a + a * kTot) };
    }
  }
  if (kTid !== null) kal.tid = tidFaktor(kal) * (1 - ALFA + ALFA * kTid);
  kal.historik.push({ sprint: n, tid, kvot_tid: kTid, faktor_tid: kal.tid, kvot_output: kOut, kvot_total: kTot, global_fore: gammalGlobal, global_efter: kal.global, epos: { ...kal.epos } });
  writeFileSync(P('kalibrering.json'), JSON.stringify(kal, null, 1) + '\n');

  // 3. Räkna om alla uppgifter som inte är klara, och logga varje ändring.
  let andrade = 0;
  for (const r of rader) {
    if (r.status === 'Klar') continue;
    const f = faktorFor(kal, r.epos);
    const nyOut = rund(tal(r.bas_output) * f.output), nyTot = rund(tal(r.bas_total) * f.total);
    const kalla = kal.epos[r.epos] ? `epos «${r.epos}»` : 'global';
    let andrad = false;
    if (nyTot !== tal(r.est_total)) { logga({ sprint: n, id: r.id, falt: 'est_total', gammalt: r.est_total, nytt: nyTot, faktor: f.total.toFixed(4), metod: `kalibrering (${kalla})`, orsak: `Sprint ${n}: faktiskt/prognos total = ${kTot?.toFixed(3)}` }); r.est_total = nyTot; andrad = true; }
    if (nyOut !== tal(r.est_output)) { logga({ sprint: n, id: r.id, falt: 'est_output', gammalt: r.est_output, nytt: nyOut, faktor: f.output.toFixed(4), metod: `kalibrering (${kalla})`, orsak: `Sprint ${n}: faktiskt/prognos output = ${kOut?.toFixed(3)}` }); r.est_output = nyOut; andrad = true; }
    if (andrad) { r.version = tal(r.version) + 1; r.andrad_sprint = n; andrade++; }
  }
  skrivCsv(P('prognos.csv'), FALT_P, rader);
  const efter = rund(kvarTotal(rader));
  logga({ sprint: n, id: 'TOTAL', falt: 'kvar_total', gammalt: fore, nytt: efter, faktor: kal.global.total.toFixed(4), metod: 'sprintutfall + kalibrering', orsak: `Sprint ${n}: ${gjort.length} uppgifter arbetade, ${andrade} prognoser omräknade. Kvar ${kvarSprintar(rader).toFixed(1)} sprintar` });

  const minEfter = kvarMinuter(rader, kal);
  logga({ sprint: n, id: 'TOTAL', falt: 'kvar_minuter', gammalt: minFore.toFixed(0), nytt: minEfter.toFixed(0), faktor: tidFaktor(kal).toFixed(4), metod: 'sprintutfall + tidskalibrering', orsak: `Sprint ${n}: ${minuterFaktiskt.toFixed(1)} min mot prognos ${progMin.toFixed(1)} min (kvot ${kTid?.toFixed(3)})` });
  const minuter = minuterFaktiskt ? minuterFaktiskt.toFixed(1) : '';
  laggTill(P('sprintar.csv'), FALT_S, {
    sprint: n, start: opt.start, slut: opt.slut, minuter, mal: opt.mal, commit: opt.commit,
    plan: Object.entries(plan).map(([id, a]) => (a === 1 ? id : `${id}:${a}`)).join(' '),
    klart: gjort.map((g) => (g.andel >= 0.999 ? g.id : `${g.id}:${g.andel}`)).join(' '),
    prognos_plan_total: rund(progPlan), prognos_klart_output: rund(progOut), prognos_klart_total: rund(progTot),
    faktisk_output: faktiskOut, faktisk_total: faktiskTot, kvot_output: kOut?.toFixed(3), kvot_total: kTot?.toFixed(3),
    faktor_output: kal.global.output.toFixed(4), faktor_total: kal.global.total.toFixed(4),
    kvar_total_fore: fore, kvar_total_efter: efter, kvar_sprintar: kvarSprintar(rader).toFixed(1),
    prognos_minuter: progMin.toFixed(1), kvot_tid: kTid?.toFixed(3), faktor_tid: tidFaktor(kal).toFixed(4), kvar_minuter: minEfter.toFixed(0),
  });
  console.log(`Sprint ${n}: prognos ${rund(progTot).toLocaleString('sv')} / faktiskt ${faktiskTot.toLocaleString('sv')} total (kvot ${kTot?.toFixed(2)}), ` +
    `output ${rund(progOut).toLocaleString('sv')} / ${faktiskOut.toLocaleString('sv')} (kvot ${kOut?.toFixed(2)}). ${andrade} prognoser omräknade. ` +
    `Kvar: ${efter.toLocaleString('sv')} tokens, ${kvarSprintar(rader).toFixed(1)} sprintar à 10 min enligt teamet = ${minEfter.toFixed(0)} min kalibrerat (tidskvot ${kTid?.toFixed(2)}).`);
}

function kvittera() {
  const n = tal(opt.sprint);
  const rader = lasCsv(P('sprintar.csv'));
  const s = rader.find((r) => tal(r.sprint) === n);
  if (!s) throw new Error(`Sprint ${n} finns inte`);
  if (opt.commit) s.commit = opt.commit;
  if (opt.ci) s.ci = opt.ci;
  skrivCsv(P('sprintar.csv'), FALT_S, rader);
  console.log(`Sprint ${n}: commit ${s.commit}, ci ${s.ci}`);
}

function ny() {
  const [id] = pos;
  for (const k of ['uppgift', 'epos', 'fas', 'prio', 'storlek', 'klart', 'output', 'total', 'sprintar', 'genomforbarhet', 'orsak']) {
    if (!opt[k]) throw new Error(`--${k} krävs`);
  }
  const rader = lasCsv(P('prognos.csv'));
  if (rader.some((r) => r.id === id)) throw new Error(`${id} finns redan`);
  const sprint = tal(opt.sprint);
  const kal = lasKal();
  const f = faktorFor(kal, opt.epos);
  const status = opt.status || 'Att göra';
  const beror = opt.beror && opt.beror !== true ? opt.beror : '';
  const csvRad = [id, opt.uppgift, opt.epos, opt.fas, opt.prio, status, opt.storlek, opt.klart, beror].map(ren).join(';');
  const csvFil = join(ROT, 'docs/backlogg.csv');
  writeFileSync(csvFil, readFileSync(csvFil, 'utf8').replace(/\n*$/, '\n') + csvRad + '\n');
  const mdFil = join(ROT, 'docs/backlogg.md');
  let md = readFileSync(mdFil, 'utf8').replace(/\n*$/, '\n');
  const mdRad = `| ${[id, opt.uppgift, opt.fas, opt.prio, status, opt.storlek, opt.klart, beror].map(ren).join(' | ')} |`;
  if (!md.includes(`\n## ${opt.epos}\n`)) md += `\n## ${opt.epos}\n\n| ID | Uppgift | Fas | Prio | Status | Storlek | Klart när | Beror på |\n|---|---|---|---|---|---|---|---|\n`;
  const delar = md.split(`\n## ${opt.epos}\n`);
  const efter = delar[1].split('\n## ');
  efter[0] = efter[0].replace(/\n*$/, '\n') + mdRad + '\n' + (efter.length > 1 ? '\n' : '');
  md = delar[0] + `\n## ${opt.epos}\n` + efter.join('\n## ');
  writeFileSync(mdFil, md);
  const klar = status === 'Klar';
  const r = {
    id, uppgift: opt.uppgift, epos: opt.epos, prio: opt.prio, status, ai_genomforbarhet: opt.genomforbarhet,
    osakerhet: opt.osakerhet || 'medel', kvar_andel: klar ? 0 : 1, est_sprintar: tal(opt.sprintar),
    ursprung_output: tal(opt.output), ursprung_total: tal(opt.total), bas_output: tal(opt.output), bas_total: tal(opt.total),
    est_output: rund(tal(opt.output) * f.output), est_total: rund(tal(opt.total) * f.total),
    faktisk_output: 0, faktisk_total: 0, version: 0, andrad_sprint: sprint, motivering: opt.orsak,
  };
  const fore = rund(kvarTotal(rader));
  rader.push(r);
  skrivCsv(P('prognos.csv'), FALT_P, rader);
  logga({ sprint, id, falt: 'est_total', gammalt: '', nytt: r.est_total, faktor: f.total.toFixed(4), metod: 'ny uppgift', orsak: opt.orsak });
  logga({ sprint, id, falt: 'est_output', gammalt: '', nytt: r.est_output, faktor: f.output.toFixed(4), metod: 'ny uppgift', orsak: opt.orsak });
  const efterTot = rund(kvarTotal(rader));
  if (fore !== efterTot) logga({ sprint, id: 'TOTAL', falt: 'kvar_total', gammalt: fore, nytt: efterTot, faktor: '', metod: 'ny uppgift', orsak: `Ny uppgift ${id}: ${opt.uppgift}` });
  console.log(`${id} tillagd: ${r.est_total.toLocaleString('sv')} total, ${r.est_output.toLocaleString('sv')} output`);
}

function sammanfatta() {
  const rader = lasCsv(P('prognos.csv'));
  const kal = lasKal();
  console.log(`Kvar: ${rund(kvarTotal(rader)).toLocaleString('sv')} total, ${rund(kvarTotal(rader, 'est_output')).toLocaleString('sv')} output, ${kvarSprintar(rader).toFixed(1)} sprintar`);
  console.log(`Faktor globalt: output ${kal.global.output.toFixed(3)}, total ${kal.global.total.toFixed(3)}`);
  const nasta = rader.filter((r) => r.status !== 'Klar' && r.ai_genomforbarhet !== 'manuell');
  console.log('Ej klara, AI-genomförbara:', nasta.length);
}

const K = { init, justera, sprint, ny, kvittera, sammanfatta }[kommando];
if (!K) { console.error('Kommandon: init, justera, sprint, ny, sammanfatta'); process.exit(1); }
K();
