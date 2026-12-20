// Frekvenslista (A2, AI-delen): gör om en korpuslista (glosa;antal) till data/frekvens.json.
// Verktyget innehåller ingen korpusdata. En människa ska verifiera källa och licens
// innan en riktig lista körs genom det.
//
// Användning: node verktyg/frekvens.mjs lista.csv [max]
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';

const avrunda = (x, decimaler) => {
  const f = 10 ** decimaler;
  return Math.round(x * f) / f;
};

// rader = [{ glosa, antal }]. Returnerar [{ rang, glosa, antal, andel }].
export function byggFrekvenslista(rader, { max = 300 } = {}) {
  if (!Array.isArray(rader)) throw new Error('rader måste vara en lista');
  if (!Number.isInteger(max) || max < 0) throw new Error('max måste vara ett heltal ≥ 0');
  const summor = new Map();
  for (const [i, rad] of rader.entries()) {
    const glosa = typeof rad?.glosa === 'string' ? rad.glosa.trim() : '';
    if (!glosa) throw new Error(`rad ${i + 1}: glosan är tom`);
    const antal = typeof rad.antal === 'string' && rad.antal.trim() !== '' ? Number(rad.antal) : rad.antal;
    if (typeof antal !== 'number' || !Number.isFinite(antal) || antal < 0) {
      throw new Error(`rad ${i + 1} (${glosa}): antal måste vara ett tal ≥ 0, fick ${JSON.stringify(rad.antal)}`);
    }
    summor.set(glosa, (summor.get(glosa) || 0) + antal);
  }
  const summa = [...summor.values()].reduce((s, x) => s + x, 0);
  return [...summor.entries()]
    .map(([glosa, antal]) => ({ glosa, antal }))
    .sort((a, b) => b.antal - a.antal || a.glosa.localeCompare(b.glosa, 'sv'))
    .slice(0, max)
    .map((x, i) => ({ rang: i + 1, glosa: x.glosa, antal: x.antal, andel: summa > 0 ? avrunda(x.antal / summa, 4) : 0 }));
}

// Läser CSV med ';' som avgränsare. Första raden är rubrik och hoppas över.
export function lasCsv(text) {
  return String(text)
    .split(/\r?\n/)
    .slice(1)
    .filter((rad) => rad.trim() !== '')
    .map((rad) => {
      const [glosa = '', antal = ''] = rad.split(';');
      return { glosa, antal };
    });
}

const arHuvudskript = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (arHuvudskript) {
  const csv = process.argv[2];
  if (!csv) {
    console.error('Användning: node verktyg/frekvens.mjs lista.csv [max]');
    process.exit(1);
  }
  const max = process.argv[3] ? Number(process.argv[3]) : 300;
  const rot = join(dirname(fileURLToPath(import.meta.url)), '..');
  const mal = join(rot, 'data/frekvens.json');
  const tidigare = JSON.parse(readFileSync(mal, 'utf8'));
  const tecken = byggFrekvenslista(lasCsv(readFileSync(csv, 'utf8')), { max });
  const ut = { ...tidigare, tecken };
  writeFileSync(mal, JSON.stringify(ut, null, 2) + '\n');
  console.log(`Skrev ${tecken.length} glosor till data/frekvens.json. Verifiera källa och licens.`);
}
