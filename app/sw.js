/* Service worker för Passa tecknet: precachar appen, motorn och teckendatat
   så att spelet fungerar offline. VERSION byts av verktyg/bygg-sajt.mjs vid varje deploy. */
const VERSION = 'utv'; // byts av verktyg/bygg-sajt.mjs
const CACHE = 'passa-tecknet-rot-' + VERSION; // 'rot-' skiljer cachen från den gamla app/-cachen som avvecklas
const FILER = [
  './',
  './index.html',
  './spel.js',
  './omrostning.js',
  './sorter.js',
  './vadsager.js',
  './pussla.js',
  './fragaellerinte.js',
  './svaraitecken.js',
  './bokstavera.js',
  './baramunnen.js',
  './kort.js',
  './ikoner.js',
  './plugg.html',
  './personer.html',
  './meningar.html',
  './meningar.js',
  './meningsspelare.js',
  './bokstaver.html',
  './bokstavslage.js',
  './samtal.html',
  './samtal.js',
  './pluggriktning.js',
  './plugg.js',
  './smart.js',
  './feedback.js',
  './paminnelse.js',
  './ljud.js',
  './installningar.js',
  './nollstall.js',
  './ritpaus.js',
  './laddning.js',
  './storskarm.js',
  './statistik.js',
  './larlogg.js',
  './sjalvtest.html',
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
  './design.js',
  './helskarm.js',
  './scenen.css',
  './scenen.js',
  './typsnitt/onest-latin.woff2',
  './manifest.webmanifest',
  './ikoner/vinken.svg',
  './ikoner/vinken-emblem.svg',
  './ikoner/vinken-maskable.svg',
  './ikoner/vinken-180.png',
  './ikoner/vinken-192.png',
  './ikoner/vinken-512.png',
  './ikoner/vinken-maskable-192.png',
  './ikoner/vinken-maskable-512.png',
  './scen/beskrivande.webp',
  './scen/djur.webp',
  './scen/familj.webp',
  './scen/farger.webp',
  './scen/fragor.webp',
  './scen/hemma-skola-jobb.webp',
  './scen/kanslor.webp',
  './scen/mat-fika.webp',
  './scen/meningar.webp',
  './scen/pekningar-personer.webp',
  './scen/plugga.webp',
  './scen/raddning.webp',
  './scen/resa-vader.webp',
  './scen/samtal-fika.webp',
  './scen/samtal-pa-taget.webp',
  './scen/samtal-vilse.webp',
  './scen/vardagsverb.webp',
  // Motorn är ES-moduler: varje modul som sidorna importerar (direkt eller via en annan modul) står här.
  '../motor/index.js',
  '../motor/global.js',
  '../motor/engine.js',
  '../motor/karna/matte.js',
  '../motor/karna/figur.js',
  '../motor/karna/hand.js',
  '../motor/karna/arm.js',
  '../motor/karna/spar.js',
  '../motor/karna/rorelse.js',
  '../motor/karna/tvahand.js',
  '../motor/karna/tidslinje.js',
  '../motor/karna/kompilera.js',
  '../motor/karna/kedja.js',
  '../motor/validera.js',
  '../motor/arv.js',
  '../motor/ladda.js',
  '../motor/utseende.js',
  '../motor/personer.js',
  '../motor/kontroll.js',
  '../motor/munbild.js',
  '../motor/mening.js',
  '../motor/bokstavera.js',
  '../motor/tal.js',
  '../motor/render3d.js',
  '../motor/rita/three.js',
  '../motor/rita/grund.js',
  '../motor/rita/hand.js',
  '../motor/rita/kropp.js',
  '../motor/rita/har.js',
  '../motor/rita/mun.js',
  '../motor/rita/huvud.js',
  '../motor/rita/scen.js',
  '../motor/rita/rutnat.js',
  '../motor/vendor/three.module.min.js',
  '../data/tecken.json',
  '../data/omfang.json',
  '../data/ordfrekvens.json',
  '../data/meningar.json',
  '../data/berattelser.json',
  '../data/samtal.json',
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
