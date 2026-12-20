// Lexikonkontroll (B27): översätter lexikonets transkription till förväntade receptfält
// och jämför med ett recept.
// Källa: Svenskt teckenspråkslexikon, Stockholms universitet (teckensprakslexikon.su.se),
// CC BY-NC-SA 4.0. Alla tecken är ogranskade utkast tills döva granskare godkänt dem.
//
// tolka(transkription, symboler) delar transkriptionen i kodpunkter och slår upp varje
// kodpunkt i data/lexikon/symboler.json (B25, B26). Attityden (riktad/vänd) har ännu
// inga rader i symboler.json, så den översätts med tabellen ATTITYD nedan enligt
// teamets val i docs/receptformat.md (B24). Finns en rad i symboler.json med token
// 'rikt' eller 'vrid' går den före tabellen.
//
// Transkriptionens ordning (SU): [läge [relation] [attityd]] handform attityd
// [interaktion] [rörelse ...]. Kommer två handformer före första kontakt eller rörelse
// är den första passiva handen (V) som läge, och den aktiva handen har kontakt mot 'andra'.
//
// Resultat från tolka():
//   { H: { form, rikt, vrid }, V: { form, rikt, vrid } | null,
//     lage, relation, kontakt (bool), rorelse: [{ typ, hall: [], u, w }],
//     luckor: [{ kod, lucka, namn }], okanda: [kod] }
// jamfor(recept, forvantat) ger en lista { falt, forvantat, faktiskt }. Fält som receptets
// 'avvikelse' motiverar (en sträng motiverar hela receptet, ett objekt per fält) hoppas över.

// Attityd enligt Unicode-tabellen för lexikonets transkription (zrajm/teckentranskription).
export const ATTITYD = Object.freeze({
  'U+10C934': { rikt: 'fram' },
  'U+10C935': { rikt: 'upp' },
  'U+10C953': { rikt: 'vänster' },
  'U+10C954': { rikt: 'höger' },
  'U+10C955': { rikt: 'in' },
  'U+10C956': { rikt: 'ned' },
  'U+10C936': { vrid: 'vänster' },
  'U+10C937': { vrid: 'fram' },
  'U+10C938': { vrid: 'upp' },
  'U+10C957': { vrid: 'höger' },
  'U+10C958': { vrid: 'in' },
  'U+10C959': { vrid: 'ned' },
});

// Kontaktpunkter i motorn som hör till ett lexikonläge (t.ex. 'vid sidan av pannan').
export const LAGEFAMILJ = Object.freeze({
  panna: ['panna', 'pannsida', 'tinning'],
  kind: ['kind'],
  öra: ['öra', 'tinning'],
  mun: ['mun'],
  haka: ['haka'],
  andra: ['andra'],
  neutral: ['neutral', 'neutralhög', 'neutralmitt', 'neutrallåg'],
});

export const kodpunkt = (c) => 'U+' + c.codePointAt(0).toString(16).toUpperCase();

// Lexikonet beskriver tecknarens höger/vänster; motorn speglar V-handen.
const SPEGEL = { höger: 'vänster', vänster: 'höger' };
const spegla = (v) => SPEGEL[v] ?? v;

// Dominerande värde i ett receptfält (strängar eller listor som ['upp','upp','vänster']).
export function dominant(v) {
  if (!Array.isArray(v)) return v;
  const antal = new Map();
  for (const x of v) antal.set(x, (antal.get(x) ?? 0) + 1);
  let bast;
  let max = 0;
  for (const [x, n] of antal) if (n > max) { bast = x; max = n; }
  return bast;
}

const lista = (v) => (v === undefined ? [] : Array.isArray(v) ? v : [v]);

