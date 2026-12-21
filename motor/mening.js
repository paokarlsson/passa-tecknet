/* Meningar: en lista av tecken plus spår för ansikte, huvud och blick över hela meningen.
 * Formatet beskrivs i docs/meningsformat.md.
 *
 *   { id, svenska, niva?, tecken: [id…], ansikte?: [spann], huvud?: [spann], blick?: [spann] }
 *   spann = { lage, fran, till }   (fran och till är index i tecken, till ingår)
 *
 * niva (heltal 1–10) är den högsta nivån bland meningens tecken enligt data/omfang.json.
 * ansikte tar lägen ur BRYNLAGE, huvud ur HUVUDLAGE och blick ur BLICKLAGE.
 * Ett tecken kan också vara { id, stall, plats } (ställer referenten stall på platsen) eller
 * { id, referent } (pekar på en referent som ställts tidigare). Platserna finns i PLATSER.
 * Ett riktat verb är { id, fran, till } med två platser; handen går från den ena till den andra.
 * paus?: [{ fore, tid }] ger en paus före tecknet fore; slut?: sekunder extra håll på sista
 * tecknet. Utan angivelse gäller PAUS före sista tecknet (minst tre tecken) och SLUT.
 * rollbyte?: [{ plats, fran, till }] vrider överkroppen (kropp) och blicken mot platsens sida
 * under spannet och tillbaka efteråt. Tidslinjen får rollbyte = [{ plats, fran, till, a, b, kropp, blick }].
 * Ett element i tecken kan vara { bokstavera: "ALMA" }: ordet bokstaveras med handalfabetet.
 * Delen räknas som ett element (ett index) i spann och pauser; delar[i] får bokstaver och
 * bokstavDelar, och tidslinjen får bokstaverade = [{ index, ord, bokstaver }].
 */
import { GRUNDFIGUR, BRYNLAGE, HUVUDLAGE, BLICKLAGE, KROPPLAGE, poseVid, kedja, frasHuvud, platsPunkt } from './engine.js';
import { bokstavsRecept, bokstaverSomSaknas } from './bokstavera.js';

export const RAMP = 0.12;                       // tonas in och ut som tecknens egna spår
/** Meningens spår: vilken lägestabell i motorn de tar lägen ur och vilket spår i tidslinjen de styr. */
export const SPAR = {
  ansikte: { tabell: 'BRYNLAGE', falt: 'bryn', neutral: 'neutral' },
  huvud: { tabell: 'HUVUDLAGE', falt: 'huvud', neutral: 'neutral' },
  blick: { tabell: 'BLICKLAGE', falt: 'blick', neutral: 'betraktare' },
};
const TABELLER = { BRYNLAGE, HUVUDLAGE, BLICKLAGE };

