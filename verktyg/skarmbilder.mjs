// Ritar bilderna som app/manifest.webmanifest pekar på: skärmbilderna som telefonen visar när man installerar
// (app/skarmbilder/*.webp) och Vinken som PNG med marginal (app/ikoner/vinken-maskable-*.png).
// Kör om när startskärmen, Pluggkort eller appikonen har ändrats:
//   node verktyg/skarmbilder.mjs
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

const TYPER = { '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.html': 'text/html', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const server = http.createServer((q, r) => {
  const f = path.join(ROT, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  if (!f.startsWith(ROT) || !fs.existsSync(f)) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': TYPER[path.extname(f)] || 'text/plain' }); r.end(fs.readFileSync(f));
});
await new Promise((k) => server.listen(0, '127.0.0.1', k));
const bas = `http://127.0.0.1:${server.address().port}/app/`;
const w = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const tom = await w.newPage();

async function skarm(namn, adress, [width, height, deviceScaleFactor], redo) {
  const kontext = await w.newContext({ viewport: { width, height }, deviceScaleFactor, serviceWorkers: 'block', reducedMotion: 'reduce' });
  const sida = await kontext.newPage();
  // Samma personer och tecken varje gång.
  await sida.addInitScript(() => { let s = 7; Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647; });
  await sida.goto(bas + adress);
  await redo(sida);
  await sida.addStyleTag({ content: '#helskarm{display:none!important}' }); // den installerade appen har ingen sådan knapp
  await sida.waitForTimeout(1500);
  const png = (await sida.screenshot()).toString('base64');
  await kontext.close();
  const url = await tom.evaluate(async (data) => {
    const bild = new Image(); bild.src = 'data:image/png;base64,' + data; await bild.decode();
    const c = document.createElement('canvas'); c.width = bild.width; c.height = bild.height;
    c.getContext('2d').drawImage(bild, 0, 0);
    return c.toDataURL('image/webp', 0.85);
  }, png);
  fs.writeFileSync(path.join(ROT, 'app/skarmbilder', namn + '.webp'), Buffer.from(url.split(',')[1], 'base64'));
}

fs.mkdirSync(path.join(ROT, 'app/skarmbilder'), { recursive: true });
const MOBIL = [390, 844, 2];
await skarm('start', 'index.html', MOBIL, (s) => s.waitForSelector('#vinka canvas'));
await skarm('plugga', 'plugg.html', MOBIL, (s) => s.waitForSelector('#borja:enabled'));
await skarm('kort', 'plugg.html', MOBIL, async (s) => { await s.click('#borja'); await s.waitForSelector('#kortvy:not([hidden])', { timeout: 8000 }); });
await skarm('bred', 'plugg.html', [1280, 800, 1], (s) => s.waitForSelector('#borja:enabled'));

for (const sida of [192, 512]) {
  await tom.setViewportSize({ width: sida, height: sida });
  await tom.setContent(`<style>*{margin:0}svg{display:block;width:${sida}px;height:${sida}px}</style>${fs.readFileSync(path.join(ROT, 'app/ikoner/vinken-maskable.svg'), 'utf8')}`);
  await tom.screenshot({ path: path.join(ROT, `app/ikoner/vinken-maskable-${sida}.png`) });
}
await w.close(); server.close();
