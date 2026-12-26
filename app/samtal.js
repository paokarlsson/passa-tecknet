/* Samtal (I13): logiken bakom övningsläget app/samtal.html, utan DOM.
 *
 * Två tecknare pratar med varandra. Man tittar på hela samtalet ur data/samtal.json utan text och svarar sedan
 * på frågor om det. Efter varje svar visas repliken som gav svaret, nu med svenska.
 *
 *   Samtalslage.granska(samtal, namn)      -> lista med fel i ett samtal, tom när det är rätt
 *   Samtalslage.mening(replik)            -> repliken som en mening för motorn, utan vem
 *   Samtalslage.nyRunda(samtal, slump)     -> { samtal, fragor: [{ fraga, alternativ, facit, replik, valt, ratt }], aktiv }
 *   Samtalslage.svara(runda, svar)         -> { ratt, fraga, klar } och flyttar aktiv till nästa fråga
 *   Samtalslage.antalRatt(runda)           -> antal rätta svar
 *   Samtalslage.las(lagring)               -> { id: bästa resultatet }, bara i webbläsaren
 *   Samtalslage.spara(lagring, id, antal)  -> de sparade resultaten efter samtalet
 *
 * Tecknen i replikerna prövas med Mening.valideraMening (motor/mening.js), inte här.
 * Filen följer appens mönster: globalThis.Samtalslage i webbläsaren och module.exports i Node.
 */
(function (root) {
  'use strict';

  const NYCKEL = 'passa-tecknet:samtal';
  const MAX_SVAR = 4;
  const text = (x) => typeof x === 'string' && x.trim() !== '';

  function granska(s, namn) {
    const fel = [], ror = (villkor, vad) => { if (!villkor) fel.push(`${(s && s.id) || 'samtal'}: ${vad}`); };
    ror(s && text(s.id) && text(s.titel) && text(s.ingress) && text(s.ikon), 'id, titel, ingress och ikon ska finnas');
    if (!s || !Array.isArray(s.personer) || !Array.isArray(s.repliker) || !Array.isArray(s.fragor)) return fel.concat('personer, repliker och fragor ska vara listor');
    ror(s.personer.length === 2 && s.personer[0] !== s.personer[1] && s.personer.every((p) => namn.includes(p)), 'två olika personer som finns');
    s.repliker.forEach((r, i) => ror((r.vem === 0 || r.vem === 1) && text(r.svenska), `replik ${i} ska ha vem 0 eller 1 och svenska`));
    ror([0, 1].every((v) => s.repliker.some((r) => r.vem === v)), 'båda ska säga något');
    ror(s.fragor.length > 0, 'minst en fråga');
    s.fragor.forEach((f, i) => {
      ror(text(f.fraga) && Array.isArray(f.svar) && f.svar.length >= 2 && f.svar.length <= MAX_SVAR
        && f.svar.every(text) && new Set(f.svar).size === f.svar.length, `fråga ${i} ska ha 2–${MAX_SVAR} olika svar`);
      ror(Boolean(s.repliker[f.replik]), `fråga ${i} pekar på en replik som inte finns`);
    });
    return fel;
  }

  const mening = ({ vem, ...m }) => m;

  function blanda(l, slump) {
    const ut = l.slice();
    for (let i = ut.length - 1; i > 0; i--) {
      const j = Math.min(i, Math.floor(slump() * (i + 1)));
      [ut[i], ut[j]] = [ut[j], ut[i]];
    }
    return ut;
  }

  function nyRunda(samtal, slump = Math.random) {
    return {
      samtal,
      fragor: samtal.fragor.map((f) => ({ fraga: f.fraga, alternativ: blanda(f.svar, slump), facit: f.svar[0], replik: f.replik, valt: null, ratt: null })),
      aktiv: 0,
    };
  }

  function svara(runda, svar) {
    const fraga = runda.fragor[runda.aktiv];
    if (!fraga) return null;
    fraga.valt = svar;
    fraga.ratt = svar === fraga.facit;
    runda.aktiv++;
    return { ratt: fraga.ratt, fraga, klar: runda.aktiv >= runda.fragor.length };
  }

  const antalRatt = (runda) => runda.fragor.filter((f) => f.ratt).length;

  function valjLagring(lagring) {
    if (lagring !== undefined) return lagring;
    try { return root.localStorage || null; } catch (e) { return null; }
  }
  function las(lagring) {
    let d = null;
    try { d = JSON.parse(valjLagring(lagring).getItem(NYCKEL)); } catch (e) { d = null; }
    if (!d || typeof d !== 'object' || Array.isArray(d)) return {};
    return Object.fromEntries(Object.entries(d).filter(([, n]) => Number.isInteger(n) && n >= 0));
  }
  function spara(lagring, id, antal) {
    const ny = las(lagring);
    ny[id] = Math.max(ny[id] || 0, antal);
    try { valjLagring(lagring).setItem(NYCKEL, JSON.stringify(ny)); } catch (e) { /* privat läge: resultatet sparas inte */ }
    return ny;
  }

  const Samtalslage = { NYCKEL, MAX_SVAR, granska, mening, nyRunda, svara, antalRatt, las, spara };
  root.Samtalslage = Samtalslage;
  if (typeof module !== 'undefined' && module.exports) module.exports = Samtalslage;
})(typeof globalThis !== 'undefined' ? globalThis : this);
