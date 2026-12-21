/* Mätning av bildfrekvens och byte av tecknare (L3).
 *
 *   Matning.bilderPerSekund(tider) -> bilder per sekund (antal bilder / summan av bildtiderna), annars null
 *   Matning.median(tider)          -> medianen i ms (medelvärdet av de två mittersta vid jämnt antal)
 *   Matning.percentil(tider, p)    -> p-percentilen i ms (närmaste rang), p mellan 0 och 100
 *   Matning.p95(tider)             -> 95:e percentilen i ms
 *   Matning.andelOver(tider, gräns) -> andelen bilder över gränsen (standard 33 ms), 0 till 1
 *   Matning.sammanfatta(tider)     -> { antal, fps, median, p95, andelOver33, max } (null-fält när listan är tom)
 *   Matning.bedom(bildtider, byten) -> { godkand, fps: { varde, mal, ok }, byte: { varde, mal, ok } }
 *   Matning.tillJson(res, userAgent) -> JSON-text att kopiera
 *
 * Alla funktioner tar listor med tider i ms. Värden som inte är ändliga tal >= 0 hoppas över.
 * Målen i L3 är minst 30 bilder per sekund och byte av tecknare under 100 ms (medianen av byten,
 * som i test/k5-byte.test.js). Tom lista ger null och bedöms som ej godkänd.
 * Filen följer appens mönster: globalThis.Matning i webbläsaren och module.exports i Node.
 */
(function (root) {
  'use strict';

  const MAL_FPS = 30;
  const MAL_BYTE_MS = 100;
  const LANG_BILD_MS = 33;

  function rena(tider) {
    if (!Array.isArray(tider)) return [];
    return tider.filter((t) => typeof t === 'number' && Number.isFinite(t) && t >= 0);
  }
  function sorterade(tider) {
    return rena(tider).sort((a, b) => a - b);
  }

  function bilderPerSekund(tider) {
    const t = rena(tider);
    const summa = t.reduce((s, x) => s + x, 0);
    if (!t.length || summa <= 0) return null;
    return (1000 * t.length) / summa;
  }

  function median(tider) {
    const s = sorterade(tider);
    if (!s.length) return null;
    const m = s.length >> 1;
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
  }

  function percentil(tider, p) {
    const s = sorterade(tider);
    if (!s.length || typeof p !== 'number' || !(p >= 0 && p <= 100)) return null;
    const rang = Math.max(1, Math.ceil((p / 100) * s.length));
    return s[rang - 1];
  }

  function p95(tider) { return percentil(tider, 95); }

  function andelOver(tider, grans) {
    const t = rena(tider);
    if (!t.length) return null;
    const g = typeof grans === 'number' ? grans : LANG_BILD_MS;
    return t.filter((x) => x > g).length / t.length;
  }

  function sammanfatta(tider) {
    const s = sorterade(tider);
    return {
      antal: s.length,
      fps: bilderPerSekund(s),
      median: median(s),
      p95: p95(s),
      andelOver33: andelOver(s, LANG_BILD_MS),
      max: s.length ? s[s.length - 1] : null,
    };
  }

  function bedom(bildtider, byten) {
    const fps = bilderPerSekund(bildtider);
    const byte = median(byten);
    const fpsOk = fps !== null && fps >= MAL_FPS;
    const byteOk = byte !== null && byte < MAL_BYTE_MS;
    return {
      godkand: fpsOk && byteOk,
      fps: { varde: fps, mal: MAL_FPS, ok: fpsOk },
      byte: { varde: byte, mal: MAL_BYTE_MS, ok: byteOk },
    };
  }

  function tillJson(res, userAgent) {
    const r = res && typeof res === 'object' ? res : {};
    return JSON.stringify({
      userAgent: typeof userAgent === 'string' ? userAgent : '',
      bilder: sammanfatta(r.bildtider),
      byten: Object.assign({ tider: rena(r.byten) }, { median: median(r.byten), max: sorterade(r.byten).pop() ?? null }),
      bedomning: bedom(r.bildtider, r.byten),
    }, null, 2);
  }

  const Matning = { MAL_FPS, MAL_BYTE_MS, LANG_BILD_MS, bilderPerSekund, median, percentil, p95, andelOver, sammanfatta, bedom, tillJson };
  root.Matning = Matning;
  if (typeof module !== 'undefined' && module.exports) module.exports = Matning;
})(typeof globalThis !== 'undefined' ? globalThis : this);
