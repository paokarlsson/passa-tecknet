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

const ROT = process.env.PROGNOS_ROT || join(dirname(fileURLToPath(import.meta.url)), '..');
const P = (f) => join(ROT, 'planering', f);
const ALFA = 0.5;
const FALT_P = ['id', 'uppgift', 'epos', 'prio', 'status', 'ai_genomforbarhet', 'osakerhet', 'kvar_andel',
  'est_sprintar', 'ursprung_output', 'ursprung_total', 'bas_output', 'bas_total', 'est_output', 'est_total',
  'faktisk_output', 'faktisk_total', 'version', 'andrad_sprint', 'motivering', 'est_minuter'];
// Fält i prognos.csv som alltid ska vara tal (justera vägrar annat).
const NUMERISKA_FALT = ['est_sprintar', 'kvar_andel', 'est_output', 'est_total', 'bas_output', 'bas_total',
  'ursprung_output', 'ursprung_total', 'faktisk_output', 'faktisk_total', 'est_minuter'];
const arTal = (v) => typeof v === 'string' && /^-?(\d+(\.\d*)?|\.\d+)(e[+-]?\d+)?$/i.test(v.trim()) && Number.isFinite(Number(v));
const FALT_L = ['nr', 'tid', 'sprint', 'id', 'falt', 'gammalt', 'nytt', 'faktor', 'metod', 'orsak'];
const FALT_S = ['sprint', 'start', 'slut', 'minuter', 'mal', 'plan', 'klart', 'prognos_plan_total', 'prognos_klart_output',
  'prognos_klart_total', 'faktisk_output', 'faktisk_total', 'kvot_output', 'kvot_total', 'faktor_output', 'faktor_total',
  'kvar_total_fore', 'kvar_total_efter', 'kvar_sprintar', 'commit', 'prognos_minuter', 'kvot_tid', 'faktor_tid', 'kvar_minuter', 'ci',
  'prognos_sprint_total', 'prognos_sprint_output', 'plan_es', 'V_fore', 'V_utfall', 'kostnadskvot_T', 'kostnadskvot_O',
  'leveranskvot', 'tidskvot', 'huvud_per_svar', 'kvar_output', 'kvar_minuter_vagg', 'intervall', 'kvar_vecka_procent'];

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
  // R9-skydd: numeriska fält får bara tal. Sprint 72 skrev in 'oförändrad' i E4.est_sprintar och gjorde testerna röda.
  if (NUMERISKA_FALT.includes(falt) && !arTal(varde)) {
    throw new Error(`Fältet ${falt} är numeriskt men värdet ${JSON.stringify(varde ?? '')} är inget tal. Ange ett tal, t.ex. 20 eller 0.5.`);
  }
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
  if (kal.modell === 'kapacitet') {
    if (['bas_output', 'bas_total', 'est_sprintar', 'ai_genomforbarhet'].includes(falt)) {
      const e = estKapacitet(r, kal.param);
      for (const [f, v] of Object.entries(e)) andra(f, v);
    }
  } else if (falt === 'bas_output' || falt === 'bas_total') {
    const f = faktorFor(kal, r.epos);
    andra(falt.replace('bas_', 'est_'), rund(tal(r[falt]) * (falt === 'bas_output' ? f.output : f.total)));
  }
  r.version = tal(r.version) + 1; r.andrad_sprint = sprint;
  skrivCsv(P('prognos.csv'), FALT_P, rader);
  const efter = rund(kvarTotal(rader));
  if (fore !== efter) logga({ sprint, id: 'TOTAL', falt: 'kvar_total', gammalt: fore, nytt: efter, faktor: '', metod, orsak: `Justering av ${id}: ${opt.orsak}` });
  if (falt === 'status' && ['Klar', 'AI klar', 'Pågår', 'Att göra'].includes(varde)) sattBackloggStatus(id, varde);
  console.log(`${id}.${falt} = ${varde}`);
}

