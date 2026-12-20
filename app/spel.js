/**
 * Spellogik för "Vad betyder tecknet?" (H1, läget Förstå).
 * Läget Förstå är klart för de tecken som finns: tecknen dras ur en blandad kortlek (G3),
 * och felsvaren väljs efter likhet i handform, läge, riktning och kategori (G5).
 * J1: varje tecken får en nivå ur data/omfang.json (nivaer + kategorier), och kortleken i Förstå
 * börjar med de lägsta nivåerna. Kända begränsningar: bara 6 recept finns. Trappan i backloggen
 * (räddning, pekningar, ja/nej, munnen …) följer inte exakt nivaer i omfang.json; nivåerna är ett
 * utkast som produktägaren och döva granskare ska bekräfta.
 * J2: spelaren väljer nivå. Nivån styr fart, vinkel, tecknare och hur lika felsvaren är (SVARIGHET,
 * svarighetForNiva), och leken innehåller bara tecken upp till nivån (alla om färre än 4 matchar).
 * Svårighetsvärdena är utkast som ska justeras efter provspel (J5).
 * Kvar: bomben (G1). Felsvaren är bara spellogik; teckenrecepten är fortfarande ogranskade utkast.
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

  /**
   * Hur lika två recept är: handform (+2), kontakt/läge (+1), riktning (+1),
   * och samma kategori (+1) om båda kategorierna är kända. Symmetrisk.
   */
  function likhet(a, b, ka, kb) {
    let p = 0;
    if (a.form === b.form) p += 2;
    const sa = a.start || {}, sb = b.start || {};
    if (sa.kontakt || sb.kontakt) {
      if (sa.kontakt === sb.kontakt) p += 1;
    } else if (sa.lage !== undefined && sa.lage === sb.lage) {
      p += 1;
    }
    if ((a.rikt !== undefined || b.rikt !== undefined) && JSON.stringify(a.rikt) === JSON.stringify(b.rikt)) p += 1;
    if (ka != null && kb != null && ka === kb) p += 1;
    return p;
  }

  /** Gör om data/omfang.json till {teckenId: kategoriId}. Kartan saknar prototyp. */
  function kategoriKarta(omfang) {
    const karta = Object.create(null);
    const kat = omfang && Array.isArray(omfang.kategorier) ? omfang.kategorier : [];
    for (const k of kat) {
      if (!k || typeof k.id !== 'string' || !Array.isArray(k.tecken)) continue;
      for (const t of k.tecken) {
        if (typeof t === 'string' && !Object.prototype.hasOwnProperty.call(karta, t)) karta[t] = k.id;
      }
    }
    return karta;
  }

  /** Kategorin för ett tecken, eller null. Läser bara egna nycklar (så att t.ex. 'toString' inte slår igenom). */
  function kategoriFor(kategorier, id) {
    return kategorier && Object.prototype.hasOwnProperty.call(kategorier, id) ? kategorier[id] : null;
  }

  /** Nivåerna ur omfang.json i stigande ordning. Ogiltiga poster hoppas över. */
  function sorteradeNivaer(omfang) {
    const n = omfang && Array.isArray(omfang.nivaer) ? omfang.nivaer : [];
    return n.filter((x) => x && Number.isFinite(x.niva) && Array.isArray(x.kategorier))
      .slice().sort((a, b) => a.niva - b.niva);
  }

  /**
   * J1: lägsta nivå vars kategorier innehåller tecknet, som {niva, kategori, kategoriId}, annars null.
   * Kategoriordningen inom nivån följer omfang.json. Inget hårdkodas.
   */
  function nivaForTecken(omfang, id) {
    const kat = omfang && Array.isArray(omfang.kategorier) ? omfang.kategorier : [];
    const perId = Object.create(null);
    for (const k of kat) if (k && typeof k.id === 'string') perId[k.id] = k;
    for (const n of sorteradeNivaer(omfang)) {
      for (const kid of n.kategorier) {
        const k = Object.prototype.hasOwnProperty.call(perId, kid) ? perId[kid] : null;
        if (k && Array.isArray(k.tecken) && k.tecken.includes(id)) {
          return { niva: n.niva, kategori: typeof k.namn === 'string' ? k.namn : k.id, kategoriId: k.id };
        }
      }
    }
    return null;
  }

  /** J1: de id:n (i given ordning) som har en nivå <= maxNiva. Tecken utan nivå tas inte med. */
  function teckenTillNiva(omfang, idn, maxNiva) {
    return (Array.isArray(idn) ? idn : []).filter((id) => {
      const n = nivaForTecken(omfang, id);
      return n !== null && n.niva <= maxNiva;
    });
  }

  /** Text för facit/svarsvyn: 'Nivå N · Kategori' eller 'Nivå saknas'. */
  function nivaText(omfang, id) {
    const n = nivaForTecken(omfang, id);
    return n ? `Nivå ${n.niva} · ${n.kategori}` : 'Nivå saknas';
  }

  /** Stabil sortering på nivå (lägst först, tecken utan nivå sist). Returnerar en ny lista. */
  function sorteraPaNiva(omfang, idn) {
    return idn.map((id, i) => {
      const n = nivaForTecken(omfang, id);
      return { id, i, n: n ? n.niva : Infinity };
    }).sort((a, b) => a.n - b.n || a.i - b.i).map((x) => x.id);
  }

  /** Fisher–Yates med given slump. Ändrar listan och returnerar den. */
  function blanda(lista, slump) {
    for (let i = lista.length - 1; i > 0; i--) {
      const j = Math.floor(slump() * (i + 1));
      [lista[i], lista[j]] = [lista[j], lista[i]];
    }
    return lista;
  }

  /** Alla felsvar sorterade efter likhet med rätt svar (sjunkande), lika likhet i slumpordning. */
  function rangordnaFelsvar(recept, ratt, slump, kategorier) {
    const kr = kategoriFor(kategorier, ratt);
    return Object.keys(recept).filter((id) => id !== ratt)
      .map((id) => ({ id, l: likhet(recept[ratt], recept[id], kr, kategoriFor(kategorier, id)), r: slump() }))
      .sort((x, y) => y.l - x.l || x.r - y.r);
  }

  /**
   * Väljer antal alternativ: rätt svar plus antal-1 felsvar, i blandad ordning.
   * J2: likhet (0–1) väljer ett fönster i listan med felsvar (mest lika först). likhet=1 ger de
   * mest lika, likhet=0 de minst lika.
   */
  function valjAlternativ(recept, ratt, slump, antal = 4, kategorier = null, likhetsGrad = 1) {
    const rang = rangordnaFelsvar(recept, ratt, slump, kategorier);
    const k = Math.max(0, antal - 1);
    const l = Number.isFinite(likhetsGrad) ? Math.min(1, Math.max(0, likhetsGrad)) : 1;
    const start = Math.round((1 - l) * Math.max(0, rang.length - k));
    const ovriga = rang.slice(start, start + k).map((x) => x.id);
    return blanda(ovriga.concat([ratt]), slump);
  }

  /**
   * J2: svårighet vid lägsta och högsta nivån. Mellan dem interpoleras över nivåns plats i
   * omfang.json, så att tabellen följer nivåerna utan att hårdkoda antalet. Utkast (J5).
   * tecknare: 'fast' = samma tecknare hela tiden, 'blandad' = slumpas per fråga.
   */
  const SVARIGHET_LAG = Object.freeze({ fart: 0.75, vinkel: 0, likhet: 0 });
  const SVARIGHET_HOG = Object.freeze({ fart: 1.25, vinkel: 35, likhet: 1 });
  const RESERV_NIVAER = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  const avrunda = (x, d) => Math.round(x * 10 ** d) / 10 ** d;

  /** Tabell [{niva, fart, vinkel, tecknare, likhet}] sorterad på nivå, för nivåerna i omfang. */
  function svarighetTabell(omfang) {
    const sorterade = sorteradeNivaer(omfang).map((n) => n.niva);
    const nivaer = sorterade.length ? sorterade : RESERV_NIVAER;
    const n = nivaer.length;
    return Object.freeze(nivaer.map((niva, i) => {
      const a = n > 1 ? i / (n - 1) : 0;
      return Object.freeze({
        niva,
        fart: avrunda(SVARIGHET_LAG.fart + a * (SVARIGHET_HOG.fart - SVARIGHET_LAG.fart), 3),
        vinkel: Math.round(SVARIGHET_LAG.vinkel + a * (SVARIGHET_HOG.vinkel - SVARIGHET_LAG.vinkel)),
        tecknare: a >= 0.5 ? 'blandad' : 'fast',
        likhet: avrunda(SVARIGHET_LAG.likhet + a * (SVARIGHET_HOG.likhet - SVARIGHET_LAG.likhet), 3),
      });
    }));
  }

  /** Standardtabellen, byggd ur data/omfang.json i Node (i webbläsaren reservnivåerna 1–10). */
  let SVARIGHET = svarighetTabell(null);
  try {
    if (typeof require === 'function' && typeof module !== 'undefined') {
      SVARIGHET = svarighetTabell(require('../data/omfang.json'));
    }
  } catch (e) { /* behåll reserven */ }

  /**
   * Svårigheten {fart, vinkel, tecknare, likhet} för en nivå. Saknas nivån i omfang används
   * närmaste nivå (lägre vid lika avstånd). Ogiltig nivå ger lägsta nivån. Fryst objekt.
   */
  function svarighetForNiva(niva, omfang) {
    const tabell = omfang ? svarighetTabell(omfang) : SVARIGHET;
    const n = Number(niva);
    let rad = tabell[0];
    if (niva !== null && niva !== '' && Number.isFinite(n)) {
      for (const r of tabell) if (Math.abs(r.niva - n) < Math.abs(rad.niva - n)) rad = r;
    }
    return Object.freeze({ niva: rad.niva, fart: rad.fart, vinkel: rad.vinkel, tecknare: rad.tecknare, likhet: rad.likhet });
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
  function nyttSpel({ recept, slump = Math.random, rundor = 10, spelare, kategorier = null, omfang = null, niva = null }) {
    const lista = skapaSpelare(spelare);
    const harNiva = niva !== null && niva !== undefined && niva !== '' && Number.isFinite(Number(niva));
    return {
      niva: harNiva ? Number(niva) : null,
      svarighet: harNiva ? svarighetForNiva(Number(niva), omfang) : null,
      recept, slump, kategorier: kategorier || null, omfang: omfang || null, lek: [], runda: 0, poang: 0, svit: 0, rundor, fraga: null, klart: false, forra: null,
      spelare: lista, tur: 0, totalt: rundor * lista.length,
    };
  }

  /**
   * Ny fråga: nästa tecken ur en blandad kortlek. Alla tecken visas en gång innan något upprepas.
   * När en ny lek blandas och förra tecknet hamnar först flyttas det sist, så att samma tecken
   * aldrig kommer två gånger i rad (om det finns fler än ett tecken).
   * J1: med omfang sorteras den blandade leken stabilt på nivå (blandat inom samma nivå, utan nivå sist).
   * J2: med niva innehåller leken bara tecken med nivå <= niva (alla om färre än 4 matchar).
   * Felsvaren tas fortfarande ur alla recept.
   */
  function nastaFraga(spel) {
    if (spel.klart || spel.runda >= spel.totalt) return null;
    spel.tur = spel.runda % spel.spelare.length;
    const forra = spel.fraga ? spel.fraga.tecken : null;
    if (!Array.isArray(spel.lek)) spel.lek = [];
    if (!spel.lek.length) {
      let lek = lekForNiva(spel);
      blanda(lek, spel.slump);
      if (spel.omfang) {
        lek = sorteraPaNiva(spel.omfang, lek);
        // Byt plats med nästa tecken så att nivåordningen störs så lite som möjligt.
        if (lek.length > 1 && lek[0] === forra) [lek[0], lek[1]] = [lek[1], lek[0]];
      } else if (lek.length > 1 && lek[0] === forra) lek.push(lek.shift());
      spel.lek = lek;
    }
    const tecken = spel.lek.shift();
    const svarighet = spel.svarighet || null;
    spel.fraga = {
      tecken, alternativ: valjAlternativ(spel.recept, tecken, spel.slump, 4, spel.kategorier, svarighet ? svarighet.likhet : 1),
      svarat: null, spelare: spel.tur, seIgen: false, svarighet,
    };
    spel.svit = spel.spelare[spel.tur].svit;
    spel.runda += 1;
    return spel.fraga;
  }

  /** J2: tecknen som får vara med i leken för spelets nivå. */
  function lekForNiva(spel) {
    const alla = Object.keys(spel.recept);
    if (spel.niva === null || spel.niva === undefined || !spel.omfang) return alla;
    const valda = teckenTillNiva(spel.omfang, alla, spel.niva);
    return valda.length >= 4 ? valda : alla;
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

  /**
   * R3: rader för slutskärmens topplista. Plats 1 (även delad) får forst=true och en
   * textmarkering, så vinnaren syns utan färg. Delad placering får texten "delad".
   */
  function topplisteRader(lista) {
    const antal = {};
    for (const s of lista) antal[s.placering] = (antal[s.placering] || 0) + 1;
    return lista.map((s) => {
      const delad = antal[s.placering] > 1;
      const forst = s.placering === 1 && lista.length > 1;
      return {
        placering: s.placering, namn: s.namn, poang: s.poang, ratt: s.ratt, forst, delad,
        markering: forst ? (delad ? '★ Vinnare (delad)' : '★ Vinnare') : (delad ? 'Delad placering' : ''),
        platsText: `Plats ${s.placering}${delad ? ' (delad)' : ''}`,
      };
    });
  }

  /**
   * R2: kort förklaring av en nivå för startskärmen, byggd av svårigheten och omfang.
   * Ger alltid en sträng (reservtext om nivån saknas).
   */
  function nivaHint(niva, omfang) {
    const s = svarighetForNiva(niva, omfang || null);
    if (!s) return 'Lägre nivåer har vanligare tecken i lugnare fart.';
    const rad = omfang && Array.isArray(omfang.nivaer) ? omfang.nivaer.find((n) => n.niva === s.niva) : null;
    const delar = [];
    if (rad && Number.isFinite(rad.tecken)) delar.push(`${rad.tecken} tecken`);
    delar.push(s.fart >= 1 ? 'full fart' : `${Math.round(s.fart * 100)} % fart`);
    delar.push(s.vinkel ? 'tecknaren lite från sidan' : 'tecknaren rakt framifrån');
    delar.push(s.tecknare === 'blandad' ? 'olika tecknare' : 'samma tecknare');
    return `Nivå ${s.niva}: ${delar.join(', ')}.`;
  }

  const PassaSpel = {
    SVARIGHET, svarighetTabell, svarighetForNiva, lekForNiva, nivaHint,
    skapaSlump, likhet, kategoriKarta, nivaForTecken, teckenTillNiva, nivaText, sorteraPaNiva, rangordnaFelsvar, blanda, valjAlternativ, skapaSpelare, nyttSpel, nastaFraga, seIgen, svara,
    aktuellSpelare, nastaSpelare, topplista, topplisteRader,
  };
  root.PassaSpel = PassaSpel;
  if (typeof module !== 'undefined' && module.exports) module.exports = PassaSpel;
})(typeof window !== 'undefined' ? window : globalThis);
