/* Logiken för läget Hemligt uppdrag (G10), utan DOM.
 *
 * Spelaren som har turen drar ett hemligt uppdrag och försöker lösa det utan röst, bara med
 * teckenspråk och kroppsspråk. Lyckas uppdraget får agenten ett poäng. Avslöjar en annan
 * spelare uppdraget först får den som avslöjade poänget. Därefter går turen vidare.
 *
 *   Hemligt.skapa(spelare, { fro?, uppdrag?, omstart? }) -> tillstånd (fas 'dra')
 *       fro      heltal som styr dragningsordningen (samma frö ger samma ordning)
 *       uppdrag  egen lista med uppdrag (standard Hemligt.UPPDRAG)
 *       omstart  true (standard): när listan är slut blandas den om och en ny omgång börjar.
 *                false: draUppdrag ger slut = true och inget uppdrag.
 *   Hemligt.draUppdrag(t)              -> nytt tillstånd i fas 'uppdrag' med t.uppdrag satt
 *   Hemligt.lyckat(t)                  -> agenten får ett poäng, turen går vidare, fas 'dra'
 *   Hemligt.avslojat(t, avslojare)     -> avslöjaren får ett poäng, turen går vidare, fas 'dra'
 *   Hemligt.agent(t)                   -> namnet på spelaren som har turen
 *   Hemligt.stallning(t)               -> [{ namn, poang }] sorterad efter poäng, sedan turordning
 *   Hemligt.kvarAttDra(t)              -> antal uppdrag kvar innan listan är slut
 *
 * Tillståndet: { spelare, poang, tur, fas, uppdrag, lista, ordning, dragna, slumpLage, omgang,
 * omstart, slut, historik }. Funktionerna ändrar aldrig tillståndet de får utan returnerar ett nytt.
 * Ett anrop som inte passar fasen kastar ett fel.
 * Filen följer appens mönster: globalThis.Hemligt i webbläsaren och module.exports i Node.
 */
(function (root) {
  'use strict';

  const POANG = 1;

  const UPPDRAG = [
    'Få någon att resa sig',
    'Få någon att peka på fönstret',
    'Få någon att klappa händerna',
    'Få någon att vinka till dig',
    'Få någon att ge dig en penna',
    'Få någon att dricka vatten',
    'Få någon att ta av sig skorna',
    'Få någon att byta plats med dig',
    'Få någon att titta i taket',
    'Få någon att ge dig en high five',
    'Få någon att skratta',
    'Få någon att öppna en dörr',
    'Få någon att sätta sig på golvet',
    'Få någon att tända eller släcka lampan',
    'Få någon att visa sin mobil',
    'Få någon att knyta näven',
    'Få någon att blunda',
    'Få någon att räcka upp handen',
    'Få någon att nicka tre gånger',
    'Få någon att peka på sin näsa',
    'Få någon att gäspa',
    'Få någon att ge dig en kudde',
    'Få någon att snurra ett varv',
    'Få någon att teckna sitt namn'
  ];

  // Liten deterministisk slumpgenerator (mulberry32). Läget sparas i tillståndet som ett tal.
  function steg(lage) {
    const nytt = (lage + 0x6D2B79F5) >>> 0;
    let z = nytt;
    z = Math.imul(z ^ (z >>> 15), z | 1);
    z ^= z + Math.imul(z ^ (z >>> 7), z | 61);
    return { lage: nytt, tal: ((z ^ (z >>> 14)) >>> 0) / 4294967296 };
  }

  // Fisher–Yates över index 0..n-1. Returnerar ordningen och nytt slumpläge.
  function blanda(n, lage) {
    const ordning = [];
    for (let i = 0; i < n; i++) ordning.push(i);
    for (let i = n - 1; i > 0; i--) {
      const s = steg(lage);
      lage = s.lage;
      const j = Math.floor(s.tal * (i + 1));
      const tmp = ordning[i]; ordning[i] = ordning[j]; ordning[j] = tmp;
    }
    return { ordning, lage };
  }

  function kopia(t) {
    return Object.assign({}, t, {
      spelare: t.spelare.slice(),
      poang: Object.assign({}, t.poang),
      ordning: t.ordning.slice(),
      historik: t.historik.slice()
    });
  }

  function skapa(spelare, val) {
    val = val || {};
    if (!Array.isArray(spelare) || spelare.length < 1) throw new Error('Hemligt uppdrag kräver minst en spelare');
    const namn = spelare.map(String);
    if (new Set(namn).size !== namn.length) throw new Error('Spelarnamnen måste vara unika');
    const lista = (val.uppdrag || UPPDRAG).map(String);
    if (lista.length < 1) throw new Error('Listan med uppdrag är tom');
    const fro = val.fro === undefined ? Math.floor(Math.random() * 4294967296) : Number(val.fro);
    if (!Number.isFinite(fro)) throw new Error('Fröet måste vara ett tal');
    const b = blanda(lista.length, fro >>> 0);
    const poang = {};
    for (const n of namn) poang[n] = 0;
    return {
      spelare: namn, poang, tur: 0, fas: 'dra', uppdrag: null,
      lista, ordning: b.ordning, dragna: 0, slumpLage: b.lage, omgang: 1,
      omstart: val.omstart !== false, slut: false, historik: []
    };
  }

  function agent(t) { return t.spelare[t.tur]; }

  function kvarAttDra(t) { return t.ordning.length - t.dragna; }

  function draUppdrag(t) {
    if (t.fas !== 'dra') throw new Error('Ett uppdrag dras bara i fasen dra');
    const u = kopia(t);
    if (kvarAttDra(t) === 0) {
      if (!t.omstart) {
        u.slut = true;
        u.uppdrag = null;
        return u;
      }
      const b = blanda(t.lista.length, t.slumpLage);
      u.ordning = b.ordning;
      u.slumpLage = b.lage;
      u.dragna = 0;
      u.omgang = t.omgang + 1;
    }
    u.uppdrag = u.lista[u.ordning[u.dragna]];
    u.dragna += 1;
    u.fas = 'uppdrag';
    return u;
  }

  function avsluta(t, resultat, vinnare) {
    const u = kopia(t);
    u.poang[vinnare] += POANG;
    u.historik.push({ agent: agent(t), uppdrag: t.uppdrag, resultat, poangTill: vinnare });
    u.tur = (t.tur + 1) % t.spelare.length;
    u.fas = 'dra';
    u.uppdrag = null;
    return u;
  }

  function lyckat(t) {
    if (t.fas !== 'uppdrag') throw new Error('Inget uppdrag pågår');
    return avsluta(t, 'lyckat', agent(t));
  }

  function avslojat(t, avslojare) {
    if (t.fas !== 'uppdrag') throw new Error('Inget uppdrag pågår');
    const namn = String(avslojare);
    if (!Object.prototype.hasOwnProperty.call(t.poang, namn)) throw new Error('Okänd spelare: ' + namn);
    if (namn === agent(t)) throw new Error('Agenten kan inte avslöja sitt eget uppdrag');
    return avsluta(t, 'avslojat', namn);
  }

  function stallning(t) {
    return t.spelare
      .map((namn, i) => ({ namn, poang: t.poang[namn], i }))
      .sort((a, b) => b.poang - a.poang || a.i - b.i)
      .map(({ namn, poang }) => ({ namn, poang }));
  }

  const Hemligt = { POANG, UPPDRAG, skapa, draUppdrag, lyckat, avslojat, agent, stallning, kvarAttDra };
  root.Hemligt = Hemligt;
  if (typeof module !== 'undefined' && module.exports) module.exports = Hemligt;
})(typeof globalThis !== 'undefined' ? globalThis : this);