function sprint() {
  if (lasKal().modell === 'kapacitet') return sprintKapacitet();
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
  if (kal.modell === 'kapacitet') Object.assign(r, estKapacitet(r, kal.param));
  const fore = rund(kvarTotal(rader));
  rader.push(r);
  skrivCsv(P('prognos.csv'), FALT_P, rader);
  logga({ sprint, id, falt: 'est_total', gammalt: '', nytt: r.est_total, faktor: kal.modell === 'kapacitet' ? (kal.param.C_T / kal.param.V).toFixed(0) : f.total.toFixed(4), metod: 'ny uppgift', orsak: opt.orsak });
  logga({ sprint, id, falt: 'est_output', gammalt: '', nytt: r.est_output, faktor: kal.modell === 'kapacitet' ? (kal.param.C_O / kal.param.V).toFixed(0) : f.output.toFixed(4), metod: 'ny uppgift', orsak: opt.orsak });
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

// ------------------------------------------------------------------ kapacitetsmodell (retro 1)
// Kostnaden per sprint styrs av tidsrutan, inte av uppgiftens storlek. Modellen:
//   kvar_sprintar = S / V, där S = Σ es_eff × kvar_andel (öppna uppgifter, i est_sprintar)
//   kvar_total = kvar_sprintar × C_T, kvar_output = kvar_sprintar × C_O, kvar_minuter = kvar_sprintar × D
// C_T, C_O = kostnad per sprint, V = levererad storlek per sprint, D = minuter per sprint, G = glapp mellan sprintar.
// Efter varje sprint: X += w(utfall − X), w = max(1/n, W_MIN).
const T_INV = { 1: 12.706, 2: 4.303, 3: 3.182, 4: 2.776, 5: 2.571, 6: 2.447, 7: 2.365, 8: 2.306, 9: 2.262 };
const tKrit = (n) => T_INV[n - 1] ?? 1.96;
const esEff = (r, B) => (tal(r.est_sprintar) > 0 ? tal(r.est_sprintar) : r.ai_genomforbarhet === 'manuell' ? 0 : tal(r.bas_total) / B);
const parsaKlart = (s) => String(s || '').split(' ').filter(Boolean).map((x) => { const [id, a] = x.split(':'); return { id, andel: a === undefined ? 1 : Number(a) }; });
const senaste = (xs) => xs.slice(-Math.min(xs.length, 10));
const medel = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
function sd(xs) {
  if (xs.length < 2) return 0;
  const m = medel(xs);
  return Math.sqrt(xs.reduce((a, x) => a + (x - m) ** 2, 0) / (xs.length - 1));
}
const fmtM = (x) => `${(x / 1e6).toFixed(1)} M`;

function estKapacitet(r, p) {
  const es = esEff(r, p.B);
  return { est_total: rund(es * p.C_T / p.V), est_output: rund(es * p.C_O / p.V), est_minuter: (es * p.D / p.V).toFixed(1) };
}

function skatta(rader, sprintRader) {
  const perId = Object.fromEntries(rader.map((r) => [r.id, r]));
  let sumBas = 0, sumEs = 0;
  for (const s of sprintRader) for (const k of parsaKlart(s.klart)) {
    const r = perId[k.id];
    if (r && tal(r.est_sprintar) > 0) { sumBas += tal(r.bas_total) * k.andel; sumEs += tal(r.est_sprintar) * k.andel; }
  }
  const B = sumEs > 0 ? sumBas / sumEs : 2.5e6;
  const obs = sprintRader.map((s, i) => {
    const m = existsSync(P(`matningar/sprint-${s.sprint}.json`)) ? JSON.parse(readFileSync(P(`matningar/sprint-${s.sprint}.json`), 'utf8')) : null;
    const forra = sprintRader[i - 1];
    return {
      sprint: tal(s.sprint), T: m ? tal(m.totalt.total) : tal(s.faktisk_total), O: m ? tal(m.totalt.output) : tal(s.faktisk_output),
      V: parsaKlart(s.klart).reduce((a, k) => a + (perId[k.id] ? esEff(perId[k.id], B) * k.andel : 0), 0),
      D: tal(s.minuter), G: forra ? (new Date(s.start) - new Date(forra.slut)) / 60000 : null,
      svar: m ? tal(m.totalt.svar) : null, huvud_total: m?.huvud ? tal(m.huvud.total) : null, huvud_svar: m?.huvud ? tal(m.huvud.svar) : null,
    };
  });
  return { obs, B, sumBas, sumEs, ...parametrar(obs) };
}
function parametrar(obs) {
  const s = senaste(obs), g = s.map((o) => o.G).filter((x) => x !== null && x !== undefined);
  return {
    n: obs.length, C_T: medel(s.map((o) => o.T)), C_O: medel(s.map((o) => o.O)), V: medel(s.map((o) => o.V)),
    D: medel(s.map((o) => o.D)), G: medel(g), sd_T: sd(s.map((o) => o.T)), sd_O: sd(s.map((o) => o.O)), sd_V: sd(s.map((o) => o.V)),
  };
}

function restKap(rader, p) {
  const S = rader.filter((r) => r.status !== 'Klar').reduce((a, r) => a + esEff(r, p.B) * tal(r.kvar_andel), 0);
  const sprintar = S / p.V, n = Math.min(p.n, 10), t = tKrit(n);
  const relV = (p.sd_V / Math.sqrt(n)) / p.V;
  const rel = t * Math.sqrt(((p.sd_T / Math.sqrt(n)) / p.C_T) ** 2 + relV ** 2);
  const relO = t * Math.sqrt(((p.sd_O / Math.sqrt(n)) / p.C_O) ** 2 + relV ** 2);
  const total = sprintar * p.C_T, output = sprintar * p.C_O;
  return {
    S, sprintar, total, output, minuter: sprintar * p.D, vagg: sprintar * (p.D + p.G), rel, relO,
    lo: total * (1 - rel), hi: total * (1 + rel), loO: output * (1 - relO), hiO: output * (1 + relO),
  };
}

function omraknaKapacitet(rader, p, n, metod, orsak) {
  let andrade = 0;
  for (const r of rader) {
    if (r.status === 'Klar') continue;
    const e = estKapacitet(r, p);
    let andrad = false;
    for (const [f, v] of Object.entries(e)) {
      if (String(r[f] ?? '') === String(v)) continue;
      const k = tal(r[f]) > 0 ? (tal(v) / tal(r[f])).toFixed(4) : '';
      logga({ sprint: n, id: r.id, falt: f, gammalt: r[f] ?? '', nytt: v, faktor: k, metod, orsak });
      r[f] = v; andrad = true;
    }
    if (andrad) { r.version = tal(r.version) + 1; r.andrad_sprint = n; andrade++; }
  }
  return andrade;
}

function modellbyte() {
  const n = tal(opt.sprint);
  if (!n) throw new Error('--sprint N krävs');
  const kal = lasKal();
  if (kal.modell === 'kapacitet') throw new Error('Kapacitetsmodellen används redan');
  const rader = lasCsv(P('prognos.csv'));
  const sprintRader = lasCsv(P('sprintar.csv')).filter((s) => tal(s.sprint) <= n);
  const sk = skatta(rader, sprintRader);
  const foreTot = rund(kvarTotal(rader)), foreOut = rund(kvarTotal(rader, 'est_output')), foreMin = kvarMinuter(rader, kal);
  const gammalt = { C_T: kal.global?.total, C_O: kal.global?.output, D: kal.tid };
  const p = { n: sk.n, C_T: sk.C_T, C_O: sk.C_O, V: sk.V, D: sk.D, G: sk.G, B: sk.B, W_MIN: 0.2, sd_T: sk.sd_T, sd_V: sk.sd_V, sd_O: sk.sd_O, B_bas: sk.sumBas, B_es: sk.sumEs };
  kal.modell = 'kapacitet'; kal.param = p; kal.obs = sk.obs;
  const sdFor = { C_T: p.sd_T, C_O: p.sd_O, V: p.sd_V };
  for (const x of ['C_T', 'C_O', 'V', 'D', 'G', 'B']) {
    const g = gammalt[x];
    logga({ sprint: n, id: 'PARAM', falt: x, gammalt: g === undefined || g === null ? '' : Number(g).toFixed(4), nytt: Number(p[x]).toFixed(4), faktor: '', metod: 'modellbyte',
      orsak: `Skattat ur sprint 1–${n} (n=${p.n})${sdFor[x] !== undefined ? `, sd=${sdFor[x].toFixed(3)}` : ''}. Retro 1: kostnad per sprint × sprintar` });
  }
  const andrade = omraknaKapacitet(rader, p, n, 'modellbyte', `Byte till kapacitetsmodell: est = es_eff × C/V (C_T=${rund(p.C_T)}, V=${p.V.toFixed(3)})`);
  skrivCsv(P('prognos.csv'), FALT_P, rader);
  const r = restKap(rader, p);
  const orsak = `byte från kvot-EMA till kapacitetsmodell, n=${p.n}`;
  logga({ sprint: n, id: 'TOTAL', falt: 'kvar_total', gammalt: foreTot, nytt: rund(r.total), faktor: (r.total / foreTot).toFixed(4), metod: 'modellbyte', orsak: `${orsak}; intervall [${rund(r.lo)},${rund(r.hi)}]; vägg ${r.vagg.toFixed(0)} min` });
  logga({ sprint: n, id: 'TOTAL', falt: 'kvar_output', gammalt: foreOut, nytt: rund(r.output), faktor: (r.output / foreOut).toFixed(4), metod: 'modellbyte', orsak: `${orsak}; intervall [${rund(r.loO)},${rund(r.hiO)}]` });
  logga({ sprint: n, id: 'TOTAL', falt: 'kvar_minuter', gammalt: foreMin.toFixed(0), nytt: r.minuter.toFixed(0), faktor: (r.minuter / foreMin).toFixed(4), metod: 'modellbyte', orsak: `${orsak}; ${r.sprintar.toFixed(1)} sprintar à ${p.D.toFixed(2)} min; vägg ${r.vagg.toFixed(0)} min` });
  kal.historik.push({ typ: 'modellbyte', sprint: n, tid, param: { ...p }, kvar_total_fore: foreTot, kvar_total_efter: rund(r.total), intervall: [rund(r.lo), rund(r.hi)] });
  writeFileSync(P('kalibrering.json'), JSON.stringify(kal, null, 1) + '\n');
  console.log(`Modellbyte: C_T=${rund(p.C_T)}, C_O=${rund(p.C_O)}, V=${p.V.toFixed(3)}, D=${p.D.toFixed(2)}, G=${p.G.toFixed(3)}, B=${fmtM(p.B)}. ` +
    `${andrade} uppgifter omräknade. Kvar ${fmtM(r.total)} [${fmtM(r.lo)}, ${fmtM(r.hi)}], ${r.sprintar.toFixed(1)} sprintar, ${r.minuter.toFixed(0)} min (vägg ${r.vagg.toFixed(0)}).`);
}

function sprintKapacitet() {
  const n = tal(opt.sprint);
  if (!n) throw new Error('--sprint N krävs');
  const sprintRader = lasCsv(P('sprintar.csv'));
  if (sprintRader.some((s) => tal(s.sprint) === n)) throw new Error(`Sprint ${n} är redan registrerad`);
  const kal = lasKal(), p0 = { ...kal.param };
  const matning = JSON.parse(readFileSync(opt.matning, 'utf8'));
  const T = tal(matning.totalt.total), O = tal(matning.totalt.output);
  const rader = lasCsv(P('prognos.csv'));
  const perId = Object.fromEntries(rader.map((r) => [r.id, r]));
  const plan = andelar(opt.plan);
  const klart = { ...andelar(opt.delvis) };
  for (const id of lista(opt.klara)) klart[id] = 'rest';
  for (const id of [...Object.keys(plan), ...Object.keys(klart)]) if (!perId[id]) throw new Error(`Okänd uppgift ${id}`);
  const R0 = restKap(rader, p0);
  const foreTot = rund(R0.total);
  const gjort = Object.entries(klart).map(([id, a]) => {
    const r = perId[id];
    const andel = a === 'rest' ? tal(r.kvar_andel) : Math.min(tal(r.kvar_andel), a);
    return { id, r, andel, es: esEff(r, p0.B) * andel };
  });
  const Vn = gjort.reduce((s, g) => s + g.es, 0);
  const Dn = opt.start && opt.slut ? (new Date(opt.slut) - new Date(opt.start)) / 60000 : 0;
  const forra = sprintRader[sprintRader.length - 1];
  const Gn = forra && opt.start && forra.slut ? (new Date(opt.start) - new Date(forra.slut)) / 60000 : null;
  const planEs = Object.entries(plan).reduce((s, [id, a]) => s + esEff(perId[id], p0.B) * Math.min(a, tal(perId[id].kvar_andel)), 0);

  // 1. Fördela utfallet efter es_eff × andel. kvar_andel och status som i kvotmodellen.
  for (const g of gjort) {
    const del = Vn > 0 ? g.es / Vn : 1 / gjort.length;
    g.r.faktisk_output = rund(tal(g.r.faktisk_output) + O * del);
    g.r.faktisk_total = rund(tal(g.r.faktisk_total) + T * del);
    const nyKvar = Math.max(0, Math.round((tal(g.r.kvar_andel) - g.andel) * 1000) / 1000);
    logga({ sprint: n, id: g.id, falt: 'kvar_andel', gammalt: g.r.kvar_andel, nytt: nyKvar, faktor: '', metod: 'sprintutfall', orsak: `${Math.round(g.andel * 100)} % av uppgiften klar i sprint ${n}` });
    g.r.kvar_andel = nyKvar;
    // En delvis-uppgift blir «AI klar»: AI-delen är gjord, människor gör resten (granskning, provspel, kontakter).
    const klarStatus = g.r.ai_genomforbarhet === 'delvis' ? 'AI klar' : 'Klar';
    if (nyKvar === 0 && g.r.status !== klarStatus) {
      logga({ sprint: n, id: g.id, falt: 'status', gammalt: g.r.status, nytt: klarStatus, faktor: '', metod: 'sprintutfall', orsak: klarStatus === 'Klar' ? `Levererad i sprint ${n}` : `AI-delen levererad i sprint ${n}, resten kräver människor` });
      g.r.status = klarStatus; sattBackloggStatus(g.id, klarStatus);
    } else if (nyKvar > 0 && g.r.status === 'Att göra') {
      logga({ sprint: n, id: g.id, falt: 'status', gammalt: g.r.status, nytt: 'Pågår', faktor: '', metod: 'sprintutfall', orsak: `Påbörjad i sprint ${n}` });
      g.r.status = 'Pågår'; sattBackloggStatus(g.id, 'Pågår');
    }
  }

  // 2. Uppdatera parametrarna: X += w(utfall − X).
  const nn = tal(p0.n) + 1, w = Math.max(1 / nn, p0.W_MIN ?? 0.2);
  const obs = { sprint: n, T, O, V: Vn, D: Dn, G: Gn, svar: tal(matning.totalt.svar) || null,
    huvud_total: matning.huvud ? tal(matning.huvud.total) : null, huvud_svar: matning.huvud ? tal(matning.huvud.svar) : null };
  kal.obs = [...(kal.obs || []), obs];
  const spr = parametrar(kal.obs);
  const p = { ...p0, n: nn, sd_T: spr.sd_T, sd_O: spr.sd_O, sd_V: spr.sd_V };
  const utfall = { C_T: T, C_O: O, V: Vn, D: Dn || null, G: Gn };
  const sdFor = { C_T: p.sd_T, C_O: p.sd_O, V: p.sd_V };
  for (const x of ['C_T', 'C_O', 'V', 'D', 'G']) {
    if (utfall[x] === null || utfall[x] === undefined) continue;
    // Efter ett strukturbrott räknas parametern om från noll: w = max(1/k, W_MIN), k = sprintar sedan brottet.
    const nx = p0.nPar && p0.nPar[x] !== undefined ? p0.nPar[x] + 1 : nn;
    if (p0.nPar && p0.nPar[x] !== undefined) p.nPar = { ...(p.nPar || p0.nPar), [x]: nx };
    const wx = Math.max(1 / nx, p0.W_MIN ?? 0.2);
    p[x] = p0[x] + wx * (utfall[x] - p0[x]);
    logga({ sprint: n, id: 'PARAM', falt: x, gammalt: Number(p0[x]).toFixed(4), nytt: Number(p[x]).toFixed(4), faktor: wx.toFixed(4), metod: wx !== w ? 'kapacitet efter strukturbrott: X+w(utfall−X)' : 'kapacitet: X+w(utfall−X)',
      orsak: `sprint ${n}: utfall=${Number(utfall[x]).toFixed(3)}, n=${nn}, sd=${sdFor[x] !== undefined ? sdFor[x].toFixed(3) : sd(senaste(kal.obs).map((o) => o[x === 'D' ? 'D' : 'G']).filter((v) => v !== null)).toFixed(3)}` });
  }
  for (const g of gjort) if (tal(g.r.est_sprintar) > 0) { p.B_bas = tal(p.B_bas) + tal(g.r.bas_total) * g.andel; p.B_es = tal(p.B_es) + tal(g.r.est_sprintar) * g.andel; }
  if (tal(p.B_es) > 0) p.B = p.B_bas / p.B_es;
  if (p.B !== p0.B) logga({ sprint: n, id: 'PARAM', falt: 'B', gammalt: p0.B.toFixed(4), nytt: p.B.toFixed(4), faktor: '', metod: 'kapacitet: poolat bas_total/est_sprintar', orsak: `sprint ${n}: klara uppgifter med est_sprintar poolade` });
  kal.param = p;

  // 3. Räkna om öppna uppgifter.
  const andrade = omraknaKapacitet(rader, p, n, 'omräkning kapacitet', `Sprint ${n}: C_T=${rund(p.C_T)}, V=${p.V.toFixed(3)}`);
  skrivCsv(P('prognos.csv'), FALT_P, rader);

  // 4. TOTAL med uppdelning i termer.
  const L = restKap(rader, p0).total;
  const K = restKap(rader, { ...p0, C_T: p.C_T }).total;
  const R = restKap(rader, p);
  const scope = logg.concat(lasCsv(P('prognoslogg.csv')).slice(logg.length)).filter((l) => l.id === 'TOTAL' && l.falt === 'kvar_total' && tal(l.sprint) === n && /teambedömning|ny uppgift|Justering|Ny uppgift/.test(l.metod + l.orsak))
    .reduce((a, l) => a + tal(l.nytt) - tal(l.gammalt), 0);
  const pm = (x) => `${x >= 0 ? '+' : '−'}${fmtM(Math.abs(x))}`;
  logga({ sprint: n, id: 'TOTAL', falt: 'kvar_total', gammalt: foreTot, nytt: rund(R.total), faktor: w.toFixed(4), metod: 'kapacitet: sprintutfall',
    orsak: `kvar ${fmtM(foreTot)}→${fmtM(R.total)}: levererat ${pm(L - foreTot)}, kostnad/sprint ${rund(p0.C_T)}→${rund(p.C_T)} ${pm(K - L)}, hastighet ${p0.V.toFixed(3)}→${p.V.toFixed(3)} ${pm(R.total - K)}, scope (redan i kvar före) ${pm(scope)}; intervall [${rund(R.lo)},${rund(R.hi)}]` });
  logga({ sprint: n, id: 'TOTAL', falt: 'kvar_output', gammalt: rund(R0.output), nytt: rund(R.output), faktor: w.toFixed(4), metod: 'kapacitet: sprintutfall', orsak: `kvar ${R.sprintar.toFixed(1)} sprintar × C_O ${rund(p.C_O)}; intervall [${rund(R.loO)},${rund(R.hiO)}]` });
  logga({ sprint: n, id: 'TOTAL', falt: 'kvar_minuter', gammalt: R0.minuter.toFixed(0), nytt: R.minuter.toFixed(0), faktor: w.toFixed(4), metod: 'kapacitet: sprintutfall', orsak: `${R.sprintar.toFixed(1)} sprintar × D ${p.D.toFixed(2)} min; vägg ${R.vagg.toFixed(0)} min` });
  const kvT = T / p0.C_T;
  if (Math.abs(kvT - 1) > 0.3) {
    const roller = Object.entries(matning.perRoll || {}).map(([roll, v]) => `${roll} ${tal(v.svar)} svar`).join(', ');
    logga({ sprint: n, id: 'TOTAL', falt: 'avvikelse', gammalt: rund(p0.C_T), nytt: T, faktor: kvT.toFixed(3), metod: 'kapacitet: avvikelse', orsak: `Sprint ${n}: kostnad ${(kvT * 100).toFixed(0)} % av C_T. ${roller}` });
  }
  if (kal.vecka) {
    const pr = kal.vecka.procent_per_M;
    logga({ sprint: n, id: 'TOTAL', falt: 'kvar_vecka_procent', gammalt: (R0.total / 1e6 * pr).toFixed(1), nytt: (R.total / 1e6 * pr).toFixed(1), faktor: pr.toFixed(4), metod: 'kapacitet: andel av veckogränsen',
      orsak: `${fmtM(R.total)} × ${pr.toFixed(4)} %/M; intervall ${(R.lo / 1e6 * pr).toFixed(1)}–${(R.hi / 1e6 * pr).toFixed(1)} %` });
  }
  kal.historik.push({ typ: 'kapacitet', sprint: n, tid, w, param_fore: p0, param_efter: { ...p }, utfall: obs, kvar_total_fore: foreTot, kvar_total_efter: rund(R.total), intervall: [rund(R.lo), rund(R.hi)] });
  writeFileSync(P('kalibrering.json'), JSON.stringify(kal, null, 1) + '\n');

  const huvud = matning.huvud && tal(matning.huvud.svar) ? tal(matning.huvud.total) / tal(matning.huvud.svar) : null;
  laggTill(P('sprintar.csv'), FALT_S, {
    sprint: n, start: opt.start, slut: opt.slut, minuter: Dn ? Dn.toFixed(1) : '', mal: opt.mal, commit: opt.commit,
    plan: Object.entries(plan).map(([id, a]) => (a === 1 ? id : `${id}:${a}`)).join(' '),
    klart: gjort.map((g) => (g.andel >= 0.999 ? g.id : `${g.id}:${g.andel}`)).join(' '),
    faktisk_output: O, faktisk_total: T, kvar_total_fore: foreTot, kvar_total_efter: rund(R.total), kvar_sprintar: R.sprintar.toFixed(1),
    kvar_minuter: R.minuter.toFixed(0), prognos_sprint_total: rund(p0.C_T), prognos_sprint_output: rund(p0.C_O), plan_es: planEs.toFixed(3),
    V_fore: p0.V.toFixed(3), V_utfall: Vn.toFixed(3), kostnadskvot_T: kvT.toFixed(3), kostnadskvot_O: (O / p0.C_O).toFixed(3),
    leveranskvot: (Vn / p0.V).toFixed(3), tidskvot: Dn ? (Dn / p0.D).toFixed(3) : '', huvud_per_svar: huvud ? rund(huvud) : '',
    kvar_output: rund(R.output), kvar_minuter_vagg: R.vagg.toFixed(0), intervall: `${rund(R.lo)}–${rund(R.hi)}`,
    kvar_vecka_procent: kal.vecka ? (R.total / 1e6 * kal.vecka.procent_per_M).toFixed(1) : '',
  });
  console.log(`Sprint ${n} (kapacitet, w=${w.toFixed(2)}): ${T.toLocaleString('sv')} total (kvot ${kvT.toFixed(2)}), levererat ${Vn.toFixed(2)} mot V ${p0.V.toFixed(2)}. ` +
    `${andrade} prognoser omräknade. Kvar ${fmtM(R.total)} [${fmtM(R.lo)}, ${fmtM(R.hi)}], ${R.sprintar.toFixed(1)} sprintar, ${R.minuter.toFixed(0)} min.`);
}

// Andel av veckogränsen: användaren läser av mätaren, vi vet hur många tokens som gått åt.
//   node verktyg/prognos.mjs vecka --sprint N --andel 4 --tokens 43100000 --orsak "..."
function vecka() {
  const n = tal(opt.sprint), andel = Number(opt.andel), tokens = Number(opt.tokens);
  if (!n || !andel || !tokens || !opt.orsak) throw new Error('--sprint, --andel (procent), --tokens och --orsak krävs');
  const kal = lasKal();
  const fore = kal.vecka ? kal.vecka.procent_per_M : null;
  const punkter = [...(kal.vecka?.punkter || []), { sprint: n, tid, andel, tokens }];
  const procent_per_M = punkter.reduce((a, x) => a + x.andel, 0) / (punkter.reduce((a, x) => a + x.tokens, 0) / 1e6);
  kal.vecka = { punkter, procent_per_M };
  writeFileSync(P('kalibrering.json'), JSON.stringify(kal, null, 1) + '\n');
  logga({ sprint: n, id: 'PARAM', falt: 'vecka_procent_per_M', gammalt: fore === null ? '' : fore.toFixed(4), nytt: procent_per_M.toFixed(4), faktor: '', metod: 'avläsning av användningsmätaren', orsak: `${opt.orsak} (${andel} % efter ${fmtM(tokens)})` });
  if (kal.modell === 'kapacitet') {
    const R = restKap(lasCsv(P('prognos.csv')), kal.param);
    logga({ sprint: n, id: 'TOTAL', falt: 'kvar_vecka_procent', gammalt: '', nytt: (R.total / 1e6 * procent_per_M).toFixed(1), faktor: procent_per_M.toFixed(4), metod: 'avläsning av användningsmätaren',
      orsak: `${fmtM(R.total)} kvar × ${procent_per_M.toFixed(4)} %/M; intervall ${(R.lo / 1e6 * procent_per_M).toFixed(1)}–${(R.hi / 1e6 * procent_per_M).toFixed(1)} %` });
    console.log(`Kvar ${fmtM(R.total)} ≈ ${(R.total / 1e6 * procent_per_M).toFixed(1)} % av veckan (${(R.lo / 1e6 * procent_per_M).toFixed(1)}–${(R.hi / 1e6 * procent_per_M).toFixed(1)} %)`);
  }
}

// Strukturbrott (retro 1): parametrarna räknas om från nästa sprint, med w = 1 för första sprinten efter brottet.
//   node verktyg/prognos.mjs strukturbrott --sprint N --falt C_T,C_O,D,G --orsak "..."
function strukturbrott() {
  const n = tal(opt.sprint), falt = lista(opt.falt);
  if (!n || !falt.length || !opt.orsak) throw new Error('--sprint, --falt och --orsak krävs');
  const kal = lasKal();
  if (kal.modell !== 'kapacitet') throw new Error('Kräver kapacitetsmodellen');
  kal.param.nPar = { ...(kal.param.nPar || {}) };
  for (const x of falt) {
    if (kal.param[x] === undefined) throw new Error(`Okänd parameter ${x}`);
    kal.param.nPar[x] = 0;
    logga({ sprint: n, id: 'PARAM', falt: x, gammalt: Number(kal.param[x]).toFixed(4), nytt: Number(kal.param[x]).toFixed(4), faktor: '', metod: 'strukturbrott', orsak: `${opt.orsak}. Nästa sprint ersätter värdet (w=1), därefter w=max(1/k, 0,2)` });
  }
  kal.historik.push({ typ: 'strukturbrott', sprint: n, tid, falt, orsak: opt.orsak });
  writeFileSync(P('kalibrering.json'), JSON.stringify(kal, null, 1) + '\n');
  console.log(`Strukturbrott loggat för ${falt.join(', ')}`);
}


// Rättar en parameter i kapacitetsmodellen (t.ex. efter ett felregistrerat sprintutfall), räknar om alla skattningar och loggar allt.
// node verktyg/prognos.mjs param --sprint N --falt V --varde 0.99 [--falt2 sd_V --varde2 0.63] --orsak "..."
function param() {
  const n = tal(opt.sprint);
  if (!n || !opt.falt || opt.varde === undefined || !opt.orsak) throw new Error('--sprint, --falt, --varde och --orsak krävs');
  const kal = lasKal();
  if (kal.modell !== 'kapacitet') throw new Error('param gäller bara kapacitetsmodellen');
  const rader = lasCsv(P('prognos.csv'));
  const foreTot = rund(kvarTotal(rader)), foreOut = rund(kvarTotal(rader, 'est_output')), foreMin = kvarMinuter(rader, kal);
  const p = kal.param;
  for (const [f, v] of [[opt.falt, opt.varde], [opt.falt2, opt.varde2]]) {
    if (!f) continue;
    if (!(f in p)) throw new Error(`Okänd parameter ${f}`);
    logga({ sprint: n, id: 'PARAM', falt: f, gammalt: Number(p[f]).toFixed(4), nytt: Number(v).toFixed(4), faktor: '', metod: 'kapacitet: rättning av kalibrering', orsak: opt.orsak });
    p[f] = Number(v);
  }
  const andrade = omraknaKapacitet(rader, p, n, 'rättning av kalibrering', opt.orsak);
  skrivCsv(P('prognos.csv'), FALT_P, rader);
  const r = restKap(rader, p);
  logga({ sprint: n, id: 'TOTAL', falt: 'kvar_total', gammalt: foreTot, nytt: rund(r.total), faktor: (r.total / foreTot).toFixed(4), metod: 'kapacitet: rättning av kalibrering', orsak: `${opt.orsak}; intervall [${rund(r.lo)},${rund(r.hi)}]; vägg ${r.vagg.toFixed(0)} min` });
  logga({ sprint: n, id: 'TOTAL', falt: 'kvar_output', gammalt: foreOut, nytt: rund(r.output), faktor: (r.output / foreOut).toFixed(4), metod: 'kapacitet: rättning av kalibrering', orsak: `${opt.orsak}; intervall [${rund(r.loO)},${rund(r.hiO)}]` });
  logga({ sprint: n, id: 'TOTAL', falt: 'kvar_minuter', gammalt: foreMin.toFixed(0), nytt: r.minuter.toFixed(0), faktor: (r.minuter / foreMin).toFixed(4), metod: 'kapacitet: rättning av kalibrering', orsak: `${r.sprintar.toFixed(1)} sprintar × D ${p.D.toFixed(2)} min, vägg ${r.vagg.toFixed(0)} min` });
  kal.historik.push({ typ: 'rättning', sprint: n, tid, param: { ...p }, kvar_total_fore: foreTot, kvar_total_efter: rund(r.total), intervall: [rund(r.lo), rund(r.hi)], orsak: opt.orsak });
  writeFileSync(P('kalibrering.json'), JSON.stringify(kal, null, 1) + '\n');
  console.log(`Rättning: ${andrade} uppgifter omräknade. Kvar ${fmtM(r.total)} [${fmtM(r.lo)}, ${fmtM(r.hi)}], ${r.sprintar.toFixed(1)} sprintar, ${r.minuter.toFixed(0)} min.`);
}

const K = { init, justera, sprint, ny, kvittera, sammanfatta, modellbyte, vecka, strukturbrott, param }[kommando];
if (!K) { console.error('Kommandon: init, justera, sprint, ny, kvittera, sammanfatta, modellbyte, param'); process.exit(1); }
K();
