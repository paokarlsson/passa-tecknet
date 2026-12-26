/* Meningar (I12): logiken bakom övningsläget app/meningar.html, utan DOM.
 *
 * Tecknaren tecknar en hel mening ur data/meningar.json. Spelaren läser den ett tecken i taget: för varje
 * tecken i meningen väljs ett ord bland fyra. När alla är lästa visas meningen på svenska.
 *
 *   Meningslage.LANGDER                         -> [{ id, namn, min, max }] valen på startsidan
 *   Meningslage.urval(meningar, langd)          -> meningarna som har rätt antal tecken
 *   Meningslage.skapaPass(meningar, { langd, antal, kan, senaste }, slump) -> meningarna i passet
 *        kan: Set med tecken man kan i Pluggkort. senaste: id på meningar man nyss har läst.
 *        Meningar man inte nyss har läst går först, och bland dem de med flest tecken man kan.
 *        Passet börjar med de kortaste.
 *   Meningslage.ruta(element, recept)           -> { id, ord, bokstaverad } för ett element i mening.tecken
 *   Meningslage.alternativ(element, recept, namn, slump) -> [{ id, ord }] fyra ord, det rätta inräknat
 *   Meningslage.nyRunda(mening, recept, namn, slump) -> { mening, rutor: [{ id, ord, alternativ, valt, ratt }], aktiv }
 *   Meningslage.svara(runda, id)                -> { ratt, ruta, klar } och flyttar aktiv till nästa ruta
 *   Meningslage.delVid(delar, t)                -> index för tecknet som tecknas vid tiden t, -1 före och efter
 *   Meningslage.klipp(tl, i)                    -> { fran, till } tiden i meningen för bara ett tecken
 *   Meningslage.resultat(rundor)                -> { meningar, heltRatt, tecken, ratt, missade: [{ id, ord }] }
 *   Meningslage.las(lagring), spara(lagring, andring) -> { langd, senaste }, sparas bara i webbläsaren
 *
 * Ett namn som bokstaveras är en ruta, och felsvaren är andra namn. Namn räknas inte som missade tecken,
 * eftersom de inte finns i Pluggkort.
 * Filen följer appens mönster: globalThis.Meningslage i webbläsaren och module.exports i Node.
 */
