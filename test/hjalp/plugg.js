'use strict';
// Hjälp för tester av Pluggkorts frågor. L3: ett nytt tecken visas innan det förhörs, så tester som
// börjar med en fråga använder någon som redan har sett alla tecken (låda 0, på tur).
const omfang = require('../../data/omfang.json');

const LADOR = omfang.kategorier.flatMap((k) => k.tecken).map((id) => ({ id, lada: 0, nasta: 0 }));
const SPARAT = JSON.stringify({ valda: omfang.kategorier.map((k) => k.id), lador: LADOR });

/** Lägger in sparade kort innan sidan laddas, om inget är sparat. */
function harSettAlla(ctx) {
  return ctx.addInitScript((text) => {
    try { if (!localStorage.getItem('pluggkort-v1')) localStorage.setItem('pluggkort-v1', text); } catch (e) { /* ingen lagring */ }
  }, SPARAT);
}

module.exports = { harSettAlla, SPARAT };
