/* Arv mellan recept. Ett recept med arver: 'id' tar receptet 'id' som grund och lägger
 * sina egna fält ovanpå. Objekt (start, V, mun ...) slås ihop fält för fält, listor och
 * andra värden ersätts helt och null tar bort fältet. Arv i flera led går bra.
 */
const vanligtObjekt = (x) => !!x && typeof x === 'object' && !Array.isArray(x);

/** grund med fälten i andring lagda ovanpå (se ovan). */
export function slaIhop(grund, andring) {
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

/**
 * Löser upp arvet i en samling recept. Ger { recept, fel }: färdiga recept utan arver, och fel
 * av typen «id: arver: okänt grundrecept 'x'» eller «id: arver: cirkulärt arv a -> b -> a».
 * Recept med fel i arvet tas inte med. Övriga recept lämnas orörda (samma objekt).
 */
export function losUppArv(recept) {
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