function receptUr(val) {
  if (!val || !val.recept) throw new TypeError('mening: recepten saknas (val.recept, innehållet i data/tecken.json)');
  return val.recept;
}
const egen = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const heltal = (x) => typeof x === 'number' && Number.isInteger(x);
// Rytm. Standard är en kort paus före sista tecknet (sista frasen) när meningen har minst
// tre tecken, och ett lite längre håll på sista tecknet.
export const PAUS = 0.15, SLUT = 0.25, MAXPAUS = 1, MAXSLUT = 1;
const giltigTid = (x, max, nollOk) => typeof x === 'number' && Number.isFinite(x) && (nollOk ? x >= 0 : x > 0) && x <= max;
/** Pauserna och slutet som gäller för meningen, med standardvärden när inget anges. */
export function rytm(m) {
  const n = m.tecken.length;
  const paus = m.paus !== undefined ? m.paus.map((p) => ({ fore: p.fore, tid: p.tid }))
    : n >= 3 ? [{ fore: n - 1, tid: PAUS }] : [];
  return { paus: paus.sort((a, b) => a.fore - b.fore), slut: m.slut !== undefined ? m.slut : SLUT };
}
// Skjuter allt efter tiden c framåt med d sekunder. Händerna får en extra nyckel så att de
// står still i c under hela pausen; övriga spår sträcks ut över pausen.
function forskjut(tl, c, d) {
  if (!(d > 0)) return;
  const flytta = (t) => (t > c + 1e-9 ? t + d : t);
  const spar = (arr, hand) => {
    if (!Array.isArray(arr)) return arr;
    const ut = arr.map((n) => Object.assign({}, n, { t: flytta(n.t) }));
    if (hand) {
      const p = poseVid(arr, c);
      const still = Object.assign({}, p, { t: c, mjuk: 'io' });
      if (!arr.some((n) => Math.abs(n.t - c) < 1e-9)) ut.push(still);
      ut.push(Object.assign({}, still, { t: c + d }));
      ut.sort((x, y) => x.t - y.t);
    }
    if (Array.isArray(arr.svang)) ut.svang = arr.svang.map((s) => Object.assign({}, s, { a: flytta(s.a), b: flytta(s.b) }));
    return ut;
  };
  for (const f of ['H', 'V']) tl[f] = spar(tl[f], true);
  for (const f of ['mun', 'bryn', 'huvud', 'blick']) tl[f] = spar(tl[f]);
  if (Array.isArray(tl.kropp)) tl.kropp = spar(tl.kropp);
  const flyttaDel = (del) => Object.assign({}, del, { start: flytta(del.start), slagStart: flytta(del.slagStart), slagSlut: flytta(del.slagSlut) },
    del.bokstavDelar ? { bokstavDelar: del.bokstavDelar.map(flyttaDel) } : {});
  tl.delar = tl.delar.map(flyttaDel);
  tl.slagStart = flytta(tl.slagStart);
  tl.slagSlut = flytta(tl.slagSlut);
  tl.total += d;
}

// Platser i rummet framför tecknaren, ur TECKNARENS synvinkel som i receptens håll
// (vänster = +x, fram = +z). Riktningen är en enhetsvektor från bröstet ut mot platsen.
const r2 = Math.SQRT1_2;
export const PLATSER = {
  vanster: [1, 0, 0],
  hoger: [-1, 0, 0],
  fram: [0, 0, 1],
  'fram-vanster': [r2, 0, r2],
  'fram-hoger': [-r2, 0, r2],
};
// Ett tecken i listan är ett id eller { id, stall?, plats?, referent? }.
const teckenId = (t) => (t && typeof t === 'object' && !Array.isArray(t) ? t.id : t);
// En bokstaverad del är { bokstavera: "ALMA" } och byggs med motor/bokstavera.js.
const arBokstaverad = (t) => !!t && typeof t === 'object' && !Array.isArray(t) && egen(t, 'bokstavera');

/**
 * Returnerar en lista med fel (tom när meningen är giltig).
 * val.recept är recepten (data/tecken.json) och val.alfabet handalfabetet (data/handalfabet.json),
 * som behövs när meningen har bokstaverade delar.
 */
