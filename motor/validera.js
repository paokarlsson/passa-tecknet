/* Receptvalidering. Kontrollerar att ett teckenrecept bara använder handformer,
 * håll, lägen, stegtyper och munformer som motorn känner till, och ger
 * begripliga fel av typen «tack: steg[1].hall: okänt håll 'framm'».
 *
 * valideraRecept(id, r, val) och valideraAlla(recept, val) ger en lista med felsträngar.
 * Tom lista betyder giltigt. valideraReceptFull ger { fel, varningar }: varningar (t.ex.
 * parallella rikt och vrid i ett steg) gör inte receptet ogiltigt.
 * val är valfritt: { regler: [...regel-id] } (eller ett Set). Skickas regellistan med
 * ska variant.regel finnas i den (se docs/varianter.md), annars kontrolleras bara formen.
 * valideraAlla och delaUpp löser först upp arv (fältet arver, se arv.js).
 * valideraGranskning(granskning, recept) kontrollerar data/granskning.json:
 * en post per recept-id med status, av, datum och kommentar.
 */
import {
  hall, kontaktNycklar, HANDFORM, FINGERARTER, ARMLAGEN, RELATIONER, TVAHAND, tvahandAnalys, TEMPO,
  MUNFORM, BRYNLAGE, HUVUDLAGE, KROPPLAGE, BLICKLAGE, ANSIKTE, KANSLA,
} from './engine.js';
import { losUppArv } from './arv.js';

// Stegtyperna (karna/rorelse.js) och de fält varje typ kräver.
const STEGKRAV = {
  'håll': [],
  'för': ['hall'],
  'kontakt': [],
  'slå': ['hall'],
  'vrid': ['till'],
  'form': ['till'],
  'cirkel': ['u', 'w'],
  'upprepa': ['steg'],
  'sicksack': ['hall', 'tvär', 'antal'],
  'spiral': ['u', 'w', 'radie', 'slutradie'],
  'båge': ['hall', 'bukt'],
};
// Tillåtna fält per stegtyp. Gemensamma fält läser byggHand (engine.js) för alla
// eller nästan alla typer. Övriga fält hör bara till de typer som läser dem:
// kontakt/mot/del/andraDel/lyft/lyftHall läses av medKontakt (bara steget kontakt) och
// form läses av nyRikt (för, kontakt) samt av slå och vrid.
// krymp har ett eget fel ('gäller bara steget upprepa') och räknas därför inte som okänt.
const STEGFALT_GEMENSAMMA = ['typ', 'tid', 'mjuk', 'rikt', 'vrid', 'flytt', 'krymp'];
const STEGFALT_EGNA = {
  'håll': [],
  'för': ['hall', 'langd', 'bage', 'bagHojd', 'form', 'fingrar', 'takt', 'tvahand'],  // tvahand = tvåhandssteg, fingrar = fingerrörelse under förflyttningen
  'kontakt': ['kontakt', 'mot', 'del', 'andraDel', 'lyft', 'lyftHall', 'form', 'relation'],
  'slå': ['hall', 'grader', 'langd', 'form'],
  'vrid': ['till', 'grader', 'form'],
  'form': ['till'],
  'cirkel': ['u', 'w', 'radie', 'varv', 'form', 'fingrar', 'takt'],  // form = handform att byta till under varven
  'upprepa': ['n', 'steg', 'krymp'],
  'sicksack': ['hall', 'tvär', 'tvar', 'antal', 'bredd', 'langd'],
  'spiral': ['u', 'w', 'radie', 'slutradie', 'varv', 'fram', 'langd'],
  'båge': ['hall', 'bukt', 'till', 'langd', 'hojd', 'form', 'fingrar', 'takt'],  // Form byts under bågen
};
// Stegtyper där form betyder formbyte under rörelsen (engine.js blandar formen över stegets tid).
// kontakt, slå och vrid tar också form (målformen i stegets slut). Övriga typer saknar stöd.
const FORMBYTE_TYPER = ['för', 'båge', 'cirkel'];
// Gemensamma fält som en stegtyp ändå inte får ha (tom sedan sprint 30, då del flyttades
// till kontakt). Kvar som krok om ett gemensamt fält behöver stängas för en typ.
const STEGFALT_UTESLUTNA = {};
const STEGFALT = {};
for (const typ of Object.keys(STEGKRAV)) {
  STEGFALT[typ] = new Set(STEGFALT_GEMENSAMMA.concat(STEGKRAV[typ], STEGFALT_EGNA[typ] || []));
  for (const k of STEGFALT_UTESLUTNA[typ] || []) STEGFALT[typ].delete(k);
}
// Handdelarna i handGeom(...).delar (engine.js), ordagrant. del och andraDel måste
// vara en av dem, annars kastar kompilera ('Okänd handdel') eller räknar med undefined.
export const DELAR = Object.freeze(['handled', 'flata', 'rygg', 'toppar', 'pektopp', 'tumtopp', 'grepp', 'knogar', 'peksida', 'lillsida', 'knytfram']);
// Längsta rimliga tid för ett steg i sekunder (recepten har högst 1 s).
export const MAXTID = 5;
// Tillåtna fält på receptnivå (de fält engine.js läser plus metadata).
const RECEPTFALT_MANGD = new Set(['ord', 'synonymer', 'mun', 'munKalla', 'bryn', 'huvud', 'kropp', 'blick', 'ansikte', 'kansla', 'hander', 'bekvam', 'V', 'variant', 'stegV', 'startV', 'lex', 'avvikelse',
  'form', 'rikt', 'vrid', 'start', 'steg', 'vaxelvis', 'tempo', 'arver']);
