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
//     kontaktMal: { mot, del } | null, medial (bool), luckfalt: [fält],
//     luckor: [{ kod, lucka, namn }], okanda: [kod] }
// kontaktMal (B27) är vad kontakten ska gå mot: läget ('panna', 'andra' ...) och handdelen
// när relationssymbolen anger den (token 'del'). medial = kontakt mitt i rörelsen
// (U+10C961), som i receptet blir ett steg av typen 'kontakt'. luckfalt listar fält vars
// symbol har lucka (t.ex. 'kontakt.del' när relationen är en lucka, 'rorelse' när en
// rörelsesymbol är en lucka); jamfor hoppar över dem i stället för att larma.
// jamfor(recept, forvantat) ger en lista { falt, forvantat, fick }. Fält som receptets
// 'avvikelse' motiverar (en sträng motiverar hela receptet, ett objekt per fält) hoppas över.
// B27: falt 'kontakt' (kontakt saknas eller går mot fel läge), 'kontakt.del' och 'riktning'
// (första rörelsestegets håll; för cirkel u/w jämförs som tidigare per steg).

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
  const res = { H: null, V: null, lage: null, relation: null, kontakt: false, rorelse: [], luckor: [], okanda: [],
    kontaktMal: null, medial: false, luckfalt: [] };
  const luckfalt = new Set();
  let del; // handdel ur relationssymbolen (token 'del' eller 'start.del')
  const hander = [];
  let lage = null;
  let fore = true; // före första kontakt eller rörelse
  let senast = null; // senaste rörelse (för modifikatorer)
  let forAttityd = {}; // B42: attityd som kommer före första handformen
  for (const c of [...String(transkription ?? '')]) {
    const kod = kodpunkt(c);
    const rad = rader.get(kod);
    // B42 (sprint 51): receptfalt är ett fält på receptnivå. Sprint 52 blev växelvis en token
    // ({ vaxelvis: true }); receptfalt läses kvar för äldre rader.
    const token = rad?.token ?? rad?.receptfalt ?? ATTITYD[kod];
    if (!token) {
      if (rad && rad.lucka) {
        res.luckor.push({ kod, lucka: rad.lucka, namn: rad.namn });
        if (rad.grupp === 'relation') { res.relation = { kod, lucka: rad.lucka, namn: rad.namn }; luckfalt.add('kontakt.del'); }
        if (rad.grupp === 'rorelse') luckfalt.add('rorelse');
        if (rad.grupp === 'kontakt') luckfalt.add('kontakt');
      } else res.okanda.push(kod);
      continue;
    }
    if (rad?.grupp === 'relation') {
      res.relation = { kod, token, namn: rad.namn };
      const d = token.del ?? token['start.del'] ?? token['steg.del'];
      if (d !== undefined) { del = d; continue; }
    }
    // B42 (sprint 50): attityd före första handformen hör till den handen (passiv hand i
    // lägesfältet, t.ex. igen: U+10C934 U+10C938 före V-handen).
    if (token.form !== undefined && fore) { hander.push({ form: token.form, ...forAttityd }); forAttityd = {}; continue; }
    // B42: handformen efter 'förändras' (U+10C986) är formbytets mål (vem: till vinkelhand).
    if (token.form !== undefined && senast?.typ === 'form' && senast.till === undefined) { senast.till = token.form; continue; }
    if ((token.rikt !== undefined || token.vrid !== undefined) && !hander.length && fore) {
      if (token.rikt !== undefined && forAttityd.rikt === undefined) forAttityd.rikt = token.rikt;
      if (token.vrid !== undefined && forAttityd.vrid === undefined) forAttityd.vrid = token.vrid;
      continue;
    }
    if ((token.rikt !== undefined || token.vrid !== undefined) && hander.length) {
      const h = hander[hander.length - 1];
      if (token.rikt !== undefined && h.rikt === undefined) h.rikt = token.rikt;
      if (token.vrid !== undefined && h.vrid === undefined) h.vrid = token.vrid;
      continue;
    }
    // B42 (sprint 51): interaktionsart växelvis (U+10C987, token { vaxelvis: true }) betyder att
    // händerna rör sig i motfas. Den är ingen rörelse i sig utan en egenskap hos tecknet.
    if (token.vaxelvis !== undefined) { res.vaxelvis = Boolean(token.vaxelvis); continue; }
    if (token['start.lage'] !== undefined && fore) { lage = token['start.lage']; continue; }
    if (token['start.kontakt'] !== undefined) { res.kontakt = true; fore = false; continue; }
    const typ = token['steg.typ'];
    const stegFalt = Object.keys(token).filter((k) => k.startsWith('steg.') && k !== 'steg.typ');
    if (typ === 'kontakt') { fore = false; res.medial = true; continue; } // jämförs som kontaktMal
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
      // Sprint 50 (testaren): en ensam tvåhandsmodifikator (t.ex. vad: konvergerar U+10C985) är
      // själv rörelsen 'händerna förs ihop/isär', alltså ett för-steg med tvahand.
      if (!senast) { senast = { typ: token['steg.tvahand'] !== undefined ? 'för' : undefined, hall: [], slutford: false }; res.rorelse.push(senast); }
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
  if (res.kontakt || res.medial) {
    res.kontaktMal = { mot: res.lage };
    if (del !== undefined) res.kontaktMal.del = del;
  }
  res.luckfalt = [...luckfalt];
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
  const lucka = new Set(forvantat.luckfalt ?? []);
  const kolla = (falt, f, fick, lika = (a, b) => a === b) => {
    if (f === undefined) return;
    if (!lika(f, fick)) ut.push({ falt, forvantat: f, fick });
  };
  const hand = (prefix, r, f) => {
    if (!f) return;
    kolla(prefix + 'form', f.form, r?.form);
    kolla(prefix + 'rikt', f.rikt, dominant(r?.rikt));
    kolla(prefix + 'vrid', f.vrid, dominant(r?.vrid));
  };
  hand('', recept, forvantat.H);
  if (forvantat.V) {
    if (!recept.V) ut.push({ falt: 'V', forvantat: 'passiv hand', fick: undefined });
    else hand('V.', recept.V, forvantat.V);
  }
  const start = recept.start ?? {};
  const allaSteg = recept.steg ?? [];
  const mal = forvantat.kontaktMal ?? (forvantat.kontakt ? { mot: forvantat.lage } : null);
  if (mal && !lucka.has('kontakt')) {
    // Kontakten finns i start (start.kontakt) eller som ett steg av typen 'kontakt' (mot/kontakt).
    const kandidater = [
      ...(start.kontakt !== undefined ? [{ mot: start.kontakt, del: start.del }] : []),
      ...allaSteg.filter((s) => s.typ === 'kontakt').map((s) => ({ mot: s.mot ?? s.kontakt, del: s.del })),
    ];
    const traff = kandidater.find((k) => iFamilj(mal.mot, k.mot));
    if (!traff) ut.push({ falt: 'kontakt', forvantat: mal.mot, fick: kandidater[0]?.mot });
    else if (mal.del !== undefined && !lucka.has('kontakt.del')) kolla('kontakt.del', mal.del, traff.del);
  } else if (forvantat.lage === 'neutral') {
    if (start.lage !== undefined || start.kontakt !== undefined) {
      kolla('start.lage', 'neutral', start.lage, (l, v) => iFamilj(l, v));
    }
  } else {
    kolla('start.lage', forvantat.lage, start.lage ?? start.kontakt, (l, v) => iFamilj(l, v));
  }
  // Rörelsestegen: håll- och kontaktsteg räknas inte (kontakten jämförs ovan).
  const steg = allaSteg.filter((s) => s.typ !== 'håll' && s.typ !== 'kontakt');
  // Har en rörelsesymbol lucka går stegen inte att para ihop; då jämförs inga steg.
  if (lucka.has('rorelse')) return ut.filter((a) => !motiverad(recept.avvikelse, a.falt));
  forvantat.rorelse.forEach((f, i) => {
    const s = steg[i];
    if (f.typ !== undefined) kolla(`steg[${i}].typ`, f.typ, s?.typ);
    if (!s || (f.typ !== undefined && s.typ !== f.typ)) return;
    const hall = lista(s.hall);
    if (i === 0 && f.hall.length) {
      // Rörelseriktning (B27): alla lexikonets riktningar finns i stegets håll och det
      // dominerande hållet är en av dem.
      const ok = f.hall.every((h) => hall.includes(h)) && f.hall.includes(dominant(hall));
      if (!ok) ut.push({ falt: 'riktning', forvantat: f.hall.length === 1 ? f.hall[0] : [...f.hall], fick: s.hall });
    } else {
      for (const h of f.hall) if (!hall.includes(h)) ut.push({ falt: `steg[${i}].hall`, forvantat: h, fick: s.hall });
    }
    for (const k of Object.keys(f)) {
      if (k === 'typ' || k === 'hall') continue;
      kolla(`steg[${i}].${k}`, f[k], s[k]);
    }
  });
  return ut.filter((a) => !motiverad(recept.avvikelse, a.falt));
}
