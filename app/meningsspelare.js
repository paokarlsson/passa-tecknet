/* Meningsspelaren: spelar en mening i en duk, hel eller ett tecken i taget. Delas av Meningar
 * (app/meningar.html), Möt tecknarna (app/personer.html) och Bokstäver (app/bokstaver.html).
 *
 *   Meningsspelare.skapa({ duk, scen, rutor, synlig, hela, sakta, bild }) -> { ladda(tl), spela(i), stanna() }
 *     scen    TeckenScen för duken.
 *     rutor   listan (<ol>) med en knapp .ruta per tecken. Ett tryck spelar bara det tecknet, ett till hela
 *             meningen. Tecknet som tecknas just nu får klassen nu.
 *     synlig  () => false när vyn är dold; då vilar ritslingan.
 *     hela, sakta  knapparna Hela meningen och Långsamt.
 *     bild    kamerans läge till TeckenScen.visa, standard { zoom: 0.96 }.
 *   ladda(tl)     tidslinjen från Mening.tidslinje, spelas hel från början. Knapparna i rutor ska finnas.
 *   spela(i)      från början: hela meningen (-1) eller bara tecken i.
 *
 * Meningen går i slinga med en kort vila mellan varven. Med minskad rörelse spelas den en gång, och Hela
 * meningen spelar den igen. Farten och vänsterhänt följer app/installningar.js.
 * Sätter globalThis.Meningsspelare.
 */
(function (root) {
  'use strict';

  const LANGSAMT = 0.5, VILA = 0.9; // fart och sekunder mellan varven

  function skapa({ duk, scen, rutor, synlig, hela, sakta, bild = { zoom: 0.96 } }) {
    const M = root.Meningslage, inst = root.Installningar.las();
    const stilla = () => root.PluggSkarm.minskadRorelse(root);
    const knappar = () => [...rutor.querySelectorAll('.ruta')];
    let tl = null, t = 0, vila = 0, forra = 0, bara = -1, fart = 1, ritar = false, markerad = -1;
    // I den nya designen fyller duken hela scenen och är högre än den är bred (design.js). Närbilden på
    // bokstäverna får mer luft över huvudet, men inte så mycket på låga skärmar att handen hamnar bakom knapparna.
    const D = root.Design;
    const hog = D && D.pa ? (val, b, h) => D.plats(val, b, h, val.sikte ? Math.min(100, h * 0.2) : 48, 34, 14) : null;
    const stor = root.Storskarm.skapa({ duk, rita: () => vack(), igen: () => (stilla() ? () => spela(bara) : null), hog });
    const granser = () => (bara < 0 ? { fran: 0, till: tl.total } : M.klipp(tl, bara));

    function markera(i) {
      if (i === markerad) return;
      markerad = i;
      knappar().forEach((k, j) => k.classList.toggle('nu', j === i));
    }
    function slinga(nu) {
      const dt = forra ? Math.min(0.1, (nu - forra) / 1000) : 0;
      forra = nu;
      if (!tl || !synlig()) { ritar = false; return; }
      const { fran, till } = granser();
      t = Math.min(till, t + dt * inst.fart * fart);
      if (t >= till && !stilla()) { vila += dt; if (vila >= VILA) { t = fran; vila = 0; } }
      const val = { ...bild };
      if (inst.vansterhant) val.spegel = true;
      scen.visa(tl, t, stor.val(val));
      markera(bara >= 0 ? bara : M.delVid(tl.delar, t));
      // I slinga ritas alltid en bild till. Med minskad rörelse slutar det när meningen är klar.
      if (root.Ritpaus.behoverRita({ dold: document.hidden, slut: till, t: stilla() ? t : till - 1 })) requestAnimationFrame(slinga);
      else ritar = false;
    }
    function vack() {
      if (ritar || document.hidden || !tl) return;
      ritar = true; forra = 0;
      requestAnimationFrame(slinga);
    }
    function spela(i) {
      if (!tl) return;
      bara = i; vila = 0; t = granser().fran;
      // Utan rutor (en ensam bokstav) finns inget att välja mellan: då är knappen bara Visa igen.
      if (knappar().length) hela.setAttribute('aria-pressed', String(i < 0)); else hela.removeAttribute('aria-pressed');
      knappar().forEach((k, j) => k.setAttribute('aria-pressed', String(j === i)));
      vack();
    }
    document.addEventListener('visibilitychange', vack);
    new ResizeObserver(([e]) => {
      const w = Math.round(e.contentRect.width), h = stor.hojd(e.contentRect);
      if (w > 0) { scen.storlek(w, h); vack(); }
    }).observe(duk);
    rutor.addEventListener('click', (e) => {
      const knapp = e.target.closest('.ruta');
      if (!knapp) return;
      const i = knappar().indexOf(knapp);
      spela(bara === i ? -1 : i);
    });
    hela.addEventListener('click', () => spela(-1));
    sakta.addEventListener('click', () => {
      fart = fart === 1 ? LANGSAMT : 1;
      sakta.setAttribute('aria-pressed', String(fart !== 1));
      vack();
    });

    return {
      ladda(ny) { tl = ny; markerad = -2; spela(-1); },
      spela,
      stanna() { stor.stang(); tl = null; },
    };
  }

  root.Meningsspelare = { skapa };
})(typeof globalThis !== 'undefined' ? globalThis : this);