export function valideraMening(m, val) {
  const recept = receptUr(val), fel = [];
  if (!m || typeof m !== 'object' || Array.isArray(m)) return ['mening: måste vara ett objekt'];
  const namn = typeof m.id === 'string' && m.id ? m.id : '(utan id)';
  const f = (s) => fel.push(namn + ': ' + s);
  if (typeof m.id !== 'string' || !m.id) f('id: måste vara en icke-tom text');
  if (typeof m.svenska !== 'string' || !m.svenska) f('svenska: måste vara en icke-tom text');
  if (!Array.isArray(m.tecken) || !m.tecken.length) {
    f('tecken: måste vara en lista med minst ett tecken-id');
  } else {
    const placerade = new Set();
    m.tecken.forEach((t, i) => {
      if (arBokstaverad(t)) {
        const v = `tecken[${i}]`;
        for (const k of Object.keys(t)) if (k !== 'bokstavera') f(`${v}.${k}: okänt fält (en bokstaverad del har bara bokstavera)`);
        if (typeof t.bokstavera !== 'string' || !t.bokstavera.trim()) f(`${v}.bokstavera: måste vara en icke-tom text`);
        else if (!val.alfabet) f(`${v}.bokstavera: handalfabetet saknas (val.alfabet, innehållet i data/handalfabet.json)`);
        else {
          const saknas = bokstaverSomSaknas(t.bokstavera, val.alfabet);
          if (saknas.length) f(`${v}.bokstavera: handform saknas för ${saknas.join(', ')} i handalfabetet`);
        }
        return;
      }
      const id = teckenId(t);
      if (typeof id !== 'string' || !egen(recept, id)) f(`tecken[${i}]: okänt tecken-id "${id}" (finns inte i tecken.json)`);
      if (!t || typeof t !== 'object' || Array.isArray(t)) return;
      const v = `tecken[${i}]`;
      for (const k of Object.keys(t)) {
        if (!['id', 'stall', 'plats', 'referent', 'fran', 'till'].includes(k)) f(`${v}.${k}: okänt fält`);
      }
      // Riktat verb, { id, fran: plats, till: plats }.
      if (t.fran !== undefined || t.till !== undefined) {
        for (const k of ['fran', 'till']) {
          if (typeof t[k] !== 'string' || !egen(PLATSER, t[k])) {
            f(`${v}.${k}: okänd plats "${t[k]}", tillåtna är ${Object.keys(PLATSER).join(', ')}`);
          }
        }
        if (t.stall !== undefined || t.plats !== undefined || t.referent !== undefined) {
          f(`${v}: ett riktat verb (fran och till) kan inte också ha stall, plats eller referent`);
        }
        return;
      }
      if (t.stall !== undefined || t.plats !== undefined) {
        if (typeof t.stall !== 'string' || !t.stall) f(`${v}.stall: måste vara ett icke-tomt referentnamn när plats anges`);
        if (typeof t.plats !== 'string' || !egen(PLATSER, t.plats)) {
          f(`${v}.plats: okänd plats "${t.plats}", tillåtna är ${Object.keys(PLATSER).join(', ')}`);
        }
        if (t.referent !== undefined) f(`${v}: ange antingen stall och plats eller referent, inte båda`);
        if (typeof t.stall === 'string' && t.stall) placerade.add(t.stall);
      } else if (t.referent !== undefined) {
        if (typeof t.referent !== 'string' || !t.referent) f(`${v}.referent: måste vara ett icke-tomt referentnamn`);
        else if (!placerade.has(t.referent)) f(`${v}.referent: okänd referent "${t.referent}" (har inte ställts på någon plats tidigare i meningen)`);
      }
    });
  }
  const n = Array.isArray(m.tecken) ? m.tecken.length : 0;
  for (const k of Object.keys(m)) {
    if (!['id', 'svenska', 'niva', 'tecken', 'ansikte', 'huvud', 'blick', 'paus', 'slut', 'rollbyte'].includes(k)) f(`${k}: okänt fält`);
  }
  // niva = meningens nivå i trappan i data/omfang.json, heltal 1–10.
  if (m.niva !== undefined && (!heltal(m.niva) || m.niva < 1 || m.niva > 10)) {
    f(`niva: måste vara ett heltal 1–10, fick ${m.niva}`);
  }
  // rollbyte = [{ plats, fran, till }]: figuren citerar den som står på platsen.
  if (m.rollbyte !== undefined) {
    if (!Array.isArray(m.rollbyte)) f('rollbyte: måste vara en lista med { plats, fran, till }');
    else {
      const giltiga = [];
      m.rollbyte.forEach((s, i) => {
        const v = `rollbyte[${i}]`;
        if (!s || typeof s !== 'object' || Array.isArray(s)) { f(`${v}: måste vara ett objekt { plats, fran, till }`); return; }
        for (const k of Object.keys(s)) if (!['plats', 'fran', 'till'].includes(k)) f(`${v}.${k}: okänt fält`);
        let ok = true;
        if (typeof s.plats !== 'string' || !egen(PLATSER, s.plats)) {
          f(`${v}.plats: okänd plats "${s.plats}", tillåtna är ${Object.keys(PLATSER).join(', ')}`); ok = false;
        }
        if (!heltal(s.fran) || !heltal(s.till)) {
          f(`${v}: fran och till måste vara heltal, fick ${s.fran} och ${s.till}`); ok = false;
        } else if (s.fran < 0 || s.till >= n || s.fran > s.till) {
          f(`${v}: spannet ${s.fran}–${s.till} ligger utanför meningen (index 0–${n - 1}, fran ≤ till)`); ok = false;
        }
        if (ok) giltiga.push({ s, i });
      });
      giltiga.sort((a, b) => a.s.fran - b.s.fran);
      for (let j = 1; j < giltiga.length; j++) {
        if (giltiga[j].s.fran <= giltiga[j - 1].s.till) f(`rollbyte[${giltiga[j].i}]: överlappar rollbyte[${giltiga[j - 1].i}]`);
      }
      if (Array.isArray(m.blick)) {
        for (const { s, i } of giltiga) {
          m.blick.forEach((b, j) => {
            if (b && heltal(b.fran) && heltal(b.till) && b.fran <= s.till && b.till >= s.fran) f(`rollbyte[${i}]: överlappar blick[${j}] (rollbytet styr blicken)`);
          });
        }
      }
    }
  }
  // paus = [{ fore: i, tid }] mellan tecken i − 1 och i; slut = extra håll på sista tecknet.
  if (m.paus !== undefined) {
    if (!Array.isArray(m.paus)) f('paus: måste vara en lista med { fore, tid }');
    else {
      const sedda = new Set();
      m.paus.forEach((p, i) => {
        const v = `paus[${i}]`;
        if (!p || typeof p !== 'object' || Array.isArray(p)) { f(`${v}: måste vara ett objekt { fore, tid }`); return; }
        for (const k of Object.keys(p)) if (!['fore', 'tid'].includes(k)) f(`${v}.${k}: okänt fält`);
        if (!heltal(p.fore) || p.fore < 1 || p.fore >= n) {
          f(`${v}.fore: måste vara ett heltal 1–${n - 1} (pausen ligger före tecknet med det indexet), fick ${p.fore}`);
        } else if (sedda.has(p.fore)) f(`${v}.fore: det finns redan en paus före tecken ${p.fore}`);
        else sedda.add(p.fore);
        if (!giltigTid(p.tid, MAXPAUS, false)) f(`${v}.tid: måste vara ett tal större än 0 och högst ${MAXPAUS} sekunder, fick ${p.tid}`);
      });
    }
  }
  if (m.slut !== undefined && !giltigTid(m.slut, MAXSLUT, true)) {
    f(`slut: måste vara ett tal 0–${MAXSLUT} sekunder, fick ${m.slut}`);
  }
  for (const [spar, def] of Object.entries(SPAR)) {
    if (m[spar] === undefined) continue;
    if (!Array.isArray(m[spar])) { f(`${spar}: måste vara en lista med spann`); continue; }
    const tabell = TABELLER[def.tabell], giltiga = [];
    m[spar].forEach((s, i) => {
      const v = `${spar}[${i}]`;
      if (!s || typeof s !== 'object') { f(`${v}: måste vara ett objekt { lage, fran, till }`); return; }
      let ok = true;
      if (typeof s.lage !== 'string' || !egen(tabell, s.lage)) {
        f(`${v}.lage: okänt läge "${s.lage}", tillåtna är ${Object.keys(tabell).join(', ')}`); ok = false;
      }
      if (!heltal(s.fran) || !heltal(s.till)) {
        f(`${v}: fran och till måste vara heltal, fick ${s.fran} och ${s.till}`); ok = false;
      } else if (s.fran < 0 || s.till >= n || s.fran > s.till) {
        f(`${v}: spannet ${s.fran}–${s.till} ligger utanför meningen (index 0–${n - 1}, fran ≤ till)`); ok = false;
      }
      if (ok) giltiga.push({ s, i });
    });
    giltiga.sort((a, b) => a.s.fran - b.s.fran);
    for (let j = 1; j < giltiga.length; j++) {
      if (giltiga[j].s.fran <= giltiga[j - 1].s.till) f(`${spar}[${giltiga[j].i}]: överlappar ${spar}[${giltiga[j - 1].i}]`);
    }
  }
  return fel;
}

