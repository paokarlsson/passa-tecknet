/* Helskärm och installation. Laddas av alla sidor.
 *
 * Den installerade appen har ingen adressrad alls: manifestet ber om helskärm, och telefoner som inte kan det
 * visar appen utan webbläsarens fält. I webbläsaren finns knappen för helskärm på startskärmen (scenen.js).
 *
 *   Helskarm.installerad()    appen är öppnad från hemskärmen
 *   Helskarm.kan()            webbläsaren kan visa sidan i helskärm (inte Safari på iPhone)
 *   Helskarm.pa()             sidan visas i helskärm just nu
 *   Helskarm.vaxla()          slår på eller av
 *   Helskarm.installation()   'knapp' (webbläsaren har en egen ruta), 'dela' (iPhone och iPad, via Dela) eller null
 *   Helskarm.installera()     visar webbläsarens egen ruta. Ger true om appen installerades.
 *   Helskarm.vidAndring(fn)   fn körs när något av det ovan ändras
 */
(function (root) {
  'use strict';
  const NYCKEL = 'passa-tecknet:helskarm';
  const doc = root.document;
  const lyssnare = [];
  let fraga = null, lamnar = false;

  const andrat = () => { for (const f of lyssnare) f(); };
  const pa = () => Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);
  // display-mode: fullscreen gäller också när en vanlig flik visas i helskärm.
  const installerad = () => root.navigator.standalone === true || root.matchMedia('(display-mode: standalone)').matches
    || (!pa() && root.matchMedia('(display-mode: fullscreen)').matches);
  const kan = () => Boolean(doc.fullscreenEnabled || doc.webkitFullscreenEnabled) && !installerad();
  const minns = (v) => { try { if (v) sessionStorage.setItem(NYCKEL, '1'); else sessionStorage.removeItem(NYCKEL); } catch (e) { /* privat läge */ } };
  const minnet = () => { try { return sessionStorage.getItem(NYCKEL) === '1'; } catch (e) { return false; } };

  async function sla(till) {
    const e = doc.documentElement;
    try {
      if (till) await (e.requestFullscreen ? e.requestFullscreen({ navigationUI: 'hide' }) : e.webkitRequestFullscreen());
      else await (doc.exitFullscreen ? doc.exitFullscreen() : doc.webkitExitFullscreen());
    } catch (fel) { /* webbläsaren sa nej, och sidan fungerar som förut */ }
  }
  const vaxla = () => sla(!pa());

  function installation() {
    if (installerad()) return null;
    if (fraga) return 'knapp';
    const n = root.navigator;
    // iPad kallar sig Macintosh, men har pekskärm.
    return /iPhone|iPad|iPod/.test(n.userAgent) || (/Macintosh/.test(n.userAgent) && n.maxTouchPoints > 1) ? 'dela' : null;
  }
  async function installera() {
    if (!fraga) return false;
    const f = fraga;
    fraga = null; // rutan går bara att visa en gång
    await f.prompt();
    const { outcome } = await f.userChoice;
    andrat();
    return outcome === 'accepted';
  }

  // Webbläsaren lämnar helskärm vid varje sidbyte. Första trycket på nästa sida slår på den igen,
  // tills man själv har lämnat helskärmen.
  for (const h of ['fullscreenchange', 'webkitfullscreenchange']) doc.addEventListener(h, () => {
    if (!lamnar) minns(pa());
    andrat();
  });
  root.addEventListener('pagehide', () => { lamnar = true; });
  root.addEventListener('pageshow', () => { lamnar = false; andrat(); });
  doc.addEventListener('click', (e) => {
    if (!minnet() || pa() || !kan()) return;
    if (e.target.closest && e.target.closest('a[href], #helskarm')) return; // länken byter sida, och knappen sköter sig själv
    sla(true);
  }, true);

  root.addEventListener('beforeinstallprompt', (e) => {
    if (!doc.getElementById('installera')) return; // bara startskärmen har en egen knapp
    e.preventDefault();
    fraga = e;
    andrat();
  });
  root.addEventListener('appinstalled', () => { fraga = null; andrat(); });

  root.Helskarm = { NYCKEL, installerad, kan, pa, vaxla, installation, installera, vidAndring: (f) => { lyssnare.push(f); } };
})(self);