/** Fälten ett recept får ha. */
export const RECEPTFALT = Object.freeze([...RECEPTFALT_MANGD]);
/** Stegtyperna som valideringen godkänner. */
export const STEGTYPER = Object.freeze(Object.keys(STEGKRAV));
const LEX = /^\d{5}$/;
const ARRAYFORM = (x) => Array.isArray(x);
const visa = (v) => (typeof v === 'string' ? "'" + v + "'" : JSON.stringify(v));

// Regel-id för varianter ur val.regler (lista eller Set), annars null.
function regelMangd(val) {
  const k = val && val.regler;
  if (!k) return null;
  if (k instanceof Set) return k;
  if (ARRAYFORM(k)) return new Set(k.map((x) => (x && typeof x === 'object' ? x.id : x)));
  return null;
}

// Riktningen som vektor (sträng, lista av håll eller [x, y, z]), annars null.
function riktVektor(h) {
  try {
    if (ARRAYFORM(h) && h.length === 3 && h.every((x) => typeof x === 'number' && Number.isFinite(x))) {
      const l = Math.hypot(h[0], h[1], h[2]);
      return l > 0 ? h.map((x) => x / l) : null;
    }
    const v = hall(h);
    return ARRAYFORM(v) && v.every(Number.isFinite) && Math.hypot(v[0], v[1], v[2]) > 0 ? v : null;
  } catch (e) { return null; }
}
const PARALLELL = 0.98;
function parallella(a, b) {
  const u = riktVektor(a), w = riktVektor(b);
  if (!u || !w) return false;
  const lu = Math.hypot(u[0], u[1], u[2]), lw = Math.hypot(w[0], w[1], w[2]);
  return Math.abs((u[0] * w[0] + u[1] * w[1] + u[2] * w[2]) / (lu * lw)) > PARALLELL;
}

