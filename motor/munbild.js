/* A11: munbild ur det svenska ordet, som en ren modul.
 *
 * Sätter root.Munbild = { franOrd(ord), MUNFORM_FOR_BOKSTAV }.
 * franOrd('fika') ger { segment: ['labiodental', 'utdragen', 'öppen'] }: samma form som
 * receptfältet mun, med 1–3 namn ur Tecken.MUNFORM (motor/engine.js).
 *
 * Regel (teamets utkast, ogranskat av döva granskare):
 *  - p, b, m blir bilabial. f, v, w blir labiodental.
 *  - o och å blir rund, u och y framskjuten, ö rund.
 *  - a blir öppen, ä halvöppen, e och i utdragen.
 *  - l, t, d, n blir tunga, s, z, c och x luftström.
 *  - k, g, h, j, q, r och tecken som inte är bokstäver syns inte och hoppas över.
 *  - Lika segment i rad slås ihop. Är det fler än tre kvar behålls första och sista
 *    segmentet och ett mellansegment som skiljer sig från båda (ett slutet eller
 *    labiodentalt går före ett öppet).
 *  - Ett ord utan synliga segment får en lätt öppen mun ('glipa'). */
(function (root) {
  'use strict';

  const MUNFORM_FOR_BOKSTAV = Object.freeze({
    p: 'bilabial', b: 'bilabial', m: 'bilabial',
    f: 'labiodental', v: 'labiodental', w: 'labiodental',
    o: 'rund', å: 'rund', ö: 'rund',
    u: 'framskjuten', y: 'framskjuten',
    a: 'öppen', ä: 'halvöppen',
    e: 'utdragen', i: 'utdragen',
    l: 'tunga', t: 'tunga', d: 'tunga', n: 'tunga',
    s: 'luftström', z: 'luftström', c: 'luftström', x: 'luftström',
  });

  const MAX_SEGMENT = 3;
  const FALLBACK = 'glipa';
  // Högre tal är viktigare som mellansegment när ordet har fler än tre.
  const VIKT = { bilabial: 5, labiodental: 5, tunga: 3, luftström: 2, rund: 2, framskjuten: 2, utdragen: 2, halvöppen: 1, öppen: 1 };

  function franOrd(ord) {
    const bokstaver = String(ord == null ? '' : ord).toLowerCase().normalize('NFC');
    let seq = [];
    for (const ch of bokstaver) {
      const f = MUNFORM_FOR_BOKSTAV[ch];
      if (f && seq[seq.length - 1] !== f) seq.push(f);
    }
    if (seq.length === 0) return { segment: [FALLBACK] };
    if (seq.length > MAX_SEGMENT) {
      const forst = seq[0], sist = seq[seq.length - 1];
      let bast = null, bastVikt = -1;
      for (let i = 1; i < seq.length - 1; i++) {
        if (seq[i] === forst || seq[i] === sist) continue;
        const v = VIKT[seq[i]] || 0;
        if (v > bastVikt) { bast = seq[i]; bastVikt = v; }
      }
      seq = bast ? [forst, bast, sist] : (forst === sist ? [forst] : [forst, sist]);
    }
    return { segment: seq };
  }

  const api = { franOrd, MUNFORM_FOR_BOKSTAV };
  root.Munbild = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
