/* Teckenmotorn: från recept till rörelse.
 *
 *   const tl = kompilera(recept, { figur });      // recept → tidslinje
 *   const ruta = bildruta(tl, t);                 // hela figuren vid tiden t
 *
 * Motorn är ren räkning utan tillstånd, DOM eller three.js. Den som ritar (render3d.js)
 * läser bildrutor och räknar ut leder med armbage och handGeom.
 * Koordinater och figur: karna/figur.js. Receptens steg: karna/rorelse.js.
 * Tidslinjens form: karna/tidslinje.js.
 */
export { V, ortho } from './karna/matte.js';
export {
  GRUNDFIGUR, STANDARDMATT, skapaFigur, hall, lage, kontaktNycklar,
  PLATS_RADIE, platsPunkt, KROPP_HOFT, kroppAxel, foljHuvud,
} from './karna/figur.js';
export { HAND, HANDFORM, handform, FINGERARTER, fingerSving, handGeom } from './karna/hand.js';
export { armbage, ARMLAGEN, armLage } from './karna/arm.js';
export { STEGTYPER, RELATIONER } from './karna/rorelse.js';
export { TVAHAND, tvahandAnalys, expanderaTvahand } from './karna/tvahand.js';
export {
  MUNFORM, munform, munVid, BRYNLAGE, brynVid, BLINK, blinkVid, HUVUDLAGE, huvudVid,
  KROPPLAGE, kroppVid, BLICKLAGE, blickVid, ANSIKTE, KANSLA,
} from './karna/spar.js';
export { kompilera, TEMPO } from './karna/kompilera.js';
export { kedja, frasHuvud } from './karna/kedja.js';
export { poseVid, speglaPose, axelVid, bildruta, speglaBildruta } from './karna/tidslinje.js';