/** Validerar en lista eller ett { meningar: [...] }-objekt. Returnerar alla fel. */
export function valideraAlla(lista, val) {
  const ms = Array.isArray(lista) ? lista : (lista && lista.meningar) || [];
  const fel = [], sedda = new Set();
  ms.forEach((m) => {
    fel.push(...valideraMening(m, val));
    if (m && typeof m.id === 'string') {
      if (sedda.has(m.id)) fel.push(m.id + ': id finns redan');
      sedda.add(m.id);
    }
  });
  return fel;
}

// Senaste nyckelns läge vid t (stegvis; räcker för kanterna kring ett spann).
function lageVid(spar, t, neutral) {
  let p = neutral;
  for (const n of spar) if (n.t <= t + 1e-9) p = n.p;
  return p;
}
// Ersätter spåret inom [a − RAMP, b + RAMP] med läget p för varje spann.
function lagg(spar, spann, neutral) {
  let ut = spar.slice();
  for (const { a, b, p } of spann) {
    const fore = lageVid(ut, a - RAMP, neutral), efter = lageVid(ut, b + RAMP, neutral);
    ut = ut.filter((n) => n.t < a - RAMP - 1e-9 || n.t > b + RAMP + 1e-9);
    ut.push({ t: Math.max(0, a - RAMP), p: fore }, { t: a, p }, { t: b, p }, { t: b + RAMP, p: efter });
    ut.sort((x, y) => x.t - y.t);
  }
  return ut;
}

