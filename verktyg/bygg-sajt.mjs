#!/usr/bin/env node
// Bygger det som deployas till GitHub Pages: node verktyg/bygg-sajt.mjs [utkatalog]
// Spelet ligger i sajtens rot. Motorn, datat och dokumenten kopieras bredvid.
// Den gamla adressen app/ skickar vidare till roten och avvecklar sin service worker.
import { cpSync, mkdirSync, rmSync, writeFileSync, readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const MAPPAR = ['motor', 'data', 'docs'];
export const ROTFILER = ['LICENSE', 'README.md'];

/** Skriver om appens sökvägar ../motor/ osv. till ./motor/ så att filerna fungerar i sajtens rot. */
export function tillRot(text) {
  return String(text).replace(/\.\.\/(motor|data|docs)\//g, './$1/');
}

/** Sidan som ersätter app/index.html: skickar besökaren vidare till roten. */
export const OMDIRIGERING = `<!DOCTYPE html>
<html lang="sv"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Passa tecknet har flyttat</title>
<meta http-equiv="refresh" content="0; url=../">
<link rel="canonical" href="../">
<script>location.replace('../');</script>
</head>
<body style="font:1.0625rem/1.5 system-ui,sans-serif;margin:2rem auto;max-width:30rem;padding:0 1rem;color:#1c1b1f">
<p>Spelet har flyttat. <a href="../">Gå till Passa tecknet</a>.</p>
</body></html>
`;

/** Avvecklande service worker för den gamla adressen app/. */
export const AVVECKLA_SW = `/* Avvecklar den gamla service workern under app/. Spelet ligger nu i sajtens rot.
   Rotens cache (passa-tecknet-rot-*) lämnas orörd så att spelet fortsätter fungera offline. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((nycklar) => Promise.all(nycklar.filter((k) => k.startsWith('passa-tecknet-') && !k.startsWith('passa-tecknet-rot-')).map((k) => caches.delete(k))))
      .then(() => self.registration.unregister())
      .then(() => self.clients.matchAll({ type: 'window' }))
      .then((klienter) => Promise.all(klienter.map((k) => k.navigate(new URL('../', self.location.href).href).catch(() => {}))))
  );
});
`;

export function bygg(UT, sha) {
  rmSync(UT, { recursive: true, force: true });
  mkdirSync(UT, { recursive: true });
  for (const m of MAPPAR) if (existsSync(join(ROT, m))) cpSync(join(ROT, m), join(UT, m), { recursive: true });

  const APP = join(ROT, 'app');
  for (const f of readdirSync(APP)) {
    if (!/\.(html|js|css|webmanifest)$/.test(f)) continue;
    let text = tillRot(readFileSync(join(APP, f), 'utf8'));
    if (f === 'sw.js') text = text.replace(/const VERSION = '[^']*';/, `const VERSION = '${sha}';`);
    if (f === 'om.html') text = text.replace('<span id="version">utv</span>', `<span id="version">${sha}</span>`);
    writeFileSync(join(UT, f), text);
  }
  if (existsSync(join(APP, 'ikoner'))) cpSync(join(APP, 'ikoner'), join(UT, 'ikoner'), { recursive: true });
  // R11: typsnittet (woff2 och OFL-licensen) följer med till sajtens rot.
  if (existsSync(join(APP, 'typsnitt'))) cpSync(join(APP, 'typsnitt'), join(UT, 'typsnitt'), { recursive: true });

  // Skärmbilderna som manifestet visar vid installation.
  if (existsSync(join(APP, 'skarmbilder'))) cpSync(join(APP, 'skarmbilder'), join(UT, 'skarmbilder'), { recursive: true });
  // R11: bilderna på scenerna och ämnena.
  if (existsSync(join(APP, 'scen'))) cpSync(join(APP, 'scen'), join(UT, 'scen'), { recursive: true });

  mkdirSync(join(UT, 'app'), { recursive: true });
  writeFileSync(join(UT, 'app/index.html'), OMDIRIGERING);
  writeFileSync(join(UT, 'app/sw.js'), AVVECKLA_SW);
  writeFileSync(join(UT, '.nojekyll'), '');
  // Licensen och README följer med till sajtens rot (B22).
  for (const f of ROTFILER) cpSync(join(ROT, f), join(UT, f));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const UT = process.argv[2] || join(ROT, '_site');
  const sha = process.env.GITHUB_SHA ? process.env.GITHUB_SHA.slice(0, 7) : 'lokal';
  bygg(UT, sha);
  console.log(`Sajten byggd i ${UT} (${sha})`);
}
