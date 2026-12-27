// Ritar bilderna till scenerna och ämnena (app/scen/*.webp): en person per ämne i Pluggkort som gör ett tecken
// ur ämnet, plugga.webp och meningar.webp till toppen av de sidorna och samtal-<id>.webp med de två som pratar.
// Kör om när figurerna eller tecknen har ändrats:
//   node verktyg/rita-scen.mjs
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const krav = createRequire(import.meta.url);
let pw;
try { pw = krav('playwright'); } catch { pw = createRequire(path.join(execSync('npm root -g', { encoding: 'utf8' }).trim(), 'x.js'))('playwright'); }

/** ämne: [person, tecken]. Personerna är valda så att grannrader får olika personer och syns mot radens färg. */
export const BILDER = {
  raddning: ['Lea', 'hej'], 'pekningar-personer': ['Kofi', 'själv'], fragor: ['Nora', 'var'], kanslor: ['Mei', 'glad'],
  familj: ['Alma', 'mamma'], 'mat-fika': ['Ravi', 'kaffe'],
  farger: ['Samir', 'blå'], djur: ['Olle', 'hund'], 'hemma-skola-jobb': ['Nora', 'bok'], 'resa-vader': ['Tage', 'cykel'],
  vardagsverb: ['Alma', 'äta'], beskrivande: ['Kofi', 'bra'],
};
/** samtal (data/samtal.json): tecknet var och en gör, i samma ordning som personerna. */
export const SAMTAL = { 'pa-taget': ['hej', 'tåg'], fika: ['kaffe', 'tack'], vilse: ['var', 'hjälp'] };
const TYPER = { '.js': 'text/javascript', '.json': 'application/json', '.html': 'text/html' };
const server = http.createServer((q, r) => {
  const f = path.join(ROT, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  if (!f.startsWith(ROT) || !fs.existsSync(f)) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': TYPER[path.extname(f)] || 'text/plain' }); r.end(fs.readFileSync(f));
});
await new Promise((k) => server.listen(0, '127.0.0.1', k));
const w = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const sida = await w.newPage();
await sida.goto(`http://127.0.0.1:${server.address().port}/README.md`);
const ut = await sida.evaluate(async ([bilder, samtalen]) => {
  const { TeckenScen } = await import('/motor/render3d.js');
  const { Personer, Tecken } = await import('/motor/index.js');
  const recept = await (await fetch('/data/tecken.json')).json();
  const omfang = await (await fetch('/data/omfang.json')).json();
  const duk = document.createElement('canvas');
  const scen = new TeckenScen(duk, { bredd: 720, hojd: 720, dpr: 1 });
  const ut = {}, saknas = [];
  const rita = (namn, person, id, b, h, val) => {
    scen.utseende(Personer.personISituation(person, 'standard'));
    scen.storlek(b * 2, h * 2, 1);
    const tl = Tecken.kompilera(recept[id], { figur: scen.L.figur });
    scen.visa(tl, (tl.slagStart + tl.slagSlut) / 2, { ...val, blinkLage: 0 });
    const c = document.createElement('canvas'); c.width = b; c.height = h;
    const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(duk, 0, 0, b, h);
    ut[namn] = c.toDataURL('image/webp', 0.86);
  };
  for (const k of omfang.kategorier) {
    if (!bilder[k.id]) { saknas.push(k.id); continue; } // ämnen utan bild visas utan
    const [person, id] = bilder[k.id];
    rita(k.id, person, id, 240, 168, { zoom: 1.02, sikte: [0, 0.1, 0] });
  }
  rita('plugga', 'Mei', 'bok', 720, 720, { zoom: 1.05 });
  rita('meningar', 'Kofi', 'teckenspråk', 720, 720, { zoom: 1.05 });
  // Två personer bredvid varandra, lite vända mot varandra. Var och en ritas för sig och läggs in i samma bild.
  const { samtal } = await (await fetch('/data/samtal.json')).json();
  for (const s of samtal) {
    if (!samtalen[s.id]) { saknas.push(s.id); continue; }
    const c = document.createElement('canvas'); c.width = 560; c.height = 400;
    const x = c.getContext('2d'); x.imageSmoothingQuality = 'high';
    scen.storlek(800, 800, 1);
    s.personer.forEach((person, i) => {
      scen.utseende(Personer.personISituation(person, 'standard'));
      const tl = Tecken.kompilera(recept[samtalen[s.id][i]], { figur: scen.L.figur });
      scen.visa(tl, (tl.slagStart + tl.slagSlut) / 2, { zoom: 1.02, sikte: [0, 0.1, 0], vy: i ? 17 : -17, blinkLage: 0 });
      x.drawImage(duk, i ? 208 : -12, 0, 400, 400);
    });
    ut['samtal-' + s.id] = c.toDataURL('image/webp', 0.86);
  }
  return { ut, saknas };
}, [BILDER, SAMTAL]);
fs.mkdirSync(path.join(ROT, 'app/scen'), { recursive: true });
for (const [namn, url] of Object.entries(ut.ut)) fs.writeFileSync(path.join(ROT, 'app/scen', namn + '.webp'), Buffer.from(url.split(',')[1], 'base64'));
console.log(Object.keys(ut.ut).length + ' bilder', ut.saknas.length ? 'utan bild: ' + ut.saknas.join(', ') : '');
await w.close(); server.close();