/**
 * Bygger meningens tidslinje: tecknen kedjas (kedja) och spåren läggs ovanpå.
 * Ett spann gäller från tecknet frans slagstart till tecknet tills slagslut.
 * Huvudets rörelselägen (nick, skaka) byggs med frasHuvud och läggs i huvud.svang.
 * val: recept och alfabet som i valideraMening, figur (figuren som tecknar) och kedjans val.
 * Kastar ett fel med alla valideringsfel om meningen är ogiltig.
 * Returnerar kedjans tidslinje med mening (id) och spann = { ansikte, huvud, blick } i sekunder.
 */
export function tidslinje(m, val) {
  const fel = valideraMening(m, val);
  if (fel.length) throw new Error('Ogiltig mening:\n' + fel.join('\n'));
  const recept = receptUr(val), figur = val.figur || GRUNDFIGUR;
  // En bokstaverad del blir ett recept per bokstav. omrade[i] = [första, sista] receptindex
  // för meningens element i; efter kedjan slås bokstävernas delar ihop till en del per element.
  const kedjeLista = [], omrade = [], bokstaverade = [];
  m.tecken.forEach((t, i) => {
    const forsta = kedjeLista.length;
    if (arBokstaverad(t)) {
      const r = bokstavsRecept(t.bokstavera, val.alfabet, val);
      kedjeLista.push(...r);
      bokstaverade.push({ index: i, ord: t.bokstavera, bokstaver: r.map((x) => x.ord) });
    } else kedjeLista.push(recept[teckenId(t)]);
    omrade.push([forsta, kedjeLista.length - 1]);
  });
  // Listan med ett recept per element (första bokstaven för en bokstaverad del), för C8 nedan.
  const lista = omrade.map(([a]) => kedjeLista[a]);
  // Pekningar på en plats får handens mål ersatt av platsens punkt (Tecken.platsPunkt).
  const karta0 = {}, riktningar = {};
  m.tecken.forEach((t, i) => {
    if (!t || typeof t !== 'object' || arBokstaverad(t)) return;
    if (t.stall !== undefined) karta0[t.stall] = t.plats;
    const plats = t.stall !== undefined ? t.plats : t.referent !== undefined ? karta0[t.referent] : null;
    if (plats) riktningar[omrade[i][0]] = PLATSER[plats];
  });
  const tl = kedja(kedjeLista, Object.assign({}, val, { platser: riktningar }));
  if (kedjeLista.length !== m.tecken.length) {
    const alla = tl.delar;
    tl.delar = omrade.map(([a, b], i) => {
      if (a === b && !arBokstaverad(m.tecken[i])) return alla[a];
      const bitar = alla.slice(a, b + 1);
      return { ord: m.tecken[i].bokstavera, start: bitar[0].start, slagStart: bitar[0].slagStart,
        slagSlut: bitar[bitar.length - 1].slagSlut, bokstaver: bitar.map((d) => d.ord), bokstavDelar: bitar };
    });
  }
  // Pauser läggs i slutet av föregående tecknets håll, innan övergången börjar.
  // Det förlängda slutet läggs direkt efter sista tecknets slag, så att hållet varar längre.
  const ry = rytm(m);
  for (const p of ry.paus.slice().reverse()) forskjut(tl, tl.delar[p.fore].start - tl.overgang, p.tid);
  forskjut(tl, tl.delar[tl.delar.length - 1].slagSlut, ry.slut);
  tl.rytm = ry;
  // Riktade verb flyttar högerhanden från platsen fran till platsen till under slaget.
  const riktade = [];
  m.tecken.forEach((t, i) => {
    if (!t || typeof t !== 'object' || t.fran === undefined) return;
    const del = tl.delar[i];
    const P1 = platsPunkt(PLATSER[t.fran], figur), P2 = platsPunkt(PLATSER[t.till], figur);
    tl.H = riktaSlag(tl.H, del.slagStart, del.slagSlut, P1, P2);
    del.riktning = { fran: t.fran, till: t.till, franPunkt: P1, tillPunkt: P2 };
    riktade.push({ index: i, id: t.id, fran: t.fran, till: t.till, franPunkt: P1, tillPunkt: P2 });
  });
  // Varje tecken som ställer eller pekar på en referent får platsens namn och riktning.
  const karta = {}, platser = [];
  m.tecken.forEach((t, i) => {
    if (!t || typeof t !== 'object') return;
    let ref, plats;
    if (t.stall !== undefined) { ref = t.stall; plats = t.plats; karta[ref] = plats; }
    else if (t.referent !== undefined) { ref = t.referent; plats = karta[ref]; }
    else return;
    const p = { index: i, id: t.id, referent: ref, plats, riktning: PLATSER[plats].slice(), punkt: platsPunkt(PLATSER[plats], figur) };
    platser.push(p);
    if (tl.delar && tl.delar[i]) tl.delar[i].plats = { referent: ref, plats, riktning: p.riktning.slice() };
  });
  const spann = { ansikte: [], huvud: [], blick: [] };
  for (const [spar, def] of Object.entries(SPAR)) {
    const tabell = TABELLER[def.tabell], neutral = tabell[def.neutral];
    const tid = (m[spar] || []).map((s) => ({
      lage: s.lage, fran: s.fran, till: s.till,
      a: tl.delar[s.fran].slagStart, b: tl.delar[s.till].slagSlut,
    }));
    spann[spar] = tid;
    const statiska = tid.filter((s) => !tabell[s.lage].rorelse).map((s) => ({ a: s.a, b: s.b, p: tabell[s.lage] }));
    const svang = (tl[def.falt] && tl[def.falt].svang) || [];
    const nytt = lagg(tl[def.falt] || [], statiska, neutral);
    if (spar === 'huvud') {
      nytt.svang = svang.slice();
      tid.filter((s) => tabell[s.lage].rorelse).forEach((s) => {
        // C8 bygger frasrörelsen; vi tar dess täthet och lägger den på kedjans tider.
        const fras = frasHuvud(lista.slice(s.fran, s.till + 1), s.lage, { figur });
        const r = fras.svang[0];
        const tathet = r ? r.perioder / Math.max(1e-6, r.b - r.a) : 2.5 / 0.8;
        const perioder = Math.max(r ? Math.min(r.perioder, 2.5) : 2.5, Math.round((s.b - s.a) * tathet) + 0.5);
        nytt.svang = nytt.svang.filter((x) => x.b <= s.a || x.a >= s.b);
        nytt.svang.push({ rorelse: tabell[s.lage].rorelse, a: s.a, b: s.b, perioder, ton: r ? r.ton : 0.15 });
      });
    }
    tl[def.falt] = nytt;
  }
  // Rollbyte. Överkroppen vrids och blicken vänds mot platsens sida under spannet
  // och går tillbaka efteråt (tonas som övriga spann).
  const rollbyte = (m.rollbyte || []).map((s) => {
    const lage = rollLage(s.plats);
    return { plats: s.plats, fran: s.fran, till: s.till, a: tl.delar[s.fran].slagStart, b: tl.delar[s.till].slagSlut, kropp: lage.kropp, blick: lage.blick };
  });
  if (rollbyte.length) {
    const kn = KROPPLAGE.neutral;
    tl.kropp = lagg(Array.isArray(tl.kropp) && tl.kropp.length ? tl.kropp : [{ t: 0, p: kn }],
      rollbyte.map((s) => ({ a: s.a, b: s.b, p: s.kropp })), kn);
    tl.blick = lagg(tl.blick || [], rollbyte.map((s) => ({ a: s.a, b: s.b, p: s.blick })), BLICKLAGE.betraktare);
  }
  tl.rollbyte = rollbyte;
  tl.mening = m.id;
  tl.spann = spann;
  tl.platser = platser;
  tl.riktade = riktade;
  tl.bokstaverade = bokstaverade;
  return tl;
}

