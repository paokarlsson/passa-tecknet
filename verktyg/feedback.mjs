#!/usr/bin/env node
// Feedback-inläsning (F9): läser delad feedback och gör en lista över vad som ska rättas först.
//
// Spelarna delar sin feedback som JSON-filer (formatet kommer från app/feedback.js, F8):
// en lista med poster { tecken, receptHash, appversion, niva, tecknare, vinkel, fart,
// kategorier, kommentar, tid }. Filerna läggs i data/feedback/ och får inte innehålla
// personuppgifter (se data/feedback/README.md).
//
// Rena funktioner som går att testa:
//   lasIn(katalog, varna)             -> alla poster ur *.json i katalogen. Tål både en lista och
//                                        ett enskilt objekt. Trasig JSON hoppas över med en varning.
//   slaIhop(poster)                   -> poster utan dubbletter (samma tecken, version, fel,
//                                        kommentar och tid räknas som samma post).
//   aktuellaVersioner(tecken)         -> { id: receptHash } för recepten i data/tecken.json.
//   sammanstall(poster, aktuella)     -> rader per tecken och receptversion med antal, det
//                                        vanligaste felet och om raden är åtgärdad. Feedback på en
//                                        äldre receptversion än tecknets aktuella räknas som åtgärdad.
//                                        Sorteras: öppna först, sedan antal fallande, sedan id.
//   markdown(rader, ord)              -> planering/feedbacklista.md som text.
//
// Körs filen direkt (npm run feedback) skrivs planering/feedbacklista.md.

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const Feedback = require('../app/feedback.js');

const ROT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const KATEGORIER = Feedback.KATEGORIER;
const ETIKETTER = Feedback.ETIKETTER;

function arPost(p) {
  return !!p && typeof p === 'object' && !Array.isArray(p) && typeof p.tecken === 'string' && p.tecken.trim() !== '';
}

/** Receptversionen för en post: receptHash från F8, eller ett versionsfält om det finns. */
export function versionFor(post) {
  if (!post) return null;
  for (const nyckel of ['receptHash', 'receptversion', 'version']) {
    const v = post[nyckel];
    if (v !== undefined && v !== null && v !== '') return v;
  }
  return null;
}

function felFor(post) {
  const k = Array.isArray(post.kategorier) ? post.kategorier.filter((x) => typeof x === 'string') : [];
  return [...new Set(k)].sort();
}

export function lasIn(katalog, varna = (t) => console.warn(t)) {
  let filer;
  try {
    filer = fs.readdirSync(katalog).filter((f) => f.toLowerCase().endsWith('.json')).sort();
  } catch (e) {
    return [];
  }
  const ut = [];
  for (const fil of filer) {
    let data;
    try {
      data = JSON.parse(fs.readFileSync(path.join(katalog, fil), 'utf8'));
    } catch (e) {
      varna(`Varning: ${fil} är inte giltig JSON och hoppas över (${e.message})`);
      continue;
    }
    const lista = Array.isArray(data) ? data : [data];
    let hoppade = 0;
    for (const p of lista) {
      if (arPost(p)) ut.push({ ...p, tecken: p.tecken.trim() });
      else hoppade++;
    }
    if (hoppade) varna(`Varning: ${fil} har ${hoppade} post(er) utan tecken-id som hoppas över`);
  }
  return ut;
}

function nyckel(post) {
  return JSON.stringify([post.tecken, versionFor(post), felFor(post), post.kommentar || '', post.tid || null]);
}

export function slaIhop(poster) {
  const sett = new Set();
  const ut = [];
  for (const p of poster || []) {
    if (!arPost(p)) continue;
    const n = nyckel(p);
    if (sett.has(n)) continue;
    sett.add(n);
    ut.push(p);
  }
  return ut;
}

/** Aktuell receptversion per tecken: samma hash som F8 räknar på receptet i appen. */
export function aktuellaVersioner(tecken) {
  const ut = {};
  for (const [id, recept] of Object.entries(tecken || {})) {
    if (!recept || typeof recept !== 'object') continue;
    ut[id] = recept.version !== undefined && recept.version !== null ? recept.version : Feedback.receptHash(recept);
  }
  return ut;
}

/** Sant om posten gäller en äldre receptversion än den aktuella. */
export function arAtgardad(version, aktuell) {
  if (version === null || version === undefined || aktuell === null || aktuell === undefined) return false;
  const a = Number(version);
  const b = Number(aktuell);
  if (typeof version === 'number' && typeof aktuell === 'number' && Number.isFinite(a) && Number.isFinite(b)) return a < b;
  // Hashar har ingen ordning: en annan hash än den aktuella betyder att receptet har ändrats sedan dess.
  return String(version) !== String(aktuell);
}

