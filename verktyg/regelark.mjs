#!/usr/bin/env node
// B29: kontaktark för reglerna som pilotbatchen använder.
// Läser data/lexikon/symboler.json, PILOTLISTA (verktyg/lexikon.mjs) och data/lexikon/urval.csv
// (samma urval som test/regelok.test.js). Till varje regel väljs högst två tecken i
// data/tecken.json vars lexikon-id (lex) finns i regelns forekomst. Recepten skrivs som
// receptfiler i utmappen; data/tecken.json läses bara och ändras aldrig.
// Reglerna delas i grupper om 20 (en bild per grupp, en rad per regel, två tecken per rad)
// och renderas med B37:s filläge (window.qaFil i motor/qa.html) via Node-Playwright
// (Python-playwright för verktyg/shoot.py saknas i molnmiljön).
//
//   node verktyg/regelark.mjs [--rendera] [--narbild] [--skriv]
//   REGELARK_UT=mapp  utmapp för recept och bilder (standard: <tmpdir>/regelark). Checkas inte in.
//   --narbild  B41: större rutor (160 px) så att handformen går att avgöra
//   --handform K-0135: handformsrader med öppen fråga och utan regel-ok i stället för piloten
//              (ark kontaktark-handform.jpg)
//   --lage     K-0136: läges-, kontakt-, relations- och interaktionsrader med öppen fråga och
//              utan regel-ok (ark kontaktark-lage.jpg)
//   --rorelse  K-0137: rörelse-, attityd- och avgränsarrader samt flätas, spelar, böjs och
//              växelvis med öppen fråga och utan regel-ok (ark kontaktark-rorelse.jpg)
//   Regler utan tecken i data/tecken.json ritas med ett syntetiskt testtecken (syntetisktRecept).
//   --rendera  renderar bilderna (högst REGELARK_TID sekunder, standard 60)
//   --skriv    skriver fältet arkfil ('<arknamn> <datum>' eller 'ej renderat') på varje
//              använd regel i data/lexikon/symboler.json. Övriga fält ändras inte.
// Källa: Svenskt teckenspråkslexikon, Stockholms universitet, CC BY-NC-SA 4.0. Ogranskade utkast.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const ROT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const SYMBOLER = path.join(ROT, 'data', 'lexikon', 'symboler.json');
const URVAL = path.join(ROT, 'data', 'lexikon', 'urval.csv');
const TECKEN = path.join(ROT, 'data', 'tecken.json');
export const PER_ARK = 20;
export const PER_REGEL = 2;

const normal = (s) => String(s).trim().toLowerCase();

export function pilotIds(pilotlista, urvalText = fs.readFileSync(URVAL, 'utf8')) {
  const ord = new Set(pilotlista.map(normal));
  const ids = new Set();
  for (const l of urvalText.split('\n')) {
    if (!/^\d/.test(l)) continue;
    const [id, glosa] = l.split(';');
    if (ord.has(normal(glosa))) ids.add(id);
  }
  return ids;
}

export async function pilotregler(symboler = JSON.parse(fs.readFileSync(SYMBOLER, 'utf8'))) {
  const { PILOTLISTA } = await import('./lexikon.mjs');
  const ids = pilotIds(PILOTLISTA);
  return symboler.rader.filter((r) => (r.forekomst || []).some((id) => ids.has(id)));
}

// Högst n tecken (id i bokstavsordning) vars lex finns i regelns forekomst.
export function valjTecken(regel, tecken, n = PER_REGEL) {
  const fore = new Set(regel.forekomst || []);
  return Object.keys(tecken).filter((id) => fore.has(tecken[id].lex)).sort().slice(0, n);
}

export function grupper(lista, storlek = PER_ARK) {
  const ut = [];
  for (let i = 0; i < lista.length; i += storlek) ut.push(lista.slice(i, i + storlek));
  return ut;
}

export const arkNamn = (i) => 'regelark-' + String(i + 1).padStart(2, '0') + '.jpg';
// K-0135 (B6/B41): närbildsark för handformsrader utan regel-ok men med öppen fråga.
export const handformArkNamn = (i) => 'kontaktark-handform' + (i ? i + 1 : '') + '.jpg';
export const oppnaHandformer = (rader) =>
  oppnaFragor(rader).filter((r) => r.grupp === 'handform' && !r['regel-ok']);
// K-0136 (B41): samma närbild för läges-, kontakt- och relationsrader (--lage).
export const LAGESGRUPPER = ['läge', 'lägeslucka', 'kontakt', 'relation', 'interaktion'];
export const lageArkNamn = (i) => 'kontaktark-lage' + (i ? i + 1 : '') + '.jpg';
export const oppnaLagen = (rader) =>
  oppnaFragor(rader).filter((r) => LAGESGRUPPER.includes(r.grupp) && !r['regel-ok']);
