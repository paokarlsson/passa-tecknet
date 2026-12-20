/* Laddare för teckenrecepten. Recepten ligger i data/tecken.json, så att samma
 * fil används på sajten och i Node. Ett recept säger det en formbeskrivning
 * säger: handform, riktning, vridning, läge och rörelse.
 *
 * Sätter root.TeckenRecept (när det är laddat) och root.TeckenLaddning, ett
 * löfte som löses med recepten. Sidor gör `await TeckenLaddning` innan de
 * använder TeckenRecept. */
(function (root) {
  'use strict';
  if (typeof window === 'undefined') {
    // Node: läs filen direkt.
    root.TeckenRecept = require('../data/tecken.json');
    root.TeckenLaddning = Promise.resolve(root.TeckenRecept);
    return;
  }
  // Webbläsaren: hämta relativt till skriptets egen adress (motor/ och data/ ligger sida vid sida).
  const bas = (document.currentScript && document.currentScript.src) || location.href;
  const url = new URL('../data/tecken.json', bas);
  root.TeckenLaddning = fetch(url)
    .then((r) => {
      if (!r.ok) throw new Error('Kunde inte läsa recepten: ' + r.status);
      return r.json();
    })
    .then((j) => (root.TeckenRecept = j));
})(typeof window !== 'undefined' ? window : globalThis);
