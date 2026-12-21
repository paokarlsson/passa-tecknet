/* Tal byggs ihop av delar.
 * OBS: sifferformerna och uppdelningsregeln är ogranskade utkast tills döva
 * granskare godkänt dem.
 *
 * Regel (utkast, kan ändras efter granskning):
 *  - 0–20 har en egen glosa: '0'..'20'.
 *  - 21–29 blir '20' följt av entalet, t.ex. 24 -> ['20', '4'].
 *  - 30–99: tiotalets glosa ('30'..'90') följd av entalet om det inte är 0.
 *  - Hundratal blir [siffra, 'hundra'] och tusental [siffra, 'tusen'].
 *  - En rest som är 0 hoppas över.
 * Exempel: 2024 -> ['2', 'tusen', '20', '4'] och 305 -> ['3', 'hundra', '5'].
 */
export const MIN = 0;
export const MAX = 9999;

// Delar upp 0–99 i glosor. Anropas bara med 0 < n < 100 eller n === 0.
function underHundra(n) {
  if (n <= 20) return [String(n)];
  const tiotal = Math.floor(n / 10) * 10;
  const ental = n % 10;
  const delar = [String(tiotal)];
  if (ental !== 0) delar.push(String(ental));
  return delar;
}

/** En ordnad lista med glosor för ett heltal 0–9999. Kastar RangeError annars. */
export function talTillDelar(n) {
  if (typeof n !== 'number' || !Number.isInteger(n) || n < MIN || n > MAX) {
    throw new RangeError(`talTillDelar: ${String(n)} är inte ett heltal ${MIN}–${MAX}`);
  }
  if (n === 0) return ['0'];
  const delar = [];
  let rest = n;
  const tusen = Math.floor(rest / 1000);
  if (tusen > 0) { delar.push(String(tusen), 'tusen'); rest %= 1000; }
  const hundra = Math.floor(rest / 100);
  if (hundra > 0) { delar.push(String(hundra), 'hundra'); rest %= 100; }
  if (rest > 0) delar.push(...underHundra(rest));
  return delar;
}

// Finns det ett recept med namnet? recept får vara Set, Map, array eller vanligt objekt.
function harRecept(recept, namn) {
  if (!recept) return false;
  if (recept instanceof Set || recept instanceof Map) return recept.has(namn);
  if (Array.isArray(recept)) return recept.includes(namn);
  return Object.prototype.hasOwnProperty.call(recept, namn);
}

/** Unika glosor (i ordningen de först förekommer) som saknar recept. */
export function delarSomSaknas(delar, recept) {
  if (!Array.isArray(delar)) throw new TypeError('delarSomSaknas: delar måste vara en lista');
  const saknas = [];
  const sett = new Set();
  for (const d of delar) {
    if (sett.has(d)) continue;
    sett.add(d);
    if (!harRecept(recept, d)) saknas.push(d);
  }
  return saknas;
}
