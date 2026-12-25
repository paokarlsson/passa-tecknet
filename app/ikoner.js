/* Appens egna SVG-ikoner (R9, första halvan).
 *
 * Alla ikoner är egna, enkla geometriska former i en 24x24-ruta: svart kontur
 * (var(--kontur), annars svart), linjebredd 2, rundade ändar och hörn, och fyllning
 * från palettens CSS-variabler (--sol, --mint, --lila, --korall).
 *
 *   Ikoner.svg('hjarta')                      -> '<svg viewBox="0 0 24 24" aria-hidden="true" ...>…</svg>'
 *   Ikoner.svg('stang', { klass: 'liten' })   -> class="ikon liten"
 *
 * Ikonerna är dekorativa (aria-hidden): knappen eller texten bredvid bär namnet.
 * Filen följer appens mönster (som kort.js): sätter globalThis.Ikoner i webbläsaren
 * och module.exports i Node, eftersom paketet är CommonJS.
 */
(function (root) {
  'use strict';

  const K = 'var(--kontur, #000)';
  // Fallbackfärgerna är paletten i design.css, så ikonerna syns även utan stilmallen.
  const PALETT = { sol: '#ffd23f', mint: '#43d6a0', lila: '#c3adff', korall: '#ff6b5b' };
  const f = (farg) => `var(--${farg}, ${PALETT[farg]})`;

  /** Namn -> inre SVG-element. */
  const IKONER = {
    ratt: `<circle cx="12" cy="12" r="9" style="fill:${f('mint')}"/><path d="M7.5 12.5l3 3 6-6.5" style="fill:none"/>`,
    fel: `<circle cx="12" cy="12" r="9" style="fill:${f('korall')}"/><path d="M8.5 8.5l7 7M15.5 8.5l-7 7" style="fill:none"/>`,
    hjarta: `<path d="M12 20s-7.5-4.6-7.5-10A4.2 4.2 0 0 1 12 7.4 4.2 4.2 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z" style="fill:${f('korall')}"/>`,
    bomb: `<circle cx="10.5" cy="14" r="6.5" style="fill:${f('lila')}"/><path d="M15 9.5l2.5-2.5" style="fill:none"/><path d="M17.5 7l1-1M19.5 4.5v1.5M21 6.5h-1.5" style="fill:none"/>`,
    pokal: `<path d="M7 4h10v5a5 5 0 0 1-10 0z" style="fill:${f('sol')}"/><path d="M7 6H4.5a2.5 2.5 0 0 0 2.8 3.6M17 6h2.5a2.5 2.5 0 0 1-2.8 3.6M12 14v3" style="fill:none"/><rect x="8" y="17" width="8" height="3" rx="1" style="fill:${f('sol')}"/>`,
    stjarna: `<path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.5 6.6 19.5l1.2-6-4.5-4.2 6.1-.7z" style="fill:${f('sol')}"/>`,
    spelarePlus: `<circle cx="9" cy="8" r="3.5" style="fill:${f('lila')}"/><path d="M3 20a6 6 0 0 1 12 0z" style="fill:${f('lila')}"/><path d="M19 8v6M16 11h6" style="fill:none"/>`,
    seIgen: `<path d="M19.5 12A7.5 7.5 0 1 1 17 6.4" style="fill:none"/><path d="M17.5 2.5v4.5H13" style="fill:none"/><path d="M10 9l5 3-5 3z" style="fill:${f('mint')}"/>`,
    ljudPa: `<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" style="fill:${f('sol')}"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" style="fill:none"/>`,
    ljudAv: `<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" style="fill:${f('sol')}"/><path d="M15.5 9.5l5 5M20.5 9.5l-5 5" style="fill:none"/>`,
    meny: `<circle cx="5" cy="12" r="1.8" style="fill:${K}"/><circle cx="12" cy="12" r="1.8" style="fill:${K}"/><circle cx="19" cy="12" r="1.8" style="fill:${K}"/>`,
    paus: `<rect x="6" y="5" width="4" height="14" rx="1" style="fill:${f('mint')}"/><rect x="14" y="5" width="4" height="14" rx="1" style="fill:${f('mint')}"/>`,
    valurna: `<path d="M8 11V3.5h8V11" style="fill:#ffffff"/><path d="M10 7l1.6 1.6L14.5 5.8" style="fill:none"/><rect x="3" y="11" width="18" height="10" rx="2" style="fill:${f('lila')}"/><path d="M7 14.5h10" style="fill:none"/>`,
    stang: `<path d="M6 6l12 12M18 6L6 18" style="fill:none"/>`,
    las: `<path d="M8 11V8a4 4 0 0 1 8 0v3" style="fill:none"/><rect x="5" y="11" width="14" height="10" rx="2" style="fill:${f('sol')}"/><path d="M12 15v2" style="fill:none"/>`,
  };

  /** Hela SVG-strängen för en ikon. Okänt namn kastar ett fel. */
  function svg(namn, { klass = '' } = {}) {
    if (!Object.prototype.hasOwnProperty.call(IKONER, namn)) {
      throw new Error(`Okänd ikon: ${namn}. Finns: ${Object.keys(IKONER).join(', ')}`);
    }
    const klasser = ['ikon', ...String(klass).split(/\s+/).filter(Boolean)].join(' ');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" aria-hidden="true" focusable="false" class="${klasser}"` +
      ` style="stroke:${K};stroke-width:2;stroke-linecap:round;stroke-linejoin:round">${IKONER[namn]}</svg>`;
  }

  const Ikoner = { IKONER, svg, namn: Object.keys(IKONER) };
  root.Ikoner = Ikoner;
  if (typeof module !== 'undefined' && module.exports) module.exports = Ikoner;
})(typeof window !== 'undefined' ? window : globalThis);
