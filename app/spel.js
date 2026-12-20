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
    if ((a.rikt !== undefined || b.rikt !== undefined) && JSON.stringify(a.rikt) === JSON.stringify(b.rikt)) p += 1;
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

  /** Namnlista till spelare: trimmar, tar bort tomma, högst 8, dubletter får suffix. */
  function skapaSpelare(namn) {
    const rena = (Array.isArray(namn) ? namn : []).map((n) => String(n == null ? '' : n).trim()).filter((n) => n).slice(0, 8);
    if (!rena.length) rena.push('Spelare 1');
    const anvanda = new Set();
    return rena.map((n) => {
      let namnet = n, k = 2;
      while (anvanda.has(namnet)) namnet = `${n} ${k++}`;
      anvanda.add(namnet);
      return { namn: namnet, poang: 0, svit: 0, ratt: 0 };
    });
  }

  /** Nytt spel. `rundor` är antal frågor per spelare. */
  function nyttSpel({ recept, slump = Math.random, rundor = 10, spelare }) {
    const lista = skapaSpelare(spelare);
    return {
      recept, slump, runda: 0, poang: 0, svit: 0, rundor, fraga: null, klart: false, forra: null,
      spelare: lista, tur: 0, totalt: rundor * lista.length,
    };
  }

  /** Ny fråga: ett tecken som inte är samma som förra frågans. */
  function nastaFraga(spel) {
    if (spel.klart || spel.runda >= spel.totalt) return null;
    spel.tur = spel.runda % spel.spelare.length;
    const forra = spel.fraga ? spel.fraga.tecken : null;
    const ids = Object.keys(spel.recept);
    const kandidater = ids.length > 1 ? ids.filter((id) => id !== forra) : ids;
    const tecken = kandidater[Math.floor(spel.slump() * kandidater.length)];
    spel.fraga = { tecken, alternativ: valjAlternativ(spel.recept, tecken, spel.slump), svarat: null, spelare: spel.tur, seIgen: false };
    spel.svit = spel.spelare[spel.tur].svit;
    spel.runda += 1;
    return spel.fraga;
  }

  /** "Se igen i halv fart": en gång per obesvarad fråga. Returnerar {fart:0.5} eller null. */
  function seIgen(spel) {
    const f = spel.fraga;
    if (!f || f.svarat !== null || f.seIgen) return null;
    f.seIgen = true;
    return { fart: 0.5 };
  }

  /** Svara på aktuell fråga. Ett andra svar på samma fråga ignoreras (returnerar null). */
  function svara(spel, id) {
    const f = spel.fraga;
    if (!f || f.svarat !== null) return null;
    f.svarat = id;
    const ratt = id === f.tecken;
    const sp = spel.spelare[f.spelare];
    const poang = ratt ? (f.seIgen ? 1 : 2) : 0;
    if (ratt) { sp.poang += poang; sp.svit += 1; sp.ratt += 1; } else sp.svit = 0;
    spel.poang = spel.spelare.reduce((s, x) => s + x.poang, 0);
    spel.svit = sp.svit;
    if (spel.runda >= spel.totalt) spel.klart = true;
    return { ratt, facit: f.tecken, poang };
  }

  function aktuellSpelare(spel) { return spel.spelare[spel.tur]; }

  /** Namnet på den som står på tur för nästa fråga, eller null om spelet är klart. */
  function nastaSpelare(spel) {
    if (spel.klart || spel.runda >= spel.totalt) return null;
    return spel.spelare[spel.runda % spel.spelare.length].namn;
  }

  /** Topplista: kopia sorterad på poäng och sedan antal rätt. Lika resultat delar placering. */
  function topplista(spel) {
    const l = spel.spelare.map((s) => ({ ...s })).sort((a, b) => b.poang - a.poang || b.ratt - a.ratt);
    l.forEach((s, i) => {
      const f = l[i - 1];
      s.placering = f && f.poang === s.poang && f.ratt === s.ratt ? f.placering : i + 1;
    });
    return l;
  }

  const PassaSpel = {
    skapaSlump, likhet, blanda, valjAlternativ, skapaSpelare, nyttSpel, nastaFraga, seIgen, svara,
    aktuellSpelare, nastaSpelare, topplista,
  };
  root.PassaSpel = PassaSpel;
  if (typeof module !== 'undefined' && module.exports) module.exports = PassaSpel;
})(typeof window !== 'undefined' ? window : globalThis);
