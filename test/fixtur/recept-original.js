/* Fixtur: kopia av originalrecepten innan de flyttades till data/tecken.json.
 * Recept för testtecknen. Ett recept säger det en formbeskrivning säger:
 * handform, riktning, vridning, läge och rörelse. Recepten är skrivna för det
 * här projektet och jämförda med filmerna i Svenskt teckenspråkslexikon.
 * Riktningar ur tecknarens synvinkel. */
(function (root) {
  'use strict';
  const RECEPT = {
    // Flat hand, uppåtriktad och framåtvänd, vid sidan av pannan, förs framåt och åt höger.
    hej: {
      ord: 'hej', mun: { segment: ['halvöppen'], start: -0.2, langd: 0.3 }, form: 'flat', rikt: ['upp', 'upp', 'upp', 'vänster'], vrid: ['fram', 'fram', 'vänster'],
      start: { kontakt: 'pannsida', del: 'pektopp', flytt: [-0.012, 0.012, 0.012] },
      steg: [
        { typ: 'håll', tid: 0.1 },
        { typ: 'för', hall: ['höger', 'höger', 'höger', 'fram', 'fram', 'upp'], langd: 0.15, rikt: 'upp', vrid: 'fram', tid: 0.3, mjuk: 'ut' },
        { typ: 'håll', tid: 0.12 },
      ],
    },
    // T-hand, framåtriktad och vänstervänd, förs framåt.
    tack: {
      ord: 'tack', mun: { segment: [{ form: 'öppen', vikt: 1.2 }, { form: 'glipa', vikt: 1 }], start: 0.0, langd: 0.6 }, form: 'T', rikt: 'fram', vrid: 'vänster',
      start: { lage: 'neutralhög', flytt: [-0.03, -0.075, -0.07] },
      steg: [
        { typ: 'håll', tid: 0.08 },
        { typ: 'för', hall: 'fram', langd: 0.13, tid: 0.34, mjuk: 'ut' },
        { typ: 'håll', tid: 0.1 },
      ],
    },
    // Knutna händer, riktade mot varandra och inåtvända, förs upp och ned växelvis.
    bil: {
      ord: 'bil', mun: { segment: ['bilabial', { form: 'utdragen', styrka: 0.7, vikt: 1.2 }, { form: 'glipa', vikt: 0.8 }], start: -0.08, langd: 0.62 }, hander: 'båda', vaxelvis: true, form: 'knuten', rikt: ['vänster', 'upp', 'upp'], vrid: 'in',
      start: { lage: 'neutral', flytt: [-0.055, 0.03, -0.03] },
      steg: [
        { typ: 'för', hall: 'upp', langd: 0.04, tid: 0.15 },
        { typ: 'upprepa', n: 2, steg: [
          { typ: 'för', hall: 'ned', langd: 0.08, tid: 0.25 },
          { typ: 'för', hall: 'upp', langd: 0.08, tid: 0.25 },
        ] },
        { typ: 'för', hall: 'ned', langd: 0.04, tid: 0.15 },
      ],
    },
    // A-hand, uppåtriktad och inåtvänd, upprepade kontakter med munnen. I filmen lutar handryggen framåt:
    // knogarna hamnar vid hakan och fingertopparna möter underläppen.
    äta: {
      ord: 'äta', mun: { segment: [{ form: 'öppen', vikt: 0.8 }, { form: 'glipa', vikt: 1.6 }], start: -0.22, langd: 0.62 }, form: 'A', rikt: ['upp', 'upp', 'fram'], vrid: 'in', bekvam: 0.35,
      start: { kontakt: 'mun', del: 'toppar', lyft: 0.05, lyftHall: ['fram', 'ned'], flytt: [-0.006, -0.014, 0.002] },
      steg: [
        { typ: 'upprepa', n: 2, steg: [
          { typ: 'kontakt', mot: 'mun', del: 'toppar', flytt: [-0.006, -0.014, 0.002], tid: 0.16, mjuk: 'ut' },
          { typ: 'för', hall: ['fram', 'fram', 'ned'], langd: 0.05, tid: 0.18 },
        ] },
        { typ: 'kontakt', mot: 'mun', del: 'toppar', flytt: [-0.006, -0.014, 0.002], tid: 0.16, mjuk: 'ut' },
      ],
    },
    // S-hand, framåtriktad och vänstervänd, slås uppåt framför munnen. I filmen hamnar handen vid kinden,
    // med fingertopparna i höjd med näsan och tummen vid hakan, så att munnen syns i greppet.
    dricka: {
      ord: 'dricka', mun: { segment: [{ form: 'utdragen', vikt: 1 }, { form: 'öppen', vikt: 1.1 }], start: -0.1, langd: 1.05 }, form: 'S', rikt: 'fram', vrid: 'vänster',
      start: { kontakt: 'hals', del: 'grepp', flytt: [-0.035, 0.025, 0.17] },
      steg: [
        { typ: 'håll', tid: 0.08 },
        { typ: 'kontakt', mot: 'näsa', del: 'pektopp', rikt: ['upp', 'upp', 'upp', 'vänster'], vrid: ['vänster', 'vänster', 'in'], flytt: [-0.046, -0.02, 0.03], tid: 0.36 },
        { typ: 'håll', tid: 0.16 },
      ],
    },
    // Knuten hand, framåtriktad och vänstervänd, förs i cirklar ovanpå den andra knutna handen.
    kaffe: {
      ord: 'kaffe', mun: { segment: ['öppen', { form: 'labiodental', vikt: 0.9 }, { form: 'glipa', vikt: 0.8 }], start: -0.1, langd: 0.75 }, form: 'knuten', rikt: 'fram', vrid: 'vänster', bekvam: 0.3,
      // B24 (sprint 33): lexikonets attityd, teamets val 2026-12-20. Passiva handen högervänd
      // skrivs vrid 'vänster' eftersom motorn speglar V. Händerna centrerade framför bröstet.
      V: { form: 'knuten', rikt: 'fram', vrid: 'vänster', bekvam: 0.3, start: { lage: 'neutralmitt', flytt: [-0.013, 0.02, -0.045] }, steg: [] },
      start: { kontakt: 'andra', andraDel: 'peksida', del: 'lillsida', flytt: [0.0, 0.012, 0.004] },
      steg: [
        { typ: 'cirkel', u: 'fram', w: 'vänster', radie: 0.022, varv: 2, tid: 0.5 },
      ],
    },
  };
  root.TeckenReceptOriginal = RECEPT;
})(typeof window !== 'undefined' ? window : globalThis);
