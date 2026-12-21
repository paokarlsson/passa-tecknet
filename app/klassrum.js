/**
 * P5: Klassrumsläget som ren modul (ingen DOM).
 *
 * Läraren väljer en eller flera kategorier. Alla kategorier är öppna, ingen upplåsning.
 * Kategorierna kommer ur data/omfang.json (kategorier[].tecken); recepten ur data/tecken.json.
 * Bara tecken som får visas i spelet tas med: samma regel som PassaSpel.arUtkast, dvs. status
 * 'granskat' eller 'godkant' i data/granskning.json. Utkast och tecken utan granskningspost hoppas över.
 *
 * kategorier(omfang) -> [{ id, namn }] i omfangs ordning.
 * farVisas(granskning, id) -> true om tecknet får visas.
 * byggLista({ recept, omfang, granskning, valda, blanda, slump }) -> [id]
 *     Tecken ur de valda kategorierna i kategoriernas och omfangs ordning, utan dubbletter.
 *     Okända kategorier ignoreras. Med blanda: true blandas listan (Fisher–Yates) med slump()
 *     (0 <= x < 1, standard Math.random).
 * katTillParam(valda) -> 'familj,djur' (utan dubbletter och tomma).
 * paramTillKat(text) -> ['familj', 'djur']. Tar emot värdet, en hel söksträng ('?kat=...')
 *     eller ett URLSearchParams-objekt.
 * delaLank(bas, valda) -> bas med ?kat=... (eller &kat=...).
 * skapaVisning(lista) -> { lista, index }
 * aktuellt(v) -> id eller null. nasta(v), forra(v), hoppaTill(v, i) -> ny visning.
 *     Bläddring stannar vid början och slutet (ingen omlindning). Tom lista ger index 0, aktuellt null.
 *
 * L6: kategoriFil(id) -> 'kategorier/<id>.json' (null för ogiltigt id).
 * skapaLaddare({ hamta, bas }) -> { recept, laddaKategori, laddaValda, hamtade }: hämtar bara de
 *     valda kategoriernas filer och faller tillbaka på tecken.json om en kategorifil inte går att hämta.
 *
 * Sätter globalThis.Klassrum och module.exports.
 */
