/**
 * Ritpaus (L5, spara batteri).
 * Avgör om ritslingan i app/index.html och app/plugg.html ska begära en ny bildruta.
 * behoverRita({dold, slut, t}):
 *   dold – document.hidden (sidan ligger i bakgrunden),
 *   slut – sekunden då tecknet har spelats klart och figuren står still
 *          (null eller saknas när inget tecken visas),
 *   t    – tecknets tid just nu i sekunder.
 * Returnerar true bara när sidan syns och ett tecken fortfarande rör sig.
 * Slingan startar igen (via sidans vack-funktion) när sidan syns igen eller när något nytt ska visas.
 * Ren logik utan DOM, så att den går att testa i Node.
 * Sätter root.Ritpaus i webbläsaren och module.exports i Node.
 */
(function (root) {
  'use strict';

  function behoverRita(lage) {
    const { dold, slut, t } = lage || {};
    if (dold) return false;
    if (typeof slut !== 'number' || !Number.isFinite(slut)) return false;
    if (typeof t !== 'number' || Number.isNaN(t)) return false;
    return t < slut;
  }

  const api = { behoverRita };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Ritpaus = api;
})(typeof self !== 'undefined' ? self : this);