// K-0137 (B41/B33/B34): rörelse-, attityd- och avgränsarrader samt flätas (B33), spelar och
// böjs (B34) och växelvis med öppen fråga (--rorelse, ark kontaktark-rorelse.jpg).
export const RORELSEGRUPPER = ['rorelse', 'rorelseart', 'attityd', 'avgransare'];
export const RORELSE_EXTRA = ['U+10C9B4', 'U+10C973', 'U+10C9A8', 'U+10C987'];
export const rorelseArkNamn = (i) => 'kontaktark-rorelse' + (i ? i + 1 : '') + '.jpg';
export const oppnaRorelser = (rader) => oppnaFragor(rader).filter((r) => !r['regel-ok'] &&
  (RORELSEGRUPPER.includes(r.grupp) || RORELSE_EXTRA.includes(r.kod)));

// Plan: en post per grupp med regler och valda tecken. Ren funktion (ingen I/O).
export function planera(regler, tecken, namnge = arkNamn) {
  return grupper(regler).map((g, i) => ({
    namn: namnge(i),
    regler: g.map((r) => ({ kod: r.kod, namn: r.namn, tecken: valjTecken(r, tecken) })),
  }));
}

// Sätter arkfil på raderna med givna kodpunkter utan att formatera om filen:
// raden "arkfil" läggs in (eller byts) direkt efter radens "ark"-rad.
export function skrivArkfil(text, arkfilPerKod) {
  const rader = text.split('\n');
  const ut = [];
  let kod = null;
  for (let i = 0; i < rader.length; i++) {
    const l = rader[i];
    const m = l.match(/^\s*"kod":\s*"([^"]+)"/);
    if (m) kod = m[1];
    if (/^\s*"arkfil":/.test(l) && kod && arkfilPerKod.has(kod)) continue; // byts nedan
    ut.push(l);
    const a = l.match(/^(\s*)"ark":\s*\d+,\s*$/);
    if (a && kod && arkfilPerKod.has(kod)) ut.push(a[1] + '"arkfil": ' + JSON.stringify(arkfilPerKod.get(kod)) + ',');
  }
  return ut.join('\n');
}

// B41: öppna frågor ('Öppen fråga' i början av fraga) som ska stängas av regelgranskningen.
export const oppnaFragor = (rader) => rader.filter((r) => typeof r.fraga === 'string' && /^\s*Öppen fråga/.test(r.fraga));

// B41: rutstorlek. Standard 40 px; --narbild ger 160 px-rutor för handen och ansiktet.
export const NARBILD = 160;
export const rutstorlek = (narbild) => (narbild ? NARBILD : 40);

// B41: syntetiskt minimalt recept direkt av regelns token (neutral position, regelns hand och
// läge) för regler utan tecken i data/tecken.json. Punktnycklar ('start.lage') sätts nästlat.
// Inget läggs till i data/tecken.json. Ren funktion.
export function syntetisktRecept(regel) {
  const rec = {
    id: 'syntet-' + regel.kod, ord: 'syntetiskt testtecken ' + regel.namn,
    form: 'flat', rikt: 'upp', vrid: 'fram', start: { lage: 'bröst' },
    steg: [{ typ: 'håll', tid: 0.5 }],
  };
  for (const [nyckel, varde] of Object.entries(regel.token || {})) {
    const delar = nyckel.split('.');
    let mal = rec;
    if (delar[0] === 'steg') { mal = rec.steg[rec.steg.length - 1]; delar.shift(); }
    for (const d of delar.slice(0, -1)) mal = mal[d] = (mal[d] && typeof mal[d] === 'object') ? mal[d] : {};
    mal[delar[delar.length - 1]] = structuredClone(varde);
  }
  return rec;
}

// Recepten som ritas för en regel: valda tecken, annars ett syntetiskt testtecken.
export const receptFor = (r, tecken, regel) =>
  r.tecken.length ? r.tecken.map((id) => ({ id, ...tecken[id] })) : (regel ? [syntetisktRecept(regel)] : []);