// Flyttar handspåret H så att handen står i P1 vid slagstart a och i P2 vid slagslut b.
// Tecknets egen rörelse behålls som avvikelse från den raka linjen. Hållet direkt efter b
// (nycklar där handen står kvar i slagets slutpunkt) flyttas med, så att handen stannar vid P2.
function riktaSlag(H0, a, b, P1, P2) {
  const pose = (t) => poseVid(H0, t);
  const H = H0.map((n) => Object.assign({}, n));
  for (const t of [a, b]) {
    if (!H.some((n) => Math.abs(n.t - t) < 1e-6)) H.push(Object.assign({}, pose(t), { t, mjuk: 'io' }));
  }
  H.sort((x, y) => x.t - y.t);
  const Wa = pose(a).W, Wb = pose(b).W;
  const lerp = (p, q, s) => p.map((x, k) => x + (q[k] - x) * s);
  const kvar = (n) => Math.hypot(n.W[0] - Wb[0], n.W[1] - Wb[1], n.W[2] - Wb[2]) < 1e-4;
  let haller = true;
  for (const n of H) {
    if (n.t < a - 1e-6) continue;
    if (n.t > b + 1e-6) {
      if (!haller || !kvar(n)) { haller = false; continue; }
    }
    const s = n.t >= b ? 1 : (n.t - a) / Math.max(1e-6, b - a);
    const mal = lerp(P1, P2, s), rak = lerp(Wa, Wb, s);
    n.W = n.W.map((x, k) => x + mal[k] - rak[k]);
  }
  return H;
}

// Kropps- och blickläget för ett rollbyte mot platsen. Platsens x (+ = tecknarens vänster)
// ger vridningens tecken, med samma storlek som KROPPLAGE vrid-vanster. Blicken anges i
// världens x som blickVid (handBlick) räknar, så + är också tecknarens vänster.
const ROLL_BLICK = 0.85;
export function rollLage(plats) {
  const r = PLATSER[plats], vrid = KROPPLAGE['vrid-vanster'].vrid * r[0];
  return { kropp: { luta: 0, vrid, axlar: 0 }, blick: { x: ROLL_BLICK * r[0], y: 0 } };
}