(function (root) {
  const PARAM = 'kat';

  function farVisas(granskning, id) {
    const t = granskning && granskning.tecken;
    const p = t && Object.prototype.hasOwnProperty.call(t, id) ? t[id] : null;
    return !!p && (p.status === 'granskat' || p.status === 'godkant');
  }

  function giltigaKategorier(omfang) {
    const kat = omfang && Array.isArray(omfang.kategorier) ? omfang.kategorier : [];
    return kat.filter((k) => k && typeof k.id === 'string' && Array.isArray(k.tecken));
  }

  function kategorier(omfang) {
    return giltigaKategorier(omfang).map((k) => ({ id: k.id, namn: typeof k.namn === 'string' ? k.namn : k.id }));
  }

  function rensaVal(valda) {
    const ut = [];
    for (const v of Array.isArray(valda) ? valda : []) {
      if (typeof v !== 'string') continue;
      const s = v.trim();
      // Komma är avgränsaren i ?kat=, så ett id med komma kan inte väljas.
      if (s && !s.includes(',') && !ut.includes(s)) ut.push(s);
    }
    return ut;
  }

  function blandaLista(lista, slump) {
    const ut = lista.slice();
    for (let i = ut.length - 1; i > 0; i--) {
      const j = Math.min(i, Math.floor(slump() * (i + 1)));
      [ut[i], ut[j]] = [ut[j], ut[i]];
    }
    return ut;
  }

  function byggLista({ recept, omfang, granskning, valda, blanda = false, slump = Math.random } = {}) {
    const karta = new Map(giltigaKategorier(omfang).map((k) => [k.id, k]));
    const sett = new Set();
    const ut = [];
    for (const kid of rensaVal(valda)) {
      const k = karta.get(kid);
      if (!k) continue;
      for (const id of k.tecken) {
        if (typeof id !== 'string' || sett.has(id)) continue;
        if (!recept || !Object.prototype.hasOwnProperty.call(recept, id)) continue;
        if (!farVisas(granskning, id)) continue;
        sett.add(id);
        ut.push(id);
      }
    }
    return blanda ? blandaLista(ut, slump) : ut;
  }

  function katTillParam(valda) {
    return rensaVal(valda).map(encodeURIComponent).join(',');
  }

  function paramTillKat(indata) {
    let varde = null;
    if (indata && typeof indata.get === 'function') varde = indata.get(PARAM);
    else if (typeof indata === 'string') {
      if (indata.startsWith('?') || indata.includes('=')) varde = new URLSearchParams(indata.replace(/^[^?]*\?/, '')).get(PARAM);
      else varde = indata;
    }
    if (!varde) return [];
    return rensaVal(varde.split(',').map((s) => {
      try { return decodeURIComponent(s); } catch (e) { return s; }
    }));
  }

  function delaLank(bas, valda) {
    const p = katTillParam(valda);
    const b = String(bas || '');
    if (!p) return b;
    return b + (b.includes('?') ? '&' : '?') + PARAM + '=' + p;
  }

  // L6: recepten hämtas per kategori. Sidan hämtar inte data/tecken.json vid start, bara den
  // kategorifil som läraren väljer. Går kategorifilen inte att hämta (offline, filen saknas,
  // trasigt svar) hämtas hela data/tecken.json i stället, och då behövs inga fler hämtningar.
  const RECEPT_ALLA = 'tecken.json';
  const RECEPT_KATEGORI = 'kategorier/';

  /** Filen (relativt datamappen) som hör till kategorin, eller null för ett ogiltigt id. */
  function kategoriFil(id) {
    return typeof id === 'string' && /^[a-z0-9-]+$/.test(id) ? RECEPT_KATEGORI + id + '.json' : null;
  }

  const ettObjekt = (x) => !!x && typeof x === 'object' && !Array.isArray(x);

  /**
   * skapaLaddare({ hamta, bas }) -> { recept, laddaKategori(id), laddaValda(ids), hamtade }
   * hamta(url) ska ge en tolkad JSON eller kasta fel (sidan skickar en fetch-omslutning).
   * bas är datamappens adress, standard '../data/'. recept är ett och samma objekt som fylls på.
   * laddaKategori(id) löses när kategorins recept ligger i recept. hamtade är listan över
   * hämtade adresser i ordning. Kastar bara om även reservvägen (tecken.json) misslyckas.
   */
  function skapaLaddare({ hamta, bas = '../data/' } = {}) {
    const recept = {};
    const hamtade = [];
    const lofte = new Map();
    let allt = false;
    const hamtaJson = async (fil) => {
      hamtade.push(bas + fil);
      const j = await hamta(bas + fil);
      if (!ettObjekt(j)) throw new Error('Oväntat innehåll i ' + fil);
      return j;
    };
    async function las(id) {
      const fil = kategoriFil(id);
      if (fil) {
        try { Object.assign(recept, await hamtaJson(fil)); return; } catch (e) { /* reservväg */ }
      }
      Object.assign(recept, await hamtaJson(RECEPT_ALLA));
      allt = true;
    }
    function laddaKategori(id) {
      if (allt) return Promise.resolve(recept);
      if (!lofte.has(id)) {
        lofte.set(id, las(id).then(() => recept, (e) => { lofte.delete(id); throw e; }));
      }
      return lofte.get(id);
    }
    const laddaValda = (ids) => Promise.all(rensaVal(ids).map(laddaKategori)).then(() => recept);
    return { recept, laddaKategori, laddaValda, hamtade };
  }

  function klamma(lista, i) {
    if (!lista.length) return 0;
    const n = Number.isFinite(i) ? Math.trunc(i) : 0;
    return Math.max(0, Math.min(lista.length - 1, n));
  }

  function skapaVisning(lista) {
    const l = Array.isArray(lista) ? lista.slice() : [];
    return { lista: l, index: 0 };
  }
  function aktuellt(v) {
    return v && v.lista.length ? v.lista[v.index] : null;
  }
  function hoppaTill(v, i) {
    return { lista: v.lista, index: klamma(v.lista, i) };
  }
  function nasta(v) { return hoppaTill(v, v.index + 1); }
  function forra(v) { return hoppaTill(v, v.index - 1); }
  function iSlutet(v) { return !v.lista.length || v.index === v.lista.length - 1; }
  function iBorjan(v) { return v.index === 0; }

  const Klassrum = {
    PARAM, farVisas, kategorier, byggLista, katTillParam, paramTillKat, delaLank,
    skapaVisning, aktuellt, nasta, forra, hoppaTill, iSlutet, iBorjan,
    kategoriFil, skapaLaddare,
  };
  root.Klassrum = Klassrum;
  if (typeof module !== 'undefined' && module.exports) module.exports = Klassrum;
})(typeof globalThis !== 'undefined' ? globalThis : this);