function vanligasteFel(rakning) {
  let basta = null;
  let max = 0;
  const ordning = [...KATEGORIER, ...Object.keys(rakning).filter((k) => !KATEGORIER.includes(k)).sort()];
  for (const k of ordning) {
    if ((rakning[k] || 0) > max) {
      basta = k;
      max = rakning[k];
    }
  }
  return basta;
}

export function sammanstall(poster, aktuella = {}) {
  const grupper = new Map();
  for (const p of slaIhop(poster)) {
    const version = versionFor(p);
    const n = JSON.stringify([p.tecken, version]);
    if (!grupper.has(n)) grupper.set(n, { tecken: p.tecken, version, antal: 0, fel: {}, kommentarer: 0, senast: null });
    const g = grupper.get(n);
    g.antal++;
    for (const k of felFor(p)) g.fel[k] = (g.fel[k] || 0) + 1;
    if (p.kommentar) g.kommentarer++;
    if (p.tid && (!g.senast || String(p.tid) > g.senast)) g.senast = String(p.tid);
  }
  const rader = [...grupper.values()].map((g) => {
    const aktuell = Object.prototype.hasOwnProperty.call(aktuella, g.tecken) ? aktuella[g.tecken] : null;
    return {
      tecken: g.tecken,
      version: g.version,
      aktuell,
      antal: g.antal,
      vanligasteFel: vanligasteFel(g.fel),
      fel: g.fel,
      kommentarer: g.kommentarer,
      senast: g.senast,
      atgardad: arAtgardad(g.version, aktuell),
    };
  });
  rader.sort((a, b) =>
    (a.atgardad - b.atgardad)
    || (b.antal - a.antal)
    || (a.tecken < b.tecken ? -1 : a.tecken > b.tecken ? 1 : 0)
    || String(a.version).localeCompare(String(b.version)));
  return rader;
}

function cell(t) {
  return String(t).replace(/\|/g, '\\|').replace(/\n/g, ' ');
}

export function markdown(rader, ord = {}) {
  const oppna = rader.filter((r) => !r.atgardad);
  const rad = [];
  rad.push('# Feedbacklista (F9)');
  rad.push('');
  rad.push('Skapad av `npm run feedback` (verktyg/feedback.mjs) från delad feedback i data/feedback/. Ändra inte för hand.');
  rad.push('');
  rad.push('Alla tecken är ogranskade utkast tills döva granskare har godkänt dem. Listan visar vad spelarna tycker ser fel ut, inte en granskning.');
  rad.push('');
  rad.push('Feedback på en äldre receptversion än den aktuella räknas som åtgärdad, eftersom receptet har ändrats sedan dess. Det som ska rättas först står överst.');
  rad.push('');
  if (rader.length === 0) {
    rad.push('Ingen delad feedback har lästs in ännu.');
    rad.push('');
    return rad.join('\n');
  }
  rad.push(`Öppna rader: ${oppna.length}. Åtgärdade rader: ${rader.length - oppna.length}.`);
  rad.push('');
  rad.push('| Prio | Tecken | Ord | Receptversion | Antal | Vanligaste felet | Kommentarer | Status |');
  rad.push('|---:|---|---|---|---:|---|---:|---|');
  rader.forEach((r, i) => {
    const fel = r.vanligasteFel ? (ETIKETTER[r.vanligasteFel] || r.vanligasteFel) : 'inget angivet';
    const status = r.atgardad ? 'åtgärdad (äldre version)' : (r.aktuell === null ? 'öppen (tecknet finns inte i tecken.json)' : 'öppen');
    const version = r.version === null || r.version === undefined ? 'okänd' : r.version;
    rad.push(`| ${i + 1} | ${cell(r.tecken)} | ${cell(ord[r.tecken] || '')} | ${cell(version)} | ${r.antal} | ${cell(fel)} | ${r.kommentarer} | ${status} |`);
  });
  rad.push('');
  return rad.join('\n');
}

export function kor({ katalog = path.join(ROT, 'data', 'feedback'), teckenfil = path.join(ROT, 'data', 'tecken.json'), utfil = path.join(ROT, 'planering', 'feedbacklista.md'), varna } = {}) {
  const tecken = JSON.parse(fs.readFileSync(teckenfil, 'utf8'));
  const ord = {};
  for (const [id, r] of Object.entries(tecken)) if (r && r.ord) ord[id] = r.ord;
  const rader = sammanstall(lasIn(katalog, varna), aktuellaVersioner(tecken));
  fs.writeFileSync(utfil, markdown(rader, ord));
  return rader;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const rader = kor();
  console.log(`Skrev planering/feedbacklista.md med ${rader.length} rader (${rader.filter((r) => !r.atgardad).length} öppna).`);
}
