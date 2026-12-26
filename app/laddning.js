/* Väntan medan motorn och tecknen hämtas. Rutan #laddar ligger färdig i sidans HTML, så att den syns
   innan något skript har körts (utseendet står i design.css). Sidan anropar Laddning.klar() när
   innehållet finns och Laddning.fel() när hämtningen misslyckas. Modulskripten har dessutom
   onerror="Laddning.fel()", för går en modul inte att hämta körs ingenting av sidans egen kod.
   En fil som fastnar på vägen ger varken svar eller fel. Därför får väntan efter SEGT ms ett besked och
   knappen Försök igen; hämtningen fortsätter under tiden. Samma besked kommer direkt om ett skript kraschar
   under väntan. Filen ska ligga först av sidans skript, så att beskedet kommer även om ett annat fastnar. */
window.Laddning = (function () {
  'use strict';
  const SEGT = 8000;
  const visa = (id, syns) => { const el = document.getElementById(id); if (el) el.hidden = !syns; };
  let vantar = true;
  function klar() {
    vantar = false;
    clearTimeout(klocka);
    visa('laddar', false);
  }
  function fel() {
    klar();
    visa('laddfel', true);
  }
  function segt(text) {
    const ruta = document.getElementById('laddar');
    if (!vantar || !ruta || ruta.querySelector('.laddsegt')) return;
    vantar = false;
    const besked = document.createElement('div');
    besked.className = 'laddsegt';
    if (!ruta.hasAttribute('role')) besked.setAttribute('role', 'status');
    const p = document.createElement('p');
    const knapp = document.createElement('button');
    knapp.type = 'button';
    knapp.className = 'knapp sekundar';
    knapp.textContent = 'Försök igen';
    knapp.addEventListener('click', () => location.reload());
    besked.append(p, knapp);
    ruta.append(besked);
    p.textContent = text; // sist, så att skärmläsare märker ändringen
    const hint = ruta.querySelector('.laddhint');
    if (hint) hint.hidden = true;
  }
  const klocka = setTimeout(() => segt('Det går långsamt just nu. Vänta lite till eller försök igen.'), SEGT);
  // Webbläsarens anmärkning om ResizeObserver kommer som ett fel men betyder inget.
  const krasch = (e) => { if (!/^ResizeObserver/.test(e.message || '')) segt('Något gick fel när sidan hämtades.'); };
  addEventListener('error', krasch);
  addEventListener('unhandledrejection', krasch);
  const om = document.getElementById('laddaOm');
  if (om) om.addEventListener('click', () => location.reload());
  return { klar, fel };
})();