/** Fel och varningar för ett recept: { fel, varningar }. Fel gör receptet ogiltigt, varningar inte. */
export function valideraReceptFull(id, r, val) {
  const fel = [], varningar = [];
  const f = (sokvag, text) => fel.push(id + ': ' + sokvag + ': ' + text);
  const varna = (sokvag, text) => varningar.push(id + ': ' + sokvag + ': ' + text);

  const form = (sokvag, v) => {
    if (typeof v !== 'string' || !Object.prototype.hasOwnProperty.call(HANDFORM, v)) f(sokvag, 'okänd handform ' + visa(v));
  };
  const ettHall = (sokvag, h) => {
    if (typeof h === 'string') {
      try { hall(h); } catch (e) { f(sokvag, 'okänt håll ' + visa(h)); }
    } else f(sokvag, 'okänt håll ' + visa(h));
  };
  const kollaHall = (sokvag, v) => {
    if (ARRAYFORM(v) && v.length === 3 && v.every((x) => typeof x === 'number')) {
      if (!v.every(Number.isFinite)) f(sokvag, 'håll som vektor måste ha ändliga tal');
      return;
    }
    if (ARRAYFORM(v)) {
      if (v.length === 0) return f(sokvag, 'tom lista av håll');
      const okanda = v.filter((h) => { try { return typeof h !== 'string' || !hall(h); } catch (e) { return true; } });
      if (okanda.length) f(sokvag, 'okänt håll ' + okanda.map(visa).join(', '));
      return;
    }
    ettHall(sokvag, v);
  };
  const lage = (sokvag, v) => {
    // ett läge på kroppen, den andra handen ('andra') eller ett läge på den andra armen
    if (typeof v !== 'string' || !(kontaktNycklar.includes(v) || ARMLAGEN.includes(v))) f(sokvag, 'okänt läge ' + visa(v));
  };
  const positivt = (sokvag, v) => {
    if (typeof v !== 'number' || !Number.isFinite(v) || v <= 0) f(sokvag, 'måste vara ett positivt tal, fick ' + visa(v));
  };
  const ändligt = (sokvag, v) => {
    if (typeof v !== 'number' || !Number.isFinite(v)) f(sokvag, 'måste vara ett tal, fick ' + visa(v));
  };
  const flytt = (sokvag, v) => {
    if (!ARRAYFORM(v) || v.length !== 3 || !v.every((x) => typeof x === 'number' && Number.isFinite(x))) f(sokvag, 'måste vara [x, y, z] med tal, fick ' + visa(v));
  };
  const handdel = (sokvag, v) => {
    if (typeof v !== 'string' || DELAR.indexOf(v) < 0) f(sokvag, 'okänd handdel ' + (typeof v === 'string' ? '"' + v + '"' : visa(v)) + ' (giltiga: ' + DELAR.join(', ') + ')');
  };
  const saknas = (obj, falt, bas) => {
    for (const k of falt) if (obj[k] === undefined) f(bas + k, 'saknat fält');
  };
  const start = (sokvag, s) => {
    if (s === undefined) return;
    if (!s || typeof s !== 'object' || ARRAYFORM(s)) return f(sokvag, 'måste vara ett objekt');
    if (s.kontakt !== undefined) lage(sokvag + '.kontakt', s.kontakt);
    else if (s.lage !== undefined) lage(sokvag + '.lage', s.lage);
    if (s.flytt !== undefined) flytt(sokvag + '.flytt', s.flytt);
    if (s.lyft !== undefined) ändligt(sokvag + '.lyft', s.lyft);
    if (s.lyftHall !== undefined) kollaHall(sokvag + '.lyftHall', s.lyftHall);
    if (s.del !== undefined) handdel(sokvag + '.del', s.del);
    if (s.andraDel !== undefined) handdel(sokvag + '.andraDel', s.andraDel);
  };
  const stegLista = (sokvag, lista) => {
    if (!ARRAYFORM(lista)) return f(sokvag, 'måste vara en lista');
    lista.forEach((s, i) => {
      const p = sokvag + '[' + i + ']';
      if (!s || typeof s !== 'object') return f(p, 'måste vara ett objekt');
      if (!Object.prototype.hasOwnProperty.call(STEGKRAV, s.typ)) return f(p + '.typ', 'okänd stegtyp ' + visa(s.typ));
      // Ett tvåhandssteg utan hall går mot (konvergera, studs) eller bort från (divergera) mittlinjen.
      saknas(s, s.typ === 'för' && s.tvahand !== undefined ? [] : STEGKRAV[s.typ], p + '.');
      for (const k of Object.keys(s)) {
        if (STEGFALT[s.typ].has(k)) continue;
        // Form på en stegtyp utan formbyte ger ett eget fel i stället för 'okänt fält'.
        if (k === 'fingrar' || k === 'takt') f(p + '.' + k, k + ' får bara användas på för, båge eller cirkel (steget är ' + visa(s.typ) + ')');
        else if (k === 'form') f(p + '.form', 'formbyte under rörelse är bara tillåtet på ' + FORMBYTE_TYPER.join(', ') + ' (steget är ' + visa(s.typ) + ')');
        else f(p + '.' + k, 'okänt fält ' + visa(k));
      }
      if (s.typ === 'kontakt' && s.mot === undefined && s.kontakt === undefined) f(p + '.mot', 'saknat fält');
      if (s.mot !== undefined) lage(p + '.mot', s.mot);
      if (s.typ === 'kontakt' && s.kontakt !== undefined) lage(p + '.kontakt', s.kontakt);
      for (const k of ['hall', 'rikt', 'vrid', 'u', 'w', 'bage', 'lyftHall', 'tvär', 'fram', 'bukt']) if (s[k] !== undefined) kollaHall(p + '.' + k, s[k]);
      if (s.rikt !== undefined && s.vrid !== undefined && parallella(s.rikt, s.vrid)) varna(p, 'rikt och vrid är parallella, handens vridning blir obestämd');
      if (s.typ === 'vrid' && s.till !== undefined) kollaHall(p + '.till', s.till);
      if (s.typ === 'form' && s.till !== undefined) form(p + '.till', s.till);
      if (s.typ === 'båge' && s.till !== undefined) lage(p + '.till', s.till);
      if (s.typ === 'båge' && s.till === 'andra') f(p + '.till', "bågen kan inte gå till 'andra'");
      if (s.form !== undefined && STEGFALT[s.typ].has('form')) form(p + '.form', s.form);
      // Fingerrörelse under förflyttningen (engine.js fingerSving).
      if (s.fingrar !== undefined && STEGFALT[s.typ].has('fingrar') && FINGERARTER.indexOf(s.fingrar) < 0) f(p + '.fingrar', 'okänd fingerrörelse: ' + visa(s.fingrar) + ' (spela, strö eller vinka)');
      if (s.takt !== undefined && STEGFALT[s.typ].has('takt')) {
        if (!(typeof s.takt === 'number' && Number.isFinite(s.takt) && s.takt >= 1 && s.takt <= 8)) f(p + '.takt', 'takt måste vara ett tal mellan 1 och 8, fick ' + visa(s.takt));
        else if (s.fingrar === undefined) f(p + '.takt', 'takt kräver fingrar');
      }
      for (const k of ['tid', 'langd', 'radie', 'slutradie', 'varv', 'n', 'bredd', 'hojd']) if (s[k] !== undefined) positivt(p + '.' + k, s[k]);
      for (const k of ['grader', 'lyft', 'bagHojd']) if (s[k] !== undefined) ändligt(p + '.' + k, s[k]);
      if (typeof s.tid === 'number' && s.tid > MAXTID) f(p + '.tid', 'orimlig tid ' + s.tid + ' s (högst ' + MAXTID + ' s)');
      if (s.del !== undefined && STEGFALT[s.typ].has('del')) handdel(p + '.del', s.del);
      if (s.andraDel !== undefined && STEGFALT[s.typ].has('andraDel')) handdel(p + '.andraDel', s.andraDel);
      if (s.relation !== undefined && STEGFALT[s.typ].has('relation')) {
        if (RELATIONER.indexOf(s.relation) < 0) f(p + '.relation', 'okänd relation ' + (typeof s.relation === 'string' ? '"' + s.relation + '"' : visa(s.relation)) + ' (giltiga: ' + RELATIONER.join(', ') + ')');
        if ((s.mot || s.kontakt) !== 'andra') f(p + '.relation', "relation kräver mot: 'andra'");
        if (!(r.V || r.hander === 'båda')) f(p + '.relation', "relation kräver en vänsterhand (V eller hander: 'båda')");
      }
      if (s.flytt !== undefined) flytt(p + '.flytt', s.flytt);
      // Tvåhandssteg (engine.js expanderaTvahand). Bara i högerhandens steg och med en vänsterhand.
      if (s.tvahand !== undefined && STEGFALT[s.typ].has('tvahand')) {
        if (TVAHAND.indexOf(s.tvahand) < 0) f(p + '.tvahand', 'tvahand måste vara divergera, konvergera eller studs, fick ' + visa(s.tvahand));
        if (sokvag !== 'steg') f(p + '.tvahand', 'tvahand gäller bara högerhandens steg (steg), inte ' + sokvag);
        else if (!(r.V || r.hander === 'båda')) f(p + '.tvahand', "tvahand kräver en vänsterhand (V eller hander: 'båda')");
        else if (r.V && r.hander !== 'båda' && typeof r.V === 'object' && r.V.form === undefined) f(p + '.tvahand', 'tvahand kräver en handform för vänsterhanden (V.form)');
      }
      if (s.typ === 'upprepa' && s.steg !== undefined) stegLista(p + '.steg', s.steg);
      if (s.typ === 'sicksack' && s.antal !== undefined && !(Number.isInteger(s.antal) && s.antal >= 1)) f(p + '.antal', 'måste vara ett heltal som är minst 1, fick ' + visa(s.antal));
      if (s.krymp !== undefined) {
        if (s.typ !== 'upprepa') f(p + '.krymp', 'krymp gäller bara steget upprepa');
        else if (typeof s.krymp !== 'number' || !(s.krymp >= 0 && s.krymp < 1)) f(p + '.krymp', 'måste vara ett tal från 0 till under 1, fick ' + visa(s.krymp));
      }
    });
  };
  const mun = (sokvag, m) => {
    if (m === undefined) return;
    if (!m || typeof m !== 'object') return f(sokvag, 'måste vara ett objekt');
    if (!ARRAYFORM(m.segment)) f(sokvag + '.segment', 'måste vara en lista');
    else m.segment.forEach((x, i) => {
      const p = sokvag + '.segment[' + i + ']';
      const namn = x && typeof x === 'object' ? x.form : x;
      if (typeof namn !== 'string' || !Object.prototype.hasOwnProperty.call(MUNFORM, namn)) f(p, 'okänd munform ' + visa(namn));
    });
    if (m.start !== undefined) ändligt(sokvag + '.start', m.start);
    if (m.langd !== undefined) positivt(sokvag + '.langd', m.langd);
  };
  // bryn, huvud, kropp och blick är en lista med lägen ur tabellen eller { forlopp: [...] }.
  const forlopp = (sokvag, v, tabell, vad) => {
    if (v === undefined) return;
    let lista = v, bas = sokvag;
    if (!ARRAYFORM(v)) {
      if (!v || typeof v !== 'object') return f(sokvag, 'måste vara en lista med ' + vad + 'n eller { forlopp: [...] }, fick ' + visa(v));
      lista = v.forlopp; bas = sokvag + '.forlopp';
      if (!ARRAYFORM(lista)) return f(bas, 'måste vara en lista med ' + vad + 'n');
    }
    if (!lista.length) return f(bas, 'måste ha minst ett ' + vad);
    const tillatna = Object.keys(tabell);
    lista.forEach((x, i) => {
      if (typeof x !== 'string' || !Object.prototype.hasOwnProperty.call(tabell, x)) f(bas + '[' + i + ']', 'okänt ' + vad + ' ' + visa(x) + ' (tillåtna: ' + tillatna.join(', ') + ')');
    });
  };

  // ansikte är ett förvalsnamn ur ANSIKTE eller { forlopp: [...] }.
  const ansikte = (sokvag, a) => {
    if (a === undefined) return;
    const tillatna = Object.keys(ANSIKTE);
    const kolla = (s, x) => {
      if (typeof x !== 'string' || !Object.prototype.hasOwnProperty.call(ANSIKTE, x)) f(s, 'okänt frågeansikte ' + visa(x) + ' (tillåtna: ' + tillatna.join(', ') + ')');
    };
    if (typeof a === 'string') return kolla(sokvag, a);
    if (!a || typeof a !== 'object' || ARRAYFORM(a) || !ARRAYFORM(a.forlopp)) return f(sokvag, "måste vara ett frågeansikte ('" + tillatna.join("' eller '") + "') eller { forlopp: [...] }, fick " + visa(a));
    if (!a.forlopp.length) return f(sokvag + '.forlopp', 'måste ha minst ett frågeansikte');
    a.forlopp.forEach((x, i) => kolla(sokvag + '.forlopp[' + i + ']', x));
  };

  // kansla är ett namn ur KANSLA.
  const kansla = (sokvag, k) => {
    if (k === undefined) return;
    const tillatna = Object.keys(KANSLA);
    if (typeof k !== 'string' || !Object.prototype.hasOwnProperty.call(KANSLA, k)) f(sokvag, 'okänd känsla ' + visa(k) + ' (tillåtna: ' + tillatna.join(', ') + ')');
  };

  if (!r || typeof r !== 'object' || ARRAYFORM(r)) { f('(recept)', 'måste vara ett objekt'); return { fel, varningar }; }
  // Ett recept som ärver får sina grundfält från grunden. Grunden finns bara i
  // valideraAlla och delaUpp, som löser upp arvet innan de färdiga recepten valideras.
  if (r.arver !== undefined) {
    if (typeof r.arver !== 'string' || !r.arver.trim()) f('arver', 'måste vara id för ett annat recept, fick ' + visa(r.arver));
    else if (r.arver === id) f('arver', 'cirkulärt arv ' + id + ' -> ' + id);
  } else saknas(r, ['form', 'rikt', 'vrid', 'steg'], '');
  for (const k of Object.keys(r)) if (!RECEPTFALT_MANGD.has(k)) f(k, 'okänt fält ' + visa(k));
  if (r.lex !== undefined && !(typeof r.lex === 'string' && LEX.test(r.lex))) f('lex', 'lex ska vara fem siffror (en sträng), fick ' + visa(r.lex));
  if (r.avvikelse !== undefined && !(typeof r.avvikelse === 'string' || (r.avvikelse && typeof r.avvikelse === 'object' && !ARRAYFORM(r.avvikelse)))) f('avvikelse', 'måste vara en sträng eller ett objekt, fick ' + visa(r.avvikelse));
  if (r.form !== undefined) form('form', r.form);
  if (r.rikt !== undefined) kollaHall('rikt', r.rikt);
  if (r.vrid !== undefined) kollaHall('vrid', r.vrid);
  start('start', r.start);
  if (r.steg !== undefined) stegLista('steg', r.steg);
  // Vänsterhandens egna steg och start (hander 'båda') valideras med samma regler som steg och start.
  start('startV', r.startV);
  if (r.stegV !== undefined) stegLista('stegV', r.stegV);
  // Ett tvåhandssteg får inte krocka med ett eget steg i vänsterhanden (stegV eller V.steg).
  if (ARRAYFORM(r.steg) && r.steg.some((s) => s && s.tvahand !== undefined) && (r.V || r.hander === 'båda')) {
    let krockar = [];
    try { krockar = tvahandAnalys(r).krockar; } catch (e) { krockar = []; }
    const lista = r.hander === 'båda' ? 'stegV' : 'V.steg';
    for (const i of krockar) f('steg[' + i + '].tvahand', 'tvahand krockar med ett eget steg i ' + lista + ' under samma tid (bara håll får ligga där)');
  }
  mun('mun', r.mun);
  // Synonymer är en lista med svenska ord som också räknas som rätt svar.
  if (r.synonymer !== undefined) {
    if (!ARRAYFORM(r.synonymer)) f('synonymer', 'måste vara en lista med strängar, fick ' + visa(r.synonymer));
    else {
      const sett = new Set();
      const glosa = typeof r.ord === 'string' ? r.ord.trim().toLowerCase() : null;
      r.synonymer.forEach((x, i) => {
        const p = 'synonymer[' + i + ']';
        if (typeof x !== 'string' || !x.trim()) return f(p, 'måste vara en icke-tom sträng, fick ' + visa(x));
        const k = x.trim().toLowerCase();
        if (glosa !== null && k === glosa) f(p, 'synonymen ' + visa(x) + ' är samma som glosan');
        else if (sett.has(k)) f(p, 'dubblett ' + visa(x));
        sett.add(k);
      });
    }
  }
  forlopp('bryn', r.bryn, BRYNLAGE, 'brynläge');
  forlopp('huvud', r.huvud, HUVUDLAGE, 'huvudläge');
  forlopp('kropp', r.kropp, KROPPLAGE, 'kroppsläge');
  forlopp('blick', r.blick, BLICKLAGE, 'blickläge');
  ansikte('ansikte', r.ansikte);
  kansla('kansla', r.kansla);
  if (r.hander !== undefined && r.hander !== 'höger' && r.hander !== 'båda') f('hander', "måste vara 'höger' eller 'båda', fick " + visa(r.hander));
  if (r.bekvam !== undefined) ändligt('bekvam', r.bekvam);
  if (r.tempo !== undefined && TEMPO.indexOf(r.tempo) < 0) f('tempo', 'okänt tempo ' + visa(r.tempo) + ' (tillåtna: ' + TEMPO.join(', ') + ')');
  if (r.V !== undefined) {
    if (!r.V || typeof r.V !== 'object') f('V', 'måste vara ett objekt');
    else {
      if (r.V.form !== undefined) form('V.form', r.V.form);
      if (r.V.rikt !== undefined) kollaHall('V.rikt', r.V.rikt);
      if (r.V.vrid !== undefined) kollaHall('V.vrid', r.V.vrid);
      start('V.start', r.V.start);
      if (r.V.steg !== undefined) stegLista('V.steg', r.V.steg);
      if (r.V.bekvam !== undefined) ändligt('V.bekvam', r.V.bekvam);
    }
  }
  // Valfritt variantfält (A8): { regel, varfor, granskad }.
  if (r.variant !== undefined) {
    const v = r.variant;
    const icketom = (x) => typeof x === 'string' && x.trim().length > 0;
    if (!v || typeof v !== 'object' || ARRAYFORM(v)) f('variant', 'måste vara ett objekt');
    else {
      if (!icketom(v.regel)) f('variant.regel', 'måste vara en icke-tom sträng, fick ' + visa(v.regel));
      else {
        const regler = regelMangd(val);
        if (regler && !regler.has(v.regel)) f('variant.regel', 'okänd variantregel ' + visa(v.regel));
      }
      if (!icketom(v.varfor)) f('variant.varfor', 'måste vara en icke-tom sträng, fick ' + visa(v.varfor));
      if (typeof v.granskad !== 'boolean') f('variant.granskad', 'måste vara true eller false, fick ' + visa(v.granskad));
    }
  }
  return { fel, varningar };
}

