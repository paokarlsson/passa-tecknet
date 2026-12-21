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

  // B16: arv mellan recept. Ett recept med arver: 'id' tar receptet 'id' som grund och lägger
  // sina egna fält ovanpå. Objekt (start, V, mun ...) slås ihop fält för fält, listor och
  // andra värden ersätts helt och null tar bort fältet. Arv i flera led går bra.
  // losUppArv(recept) ger { recept, fel }: färdiga recept utan arver, och fel av typen
  // «id: arver: okänt grundrecept 'x'» eller «id: arver: cirkulärt arv a -> b -> a».
  // Recept med fel i arvet tas inte med. Övriga recept lämnas orörda (samma objekt).
  const vanligtObjekt = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
  function slaIhop(grund, andring) {
    const ut = {};
    for (const k of Object.keys(grund)) ut[k] = grund[k];
    for (const k of Object.keys(andring)) {
      const v = andring[k];
      if (v === null) delete ut[k];
      else if (vanligtObjekt(v) && vanligtObjekt(ut[k])) ut[k] = slaIhop(ut[k], v);
      else ut[k] = v;
    }
    return ut;
  }
  function losUppArv(recept) {
    const ut = {}, fel = [], trasiga = new Set();
    if (!vanligtObjekt(recept)) return { recept: {}, fel: ['(recept): måste vara ett objekt med recept'] };
    const egen = (id) => Object.prototype.hasOwnProperty.call(recept, id);
    const los = (id, kedja) => {
      if (Object.prototype.hasOwnProperty.call(ut, id)) return ut[id];
      if (trasiga.has(id)) return null;
      const r = recept[id];
      if (!vanligtObjekt(r) || r.arver === undefined) { ut[id] = r; return r; }
      const g = r.arver;
      const bryt = (text) => { fel.push(id + ': arver: ' + text); trasiga.add(id); return null; };
      if (typeof g !== 'string' || !g.trim()) return bryt('måste vara id för ett annat recept, fick ' + JSON.stringify(g));
      if (!egen(g)) return bryt("okänt grundrecept '" + g + "'");
      if (kedja.indexOf(g) >= 0) return bryt('cirkulärt arv ' + kedja.slice(kedja.indexOf(g)).concat(g).join(' -> '));
      const grund = los(g, kedja.concat(g));
      if (grund === null) return trasiga.has(id) ? null : bryt("grundrecept '" + g + "' är trasigt");
      const andring = {};
      for (const k of Object.keys(r)) if (k !== 'arver') andring[k] = r[k];
      ut[id] = slaIhop(grund, andring);
      return ut[id];
    };
    for (const id of Object.keys(recept)) los(id, [id]);
    const giltiga = {};
    for (const id of Object.keys(recept)) if (!trasiga.has(id)) giltiga[id] = ut[id];
    return { recept: giltiga, fel };
  }
  root.TeckenArv = { losUppArv, slaIhop };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.TeckenArv;

  // Delar upp recepten i giltiga och fel om valideringen finns.
  // B16: valideringen löser upp arvet själv (med losUppArv ovan); utan den löses arvet upp här.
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
      const { recept, fel } = losUppArv(j);
      root.TeckenFel = fel;
      root.TeckenVarningar = [];
      root.TeckenRecept = recept;
    }
    return root.TeckenRecept;
  }

  // L6: recepten finns också i en fil per kategori (data/kategorier/<namn>.json, gjorda av
  // verktyg/dela-tecken.mjs). Signs.laddaKategori(namn) hämtar bara den kategorins fil och
  // lägger recepten i TeckenRecept. Löftet löses med den kategorins giltiga recept.
  // Recept som ärver från ett recept i en annan kategori löses mot det som redan är laddat.
  const hamtad = {};
  function lasKategori(namn, hamta) {
    if (typeof namn !== 'string' || !/^[a-z0-9-]+$/.test(namn)) {
      return Promise.reject(new Error('Ogiltigt kategorinamn: ' + JSON.stringify(namn)));
    }
    if (hamtad[namn]) return hamtad[namn];
    hamtad[namn] = Promise.resolve().then(() => hamta(namn)).then((j) => {
      const egna = Object.keys(j);
      const V = root.ReceptValidering;
      const samlat = Object.assign({}, root.TeckenRecept || {}, j);
      let giltiga, fel, varningar = [];
      if (V && typeof V.delaUpp === 'function') {
        ({ giltiga, fel, varningar } = V.delaUpp(samlat));
        varningar = varningar || [];
      } else {
        const r = losUppArv(samlat);
        giltiga = r.recept; fel = r.fel;
      }
      const ar = (rad) => egna.some((id) => rad.indexOf(id + ':') === 0);
      const nya = {};
      for (const id of egna) if (Object.prototype.hasOwnProperty.call(giltiga, id)) nya[id] = giltiga[id];
      root.TeckenRecept = Object.assign(root.TeckenRecept || {}, nya);
      root.TeckenFel = (root.TeckenFel || []).concat(fel.filter(ar));
      root.TeckenVarningar = (root.TeckenVarningar || []).concat(varningar.filter(ar));
      return nya;
    }).catch((e) => { delete hamtad[namn]; throw e; });
    return hamtad[namn];
  }

  if (typeof window === 'undefined') {
    // Node: läs filen direkt. validera.js krävs inte här, men används om den är laddad.
    sortera(require('../data/tecken.json'));
    root.TeckenLaddning = Promise.resolve(root.TeckenRecept);
    // Node: require av just den kategorins fil.
    root.Signs = { laddaKategori: (namn) => lasKategori(namn, (n) => require('../data/kategorier/' + n + '.json')) };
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
  root.Signs = {
    laddaKategori: (namn) => lasKategori(namn, (n) =>
      fetch(new URL('../data/kategorier/' + n + '.json', bas)).then((r) => {
        if (!r.ok) throw new Error('Kunde inte läsa kategorin ' + n + ': ' + r.status);
        return r.json();
      })),
  };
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