export function tolka(transkription, symboler) {
  const rader = new Map();
  for (const r of symboler?.rader ?? []) rader.set(String(r.kod).toUpperCase(), r);
  const res = { H: null, V: null, lage: null, relation: null, kontakt: false, rorelse: [], luckor: [], okanda: [] };
  const hander = [];
  let lage = null;
  let fore = true; // före första kontakt eller rörelse
  let senast = null; // senaste rörelse (för modifikatorer)
  for (const c of [...String(transkription ?? '')]) {
    const kod = kodpunkt(c);
    const rad = rader.get(kod);
    const token = rad?.token ?? ATTITYD[kod];
    if (!token) {
      if (rad && rad.lucka) {
        res.luckor.push({ kod, lucka: rad.lucka, namn: rad.namn });
        if (rad.grupp === 'relation') res.relation = { kod, lucka: rad.lucka, namn: rad.namn };
      } else res.okanda.push(kod);
      continue;
    }
    if (rad?.grupp === 'relation') res.relation = { kod, token, namn: rad.namn };
    if (token.form !== undefined && fore) { hander.push({ form: token.form }); continue; }
    if ((token.rikt !== undefined || token.vrid !== undefined) && hander.length) {
      const h = hander[hander.length - 1];
      if (token.rikt !== undefined && h.rikt === undefined) h.rikt = token.rikt;
      if (token.vrid !== undefined && h.vrid === undefined) h.vrid = token.vrid;
      continue;
    }
    if (token['start.lage'] !== undefined && fore) { lage = token['start.lage']; continue; }
    if (token['start.kontakt'] !== undefined) { res.kontakt = true; fore = false; continue; }
    const typ = token['steg.typ'];
    const stegFalt = Object.keys(token).filter((k) => k.startsWith('steg.') && k !== 'steg.typ');
    if (typ === 'kontakt') { fore = false; continue; } // medial kontakt jämförs inte än
    if (typ !== undefined) {
      fore = false;
      const hall = lista(token['steg.hall']);
      // Flera 'förs ...' i rad är en sammansatt riktning ('framåt och åt höger').
      if (typ === 'för' && senast?.typ === 'för' && senast.slutford === false) {
        senast.hall.push(...hall);
      } else {
        senast = { typ, hall: [...hall], slutford: false };
        for (const k of stegFalt) if (k !== 'steg.hall') senast[k.slice(5)] = token[k];
        res.rorelse.push(senast);
      }
      continue;
    }
    if (stegFalt.length) {
      fore = false;
      if (!senast) { senast = { typ: undefined, hall: [], slutford: false }; res.rorelse.push(senast); }
      for (const k of stegFalt) {
        if (k === 'steg.hall') senast.hall.push(...lista(token[k]));
        else senast[k.slice(5)] = token[k];
      }
      continue;
    }
    res.okanda.push(kod);
  }
  for (const r of res.rorelse) delete r.slutford;
  if (hander.length >= 2) {
    const [v, h] = hander;
    res.V = { form: v.form, rikt: spegla(v.rikt), vrid: spegla(v.vrid) };
    res.H = h;
    res.lage = 'andra';
  } else {
    res.H = hander[0] ?? null;
    res.lage = lage ?? 'neutral';
  }
  return res;
}

function motiverad(avvikelse, falt) {
  if (typeof avvikelse === 'string') return avvikelse.trim() !== '';
  if (!avvikelse || typeof avvikelse !== 'object') return false;
  return Object.entries(avvikelse).some(([k, v]) =>
    typeof v === 'string' && v.trim() !== '' && (falt === k || falt.startsWith(k + '.') || falt.startsWith(k + '[')));
}

const iFamilj = (lage, varde) => varde !== undefined && (LAGEFAMILJ[lage] ?? [lage]).includes(varde);

export function jamfor(recept, forvantat) {
  const ut = [];
  const kolla = (falt, f, faktiskt, lika = (a, b) => a === b) => {
    if (f === undefined) return;
    if (!lika(f, faktiskt)) ut.push({ falt, forvantat: f, faktiskt });
  };
  const hand = (prefix, r, f) => {
    if (!f) return;
    kolla(prefix + 'form', f.form, r?.form);
    kolla(prefix + 'rikt', f.rikt, dominant(r?.rikt));
    kolla(prefix + 'vrid', f.vrid, dominant(r?.vrid));
  };
  hand('', recept, forvantat.H);
  if (forvantat.V) {
    if (!recept.V) ut.push({ falt: 'V', forvantat: 'passiv hand', faktiskt: undefined });
    else hand('V.', recept.V, forvantat.V);
  }
  const start = recept.start ?? {};
  if (forvantat.kontakt) {
    kolla('start.kontakt', forvantat.lage, start.kontakt, (l, v) => iFamilj(l, v));
  } else if (forvantat.lage === 'neutral') {
    if (start.lage !== undefined || start.kontakt !== undefined) {
      kolla('start.lage', 'neutral', start.lage, (l, v) => iFamilj(l, v));
    }
  } else {
    kolla('start.lage', forvantat.lage, start.lage ?? start.kontakt, (l, v) => iFamilj(l, v));
  }
  const steg = (recept.steg ?? []).filter((s) => s.typ !== 'håll');
  forvantat.rorelse.forEach((f, i) => {
    const s = steg[i];
    if (f.typ !== undefined) kolla(`steg[${i}].typ`, f.typ, s?.typ);
    if (!s || (f.typ !== undefined && s.typ !== f.typ)) return;
    const hall = lista(s.hall);
    for (const h of f.hall) if (!hall.includes(h)) ut.push({ falt: `steg[${i}].hall`, forvantat: h, faktiskt: s.hall });
    for (const k of Object.keys(f)) {
      if (k === 'typ' || k === 'hall') continue;
      kolla(`steg[${i}].${k}`, f[k], s[k]);
    }
  });
  return ut.filter((a) => !motiverad(recept.avvikelse, a.falt));
}