/** Felen i ett recept. Tom lista betyder giltigt. */
export function valideraRecept(id, r, val) {
  return valideraReceptFull(id, r, val).fel;
}

/** Felen i alla recept. Arv (fältet arver) löses upp först. */
export function valideraAlla(recept, val) {
  if (!recept || typeof recept !== 'object') return ['(recept): måste vara ett objekt med recept'];
  const upp = losUppArv(recept);
  const r = upp.recept;
  return Object.keys(r).reduce((alla, id) => alla.concat(valideraRecept(id, r[id], val)), upp.fel.slice());
}

/**
 * Delar upp recepten i giltiga (samma objekt, eller färdiga recept vid arv), alla fel och alla
 * varningar: { giltiga, fel, varningar }. Ett recept med bara varningar räknas som giltigt.
 */
export function delaUpp(raa, val) {
  if (!raa || typeof raa !== 'object' || ARRAYFORM(raa)) return { giltiga: {}, fel: ['(recept): måste vara ett objekt med recept'], varningar: [] };
  const upp = losUppArv(raa);
  const recept = upp.recept;
  const giltiga = {}, fel = upp.fel.slice(), varningar = [];
  for (const id of Object.keys(recept)) {
    const r = valideraReceptFull(id, recept[id], val);
    varningar.push(...r.varningar);
    if (r.fel.length) fel.push(...r.fel); else giltiga[id] = recept[id];
  }
  return { giltiga, fel, varningar };
}

