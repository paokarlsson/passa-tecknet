/* Feedback (F8): kärnan för menyn med tre prickar. Ren modul utan UI.
 *
 * Spelaren kan säga att ett tecken ser fel ut och välja en eller flera
 * felkategorier. Posten sparas bara i mobilen (localStorage). Inget skickas
 * någonstans förrän användaren själv delar listan (O6: ingen data lämnar
 * mobilen av sig själv). Menyn finns i Pluggkort (app/plugg.html); spelet tas senare.
 *
 * Inga DOM-beroenden: navigator och lagring skickas in som argument, så att
 * allt går att testa i Node med fejkade objekt.
 *
 * KATEGORIER                       -> frysta kategori-id:n.
 * ETIKETTER                        -> svenska etiketter per kategori.
 * receptHash(recept)               -> stabil kort hash (FNV-1a 32 bitar, 8 hexsiffror)
 *                                     av JSON med sorterade nycklar.
 * skapaFeedback(indata, nu)        -> { tecken, receptHash, appversion, niva, tecknare,
 *                                     vinkel, fart, kategorier, kommentar, tid }.
 *                                     Kastar TypeError utan tecken-id eller med okänd kategori.
 * lasLista(lagring)                -> lista med poster (trasig eller saknad JSON ger []).
 * sparaFeedback(lagring, post)     -> den nya listan, som också sparas.
 * qaIndata({ id, recept, version, vinkel, fart, kategorier, kommentar })
 *                                  -> indata till skapaFeedback för QA-arket (motor/qa.html).
 * spelIndata({ fraga, ritas, recept, tecknare })
 *                                  -> indata till skapaFeedback för en fråga i spelet, eller null
 *                                     när inget enskilt recept visas (meningsrunda, Bokstavera).
 *                                     Egen figur ger tecknare 'egen' (aldrig spelarens namn).
 * sparaQaFeedback(lagring, d, nu)  -> { post, lista }; skapar och sparar en post från QA-arket.
 * filnamn(nu)                     -> 'feedback-ÅÅÅÅ-MM-DD.json'.
 * delaFil(lista, nav, nu)          -> Promise med { satt: 'delad' } om nav.share användes,
 *                                     annars { satt: 'reserv', filnamn, text } så att UI
 *                                     kan kopiera eller ladda ner.
 * reservDela(svar, nav, ladda)     -> Promise med 'kopierad' (nav.clipboard.writeText) eller,
 *                                     när det inte går, 'nedladdad' efter ladda(filnamn, text).
 *
 * Sätter globalThis.Feedback (webbläsaren: window.Feedback) och module.exports.
 */
