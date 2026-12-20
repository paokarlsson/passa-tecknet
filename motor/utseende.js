/* Tecknarens utseende: fria val, färdiga tecknare och slump.
 *
 * Varje val är fristående. «Etnicitet» finns inte som ett enda reglage, utan
 * delas upp i det som faktiskt syns: hudton, hår, hårfärg och ansiktsform.
 * los(u) räknar om valen till mått och färger som motorn och ritningen använder.
 */
(function (root) {
  'use strict';

  // Hudtoner, ljusast först. ljus = handflata, skugga = hals, öron och näsa.
  const HUD = [
    { hud: '#f6d3b8', ljus: '#fde6d4', skugga: '#e3b193', nagel: '#fdeee2', kind: '#f29a8a', mun: '#8a3c3c', lapp: '#b9534f' },
    { hud: '#eebb93', ljus: '#f9dcc2', skugga: '#dba37c', nagel: '#fbe6d6', kind: '#f08f7e', mun: '#8a3c3c', lapp: '#b9534f' },
    { hud: '#dfa878', ljus: '#f1cba6', skugga: '#c98f60', nagel: '#f3d9c0', kind: '#e2836e', mun: '#7d3632', lapp: '#ad4d45' },
    { hud: '#c58b5c', ljus: '#e3b790', skugga: '#ab7348', nagel: '#ebc9ab', kind: '#cf7560', mun: '#6a2c28', lapp: '#9c443c' },
    { hud: '#9a6441', ljus: '#c99a73', skugga: '#7f4f31', nagel: '#d9b092', kind: '#b15f4c', mun: '#4a1f1b', lapp: '#84392f' },
    { hud: '#6b4330', ljus: '#a77957', skugga: '#543223', nagel: '#c39a7c', kind: '#8f4a3c', mun: '#351512', lapp: '#6f2e26' },
  ];
  const HARFARG = { svart: '#1f1a1c', mörkbrun: '#3b2a20', brun: '#6b4a33', blond: '#d6b06a', röd: '#b0522b', grå: '#9a9aa2', vit: '#e8e6e1' };
  const TYG = {
    marin: '#34467d', grön: '#2f6b5e', vinröd: '#7a2f45', grafit: '#3d3d49', svart: '#26242b', jeans: '#3f5f8f', brun: '#7a5a3e',
    röd: '#c8473d', gul: '#f0c34a', vanilj: '#f2dfa6', mint: '#bfe3d0', rosa: '#f2bcb8', ljusblå: '#c5d3f5', vit: '#f3f1ec', beige: '#cdb898',
  };
  const VAL = {
    hud: [0, 1, 2, 3, 4, 5],
    har: ['kort', 'snagg', 'flint', 'page', 'långt', 'knut', 'hästsvans', 'lockigt', 'afro'],
    harfarg: Object.keys(HARFARG),
    kon: ['kvinna', 'man', 'neutral'],
    alder: ['barn', 'vuxen', 'äldre'],
    kropp: ['smal', 'medel', 'kraftig', 'rund'],
    skagg: ['inget', 'stubb', 'mustasch', 'skägg'],
    overdel: ['tröja', 't-shirt', 'huvtröja', 'skjorta'],
    underdel: ['byxor', 'shorts', 'kjol'],
    skor: ['sneakers', 'kängor', 'sandaler', 'barfota'],
    huvudbonad: ['ingen', 'mössa', 'keps', 'hatt', 'sjal', 'turban', 'pannband'],
    tyg: Object.keys(TYG),
  };
  const STANDARD = {
    hud: 1, har: 'kort', harfarg: 'mörkbrun', kon: 'neutral', alder: 'vuxen', kropp: 'medel', skagg: 'inget', glasogon: false,
    overdel: 'tröja', overdelFarg: 'auto', underdel: 'byxor', underdelFarg: 'grafit', skor: 'sneakers', skorFarg: 'vit',
    huvudbonad: 'ingen', huvudbonadFarg: 'vinröd',
  };
  const FORVAL = [
    { namn: 'Alma', hud: 0, har: 'långt', harfarg: 'blond', kon: 'kvinna', kropp: 'medel', overdel: 'tröja', overdelFarg: 'marin', underdel: 'byxor', underdelFarg: 'jeans', skor: 'sneakers', skorFarg: 'vit' },
    { namn: 'Samir', hud: 3, har: 'kort', harfarg: 'svart', kon: 'man', kropp: 'medel', skagg: 'stubb', overdel: 'skjorta', overdelFarg: 'grafit', underdel: 'byxor', underdelFarg: 'beige', skor: 'kängor', skorFarg: 'brun' },
    { namn: 'Ingrid', hud: 0, har: 'knut', harfarg: 'vit', kon: 'kvinna', alder: 'äldre', kropp: 'rund', glasogon: true, overdel: 'tröja', overdelFarg: 'vinröd', underdel: 'kjol', underdelFarg: 'grafit', skor: 'kängor', skorFarg: 'svart' },
    { namn: 'Kofi', hud: 5, har: 'snagg', harfarg: 'svart', kon: 'man', kropp: 'kraftig', overdel: 't-shirt', overdelFarg: 'vanilj', underdel: 'shorts', underdelFarg: 'jeans', skor: 'sneakers', skorFarg: 'röd' },
    { namn: 'Mei', hud: 2, har: 'page', harfarg: 'svart', kon: 'kvinna', kropp: 'smal', glasogon: true, overdel: 'huvtröja', overdelFarg: 'grön', underdel: 'byxor', underdelFarg: 'svart', skor: 'sneakers', skorFarg: 'vit' },
    { namn: 'Olle', hud: 1, har: 'flint', harfarg: 'grå', kon: 'man', alder: 'äldre', kropp: 'medel', skagg: 'skägg', overdel: 'skjorta', overdelFarg: 'jeans', underdel: 'byxor', underdelFarg: 'grafit', skor: 'kängor', skorFarg: 'brun', huvudbonad: 'keps', huvudbonadFarg: 'marin' },
    { namn: 'Nour', hud: 3, har: 'långt', harfarg: 'svart', kon: 'kvinna', kropp: 'medel', overdel: 'tröja', overdelFarg: 'svart', underdel: 'kjol', underdelFarg: 'grafit', skor: 'sneakers', skorFarg: 'vit', huvudbonad: 'sjal', huvudbonadFarg: 'mint' },
    { namn: 'Amara', hud: 4, har: 'afro', harfarg: 'svart', kon: 'kvinna', kropp: 'kraftig', overdel: 'tröja', overdelFarg: 'gul', underdel: 'byxor', underdelFarg: 'vinröd', skor: 'kängor', skorFarg: 'svart' },
    { namn: 'Tage', hud: 1, har: 'lockigt', harfarg: 'röd', kon: 'neutral', alder: 'barn', kropp: 'medel', overdel: 't-shirt', overdelFarg: 'röd', underdel: 'shorts', underdelFarg: 'jeans', skor: 'sneakers', skorFarg: 'gul', huvudbonad: 'mössa', huvudbonadFarg: 'marin' },
    { namn: 'Ravi', hud: 4, har: 'kort', harfarg: 'svart', kon: 'man', kropp: 'smal', skagg: 'mustasch', glasogon: true, overdel: 'huvtröja', overdelFarg: 'vit', underdel: 'byxor', underdelFarg: 'jeans', skor: 'sandaler', skorFarg: 'brun' },
  ];

  // ---------------------------------------------------------------- färghjälp
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const hex = (c) => '#' + c.map((x) => Math.round(Math.max(0, Math.min(255, x))).toString(16).padStart(2, '0')).join('');
  const blanda = (a, b, t) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => v + (y[i] - v) * t)); };
  const ljushet = (h) => { const c = rgb(h).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  /** Kontrast mellan två färger (1 = ingen, 21 = svart mot vitt). */
  const kontrast = (a, b) => { const x = ljushet(a), y = ljushet(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  /** En detaljfärg som syns mot grundfärgen: ljusare på mörkt tyg, mörkare på ljust. */
  const detalj = (h) => (ljushet(h) < 0.25 ? blanda(h, '#ffffff', 0.28) : blanda(h, '#1c2340', 0.24));

  // ---------------------------------------------------------------- mått per val
  const KON = {
    kvinna: { axel: 0.172, midja: 0.8, hoft: 0.99, byst: 0.026, kake: -0.05, bredd: -0.02, fransar: true, brynR: 0.0027, hals: 0.036, arm: 0.9, hand: 1.12, ben: 0.95 },
    man: { axel: 0.196, midja: 0.92, hoft: 0.9, byst: 0, kake: 0.07, bredd: 0.01, fransar: false, brynR: 0.0038, hals: 0.045, arm: 1.06, hand: 1.2, ben: 1 },
    neutral: { axel: 0.184, midja: 0.87, hoft: 0.93, byst: 0.008, kake: 0, bredd: 0, fransar: false, brynR: 0.0032, hals: 0.04, arm: 0.98, hand: 1.16, ben: 0.97 },
  };
  const KROPP = {
    smal: { b: 0.93, d: 0.88, mage: 0, arm: 0.86, ben: 0.86, ansikte: -0.03, hals: 0.92, midja: 0 },
    medel: { b: 1, d: 1, mage: 0, arm: 1, ben: 1, ansikte: 0, hals: 1, midja: 0 },
    kraftig: { b: 1.08, d: 1.12, mage: 0.012, arm: 1.2, ben: 1.14, ansikte: 0.02, hals: 1.14, midja: 0.05 },
    rund: { b: 1.1, d: 1.28, mage: 0.07, arm: 1.16, ben: 1.2, ansikte: 0.06, hals: 1.1, midja: 0.16 },
  };
  const ALDER = {
    barn: { skala: 0.86, huvud: 1.12, axel: 0.86, armL: 0.93, armR: 0.84, benL: 0.86, oga: 1.16, rynkor: 0, hand: 0.9 },
    vuxen: { skala: 1, huvud: 1, axel: 1, armL: 1, armR: 1, benL: 1, oga: 1, rynkor: 0, hand: 1 },
    äldre: { skala: 0.98, huvud: 1, axel: 0.97, armL: 1, armR: 0.96, benL: 0.98, oga: 0.94, rynkor: 1, hand: 1 },
  };

  /** Den överdelsfärg som ger händerna bäst kontrast mot hudtonen. */
  function autoFarg(hud) { return ljushet(HUD[hud].hud) < 0.3 ? 'vanilj' : 'marin'; }

  /** Räkna om valen till mått, former och färger. */
  function los(u) {
    u = Object.assign({}, STANDARD, u);
    const hud = HUD[u.hud] || HUD[1], K = KON[u.kon] || KON.neutral, B = KROPP[u.kropp] || KROPP.medel, A = ALDER[u.alder] || ALDER.vuxen;
    const barn = u.alder === 'barn';
    const axelbredd = K.axel * A.axel * (0.62 + 0.38 * B.b);
    const balB = axelbredd + 0.012 * B.b, balD = 0.1 * B.d * (u.kon === 'kvinna' ? 0.95 : 1);
    const byst = barn ? 0 : K.byst, mage = B.mage;
    const overdelNamn = u.overdelFarg === 'auto' ? autoFarg(u.hud) : u.overdelFarg;
    const overdel = TYG[overdelNamn] || TYG.marin, underdel = TYG[u.underdelFarg] || TYG.grafit;
    const skor = TYG[u.skorFarg] || TYG.vit, bonad = TYG[u.huvudbonadFarg] || TYG.vinröd;
    const har = HARFARG[u.harfarg] || HARFARG.mörkbrun;
    const huvudSkala = A.huvud, handSkala = K.hand * A.hand * (0.94 + 0.06 * B.arm);
    const framsida = -0.035 + balD;                       // bålens framsida i z
    return {
      val: u,
      matt: {                                            // det som påverkar rörelserna
        axelbredd, huvudSkala, handSkala, armSkala: A.armL, balBredd: balB,
        brostZ: framsida + byst * 0.7 + 0.004, mageZ: -0.035 + balD * 0.95 + mage + 0.004,
        vilaX: Math.max(axelbredd + 0.03, balB * Math.max(K.hoft, K.midja + B.midja) + 0.04),
      },
      skala: A.skala,
      kropp: {
        balB, balD, midja: Math.min(1.08, K.midja + B.midja), hoft: Math.min(1.12, K.hoft + B.midja * 0.6), byst, mage,
        armR: K.arm * B.arm * A.armR, halsR: K.hals * B.hals * (barn ? 0.86 : 1), benR: K.ben * B.ben * (barn ? 0.84 : 1), benL: A.benL,
      },
      ansikte: {
        kake: barn ? -0.04 : K.kake + B.ansikte * 0.6, bredd: K.bredd + B.ansikte, oga: A.oga, brynR: K.brynR * (barn ? 0.85 : 1),
        fransar: K.fransar, rynkor: A.rynkor, skagg: barn ? 'inget' : u.skagg, glasogon: !!u.glasogon, kind: barn ? 0.5 : 0.38,
      },
      plagg: { overdel: u.overdel, underdel: u.underdel, skor: u.skor, huvudbonad: u.huvudbonad, har: u.har },
      farg: {
        hud: hud.hud, hudLjus: hud.ljus, hudSkugga: hud.skugga, nagel: hud.nagel, kind: hud.kind, mun: hud.mun, lapp: hud.lapp,
        har, bryn: ljushet(har) > 0.35 ? blanda(har, '#3b2a20', 0.45) : har,
        overdel, overdelDetalj: detalj(overdel), underdel, underdelDetalj: detalj(underdel),
        skor, sula: ljushet(skor) > 0.6 ? '#b9b3a8' : '#f1ede6', huvudbonad: bonad, huvudbonadDetalj: detalj(bonad),
        glas: '#2a2136',
      },
      // Tecken syns bäst när händerna bryter av mot överdelen.
      handkontrast: kontrast(hud.hud, overdel),
      overdelNamn,
    };
  }

  /** En slumpad tecknare. slump() ger tal mellan 0 och 1. */
  function slumpa(slump) {
    slump = slump || Math.random;
    const v = (a) => a[Math.floor(slump() * a.length)];
    const alder = v(['vuxen', 'vuxen', 'vuxen', 'äldre', 'barn']), kon = v(VAL.kon);
    const hud = v(VAL.hud);
    const u = {
      hud, kon, alder, kropp: v(VAL.kropp), har: v(alder === 'barn' ? VAL.har.filter((h) => h !== 'flint') : VAL.har),
      harfarg: alder === 'äldre' ? v(['grå', 'vit', 'grå', 'mörkbrun']) : hud >= 3 ? v(['svart', 'svart', 'mörkbrun']) : v(['svart', 'mörkbrun', 'brun', 'blond', 'röd']),
      skagg: kon === 'kvinna' || alder === 'barn' ? 'inget' : v(['inget', 'inget', 'stubb', 'mustasch', 'skägg']),
      glasogon: slump() < 0.3,
      overdel: v(VAL.overdel), overdelFarg: 'auto', underdel: kon === 'man' ? v(['byxor', 'byxor', 'shorts']) : v(VAL.underdel),
      underdelFarg: v(['grafit', 'jeans', 'svart', 'beige', 'vinröd', 'marin', 'brun']),
      skor: v(VAL.skor), skorFarg: v(['vit', 'svart', 'röd', 'brun', 'gul', 'marin']),
      huvudbonad: v(['ingen', 'ingen', 'ingen', 'mössa', 'keps', 'hatt', 'sjal', 'turban', 'pannband']),
      huvudbonadFarg: v(['vinröd', 'marin', 'gul', 'mint', 'grafit', 'röd', 'rosa', 'grön']),
    };
    if (u.huvudbonad === 'sjal' && u.skagg !== 'inget') u.huvudbonad = 'ingen';
    // välj bland de överdelsfärger som ger händerna tydlig kontrast
    const bra = VAL.tyg.filter((t) => kontrast(HUD[hud].hud, TYG[t]) >= 2.6);
    u.overdelFarg = v(bra.length ? bra : [autoFarg(hud)]);
    return u;
  }

  /* B14: tillbehörens mått för kollision (och för ritningen där måtten är fasta).
   * Punkter i huvudets lokala koordinater som andelar av huvudradierna R = FIG.huvudR
   * ([x, y, z] × R), radier som andel av R[0]. Fasta meter (brättet) står i HATT.
   * Måtten följer kalotterna i render3d.js, ungefärligt (lutningen ignoreras). */
  const HATT = { bratteR: 0.17, bratteRtopp: 0.165, bratteY: 0.55, bratteTjock: 0.009 };
  const KAPSLAR = {
    hatt: [
      { namn: 'hattkulle', a: [0, 0.75, -0.05], b: [0, 1.0, -0.1], r: 0.95 },
      // brättet är platt och brett: två korsade platta kapslar på brättets höjd
      { namn: 'brätte-x', a: 'bratte-x', r: 0.2 },
      { namn: 'brätte-z', a: 'bratte-z', r: 0.2 },
    ],
    keps: [
      { namn: 'kepskulle', a: [0, 0.6, 0], b: [0, 0.85, -0.1], r: 1.0 },
      { namn: 'skärm', a: [-0.5, 0.5, 1.38], b: [0.5, 0.5, 1.38], r: 0.27 },
    ],
    mössa: [{ namn: 'mössa', a: [0, 0.5, -0.1], b: [0, 0.8, -0.2], r: 1.0 }],
    turban: [{ namn: 'turban', a: [0, 0.55, -0.1], b: [0, 0.85, -0.25], r: 1.1 }],
    sjal: [{ namn: 'sjal', a: [0, 0.5, -0.35], b: [0, -0.9, -0.45], r: 0.95 }],
  };
  const HARKAPSLAR = {
    långt: [{ namn: 'långt hår', a: [0, 0.2, -0.6], b: [0, -1.5, -0.8], r: 0.9 }],
    knut: [{ namn: 'knut', a: [0, 0.98, -0.52], b: [0, 0.98, -0.52], r: 0.48 }],
    hästsvans: [{ namn: 'hästsvans', a: [0, 0.4, -1.0], b: [0, -1.16, -1.3], r: 0.32 }],
    afro: [{ namn: 'afro', a: [0, 0.3, -0.3], b: [0, 0.6, -0.4], r: 1.3 }],
    lockigt: [{ namn: 'lockigt hår', a: [0, 0.4, -0.2], b: [0, 0.6, -0.3], r: 1.12 }],
  };

  /** Kapslar {namn, a, b, r} för huvudbonad och voluminöst hår, i meter relativt
   *  huvudets centrum (utan huvudSkala). Tom lista för 'ingen' och kort hår. */
  function tillbehorKapslar(u) {
    u = Object.assign({}, STANDARD, u);
    const T = root.Tecken, R = (T && T.FIG && T.FIG.huvudR) || [0.094, 0.112, 0.1];
    const pkt = (p) => [p[0] * R[0], p[1] * R[1], p[2] * R[2]];
    const ut = [];
    for (const k of [...(KAPSLAR[u.huvudbonad] || []), ...(HARKAPSLAR[u.har] || [])]) {
      if (k.a === 'bratte-x' || k.a === 'bratte-z') {
        const y = HATT.bratteY * R[1], l = HATT.bratteR - k.r * R[0];
        const a = k.a === 'bratte-x' ? [-l, y, 0] : [0, y, -l], b = k.a === 'bratte-x' ? [l, y, 0] : [0, y, l];
        ut.push({ namn: k.namn, a, b, r: k.r * R[0] * 0.5 });
      } else ut.push({ namn: k.namn, a: pkt(k.a), b: pkt(k.b), r: k.r * R[0] });
    }
    return ut;
  }

  /* K3: tecknaren byts vid varje tecken i spelet och i pluggläget.
   * nastaTecknare(forra, slump) väljer nästa tecknare: ungefär varannan gång en av de
   * färdiga (FORVAL), annars en slumpad. Samma tecknare kommer aldrig två gånger i rad:
   * varken samma id eller samma nyckel (hudton, hår, ålder och kläder) som forra.
   * Returnerar ett nytt utseendeobjekt med id ('Alma' … eller 'slump-<n>'). */
  let slumpNr = 0;
  /** Det som gör två tecknare lika för ögat: hudton, hår, ålder och kläder. */
  function tecknarNyckel(u) {
    u = Object.assign({}, STANDARD, u);
    return [u.hud, u.har, u.harfarg, u.alder, u.overdel, u.overdelFarg, u.underdel, u.underdelFarg].join('|');
  }
  function nastaTecknare(forra, slump) {
    slump = slump || Math.random;
    const forraId = forra && (forra.id || forra.namn), forraNyckel = forra ? tecknarNyckel(forra) : null;
    let u = null;
    for (let forsok = 0; forsok < 10; forsok++) {
      if (slump() < 0.5) {
        const f = FORVAL[Math.floor(slump() * FORVAL.length)] || FORVAL[0];
        u = Object.assign({ id: f.namn }, f);
      } else {
        slumpNr += 1;
        u = Object.assign({ id: 'slump-' + slumpNr }, slumpa(slump));
      }
      if (!forra || (u.id !== forraId && tecknarNyckel(u) !== forraNyckel)) return u;
    }
    // Tio försök utan träff (osannolikt): ta första förvalet som skiljer sig från forra.
    const f = FORVAL.find((x) => x.namn !== forraId && tecknarNyckel(x) !== forraNyckel) || FORVAL[0];
    return Object.assign({ id: f.namn }, f);
  }

  root.TeckenUtseende = { HUD, HARFARG, TYG, VAL, STANDARD, FORVAL, HATT, los, slumpa, kontrast, autoFarg, tillbehorKapslar, nastaTecknare, tecknarNyckel };
})(typeof window !== 'undefined' ? window : globalThis);