// Varningarna som läsbar text. Tom sträng när inget finns att varna för.
export function varningText(varningar) {
  if (!varningar || !varningar.length) return '';
  return 'Varningar i recept (' + varningar.length + '):\n' + varningar.join('\n');
}

// Felen som läsbar text för felrutan. Tom sträng när inget är fel.
export function felText(fel) {
  if (!fel || !fel.length) return '';
  return 'Trasiga recept (' + fel.length + ' fel):\n' + fel.join('\n');
}

// Granskningsstatus per tecken. Status hålls skild från receptet och sätts av granskare.
export const STATUSAR = ['utkast', 'granskat', 'godkant', 'underkant'];
// Besluten som kan stå i historiken för ett tecken.
export const BESLUT = ['godkant', 'underkant', 'omgranskning', 'mun-ok', 'mun-underkant'];
const ISODATUM = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const egen = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const ejTom = (x) => typeof x === 'string' && x.trim().length > 0;

function giltigtDatum(d) {
  if (typeof d !== 'string' || !ISODATUM.test(d)) return false;
  const t = new Date(d + 'T00:00:00Z');
  return !isNaN(t) && t.toISOString().slice(0, 10) === d;
}

export function valideraGranskning(granskning, recept) {
  const fel = [];
  if (!granskning || typeof granskning !== 'object' || ARRAYFORM(granskning)) return ['(granskning): måste vara ett objekt'];
  if (granskning.version !== 1) fel.push('(granskning).version: måste vara 1, fick ' + visa(granskning.version));
  const poster = granskning.tecken;
  if (!poster || typeof poster !== 'object' || ARRAYFORM(poster)) return fel.concat(['(granskning).tecken: måste vara ett objekt med en post per tecken']);
  const r = recept && typeof recept === 'object' ? recept : {};
  for (const id of Object.keys(r)) {
    if (!egen(poster, id)) fel.push(id + ': saknar granskningspost');
  }
  for (const id of Object.keys(poster)) {
    const f = (falt, text) => fel.push(id + ': granskning.' + falt + ': ' + text);
    if (!egen(r, id)) { fel.push(id + ': granskningspost för tecken som inte finns i tecken.json'); continue; }
    const p = poster[id];
    if (!p || typeof p !== 'object' || ARRAYFORM(p)) { fel.push(id + ': granskningsposten måste vara ett objekt'); continue; }
    if (typeof p.status !== 'string' || STATUSAR.indexOf(p.status) < 0) f('status', 'okänd status ' + visa(p.status) + ' (tillåtna: ' + STATUSAR.join(', ') + ')');
    else if (p.status !== 'utkast') {
      if (!ejTom(p.av)) f('av', 'måste anges för ' + p.status + ', fick ' + visa(p.av));
      if (!giltigtDatum(p.datum)) f('datum', 'måste vara ett datum ÅÅÅÅ-MM-DD för ' + p.status + ', fick ' + visa(p.datum));
    }
    if (egen(p, 'kommentar') && typeof p.kommentar !== 'string') f('kommentar', 'måste vara en sträng, fick ' + visa(p.kommentar));
    else if (p.status === 'underkant' && !ejTom(p.kommentar)) f('kommentar', 'måste anges för underkant');
    // Valfria fält. Poster utan dem är fortfarande giltiga.
    if (egen(p, 'omgranskas') && !ejTom(p.omgranskas)) f('omgranskas', 'måste vara granskarens namn, fick ' + visa(p.omgranskas));
    if (egen(p, 'mun')) {
      const m = p.mun;
      if (!m || typeof m !== 'object' || ARRAYFORM(m)) f('mun', 'måste vara ett objekt { ok, kommentar }, fick ' + visa(m));
      else {
        if (typeof m.ok !== 'boolean') f('mun.ok', 'måste vara true eller false, fick ' + visa(m.ok));
        if (egen(m, 'kommentar') && typeof m.kommentar !== 'string') f('mun.kommentar', 'måste vara en sträng, fick ' + visa(m.kommentar));
        else if (m.ok === false && !ejTom(m.kommentar)) f('mun.kommentar', 'måste anges när munnen inte är ok');
        if (egen(m, 'av') && !ejTom(m.av)) f('mun.av', 'måste vara ett namn, fick ' + visa(m.av));
        if (egen(m, 'datum') && !giltigtDatum(m.datum)) f('mun.datum', 'måste vara ett datum ÅÅÅÅ-MM-DD, fick ' + visa(m.datum));
      }
    }
    if (egen(p, 'historik')) {
      if (!ARRAYFORM(p.historik)) f('historik', 'måste vara en lista, fick ' + visa(p.historik));
      else p.historik.forEach((h, i) => {
        const hf = (falt, text) => f('historik[' + i + ']' + (falt ? '.' + falt : ''), text);
        if (!h || typeof h !== 'object' || ARRAYFORM(h)) return hf('', 'måste vara ett objekt');
        if (!ejTom(h.vem)) hf('vem', 'måste anges, fick ' + visa(h.vem));
        if (!giltigtDatum(h.nar)) hf('nar', 'måste vara ett datum ÅÅÅÅ-MM-DD, fick ' + visa(h.nar));
        if (typeof h.beslut !== 'string' || BESLUT.indexOf(h.beslut) < 0) hf('beslut', 'okänt beslut ' + visa(h.beslut) + ' (tillåtna: ' + BESLUT.join(', ') + ')');
        if (egen(h, 'kommentar') && typeof h.kommentar !== 'string') hf('kommentar', 'måste vara en sträng, fick ' + visa(h.kommentar));
      });
    }
  }
  return fel;
}

// Etiketten som visas på tecknet, t.ex. 'Utkast, maskinomvandlat, ogranskat'.
const ETIKETT = { utkast: 'Utkast, maskinomvandlat, ogranskat', granskat: 'Granskat – inte godkänt än', godkant: 'Godkänt', underkant: 'Underkänt – behöver ändras' };
export function statusEtikett(granskning, id) {
  const p = granskning && granskning.tecken && egen(granskning.tecken, id) ? granskning.tecken[id] : null;
  return p && egen(ETIKETT, p.status) ? ETIKETT[p.status] : ETIKETT.utkast;
}
