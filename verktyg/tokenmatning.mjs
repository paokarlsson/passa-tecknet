#!/usr/bin/env node
// Mäter faktisk tokenåtgång ur Claude Codes transkript.
//
//   node verktyg/tokenmatning.mjs --workflow <katalog> [--workflow <katalog> ...]
//        [--huvud <session.jsonl> --fran <ISO-tid> --till <ISO-tid>] [--ut fil.json]
//
// --workflow: en workflow-körnings transkriptkatalog (agent-*.jsonl + meta.json).
// --etikett:  reguljärt uttryck; bara agenter vars etikett matchar räknas (en sprint i en sprintserie).
// --huvud:    huvudsessionens transkript; bara svar mellan --fran och --till räknas
//             (orkestreringen: commit, push, CI-koll, prognosuppdatering).
// Varje API-svar räknas en gång (dubbletter med samma message.id tas bort).
// total = input + cache_skapad + cache_läst + output.
import { readFileSync, readdirSync, existsSync, writeFileSync } from 'node:fs';
import { join, basename } from 'node:path';

const args = process.argv.slice(2);
const opt = { workflow: [], huvud: null, fran: null, till: null, ut: null, etikett: null };
for (let i = 0; i < args.length; i++) {
  const k = args[i].replace(/^--/, '');
  if (k === 'workflow') opt.workflow.push(args[++i]);
  else opt[k] = args[++i];
}

function tom() { return { input: 0, cache_skapad: 0, cache_last: 0, output: 0, total: 0, svar: 0 }; }
function lagg(s, u) {
  s.input += u.input_tokens || 0;
  s.cache_skapad += u.cache_creation_input_tokens || 0;
  s.cache_last += u.cache_read_input_tokens || 0;
  s.output += u.output_tokens || 0;
  s.total = s.input + s.cache_skapad + s.cache_last + s.output;
  s.svar++;
}
function summera(fil, fran, till) {
  const perId = new Map();
  for (const rad of readFileSync(fil, 'utf8').split('\n')) {
    if (!rad.trim()) continue;
    let o; try { o = JSON.parse(rad); } catch { continue; }
    if (o.type !== 'assistant' || !o.message || !o.message.usage) continue;
    if (fran && o.timestamp < fran) continue;
    if (till && o.timestamp > till) continue;
    perId.set(o.message.id || o.uuid, { u: o.message.usage, modell: o.message.model });
  }
  const s = tom(); let modell = null;
  for (const { u, modell: m } of perId.values()) { lagg(s, u); modell = modell || m; }
  return { ...s, modell };
}
function plus(a, b) { for (const k of Object.keys(a)) if (typeof a[k] === 'number') a[k] += b[k] || 0; return a; }

const resultat = { matt: new Date().toISOString(), agenter: [], perRoll: {}, workflows: tom(), huvud: null, totalt: tom() };
for (const kat of opt.workflow) {
  for (const f of readdirSync(kat).filter((f) => /^agent-.*\.jsonl$/.test(f))) {
    const metaFil = join(kat, f.replace(/\.jsonl$/, '.meta.json'));
    const meta = existsSync(metaFil) ? JSON.parse(readFileSync(metaFil, 'utf8')) : {};
    const s = summera(join(kat, f));
    const etikett = meta.description || basename(f);
    if (opt.etikett && !new RegExp(opt.etikett).test(etikett)) continue; // t.ex. ':s12$' för en sprint i en sprintserie
    const roll = etikett.split(':')[0];
    resultat.agenter.push({ etikett, fas: meta.workflowPhase || null, roll, ...s });
    resultat.perRoll[roll] = plus(resultat.perRoll[roll] || tom(), s);
    plus(resultat.workflows, s);
  }
}
if (opt.huvud) resultat.huvud = summera(opt.huvud, opt.fran, opt.till);
plus(resultat.totalt, resultat.workflows);
if (resultat.huvud) plus(resultat.totalt, resultat.huvud);
delete resultat.totalt.modell;

const json = JSON.stringify(resultat, null, 1);
if (opt.ut) writeFileSync(opt.ut, json + '\n');
console.log(`agenter: ${resultat.agenter.length}  output: ${resultat.totalt.output}  total: ${resultat.totalt.total}` +
  (resultat.huvud ? `  (varav huvudloop output ${resultat.huvud.output}, total ${resultat.huvud.total})` : ''));