(function (root) {
  const NYCKEL = 'passa-tecknet-feedback';
  const MAX_KOMMENTAR = 500;
  const MAX_POSTER = 500;

  const KATEGORIER = Object.freeze(['handform', 'lage', 'rorelse', 'riktning', 'mun-ansikte', 'fel-tecken', 'annat']);
  const ETIKETTER = Object.freeze({
    handform: 'Handform',
    lage: 'Läge',
    rorelse: 'Rörelse',
    riktning: 'Riktning',
    'mun-ansikte': 'Mun eller ansikte',
    'fel-tecken': 'Fel tecken',
    annat: 'Annat',
  });

  /** JSON med sorterade nycklar, så att samma recept alltid ger samma text. */
  function stabilJson(varde) {
    if (varde === undefined) return 'null';
    if (varde === null || typeof varde !== 'object') return JSON.stringify(varde);
    if (Array.isArray(varde)) return '[' + varde.map(stabilJson).join(',') + ']';
    const nycklar = Object.keys(varde).filter((k) => varde[k] !== undefined).sort();
    return '{' + nycklar.map((k) => JSON.stringify(k) + ':' + stabilJson(varde[k])).join(',') + '}';
  }

  /** FNV-1a 32 bitar över UTF-16-kodenheterna, som 8 hexsiffror. */
  function receptHash(recept) {
    const text = stabilJson(recept);
    let h = 0x811c9dc5;
    for (let i = 0; i < text.length; i++) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return h.toString(16).padStart(8, '0');
  }

  function textEllerNull(v) {
    if (v === undefined || v === null || v === '') return null;
    return String(v);
  }

  function talEllerNull(v) {
    if (v === undefined || v === null || v === '') return null;
    const t = Number(v);
    return Number.isFinite(t) ? t : null;
  }

  function tidsstampel(nu) {
    const d = nu instanceof Date ? nu : new Date(nu === undefined ? Date.now() : nu);
    if (Number.isNaN(d.getTime())) throw new TypeError('nu måste vara en giltig tid');
    return d.toISOString();
  }

  function skapaFeedback(indata, nu) {
    const d = indata || {};
    if (typeof d.tecken !== 'string' || d.tecken.trim() === '') throw new TypeError('feedback kräver ett tecken-id');
    const kategorier = d.kategorier === undefined ? [] : d.kategorier;
    if (!Array.isArray(kategorier)) throw new TypeError('kategorier måste vara en lista');
    for (const k of kategorier) {
      if (!KATEGORIER.includes(k)) throw new TypeError('okänd felkategori: ' + k);
    }
    const unika = KATEGORIER.filter((k) => kategorier.includes(k));
    const kommentar = d.kommentar === undefined || d.kommentar === null ? '' : String(d.kommentar).slice(0, MAX_KOMMENTAR);
    return {
      tecken: d.tecken.trim(),
      receptHash: d.recept === undefined || d.recept === null ? null : receptHash(d.recept),
      appversion: textEllerNull(d.appversion),
      niva: talEllerNull(d.niva),
      tecknare: textEllerNull(d.tecknare),
      vinkel: talEllerNull(d.vinkel),
      fart: talEllerNull(d.fart),
      kategorier: unika,
      kommentar,
      tid: tidsstampel(nu),
    };
  }

  function lasLista(lagring) {
    if (!lagring || typeof lagring.getItem !== 'function') return [];
    let text;
    try {
      text = lagring.getItem(NYCKEL);
    } catch (e) {
      return [];
    }
    if (!text) return [];
    try {
      const data = JSON.parse(text);
      return Array.isArray(data) ? data.filter((p) => p && typeof p === 'object' && typeof p.tecken === 'string') : [];
    } catch (e) {
      return [];
    }
  }

  function sparaFeedback(lagring, post) {
    if (!post || typeof post !== 'object' || typeof post.tecken !== 'string') throw new TypeError('posten måste komma från skapaFeedback');
    const lista = lasLista(lagring).concat([post]).slice(-MAX_POSTER);
    if (lagring && typeof lagring.setItem === 'function') lagring.setItem(NYCKEL, JSON.stringify(lista));
    return lista;
  }

  function filnamn(nu) {
    return 'feedback-' + tidsstampel(nu).slice(0, 10) + '.json';
  }

  function byggFil(text, namn) {
    const typ = { type: 'application/json' };
    if (typeof File === 'function') return new File([text], namn, typ);
    if (typeof Blob === 'function') {
      const blob = new Blob([text], typ);
      try {
        blob.name = namn;
      } catch (e) {
        /* Blob utan skrivbart namn: filnamnet finns ändå i svaret. */
      }
      return blob;
    }
    return null;
  }

  /** Indata till skapaFeedback för QA-arket (motor/qa.html): tecken-id, receptet (för hashen),
   *  receptets version om det har någon, vinkel och fart. Ingen nivå eller tecknare. */
  function qaIndata(d) {
    const x = d || {};
    const recept = x.recept === undefined ? null : x.recept;
    const version = x.version !== undefined && x.version !== null ? x.version
      : recept && typeof recept === 'object' ? recept.version : undefined;
    return {
      tecken: x.id,
      recept,
      appversion: version,
      vinkel: x.vinkel,
      fart: x.fart,
      kategorier: Array.isArray(x.kategorier) ? x.kategorier : [],
      kommentar: x.kommentar || '',
    };
  }

  /** Indata till skapaFeedback för en fråga i spelet (app/index.html).
   *  fraga   = frågan som visas, ritas = id för tecknet som figuren ritar just nu (i Udda fågeln
   *            A–D som står på tur, inte facit), recept = det receptet, tecknare = figuren (objekt
   *            med egen/id/namn) eller ett id.
   *  Ger null när inget enskilt recept visas (meningsrundorna och Bokstavera): där är fraga.tecken
   *  ett påhittat id eller ordet, som inte hör till något recept.
   *  En egen figur sparas som 'egen', aldrig med spelarens namn. */
  function spelIndata(d) {
    const x = d || {};
    const f = x.fraga;
    if (!f || typeof f !== 'object') return null;
    if (f.vadsager || f.pussla || f.fragaellerinte || f.svaraitecken || f.bokstavera || f.hurmanga) return null;
    if (typeof x.ritas !== 'string' || x.ritas.trim() === '') return null;
    const t = x.tecknare;
    let tecknare;
    if (t && typeof t === 'object') tecknare = t.egen ? 'egen' : (t.id || t.namn);
    else tecknare = t;
    if (typeof tecknare === 'string' && /^egen(-|$)/.test(tecknare)) tecknare = 'egen';
    const recept = x.recept === undefined ? null : x.recept;
    return {
      tecken: x.ritas,
      recept,
      appversion: recept && typeof recept === 'object' && recept.version !== undefined ? recept.version : undefined,
      tecknare,
    };
  }

  /** Skapar och sparar en post från QA-arket. Returnerar { post, lista }. */
  function sparaQaFeedback(lagring, d, nu) {
    const post = skapaFeedback(qaIndata(d), nu);
    const lista = sparaFeedback(lagring, post);
    return { post, lista };
  }

  async function delaFil(lista, nav, nu) {
    const text = JSON.stringify(Array.isArray(lista) ? lista : [], null, 2);
    const namn = filnamn(nu);
    const reserv = { satt: 'reserv', filnamn: namn, text };
    const fil = byggFil(text, namn);
    if (!fil || !nav || typeof nav.share !== 'function' || typeof nav.canShare !== 'function') return reserv;
    let kan = false;
    try {
      kan = nav.canShare({ files: [fil] });
    } catch (e) {
      kan = false;
    }
    if (!kan) return reserv;
    try {
      await nav.share({ files: [fil], title: 'Feedback om tecken', text: 'Feedback från Passa tecknet' });
      return { satt: 'delad', filnamn: namn };
    } catch (e) {
      if (e && e.name === 'AbortError') return { satt: 'avbruten', filnamn: namn, text };
      return reserv;
    }
  }

  /** Reserv när delning saknas: kopierar texten, annars laddas filen ner via ladda(filnamn, text).
   *  Ger 'kopierad' eller 'nedladdad'. */
  async function reservDela(svar, nav, ladda) {
    const text = svar && typeof svar.text === 'string' ? svar.text : '';
    const namn = svar ? svar.filnamn : undefined;
    if (nav && nav.clipboard && typeof nav.clipboard.writeText === 'function') {
      try {
        await nav.clipboard.writeText(text);
        return 'kopierad';
      } catch (e) {
        /* faller igenom till nedladdning */
      }
    }
    if (typeof ladda === 'function') await ladda(namn, text);
    return 'nedladdad';
  }

  const Feedback = {
    NYCKEL,
    MAX_KOMMENTAR,
    KATEGORIER,
    ETIKETTER,
    receptHash,
    skapaFeedback,
    lasLista,
    sparaFeedback,
    qaIndata,
    spelIndata,
    sparaQaFeedback,
    filnamn,
    delaFil,
    reservDela,
  };
  root.Feedback = Feedback;
  if (typeof module !== 'undefined' && module.exports) module.exports = Feedback;
})(typeof window !== 'undefined' ? window : globalThis);
