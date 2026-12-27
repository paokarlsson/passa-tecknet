/* Designen Scenen. Det gamla utseendet finns kvar bakom en strömbrytare tills det tas bort.
 *
 * ?design=vanlig visar det gamla utseendet och ?design=scenen går tillbaka. Valet sparas i mobilen, så att det följer med
 * mellan sidorna. Skriptet ligger i <head>, så att rätt utseende gäller från första bildrutan.
 *
 * Design.pa                       -> sant när Scenen är på
 * Design.farg(id)                 -> scenens färg bakom personen (id ur motor/personer.js)
 * Design.fyra(ider)               -> en färg var till fyra personer, alla olika
 * Design.scen(farg)               -> sätter --scen på sidan och färgen på mobilens statusrad
 * Design.steg(svarade, antal)     -> hur långt man har kommit i omgången, 0–1, i --steg
 * Design.plats(val, b, h, …)      -> zoom och sikte så att figuren står högt i en hög duk
 * Design.radfarg(i)               -> ämnesradens färg
 *
 * Utseendet finns i scenen.css (allt under html[data-design="scenen"]) och sidornas nya delar i scenen.js.
 */
(function (root) {
  'use strict';

  const NYCKEL = 'passa-tecknet:design';
  const FARGER = { gul: '#ffc21a', korall: '#ff8571', bla: '#74bfff', gron: '#8ee0b4' };
  const RAD = ['gul', 'korall', 'bla', 'gron'];

  function valj(sok, lagring) {
    const m = /[?&]design=(scenen|vanlig)\b/.exec(sok || '');
    try {
      if (m && lagring) { if (m[1] === 'vanlig') lagring.setItem(NYCKEL, 'vanlig'); else lagring.removeItem(NYCKEL); }
      if (!m) return !lagring || lagring.getItem(NYCKEL) !== 'vanlig';
    } catch (e) { /* ingen lagring: valet gäller bara den här sidan */ }
    return !m || m[1] === 'scenen';
  }

  /* Scenens färg för varje person, bäst först. Den första är personens egen. Ordningen är vald efter
     hur väl hud, hår och tröja skiljer sig från färgen, så den sista ska helst inte användas. */
  const PERSON = {
    Alma: ['gul', 'bla', 'korall', 'gron'], Samir: ['bla', 'gron', 'gul', 'korall'], Ingrid: ['korall', 'bla', 'gron', 'gul'],
    Kofi: ['korall', 'gul', 'gron', 'bla'], Tage: ['bla', 'gron', 'korall', 'gul'], Nora: ['bla', 'gron', 'gul', 'korall'],
    Mei: ['gron', 'bla', 'gul', 'korall'], Olle: ['korall', 'bla', 'gron', 'gul'], Lea: ['gul', 'bla', 'gron', 'korall'],
    Ravi: ['gron', 'gul', 'bla', 'korall'],
  };
  const ordning = (id) => PERSON[id] || RAD;
  const farg = (id) => FARGER[ordning(id)[0]];
  /** En färg var till fyra personer, alla olika: den fördelning där flest får en av sina första färger. */
  function fyra(ider) {
    let bast = null, varde = Infinity;
    const prova = (vald, summa) => {
      if (summa >= varde) return;
      if (vald.length === ider.length) { varde = summa; bast = vald; return; }
      ordning(ider[vald.length]).forEach((f, plats) => { if (!vald.includes(f)) prova([...vald, f], summa + plats * plats); });
    };
    prova([], 0);
    return bast.map((f) => FARGER[f]);
  }

  const doc = root.document;
  let lagring = null;
  try { lagring = root.localStorage || null; } catch (e) { lagring = null; }
  const pa = !!doc && valj(root.location.search, lagring);
  if (pa) {
    doc.documentElement.dataset.design = 'scenen';
    const meta = doc.querySelector('meta[name="theme-color"]'); // sidorna är vita tills någon står på scenen
    if (meta) meta.content = '#ffffff';
  }

  function scen(f) {
    doc.documentElement.style.setProperty('--scen', f);
    const meta = doc.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = f;
  }
  /* Kamerans bildhöjd i meter vid zoom 1 (motor/rita/scen.js: 3,3 m bort, 21 grader, zoom 1,22, närbild på munnen 5,5). */
  const BILDHOJD = 2 * 3.3 * Math.tan(10.5 * Math.PI / 180);
  /** Värdena till TeckenScen.visa för en duk som är högre än den är bred. Allt som syns i den vanliga
   *  kvadratiska bilden får plats på bredden, mellan över och under (px). Kvadraten ligger högst upp,
   *  luft px ner, så figuren står still när bladet under växer. */
  function plats(val, bredd, hojd, over = 0, under = 0, luft = 0) {
    const fri = Math.max(1, hojd - over - under), ruta = Math.min(bredd, fri);
    const zoom = (val.zoom || 1) * ruta / hojd;
    const mitt = over + Math.min(luft, (fri - ruta) / 2) + ruta / 2;
    return Object.assign({}, val, { zoom, skift: (mitt - hojd / 2) / hojd * BILDHOJD / (val.baraMunnen ? 5.5 : 1.22) / zoom });
  }
  const steg = (svarade, antal) => doc.documentElement.style.setProperty('--steg', String((svarade % antal) / antal));

  const api = { NYCKEL, FARGER, pa, valj, PERSON, farg, fyra, scen, steg, plats, radfarg: (i) => FARGER[RAD[i % RAD.length]] };
  root.Design = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
