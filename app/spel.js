/**
 * Spellogik för "Vad betyder tecknet?" (H1, läget Förstå).
 * Ren logik utan DOM, så att den går att testa i Node.
 * Sätter root.PassaSpel i webbläsaren och module.exports i Node.
 */
(function (root) {
  'use strict';

  /** Seedbar slumpgenerator (mulberry32). Returnerar en funktion med värden i [0,1). */
  function skapaSlump(fro) {
    let s = (fro >>> 0) || 0;
    return function () {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /** Hur lika två recept är: handform (+2), kontakt/läge (+1), riktning (+1). Symmetrisk. */
  function likhet(a, b) {
    let p = 0;
    if (a.form === b.form) p += 2;
    const sa = a.start || {}, sb = b.start || {};
    if (sa.kontakt || sb.kontakt) {
      if (sa.kontakt === sb.kontakt) p += 1;
    } else if (sa.lage !== undefined && sa.lage === sb.lage) {
      p += 1;
    }
    if (JSON.stringify(a.rikt) === JSON.stringify(b.rikt)) p += 1;
    return p;
  }

  /** Fisher–Yates med given slump. Ändrar listan och returnerar den. */
  function blanda(lista, slump) {
    for (let i = lista.length - 1; i > 0; i--) {
      const j = Math.floor(slump() * (i + 1));
      [lista[i], lista[j]] = [lista[j], lista[i]];
    }
    return lista;
  }

  /** Väljer antal alternativ: rätt svar plus de mest lika felsvaren, i blandad ordning. */
  function valjAlternativ(recept, ratt, slump, antal = 4) {
    const ovriga = Object.keys(recept).filter((id) => id !== ratt)
      .map((id) => ({ id, l: likhet(recept[ratt], recept[id]), r: slump() }))
      .sort((x, y) => y.l - x.l || x.r - y.r)
      .slice(0, Math.max(0, antal - 1))
      .map((x) => x.id);
    return blanda(ovriga.concat([ratt]), slump);
  }

  function nyttSpel({ recept, slump = Math.random, rundor = 10 }) {
    return { recept, slump, runda: 0, poang: 0, svit: 0, rundor, fraga: null, klart: false, forra: null };
  }

  /** Ny fråga: ett tecken som inte är samma som förra frågans. */
  function nastaFraga(spel) {
    if (spel.klart || spel.runda >= spel.rundor) return null;
    const forra = spel.fraga ? spel.fraga.tecken : null;
    const ids = Object.keys(spel.recept);
    const kandidater = ids.length > 1 ? ids.filter((id) => id !== forra) : ids;
    const tecken = kandidater[Math.floor(spel.slump() * kandidater.length)];
    spel.fraga = { tecken, alternativ: valjAlternativ(spel.recept, tecken, spel.slump), svarat: null };
    spel.runda += 1;
    return spel.fraga;
  }

  /** Svara på aktuell fråga. Ett andra svar på samma fråga ignoreras (returnerar null). */
  function svara(spel, id) {
    const f = spel.fraga;
    if (!f || f.svarat !== null) return null;
    f.svarat = id;
    const ratt = id === f.tecken;
    if (ratt) { spel.poang += 1; spel.svit += 1; } else spel.svit = 0;
    if (spel.runda >= spel.rundor) spel.klart = true;
    return { ratt, facit: f.tecken };
  }

  const PassaSpel = { skapaSlump, likhet, blanda, valjAlternativ, nyttSpel, nastaFraga, svara };
  root.PassaSpel = PassaSpel;
  if (typeof module !== 'undefined' && module.exports) module.exports = PassaSpel;
})(typeof window !== 'undefined' ? window : globalThis);
