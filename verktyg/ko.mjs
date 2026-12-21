#!/usr/bin/env node
// Kön som tåget (verktyg/tag.mjs) arbetar ur: planering/ko.json.
//
//   node verktyg/ko.mjs          visa kön
//   node verktyg/ko.mjs kolla    kontrollera filen, kod 1 om något är fel
//
// Ordningen i filen är prioritetsordningen. Du kan ändra filen för hand medan tåget går:
// flytta en punkt överst, ändra en beskrivning eller sätt status till struken.
// Agenter skriver aldrig i filen. Projektledaren lämnar en plan som kontrolleras här
// innan den läggs in (tillampaPlan).
import { readFileSync, writeFileSync, renameSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const KOFIL = 'planering/ko.json';

// redo: väntar på ett spår. pagar: byggs just nu. klar: levererad.
// misslyckad: två försök utan grönt. for_stor: slog i tidsgränsen. struken: borttagen ur planen.
export const STATUSAR = ['redo', 'pagar', 'klar', 'misslyckad', 'for_stor', 'struken'];
export const OPPNA = ['redo', 'pagar'];
export const KALLOR = ['projektledare', 'granskare', 'taget', 'manuell'];
export const MAX_FORSOK = 2;

export function tomKo() { return { version: 1, nasta_nr: 1, punkter: [] }; }

export function lasKo(rot = ROT) {
  const fil = join(rot, KOFIL);
  if (!existsSync(fil)) return tomKo();
  const ko = JSON.parse(readFileSync(fil, 'utf8'));
  if (!Array.isArray(ko.punkter)) throw new Error(`${KOFIL}: fältet punkter saknas`);
  ko.nasta_nr = Math.max(Number(ko.nasta_nr) || 1, ...ko.punkter.map((p) => Number(String(p.id).replace(/^K-/, '')) + 1 || 1));
  return ko;
}

/** Skriver filen i ett steg, så att en halvskriven fil aldrig syns. */
export function skrivKo(ko, rot = ROT) {
  const fil = join(rot, KOFIL);
  writeFileSync(`${fil}.tmp`, `${JSON.stringify(ko, null, 1)}\n`);
  renameSync(`${fil}.tmp`, fil);
}

const arText = (v, min = 1) => typeof v === 'string' && v.trim().length >= min;
const arLista = (v) => Array.isArray(v) && v.every((x) => arText(x));

/** En sökväg från repots rot: inga .., inga absoluta sökvägar, inga bakstreck. */
export function arSokvag(s) {
  return arText(s) && !s.startsWith('/') && !s.includes('\\') && !s.split('/').includes('..') && !/^[A-Za-z]:/.test(s);
}

/** Fel i det som beskriver arbetet. Används både för planer och för filen. maxMin är största tillåtna storlek. */
export function kollaInnehall(p, { maxMin = 15 } = {}) {
  const fel = [];
  if (!arText(p.titel, 5) || p.titel.length > 140) fel.push('titel ska vara 5–140 tecken');
  if (!arText(p.beskrivning, 20)) fel.push('beskrivning saknas eller är för kort');
  if (!arLista(p.klart_nar) || p.klart_nar.length < 1 || p.klart_nar.length > 6) fel.push('klart_nar ska ha 1–6 kriterier');
  if (!arLista(p.filer) || !p.filer.length) fel.push('filer ska ha minst en sökväg');
  else for (const f of p.filer) if (!arSokvag(f)) fel.push(`filer: «${f}» är ingen sökväg från repots rot`);
  if (p.tester !== undefined && !arLista(p.tester)) fel.push('tester ska vara en lista');
  for (const t of p.tester ?? []) {
    if (!arSokvag(t) || !/^test\/.+\.test\.js$/.test(t)) fel.push(`tester: «${t}» ska vara en fil test/….test.js`);
    else if (arLista(p.filer) && !p.filer.some((f) => overlapparMonster(f, t))) fel.push(`tester: «${t}» måste också täckas av filer`);
  }
  if (!Number.isInteger(p.storlek_min) || p.storlek_min < 1 || p.storlek_min > maxMin) fel.push(`storlek_min ska vara ett heltal 1–${maxMin}`);
  if (p.svar !== undefined && typeof p.svar !== 'boolean') fel.push('svar ska vara true eller false');
  if (p.backlogg !== undefined && !(Array.isArray(p.backlogg) && p.backlogg.every((b) => /^[A-ZÅÄÖ]{1,3}\d{1,3}$/.test(b)))) fel.push('backlogg ska vara en lista med id:n, till exempel ["E4"]');
  if (p.efter !== undefined && !(Array.isArray(p.efter) && p.efter.every((e) => arText(e)))) fel.push('efter ska vara en lista');
  return fel;
}

/** Kontrollerar hela köfilen. Ger en lista med fel, tom när allt stämmer. */
export function kollaKo(ko) {
  const fel = [];
  const sedda = new Set();
  for (const p of ko.punkter) {
    const var_ = p.id ?? '(utan id)';
    if (!/^K-\d{4,}$/.test(p.id ?? '')) fel.push(`${var_}: id ska ha formen K-0001`);
    if (sedda.has(p.id)) fel.push(`${var_}: id finns två gånger`);
    sedda.add(p.id);
    if (!STATUSAR.includes(p.status)) fel.push(`${var_}: okänd status «${p.status}»`);
    if (p.kalla !== undefined && !KALLOR.includes(p.kalla)) fel.push(`${var_}: okänd källa «${p.kalla}»`);
    if (p.forsok !== undefined && !Number.isInteger(p.forsok)) fel.push(`${var_}: forsok ska vara ett heltal`);
    // Avslutade punkter är historik. Bara öppna punkter måste gå att bygga.
    if (OPPNA.includes(p.status)) for (const f of kollaInnehall(p, { maxMin: 60 })) fel.push(`${var_}: ${f}`);
  }
  for (const p of ko.punkter) for (const e of p.efter ?? []) if (!sedda.has(e)) fel.push(`${p.id}: efter pekar på ${e}, som inte finns`);
  return fel;
}

/** Den fasta delen av ett mönster, fram till första jokertecknet. */
const fastDel = (m) => m.replace(/[*?[{].*$/, '');

/** Två mönster överlappar om det ena kan träffa en fil under det andra. Hellre för ofta än för sällan. */
export function overlapparMonster(a, b) {
  const x = fastDel(a), y = fastDel(b);
  return x.startsWith(y) || y.startsWith(x);
}

export function overlappar(p, q) {
  return (p.filer ?? []).some((a) => (q.filer ?? []).some((b) => overlapparMonster(a, b)));
}

/**
 * Nästa punkt som ett ledigt spår kan ta: redo, alla föregångare klara och inga filer som byggs just nu.
 * En punkt som bara väntar på sina filer håller dem, så att en senare punkt inte går före och svälter ut den.
 */
export function nastaPunkt(ko) {
  const pagar = ko.punkter.filter((p) => p.status === 'pagar');
  const status = Object.fromEntries(ko.punkter.map((p) => [p.id, p.status]));
  const haller = [];
  for (const p of ko.punkter) {
    if (p.status !== 'redo' || kollaInnehall(p, { maxMin: 60 }).length) continue;
    if (!(p.efter ?? []).every((e) => status[e] === 'klar')) continue;
    if (![...pagar, ...haller].some((q) => overlappar(p, q))) return p;
    haller.push(p);
  }
  return null;
}

/** Punkter som väntar och inte hindras av en föregångare som har fastnat. */
export function redoPunkter(ko) {
  const status = Object.fromEntries(ko.punkter.map((p) => [p.id, p.status]));
  return ko.punkter.filter((p) => p.status === 'redo' && (p.efter ?? []).every((e) => ['klar', 'redo', 'pagar'].includes(status[e])));
}

function nyttId(ko) {
  const id = `K-${String(ko.nasta_nr).padStart(4, '0')}`;
  ko.nasta_nr += 1;
  return id;
}

/** Lägger in en punkt. Ger { id } eller { fel: [...] }. forst lägger den överst bland de väntande. */
export function laggTill(ko, falt, { kalla = 'manuell', forst = false, nu = new Date().toISOString(), maxMin = 15 } = {}) {
  const fel = kollaInnehall(falt, { maxMin });
  if (fel.length) return { fel };
  const p = {
    id: nyttId(ko), titel: falt.titel.trim(), backlogg: falt.backlogg ?? [], beskrivning: falt.beskrivning.trim(),
    klart_nar: falt.klart_nar, filer: falt.filer, tester: falt.tester ?? [], storlek_min: falt.storlek_min,
    svar: falt.svar === true, efter: falt.efter ?? [], status: 'redo', forsok: 0, kalla, skapad: nu,
  };
  if (forst) {
    const i = ko.punkter.findIndex((x) => x.status === 'redo');
    ko.punkter.splice(i === -1 ? ko.punkter.length : i, 0, p);
  } else ko.punkter.push(p);
  return { id: p.id };
}

/**
 * Lägger in projektledarens eller granskarens plan. Planen är redan JSON enligt schemat,
 * men innehållet kontrolleras här: det som inte håller läggs inte in, och felen går tillbaka.
 *   plan.nya      nya punkter. ref är ett tillfälligt namn som andra nya punkter kan peka på i efter.
 *   plan.ta_bort  [{ id, orsak }] stryker väntande eller fastnade punkter, till exempel före en delning.
 */
export function tillampaPlan(ko, plan, { kalla = 'projektledare', nu = new Date().toISOString(), maxMin = 15 } = {}) {
  const ut = { tillagda: [], strukna: [], fel: [] };
  for (const t of plan.ta_bort ?? []) {
    const p = ko.punkter.find((x) => x.id === t.id);
    if (!p) { ut.fel.push(`ta_bort: ${t.id} finns inte`); continue; }
    if (!['redo', 'misslyckad', 'for_stor'].includes(p.status)) { ut.fel.push(`ta_bort: ${t.id} har status ${p.status} och kan inte strykas`); continue; }
    p.status = 'struken'; p.slut = nu; p.not = `Struken av ${kalla}: ${t.orsak ?? ''}`.trim();
    ut.strukna.push(p.id);
  }
  const refTillId = {};
  const vantar = [];
  for (const [i, n0] of (plan.nya ?? []).entries()) {
    // En testfil som punkten ska göra grön får den också ändra. Den saknas ofta under filer, så den läggs till här
    // i stället för att hela punkten stoppas (granskarens fynd i körning 20261221-0947 föll på det).
    const n = { ...n0 };
    if (Array.isArray(n.filer) && Array.isArray(n.tester)) {
      n.filer = [...n.filer, ...n.tester.filter((t) => typeof t === 'string' && !n.filer.some((f) => overlapparMonster(f, t)))];
    }
    const namn = n.ref || `nya[${i}]`;
    const fel = kollaInnehall(n, { maxMin });
    for (const e of n.efter ?? []) {
      const finns = ko.punkter.some((p) => p.id === e) || (plan.nya ?? []).some((x) => x.ref && x.ref === e);
      if (!finns) fel.push(`efter: ${e} finns varken i kön eller som ref i planen`);
    }
    if (fel.length) { ut.fel.push(`${namn} («${String(n.titel ?? '').slice(0, 50)}»): ${fel.join('; ')}`); continue; }
    const r = laggTill(ko, { ...n, efter: [] }, { kalla, forst: n.forst === true, nu, maxMin });
    if (n.ref) refTillId[n.ref] = r.id;
    vantar.push({ id: r.id, efter: n.efter ?? [] });
    ut.tillagda.push(r.id);
  }
  // Tillfälliga namn byts mot riktiga id:n. En pekare på en punkt som föll i kontrollen tas bort.
  for (const v of vantar) {
    const p = ko.punkter.find((x) => x.id === v.id);
    p.efter = v.efter.map((e) => refTillId[e] ?? e).filter((e) => ko.punkter.some((x) => x.id === e));
  }
  return ut;
}

/** En rad per punkt, för terminalen och för projektledarens lägesbild. */
export function radFor(p) {
  const tid = p.minuter !== undefined ? `${p.minuter} av ${p.storlek_min} min` : `${p.storlek_min} min`;
  return `${p.id} ${p.status.padEnd(10)} ${tid.padEnd(13)} ${p.titel}`;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const ko = lasKo();
  const fel = kollaKo(ko);
  if (process.argv[2] === 'kolla') {
    if (fel.length) { console.error(fel.join('\n')); process.exit(1); }
    console.log(`${KOFIL} är hel: ${ko.punkter.length} punkter`);
  } else {
    const antal = Object.fromEntries(STATUSAR.map((s) => [s, ko.punkter.filter((p) => p.status === s).length]));
    console.log(STATUSAR.filter((s) => antal[s]).map((s) => `${s} ${antal[s]}`).join(', ') || 'Kön är tom');
    for (const p of ko.punkter.filter((x) => !['klar', 'struken'].includes(x.status))) console.log(radFor(p));
    if (fel.length) console.error(`\nFel i filen:\n${fel.join('\n')}`);
  }
}
