/* Laddare för teckenrecepten. Recepten ligger i data/tecken.json, så att samma
 * fil används på sajten och i Node. Ett recept säger det en formbeskrivning
 * säger: handform, riktning, vridning, läge och rörelse.
 *
 * Sätter root.TeckenRecept (när det är laddat) och root.TeckenLaddning, ett
 * löfte som löses med recepten. Sidor gör `await TeckenLaddning` innan de
 * använder TeckenRecept.
 *
 * Om validera.js är laddad före den här filen valideras recepten: trasiga
 * recept tas bort ur TeckenRecept och felen hamnar i root.TeckenFel (en lista
 * med rader av typen «id: sökväg: fel»). I webbläsaren visas felen i en röd
 * felruta (role=alert) överst på sidan. Löftet löses ändå, med de giltiga.
 * B18: varningar (receptet behålls) hamnar i root.TeckenVarningar och loggas med console.warn. */
(function (root) {
  'use strict';

  // Delar upp recepten i giltiga och fel om valideringen finns.
  function sortera(j) {
    const V = root.ReceptValidering;
    if (V && typeof V.delaUpp === 'function') {
      // B18: bara recept med fel tas bort; varningar loggas men receptet behålls.
      const { giltiga, fel, varningar } = V.delaUpp(j);
      root.TeckenFel = fel;
      root.TeckenVarningar = varningar || [];
      root.TeckenRecept = giltiga;
      if (root.TeckenVarningar.length && typeof console !== 'undefined') {
        console.warn(V.varningText ? V.varningText(root.TeckenVarningar) : root.TeckenVarningar.join('\n'));
      }
    } else {
      root.TeckenFel = [];
      root.TeckenVarningar = [];
      root.TeckenRecept = j;
    }
    return root.TeckenRecept;
  }

  if (typeof window === 'undefined') {
    // Node: läs filen direkt. validera.js krävs inte här, men används om den är laddad.
    sortera(require('../data/tecken.json'));
    root.TeckenLaddning = Promise.resolve(root.TeckenRecept);
    return;
  }

  // Lägger en röd felruta först i body med en rad per fel.
  function visaFel(lista) {
    const text = root.ReceptValidering && root.ReceptValidering.felText
      ? root.ReceptValidering.felText(lista)
      : 'Trasiga recept (' + lista.length + ' fel):\n' + lista.join('\n');
    const lagg = () => {
      let ruta = document.getElementById('receptfel');
      if (!ruta) {
        ruta = document.createElement('div');
        ruta.id = 'receptfel';
        ruta.setAttribute('role', 'alert');
        ruta.style.cssText = 'border:3px solid #c0392b;background:#fdecea;color:#7a1c12;padding:10px 14px;margin:10px;border-radius:10px;font:14px/1.4 sans-serif;position:relative;z-index:1000';
        document.body.insertBefore(ruta, document.body.firstChild);
      }
      const pre = document.createElement('pre');
      pre.style.cssText = 'margin:0;white-space:pre-wrap;font:13px/1.4 monospace';
      pre.textContent = text;
      ruta.replaceChildren(pre);
    };
    if (document.body) lagg();
    else if (typeof document.addEventListener === 'function') document.addEventListener('DOMContentLoaded', lagg, { once: true });
  }

  // Webbläsaren: hämta relativt till skriptets egen adress (motor/ och data/ ligger sida vid sida).
  const bas = (document.currentScript && document.currentScript.src) || location.href;
  const url = new URL('../data/tecken.json', bas);
  root.TeckenLaddning = fetch(url)
    .then((r) => {
      if (!r.ok) throw new Error('Kunde inte läsa recepten: ' + r.status);
      return r.json();
    })
    .then((j) => sortera(j))
    .catch((e) => {
      root.TeckenFel = [e.message];
      root.TeckenRecept = {};
      return root.TeckenRecept;
    })
    .then((recept) => {
      if (root.TeckenFel.length) visaFel(root.TeckenFel);
      return recept;
    });
})(typeof window !== 'undefined' ? window : globalThis);
