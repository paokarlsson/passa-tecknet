/* Väntan medan motorn och tecknen hämtas. Rutan #laddar ligger färdig i sidans HTML, så att den syns
   innan något skript har körts (utseendet står i design.css). Sidan anropar Laddning.klar() när
   innehållet finns och Laddning.fel() när hämtningen misslyckas. Modulskripten har dessutom
   onerror="Laddning.fel()", för går en modul inte att hämta körs ingenting av sidans egen kod. */
window.Laddning = (function () {
  'use strict';
  const visa = (id, syns) => { const el = document.getElementById(id); if (el) el.hidden = !syns; };
  function klar() { visa('laddar', false); }
  function fel() {
    klar();
    visa('laddfel', true);
  }
  const om = document.getElementById('laddaOm');
  if (om) om.addEventListener('click', () => location.reload());
  return { klar, fel };
})();
