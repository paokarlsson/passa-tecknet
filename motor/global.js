/* Brygga till sidornas vanliga skript (app/*.js), som inte är moduler och läser sina
 * beroenden från window. installera lägger de moduler de behöver där. Det här är det
 * enda stället i motorn som rör globaler; modulerna själva gör det inte.
 */
import * as Utseende from './utseende.js';
import * as Personer from './personer.js';
import * as Tal from './tal.js';

/** Namnen som appens skript läser, och modulen bakom vart och ett. */
export const GLOBALER = Object.freeze({ TeckenUtseende: Utseende, TeckenPersoner: Personer, Tal });

export function installera(root = globalThis) {
  Object.assign(root, GLOBALER);
}
