#!/usr/bin/env node
// Bygger det som deployas till GitHub Pages: node verktyg/bygg-sajt.mjs [utkatalog]
// Kopierar motorn, datat och planeringen och lägger en startsida överst.
import { cpSync, mkdirSync, rmSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROT = join(dirname(fileURLToPath(import.meta.url)), '..');
const UT = process.argv[2] || join(ROT, '_site');
const MAPPAR = ['motor', 'data', 'planering', 'docs'];

const sha = process.env.GITHUB_SHA ? process.env.GITHUB_SHA.slice(0, 7) : 'lokal';
rmSync(UT, { recursive: true, force: true });
mkdirSync(UT, { recursive: true });
for (const m of MAPPAR) if (existsSync(join(ROT, m))) cpSync(join(ROT, m), join(UT, m), { recursive: true });
if (existsSync(join(ROT, 'app'))) cpSync(join(ROT, 'app'), join(UT, 'app'), { recursive: true });
// Stämpla service workerns versionsnyckel så att varje deploy får en ny cache.
const swUt = join(UT, 'app/sw.js');
if (existsSync(swUt)) {
  writeFileSync(swUt, readFileSync(swUt, 'utf8').replace(/const VERSION = '[^']*';/, `const VERSION = '${sha}';`));
}

const sprintar = existsSync(join(ROT, 'planering/sprintar.csv'))
  ? readFileSync(join(ROT, 'planering/sprintar.csv'), 'utf8').trim().split('\n').length - 1 : 0;
const app = existsSync(join(ROT, 'app/index.html')) ? '<li><a href="app/">Spelet</a></li>' : '';
const prognos = existsSync(join(ROT, 'planering/index.html')) ? '<li><a href="planering/">Sprintar och tokenprognoser</a></li>' : '';

writeFileSync(join(UT, 'index.html'), `<!DOCTYPE html>
<html lang="sv"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Passa tecknet</title>
<style>body{font:17px/1.5 system-ui,sans-serif;max-width:40rem;margin:2rem auto;padding:0 1rem;color:#1d1d1f}
a{color:#0b57d0}small{color:#555}</style></head>
<body><h1>Passa tecknet</h1>
<p>Ett sällskapsspel för att lära sig grunderna i svenskt teckenspråk. Under utveckling, inget här är ett läromedel.</p>
<ul>${app}<li><a href="motor/">Teckenmotorns testsida</a></li>${prognos}
<li><a href="planering/prognos.csv">Tokenprognos per uppgift (CSV)</a></li>
<li><a href="planering/prognoslogg.csv">Logg över alla prognosjusteringar (CSV)</a></li></ul>
<p><small>Version ${sha} · ${sprintar} sprintar levererade</small></p>
</body></html>
`);
writeFileSync(join(UT, '.nojekyll'), '');
console.log(`Sajten byggd i ${UT} (${sha})`);
