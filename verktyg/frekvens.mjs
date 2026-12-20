// Frekvenslista (A2, AI-delen): gör om en korpuslista (glosa;antal) till data/frekvens.json.
// Verktyget innehåller ingen korpusdata. En människa ska verifiera källa och licens
// innan en riktig lista körs genom det.
//
// Användning: node verktyg/frekvens.mjs lista.csv [max]
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';
import { FORSTA_SYMBOL, lasCsv as lasLexikon } from './lexikon.mjs';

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

// B40: hur många lexikontecken varje transkriptionssymbol förekommer i (en gång per tecken).
// tecken = dumpens rader (fältlistor, transkriptionen i fält 2), strängar eller poster med
// fältet transkription. Rader vars transkription börjar med '#' hoppas över. Returnerar
// [{ kod, antal }] med antal >= grans, vanligast först (lika antal: kodordning). Ren funktion.
export const VANLIG_GRANS = 200;
export function symbolfrekvens(tecken, { grans = VANLIG_GRANS } = {}) {
  if (!Number.isInteger(grans) || grans < 0) throw new Error('grans måste vara ett heltal ≥ 0');
  const antal = new Map();
  for (const t of tecken ?? []) {
    const text = String((Array.isArray(t) ? t[1] : typeof t === 'string' ? t : t?.transkription) ?? '');
    if (text.startsWith('#')) continue;
    const koder = new Set([...text].map((c) => c.codePointAt(0)).filter((cp) => cp >= FORSTA_SYMBOL)
      .map((cp) => 'U+' + cp.toString(16).toUpperCase()));
    for (const k of koder) antal.set(k, (antal.get(k) ?? 0) + 1);
  }
  return [...antal].filter(([, n]) => n >= grans)
    .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
    .map(([kod, n]) => ({ kod, antal: n }));
}

// B40: vanliga symboler (lista från symbolfrekvens) som saknar en rad med token eller lucka.
export function vanligaUtanRad(vanliga, symboler) {
  const ok = new Set((symboler?.rader ?? []).filter((r) => r.token || r.lucka).map((r) => r.kod));
  return vanliga.filter((v) => !ok.has(v.kod));
}

const arHuvudskript = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (arHuvudskript) {
  if (process.argv[2] === 'symboler') {
    // node verktyg/frekvens.mjs symboler DUMP.csv [gräns]: listar vanliga symboler och de som saknar rad.
    const dump = process.argv[3] ?? process.env.LEXIKON_DUMP ?? process.env.LEXIKON_CSV;
    if (!dump) {
      console.error('Användning: node verktyg/frekvens.mjs symboler lexicon-data.csv [gräns]');
      process.exit(1);
    }
    const grans = process.argv[4] ? Number(process.argv[4]) : VANLIG_GRANS;
    const rot = join(dirname(fileURLToPath(import.meta.url)), '..');
    const symboler = JSON.parse(readFileSync(join(rot, 'data/lexikon/symboler.json'), 'utf8'));
    const vanliga = symbolfrekvens(lasLexikon(readFileSync(dump, 'utf8')), { grans });
    const saknas = vanligaUtanRad(vanliga, symboler);
    console.log(`Vanliga symboler (minst ${grans} tecken): ${vanliga.length}, utan rad: ${saknas.length}`);
    for (const v of saknas) console.log(`  ${v.kod} ${v.antal}`);
    process.exit(0);
  }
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