async function rendera(plan, tecken, utmapp, tidMs, { cell = 40, regelPerKod = new Map() } = {}) {
  // require hittar playwright via NODE_PATH (globalt installerad), vilket import() inte gör.
  const { chromium } = createRequire(import.meta.url)('playwright');
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
  const fel = [];
  const klara = new Set();
  const slut = Date.now() + tidMs;
  try {
    const pg = await b.newPage();
    pg.on('pageerror', (e) => fel.push('pageerror: ' + e.message));
    pg.on('console', (m) => { if (m.type() === 'error') fel.push('console: ' + m.text()); });
    const THREE = path.join(ROT, 'node_modules', 'three', 'build', 'three.module.min.js');
    await pg.route('**/*', (route) => {
      const url = route.request().url();
      if (url.includes('cdn.jsdelivr.net/npm/three')) return route.fulfill({ path: THREE, contentType: 'text/javascript' });
      if (!url.includes('tecken.test/')) return route.abort();
      const del = url.split('tecken.test/')[1].split('?')[0];
      let p = path.join(ROT, 'motor', del);
      if (!fs.existsSync(p)) p = path.join(ROT, del);
      const typ = p.endsWith('.js') ? 'text/javascript' : p.endsWith('.json') ? 'application/json' : p.endsWith('.html') ? 'text/html' : 'text/plain';
      return fs.existsSync(p) ? route.fulfill({ path: p, contentType: typ }) : route.fulfill({ status: 404, body: '' });
    });
    await pg.goto('http://tecken.test/qa.html');
    await pg.waitForFunction('window.klar === true', null, { timeout: 20000 });
    for (const ark of plan) {
      if (Date.now() > slut) break;
      const rader = ark.regler.map((r) => ({ ...r, recept: receptFor(r, tecken, regelPerKod.get(r.kod)) }));
      const data = await pg.evaluate(([rader, namn, cell]) => {
        const w = 6 * cell, h = 3 * cell, etikett = 220;
        const ut = document.createElement('canvas');
        ut.width = etikett + 2 * w; ut.height = 30 + rader.length * h;
        const c = ut.getContext('2d');
        c.fillStyle = '#fff'; c.fillRect(0, 0, ut.width, ut.height);
        c.fillStyle = '#a33'; c.font = 'bold 16px sans-serif';
        c.fillText(namn + ' · ogranskade utkast · källa: Svenskt teckenspråkslexikon (SU), CC BY-NC-SA 4.0', 8, 20);
        rader.forEach((r, i) => {
          const y = 30 + i * h;
          c.fillStyle = '#2a2136'; c.font = 'bold 13px sans-serif';
          c.fillText(r.kod, 8, y + 18);
          c.font = '12px sans-serif'; c.fillText(r.namn, 8, y + 36);
          c.fillText(r.tecken.join(', ') || '(syntetiskt testtecken)', 8, y + 54);
          r.recept.forEach((rec, j) => {
            window.qaFil(rec, cell);
            c.drawImage(document.getElementById('c'), etikett + j * w, y, w, h);
          });
          c.strokeStyle = '#cbbfa8'; c.strokeRect(0.5, y + 0.5, ut.width - 1, h - 1);
        });
        return ut.toDataURL('image/jpeg', 0.85);
      }, [rader, ark.namn, cell]);
      fs.writeFileSync(path.join(utmapp, ark.namn), Buffer.from(data.split(',')[1], 'base64'));
      klara.add(ark.namn);
    }
  } finally {
    await b.close();
  }
  return { klara, fel };
}

async function main() {
  const arg = new Set(process.argv.slice(2));
  const utmapp = process.env.REGELARK_UT || path.join(os.tmpdir(), 'regelark');
  const tidMs = 1000 * Number(process.env.REGELARK_TID || 60);
  const symbolerText = fs.readFileSync(SYMBOLER, 'utf8');
  const tecken = JSON.parse(fs.readFileSync(TECKEN, 'utf8'));
  const handform = arg.has('--handform');
  const lage = arg.has('--lage');
  const rorelse = arg.has('--rorelse');
  const regler = handform ? oppnaHandformer(JSON.parse(symbolerText).rader)
    : lage ? oppnaLagen(JSON.parse(symbolerText).rader)
    : rorelse ? oppnaRorelser(JSON.parse(symbolerText).rader) : await pilotregler(JSON.parse(symbolerText));
  const plan = handform ? planera(regler, tecken, handformArkNamn)
    : lage ? planera(regler, tecken, lageArkNamn)
    : rorelse ? planera(regler, tecken, rorelseArkNamn) : planera(regler, tecken);
  fs.mkdirSync(path.join(utmapp, 'recept'), { recursive: true });
  for (const ark of plan) for (const r of ark.regler) for (const id of r.tecken) {
    fs.writeFileSync(path.join(utmapp, 'recept', id + '.json'), JSON.stringify({ id, ...tecken[id] }, null, 2) + '\n');
  }
  fs.writeFileSync(path.join(utmapp, 'plan.json'), JSON.stringify(plan, null, 2) + '\n');
  console.log('B29: ' + regler.length + ' pilotregler i ' + plan.length + ' ark; recept och plan i ' + utmapp);
  let klara = new Set();
  if (arg.has('--rendera')) {
    const t0 = Date.now();
    const res = await rendera(plan, tecken, utmapp, tidMs, {
      cell: rutstorlek(arg.has('--narbild')), regelPerKod: new Map(regler.map((r) => [r.kod, r])),
    });
    klara = res.klara;
    console.log('renderade ' + klara.size + '/' + plan.length + ' ark på ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s');
    for (const f of res.fel.slice(0, 10)) console.log(f);
  }
  if (arg.has('--skriv')) {
    const datum = new Date().toISOString().slice(0, 10);
    const perKod = new Map();
    for (const ark of plan) for (const r of ark.regler) perKod.set(r.kod, klara.has(ark.namn) ? ark.namn + ' ' + datum : 'ej renderat');
    fs.writeFileSync(SYMBOLER, skrivArkfil(symbolerText, perKod));
    JSON.parse(fs.readFileSync(SYMBOLER, 'utf8'));
    console.log('arkfil skrivet på ' + perKod.size + ' regler i data/lexikon/symboler.json');
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  main().catch((e) => { console.error(e); process.exit(1); });
}
