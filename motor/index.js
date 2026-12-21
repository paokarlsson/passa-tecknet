/* Motorns moduler samlade, utan ritaren (som behöver three.js och en duk: render3d.js).
 *
 *   import { Tecken, Utseende, Mening } from './motor/index.js';
 *   const L = Utseende.los(Utseende.FORVAL[0]);
 *   const tl = Tecken.kompilera(recept, { figur: L.figur });
 */
export * as Tecken from './engine.js';
export * as Utseende from './utseende.js';
export * as Personer from './personer.js';
export * as Kontroll from './kontroll.js';
export * as Validering from './validera.js';
export * as Arv from './arv.js';
export * as Mening from './mening.js';
export * as Bokstavera from './bokstavera.js';
export * as Munbild from './munbild.js';
export * as Tal from './tal.js';
export { Receptbok, hamtaFran, laddaRecept, visaFel } from './ladda.js';