(function (root) {
  'use strict';

  const Riktning = root.PluggRiktning || (typeof require === 'function' ? require('./pluggriktning.js') : null);
  const NYCKEL = 'passa-tecknet:meningar';
  const ANTAL = 6; // meningar i ett pass
  const SENASTE_MAX = 40;
  const LANGDER = Object.freeze([
    Object.freeze({ id: 'blandat', namn: 'Blandat', min: 2, max: Infinity }),
    Object.freeze({ id: 'kort', namn: 'Korta', min: 2, max: 2 }),
    Object.freeze({ id: 'mellan', namn: 'Längre', min: 3, max: 3 }),
    Object.freeze({ id: 'lang', namn: 'Långa', min: 4, max: Infinity }),
  ]);

  const lista = (m) => (Array.isArray(m) ? m : m && Array.isArray(m.meningar) ? m.meningar : []);
  const langdMed = (id) => LANGDER.find((l) => l.id === id) || LANGDER[0];

  function blanda(l, slump) {
    const ut = l.slice();
    for (let i = ut.length - 1; i > 0; i--) {
      const j = Math.min(i, Math.floor(slump() * (i + 1)));
      [ut[i], ut[j]] = [ut[j], ut[i]];
    }
    return ut;
  }

  function urval(meningar, langd) {
    const { min, max } = langdMed(langd);
    return lista(meningar).filter((m) => m && Array.isArray(m.tecken) && m.tecken.length >= min && m.tecken.length <= max);
  }

  const arNamn = (t) => !!t && typeof t === 'object' && typeof t.bokstavera === 'string';
  const teckenId = (t) => (typeof t === 'string' ? t : t.id);
  /** ALMA -> Alma */
  const somNamn = (s) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();

  function ruta(t, recept) {
    if (arNamn(t)) return { id: t.bokstavera.toUpperCase(), ord: somNamn(t.bokstavera), bokstaverad: true };
    const id = teckenId(t);
    return { id, ord: (recept[id] && recept[id].ord) || id, bokstaverad: false };
  }

  /** Hur stor del av meningens tecken man kan (0–1). Namn räknas inte. */
  function andelKan(m, kan) {
    const idn = m.tecken.filter((t) => !arNamn(t)).map(teckenId);
    return idn.length ? idn.filter((id) => kan.has(id)).length / idn.length : 0;
  }

  function skapaPass(meningar, { langd = 'blandat', antal = ANTAL, kan = new Set(), senaste = [] } = {}, slump = Math.random) {
    const nyss = new Map(senaste.map((id, i) => [id, i])); // senast läst först
    const plats = (m) => (nyss.has(m.id) ? nyss.get(m.id) : Infinity);
    return blanda(urval(meningar, langd), slump)
      .sort((a, b) => (plats(a) === plats(b) ? andelKan(b, kan) - andelKan(a, kan) : plats(b) > plats(a) ? 1 : -1))
      .slice(0, antal)
      .sort((a, b) => a.tecken.length - b.tecken.length);
  }

  function alternativ(t, recept, namn, slump = Math.random) {
    const r = ruta(t, recept);
    if (r.bokstaverad) {
      const andra = blanda([...new Set(namn.map((n) => n.toUpperCase()))].filter((n) => n !== r.id), slump).slice(0, 3);
      return blanda([r.id, ...andra], slump).map((id) => ({ id, ord: somNamn(id) }));
    }
    return Riktning.fyraAlternativ(r.id, Object.keys(recept), slump, recept).map((id) => ({ id, ord: ruta(id, recept).ord }));
  }

  function nyRunda(mening, recept, namn, slump = Math.random) {
    return {
      mening,
      rutor: mening.tecken.map((t) => ({ ...ruta(t, recept), alternativ: alternativ(t, recept, namn, slump), valt: null, ratt: null })),
      aktiv: 0,
    };
  }

  function svara(runda, id) {
    const r = runda.rutor[runda.aktiv];
    if (!r) return null;
    r.valt = id;
    r.ratt = id === r.id;
    runda.aktiv++;
    return { ratt: r.ratt, ruta: r, klar: runda.aktiv >= runda.rutor.length };
  }

  /** Övergången in till ett tecken hör till det tecknet, så att markeringen flyttas när handen gör det. */
  function delVid(delar, t) {
    if (!Array.isArray(delar) || !delar.length || t < delar[0].start || t > delar[delar.length - 1].slagSlut + 0.3) return -1;
    let i = 0;
    while (i + 1 < delar.length && t >= delar[i + 1].start) i++;
    return i;
  }

  function klipp(tl, i) {
    const d = tl.delar[i], nasta = tl.delar[i + 1];
    // Första tecknet börjar ur vila och sista slutar i vila. Däremellan står handen still en stund efter slaget.
    return { fran: i === 0 ? 0 : d.start, till: nasta ? Math.max(d.slagSlut, nasta.start - (tl.overgang || 0)) : tl.total };
  }

  function resultat(rundor) {
    const rutor = rundor.flatMap((r) => r.rutor);
    const missade = new Map();
    for (const r of rutor) if (r.ratt === false && !r.bokstaverad) missade.set(r.id, { id: r.id, ord: r.ord });
    return {
      meningar: rundor.length,
      heltRatt: rundor.filter((r) => r.rutor.every((x) => x.ratt)).length,
      tecken: rutor.length,
      ratt: rutor.filter((r) => r.ratt).length,
      missade: [...missade.values()],
    };
  }

  function valjLagring(lagring) {
    if (lagring !== undefined) return lagring;
    try { return root.localStorage || null; } catch (e) { return null; }
  }
  function las(lagring) {
    let d = null;
    try { d = JSON.parse(valjLagring(lagring).getItem(NYCKEL)); } catch (e) { d = null; }
    return {
      langd: langdMed(d && d.langd).id,
      senaste: d && Array.isArray(d.senaste) ? d.senaste.filter((x) => typeof x === 'string').slice(0, SENASTE_MAX) : [],
    };
  }
  /** andring: { langd } och/eller { last: id } för en mening som just har lästs. */
  function spara(lagring, { langd, last } = {}) {
    const ny = las(lagring);
    if (langd !== undefined) ny.langd = langdMed(langd).id;
    if (last) ny.senaste = [last, ...ny.senaste.filter((x) => x !== last)].slice(0, SENASTE_MAX);
    try { valjLagring(lagring).setItem(NYCKEL, JSON.stringify(ny)); } catch (e) { /* privat läge: valet sparas inte */ }
    return ny;
  }

  const Meningslage = { NYCKEL, ANTAL, LANGDER, urval, skapaPass, ruta, alternativ, nyRunda, svara, delVid, klipp, resultat, las, spara };
  root.Meningslage = Meningslage;
  if (typeof module !== 'undefined' && module.exports) module.exports = Meningslage;
})(typeof globalThis !== 'undefined' ? globalThis : this);
