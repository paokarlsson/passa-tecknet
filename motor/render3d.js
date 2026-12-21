/* Teckenmotorns ritare: en tecknad 3D-figur byggd av rundade former.
 * Figuren, kläderna och färgerna är gjorda för det här projektet. three.js används bara som
 * ritverktyg (WebGL), och motorn (engine.js) vet ingenting om ritaren.
 *
 *   rita/scen.js     TeckenScen: en tecknare i en duk, visa(tl, t)
 *   rita/rutnat.js   TeckenRutnat: upp till fyra tecknare i en duk
 *   rita/hand.js, kropp.js, huvud.js, har.js, mun.js: figurens delar
 *   rita/grund.js    material och rundade former med kontur
 */
export { TeckenScen } from './rita/scen.js';
export { TeckenRutnat, rutnatsRutor } from './rita/rutnat.js';
export { kindMarkering } from './rita/mun.js';
