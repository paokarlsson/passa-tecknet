// Simulering av Passa tecknet med appens egen spellogik (app/spel.js) och en virtuell klocka.
// Flödet följer app/index.html: fore() -> passa-skärm -> nyRunda/visaFraga (startaBomb) -> svara -> facit -> Nästa.
// Mänskliga tider är ANTAGANDEN (inga provspel finns). Läser bara ur repot, ändrar inget.
'use strict';
const S = require('../../../app/spel.js');
const recept = require('../../../data/tecken.json');
const omfang = require('../../../data/omfang.json');
const kategorier = S.kategoriKarta(omfang);

const U = (r, a, b) => a + r() * (b - a);

/**
 * profil: { h:[min,max] s (överlämning, räknas på mottagaren), a:[min,max] s (från visad fråga till svar),
 *           r:[min,max] s (facit till Nästa), p: andel rätt, seIgen: {extra:[min,max], p} | null,
 *           frikort: 'aldrig' | 'direkt' (använd på första frågan), handoverExtraTillNasta: s }
 */
function spelaMatch({ profiler, grupper, tidsgrans = 'vanlig', fro = 1, rundor = 10 }) {
  const slump = S.skapaSlump(fro);
  const rs = S.skapaSlump(fro * 7919 + 13);
  const n = profiler.length;
  const spel = S.nyttSpel({
    recept, slump, rundor, spelare: profiler.map((_, i) => `S${i + 1}`), kategorier, omfang,
    nivaPerSpelare: grupper || profiler.map(() => 'Medel'), tidsgrans, statistikLagring: null,
  });
  let nu = 0;
  const logg = {
    smallar: [], // {t, spelare, fas, hadeSvarat, hadeSvaratRatt}
    turer: profiler.map(() => 0), fragor: 0, forstUte: null, uteTid: profiler.map(() => null),
    visade: [], // {spelare, tecken, facitVisat}
    hallTid: profiler.map(() => 0), nivaer: {},
  };
  function advance(d, fas, info) {
    const b = spel.bomb;
    if (b && b.startad !== null) {
      const kvar = S.bombKvar(spel, nu);
      if (kvar <= d * 1000) {
        nu += kvar;
        logg.hallTid[spel.haller] += kvar;
        const res = S.tickaBomb(spel, nu);
        if (res) {
          logg.smallar.push(Object.assign({ t: nu, spelare: res.spelare, fas }, info || {}));
          if (res.ute && logg.uteTid[res.spelare] === null) {
            logg.uteTid[res.spelare] = nu;
            if (logg.forstUte === null) logg.forstUte = nu;
          }
          return res;
        }
      }
      logg.hallTid[spel.haller] += d * 1000;
    }
    nu += d * 1000;
    return null;
  }
  let text = '';
  let forraGivare = -1;
  for (let vakt = 0; vakt < 5000; vakt++) {
    // fore(text)
    if (S.arSlut(spel)) { spel.klart = true; break; }
    S.passa(spel);
    const i = spel.haller;
    const pr = profiler[i];
    if (n >= 2 || text) {
      let h = U(rs, pr.h[0], pr.h[1]);
      // En givare som dröjer med att lämna över förlänger mottagarens tid på passa-skärmen.
      if (forraGivare >= 0 && profiler[forraGivare].drojer && !text) h += profiler[forraGivare].drojer;
      if (text === 'small') h += 1.5; // läsa smälltexten (bomben går inte då)
      const res = advance(h, 'passa');
      if (res) { text = 'small'; forraGivare = -1; continue; }
    }
    // nyRunda + visaFraga
    const f = S.nastaFraga(spel);
    if (!f) break;
    logg.fragor += 1;
    logg.turer[f.spelare] += 1;
    const nv = S.nivaForTecken(omfang, f.tecken);
    const nk = nv ? nv.niva : 'x';
    logg.nivaer[nk] = (logg.nivaer[nk] || 0) + 1;
    S.startaBomb(spel, nu);
    const visad = { spelare: f.spelare, tecken: f.tecken, facitVisat: false };
    logg.visade.push(visad);
    forraGivare = f.spelare;
    // Frikort direkt?
    if (pr.frikort === 'direkt' && spel.spelare[f.spelare].frikort > 0) {
      const r0 = advance(0.7, 'fraga');
      if (r0) { text = 'small'; forraGivare = -1; continue; }
      S.anvandFrikort(spel);
      text = 'frikort';
      continue;
    }
    let a = U(rs, pr.a[0], pr.a[1]);
    let p = pr.p;
    if (pr.seIgen && (pr.seIgen.andel === undefined || rs() < pr.seIgen.andel)) {
      S.seIgen(spel);
      a += U(rs, pr.seIgen.extra[0], pr.seIgen.extra[1]);
      p = pr.seIgen.p;
    }
    let res = advance(a, 'fraga', { hadeSvarat: false });
    if (res) { text = 'small'; forraGivare = -1; continue; }
    const ratt = rs() < p;
    S.svara(spel, ratt ? f.tecken : f.alternativ.find((x) => x !== f.tecken));
    visad.facitVisat = true;
    if (spel.klart) break; // sista frågan: bomben kontrolleras inte längre (index.html:1038)
    res = advance(U(rs, pr.r[0], pr.r[1]), 'facit', { hadeSvarat: true, hadeSvaratRatt: ratt });
    if (res) { text = 'small'; forraGivare = -1; continue; }
    text = '';
  }
  const topp = S.topplista(spel);
  const vinnare = topp.filter((s) => s.placering === 1).map((s) => s.namn);
  const maxP = Math.max(...spel.spelare.map((s) => s.poang));
  const poangLedare = spel.spelare.filter((s) => s.poang === maxP).map((s) => s.namn);
  return {
    spel, logg, tid: nu, vinnare, poangLedare,
    slutPaUtslagning: spel.runda < spel.totalt,
  };
}

function medel(a) { return a.length ? a.reduce((s, x) => s + x, 0) / a.length : NaN; }
function pct(x) { return (100 * x).toFixed(1) + ' %'; }
function kvantil(a, q) { const s = a.slice().sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(q * s.length))]; }

module.exports = { spelaMatch, medel, pct, kvantil, S, recept, omfang, kategorier, U };
