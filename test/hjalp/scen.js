// Ritaren utan WebGL: dukar som tar emot 2d-anrop utan att rita, och en renderare som inte gör något.
//   const { nyScen, THREE } = require('./hjalp/scen.js');
//   const scen = nyScen(utseende);                              // en riktig TeckenScen
//   const tl = Tecken.kompilera(recept, { figur: scen.L.figur });
const THREE = require('../../motor/rita/three.js');
const Ritare = require('../../motor/render3d.js');

/** En 2d-yta där varje metod finns och inget ritas. logg (en lista) får [metod, ...argument] per anrop. */
function nyYta(logg) {
  return new Proxy({}, {
    get: (o, k) => (k in o ? o[k] : (...a) => { if (logg) logg.push([String(k), ...a]); return { addColorStop() {} }; }),
    set: (o, k, v) => { o[k] = v; return true; },
  });
}
const nyDuk = (logg) => { const yta = nyYta(logg); return { width: 0, height: 0, getContext: () => yta, addEventListener() {} }; };
const tomRenderare = () => ({ render() {}, setPixelRatio() {}, setSize() {}, dispose() {} });

// Ritaren skapar sina dukar för munnen och ansiktets detaljer med document.createElement.
/** Alla 2d-anrop som ritaren gör på sina dukar, i ordning. Töm med ritlogg.length = 0. */
const ritlogg = [];
globalThis.document = { createElement: () => nyDuk(ritlogg) };

/** En TeckenScen för utseendet, med tom renderare. val går vidare till TeckenScen. */
const nyScen = (utseende, val) => new Ritare.TeckenScen(nyDuk(), Object.assign({ renderer: tomRenderare(), utseende, bredd: 360, hojd: 360 }, val));

module.exports = Object.assign({ THREE, nyScen, nyDuk, tomRenderare, ritlogg }, Ritare);
