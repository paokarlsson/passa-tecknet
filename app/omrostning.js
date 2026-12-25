/* I6: Hemlig omröstning, spelets lugna läge, som i Passa flaggan (js/vote.js).
 *
 * Mobilen går runt och alla svarar i hemlighet på samma fråga. Sedan visas allas svar samtidigt. Var och en
 * satsar 1–3 poäng på hur säker den är: rätt ger insatsen, fel drar av den. Ingen bomb och ingen tidsgräns.
 *
 * Här finns bara turordning, svar och poäng. Frågorna kommer från spel.js (en gemensam lek för alla).
 *
 * Faser:
 *   lamna  mobilen ska till den som står på tur att svara
 *   svara  den som har mobilen svarar och satsar i hemlighet
 *   klara  alla har svarat, mobilen läggs i mitten
 *   visa   allas svar visas samtidigt
 *   slut   alla frågor är klara
 */
(function (root) {
  'use strict';

  const FASER = Object.freeze(['lamna', 'svara', 'klara', 'visa', 'slut']);
  /** Antal frågor man kan välja i upplägget. */
  const ANTAL = Object.freeze([5, 10, 15]);
  const ANTAL_STANDARD = 10;
  const ANTAL_NYCKEL = 'passa-tecknet-antal-fragor';
  /** Insatserna och vad de betyder. */
  const INSATSER = Object.freeze([
    Object.freeze({ poang: 1, namn: 'Gissar' }),
    Object.freeze({ poang: 2, namn: 'Tror det' }),
    Object.freeze({ poang: 3, namn: 'Säker!' }),
  ]);
  const MIN_INSATS = 1, MAX_INSATS = 3;

  const tolkaAntal = (v) => (ANTAL.includes(Number(v)) ? Number(v) : ANTAL_STANDARD);
  function laddaAntal(lagring) {
    try { return tolkaAntal(lagring.getItem(ANTAL_NYCKEL)); } catch (e) { return ANTAL_STANDARD; }
  }
  function sparaAntal(lagring, v) {
    try { lagring.setItem(ANTAL_NYCKEL, String(tolkaAntal(v))); } catch (e) { /* ingen lagring */ }
  }

  /** Ny match. spelare = [{ namn, grupp }]. Den som svarar först lottas och byts sedan varje fråga. */
  function ny({ spelare, fragor = ANTAL_STANDARD, slump = Math.random }) {
    const o = {
      spelare: spelare.map((s) => ({ namn: s.namn, grupp: s.grupp, poang: 0, ratt: 0 })),
      totalt: Math.max(1, Math.round(fragor) || ANTAL_STANDARD),
      nr: 0, forst: Math.floor(slump() * spelare.length), fas: 'lamna', ordning: [], tur: 0, svar: [], resultat: null,
    };
    nyFraga(o);
    return o;
  }

  function nyFraga(o) {
    const n = o.spelare.length;
    o.nr += 1;
    const start = (o.forst + o.nr - 1) % n;
    o.ordning = o.spelare.map((s, i) => (start + i) % n);
    borjaOm(o);
  }
  /** Samma fråga från början: ingen har svarat. Används när en sparad fråga inte går att visa igen. */
  function borjaOm(o) {
    o.tur = 0;
    o.svar = o.spelare.map(() => null);
    o.resultat = null;
    o.fas = 'lamna';
  }

  /** Den som står på tur att svara. */
  const valjare = (o) => o.spelare[o.ordning[o.tur]];
  const antalSvar = (o) => o.svar.filter(Boolean).length;

  /** Den som har fått mobilen visar frågan. */
  function visaFragan(o) { if (o.fas === 'lamna') o.fas = 'svara'; }

  /** Låser svaret. val är alternativets id. Sant om svaret togs emot. */
  function las(o, val, insats) {
    if (o.fas !== 'svara' || typeof val !== 'string' || !val) return false;
    if (!Number.isInteger(insats) || insats < MIN_INSATS || insats > MAX_INSATS) return false;
    o.svar[o.ordning[o.tur]] = { val, insats };
    o.tur += 1;
    o.fas = o.tur < o.ordning.length ? 'lamna' : 'klara';
    return true;
  }

  /** Allas svar visas: rätt ger insatsen, fel drar av den. Ger resultatet, eller null i fel fas. */
  function avsloja(o, facit) {
    if (o.fas !== 'klara') return null;
    o.resultat = o.spelare.map((s, i) => {
      const { val, insats } = o.svar[i];
      const ratt = val === facit, poang = ratt ? insats : -insats;
      s.poang += poang;
      if (ratt) s.ratt += 1;
      return { spelare: i, val, insats, ratt, poang };
    });
    o.fas = 'visa';
    return o.resultat;
  }

  const sista = (o) => o.nr >= o.totalt;
  function nasta(o) {
    if (o.fas !== 'visa') return;
    if (sista(o)) o.fas = 'slut'; else nyFraga(o);
  }

  /** Flest poäng först. Lika poäng delar placering, och seger. */
  function topplista(o) {
    const l = o.spelare.map((s) => ({ ...s })).sort((a, b) => b.poang - a.poang);
    l.forEach((s, i) => { s.placering = i && l[i - 1].poang === s.poang ? l[i - 1].placering : i + 1; });
    return l;
  }
  function vinstskal(l) {
    if (l.length < 2) return '';
    return l[1].placering === 1 ? `Lika många poäng: ${poangText(l[0].poang)}.` : `Flest poäng: ${poangText(l[0].poang)}.`;
  }

  /** '7' eller '−3', med riktigt minustecken. */
  const poangText = (n) => (n < 0 ? `−${-n}` : String(n));
  /** '+2' eller '−3'. */
  const andringText = (n) => (n > 0 ? `+${n}` : poangText(n));

  /**
   * Gruppen som frågorna dras ur: snittet av spelarnas nivåer, avrundat nedåt. Den som spelar på Lätt gör
   * då frågorna lättare för alla, som Barn gör i Passa flaggan.
   */
  function gemensamGrupp(grupper, ordning) {
    const tal = grupper.map((g) => Math.max(0, ordning.indexOf(g)));
    return ordning[Math.floor(tal.reduce((a, b) => a + b, 0) / Math.max(1, tal.length))];
  }

  /** Bygger upp en sparad match (samma objekt som JSON). Ger null om den är trasig. */
  function ladda(d) {
    try {
      if (!d || !Array.isArray(d.spelare) || d.spelare.length < 2 || d.spelare.length > 8 || !FASER.includes(d.fas)) return null;
      const n = d.spelare.length, tal = Number.isInteger;
      if (!d.spelare.every((s) => s && typeof s.namn === 'string' && s.namn && tal(s.poang) && tal(s.ratt))) return null;
      if (!tal(d.totalt) || d.totalt < 1 || !tal(d.nr) || d.nr < 1 || d.nr > d.totalt || !tal(d.forst) || d.forst < 0) return null;
      if (!Array.isArray(d.ordning) || d.ordning.length !== n || new Set(d.ordning).size !== n || !d.ordning.every((i) => tal(i) && i >= 0 && i < n)) return null;
      if (!tal(d.tur) || d.tur < 0 || d.tur > n || !Array.isArray(d.svar) || d.svar.length !== n) return null;
      const giltigt = (s) => !!s && typeof s.val === 'string' && tal(s.insats) && s.insats >= MIN_INSATS && s.insats <= MAX_INSATS;
      if (!d.ordning.every((i, k) => (k < d.tur ? giltigt(d.svar[i]) : d.svar[i] === null))) return null;
      if ((d.fas === 'lamna' || d.fas === 'svara') !== (d.tur < n)) return null;
      const o = JSON.parse(JSON.stringify({
        spelare: d.spelare.map(({ namn, grupp, poang, ratt }) => ({ namn, grupp, poang, ratt })),
        totalt: d.totalt, nr: d.nr, forst: d.forst, fas: d.fas, ordning: d.ordning, tur: d.tur, svar: d.svar, resultat: null,
      }));
      if (d.fas === 'visa') {
        if (!Array.isArray(d.resultat) || d.resultat.length !== n) return null;
        o.resultat = JSON.parse(JSON.stringify(d.resultat));
      }
      // Ett halvfärdigt svar visas inte för någon annan: mobilen lämnas först till den som stod på tur.
      if (o.fas === 'svara') o.fas = 'lamna';
      return o;
    } catch (e) { return null; }
  }

  const Omrostning = {
    FASER, ANTAL, ANTAL_STANDARD, ANTAL_NYCKEL, INSATSER, tolkaAntal, laddaAntal, sparaAntal,
    ny, borjaOm, valjare, antalSvar, visaFragan, las, avsloja, sista, nasta, topplista, vinstskal,
    poangText, andringText, gemensamGrupp, ladda,
  };
  root.Omrostning = Omrostning;
  if (typeof module !== 'undefined' && module.exports) module.exports = Omrostning;
})(typeof window !== 'undefined' ? window : globalThis);
