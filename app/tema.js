/* Ljust och mörkt läge med en knapp uppe till höger i sidhuvudet.
 *
 * Från början följer appen mobilens inställning. Knappen byter läge, och valet sparas i
 * localStorage under nyckeln 'passa-tecknet:tema' ('ljust' eller 'morkt'). Väljer man samma
 * läge som mobilen har tas valet bort, så att appen följer mobilen igen.
 *
 * De mörka färgerna finns bara i design.css, i blocket @media (prefers-color-scheme: dark).
 * Skriptet ändrar blockets villkor i stället för att upprepa färgerna. Det ska därför ligga i
 * <head> direkt efter design.css: då körs det före första uppritningen och inget blinkar till.
 *
 * globalThis.Tema i webbläsaren och module.exports i Node.
 */
(function (root) {
  'use strict';

  const NYCKEL = 'passa-tecknet:tema';
  const MORK = '(prefers-color-scheme: dark)';

  /** Läget som gäller: valet om det finns, annars mobilens. */
  const gallande = (val, mobilMork) => (val === 'ljust' || val === 'morkt' ? val : mobilMork ? 'morkt' : 'ljust');
  /** Vad som ska sparas när man trycker på knappen (null = följ mobilen). */
  function nastaVal(val, mobilMork) {
    const nytt = gallande(val, mobilMork) === 'morkt' ? 'ljust' : 'morkt';
    return nytt === gallande(null, mobilMork) ? null : nytt;
  }
  /** Villkoret för en regel eller meta-tagg som hör till ljust eller mörkt läge. */
  function villkor(tema, val) {
    if (val !== 'ljust' && val !== 'morkt') return tema === 'morkt' ? MORK : '(prefers-color-scheme: light)';
    return tema === val ? 'all' : 'not all';
  }

  const Tema = { NYCKEL, gallande, nastaVal, villkor };
  root.Tema = Tema;
  if (typeof module !== 'undefined' && module.exports) module.exports = Tema;
  const doc = root.document;
  if (!doc) return;

  let val = null;
  try { val = root.localStorage.getItem(NYCKEL); } catch (e) { /* ingen lagring: följ mobilen */ }
  const mobil = root.matchMedia(MORK);

  const regler = [];
  for (const ark of doc.styleSheets) {
    try {
      for (const r of ark.cssRules) if (r.media && r.media.mediaText === MORK) regler.push(r);
    } catch (e) { /* arket går inte att läsa */ }
  }
  const metor = [...doc.querySelectorAll('meta[name="theme-color"][media]')]
    .map((m) => [m, m.media.includes('dark') ? 'morkt' : 'ljust']);

  const IKON = {
    // Månen visas i ljust läge och solen i mörkt: ikonen är läget man byter till.
    ljust: '<path d="M19.5 14.5A8 8 0 1 1 9.5 4.5a6.5 6.5 0 0 0 10 10z" fill="#c3adff"/>',
    morkt: '<circle cx="12" cy="12" r="4.5" fill="#ffd23f"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M5 5l1.7 1.7M17.3 17.3L19 19M5 19l1.7-1.7M17.3 6.7L19 5" fill="none"/>',
  };
  let knapp = null;
  function tillampa() {
    for (const r of regler) r.media.mediaText = villkor('morkt', val);
    for (const [m, tema] of metor) m.media = villkor(tema, val);
    if (!knapp) return;
    const nu = gallande(val, mobil.matches);
    knapp.setAttribute('aria-pressed', String(nu === 'morkt'));
    knapp.title = nu === 'morkt' ? 'Byt till ljust läge' : 'Byt till mörkt läge';
    knapp.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${IKON[nu]}</svg>`;
  }
  tillampa();
  mobil.addEventListener('change', tillampa);

  doc.addEventListener('DOMContentLoaded', () => {
    const huvud = doc.querySelector('.titelblock');
    if (!huvud) return;
    knapp = doc.createElement('button');
    knapp.type = 'button';
    knapp.id = 'temaknapp';
    knapp.className = 'temaknapp';
    knapp.setAttribute('aria-label', 'Mörkt läge');
    knapp.addEventListener('click', () => {
      val = nastaVal(val, mobil.matches);
      try {
        if (val) root.localStorage.setItem(NYCKEL, val); else root.localStorage.removeItem(NYCKEL);
      } catch (e) { /* ingen lagring: valet gäller bara nu */ }
      tillampa();
    });
    huvud.append(knapp);
    tillampa();
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
