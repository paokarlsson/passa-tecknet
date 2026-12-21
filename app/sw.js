/* Service worker för Passa tecknet: precachar appen, motorn och teckendatat
   så att spelet fungerar offline. VERSION byts av verktyg/bygg-sajt.mjs vid varje deploy. */
const VERSION = 'utv'; // byts av verktyg/bygg-sajt.mjs
const CACHE = 'passa-tecknet-rot-' + VERSION; // 'rot-' skiljer cachen från den gamla app/-cachen som avvecklas
const FILER = [
  './',
  './index.html',
  './spel.js',
  './sorter.js',
  './vadsager.js',
  './pussla.js',
  './fragaellerinte.js',
  './svaraitecken.js',
  './bokstavera.js',
  './stafett.js',
  './viskleken.js',
  './hemligt.js',
  './egentecknare.js',
  './kort.js',
  './ikoner.js',
  './plugg.html',
  './personer.html',
  './pluggniva.js',
  './pluggriktning.js',
  './plugg.js',
  './feedback.js',
  './paminnelse.js',
  './ljud.js',
  './installningar.js',
  './ritpaus.js',
  './statistik.js',
  './matning.html',
  './matning.js',
  './hurmanga.js',
  './dagens.js',
  './om.html',
  './svarast.html',
  './tycktill.html',
  './tycktill.js',
  './granska.html',
  './granska.js',
  './klassrum.html',
  './klassrum.js',
  './design.css',
  './typsnitt/lilita-one-latin.woff2',
  './typsnitt/nunito-latin.woff2',
  './manifest.webmanifest',
  './ikoner/ikon.svg',
  './ikoner/ikon-maskable.svg',
  './ikoner/ikon-192.png',
  './ikoner/ikon-512.png',
  '../motor/engine.js',
  '../motor/validera.js',
  '../motor/signs.js',
  '../motor/utseende.js',
  '../motor/personer.js',
  '../motor/kontroll.js',
  '../motor/mening.js',
  '../motor/bokstavera.js',
  '../motor/render3d.js',
  '../motor/vendor/three.module.min.js',
  '../data/tecken.json',
  '../data/omfang.json',
  '../data/meningar.json',
  '../data/handalfabet.json',
  '../data/granskning.json',
];

if (typeof module !== 'undefined') module.exports = { VERSION, CACHE, FILER };

if (typeof self !== 'undefined' && self.addEventListener) {
  self.addEventListener('install', (e) => {
    e.waitUntil(
      caches.open(CACHE)
        .then((c) => c.addAll(FILER.map((f) => new Request(f, { cache: 'reload' }))))
        .then(() => self.skipWaiting())
    );
  });

  self.addEventListener('activate', (e) => {
    e.waitUntil(
      caches.keys()
        .then((nycklar) => Promise.all(nycklar
          .filter((k) => k.startsWith('passa-tecknet-') && k !== CACHE)
          .map((k) => caches.delete(k))))
        .then(() => self.clients.claim())
    );
  });

  self.addEventListener('fetch', (e) => {
    const req = e.request;
    if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
    e.respondWith(
      caches.match(req, { ignoreSearch: true }).then((svar) => svar || fetch(req).catch((fel) => {
        if (req.mode === 'navigate') {
          return caches.match(new URL('./index.html', self.location.href).href).then((s) => s || Promise.reject(fel));
        }
        throw fel;
      }))
    );
  });
}
