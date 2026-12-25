/* Valfritt ljud i spelet (R10, första delen).
 *
 * Ljudet är avstängt från början. Det slås på med högtalarknappen och valet sparas i
 * localStorage under nyckeln 'passa-tecknet:ljud' ('pa' eller 'av'). Inga ljudfiler:
 * tonerna görs med en OscillatorNode och en GainNode i Web Audio.
 *
 *   Ljud.paSlaget()            -> false från början
 *   Ljud.slaPa() / slaAv() / vaxla()
 *   Ljud.spela('ratt' | 'fel' | 'kort' | 'slag' | 'small')
 *
 * Ingen AudioContext skapas förrän ljudet är på (webbläsare kräver ofta en användargest,
 * och den som inte vill ha ljud ska inte få någon ljudmotor startad). Ljudens egen vibration
 * används bara när ljudet är på. Bombens vibration sköts av app/index.html och har en egen
 * inställning (vibration i app/installningar.js), som också stänger av den här.
 *
 * skapaLjud({ lagring, skapaKontext, vibrera }) går att injicera i Node-testet.
 * Filen följer appens mönster: globalThis.Ljud i webbläsaren och module.exports i Node.
 */
(function (root) {
  'use strict';

  const NYCKEL = 'passa-tecknet:ljud';

  /** Tonerna: [frekvens i Hz, start i s, längd i s, vågform]. */
  const LJUD = {
    ratt: [[660, 0, 0.12, 'sine'], [880, 0.12, 0.12, 'sine']],
    fel: [[220, 0, 0.2, 'triangle']],
    kort: [[1200, 0, 0.04, 'square']],
    slag: [[90, 0, 0.08, 'sine']], // U7: bombens slag
    small: [[120, 0, 0.35, 'sawtooth'], [60, 0.1, 0.5, 'triangle']], // U7: bomben smäller
  };
  const VIBRATION = { fel: 80 };

  function standardLagring() {
    try { return root.localStorage || null; } catch (e) { return null; }
  }
  function standardKontext() {
    const K = root.AudioContext || root.webkitAudioContext;
    return K ? new K() : null;
  }
  function standardVibrera(ms) {
    if (root.Installningar && root.Installningar.las().vibration === false) return;
    const n = root.navigator;
    if (n && typeof n.vibrate === 'function') n.vibrate(ms);
  }

  function skapaLjud(val) {
    const o = val || {};
    const lagring = 'lagring' in o ? o.lagring : standardLagring();
    const skapaKontext = o.skapaKontext || standardKontext;
    const vibrera = o.vibrera || standardVibrera;
    let kontext = null;

    function las() {
      try { return lagring ? lagring.getItem(NYCKEL) : null; } catch (e) { return null; }
    }
    function skriv(v) {
      try { if (lagring) lagring.setItem(NYCKEL, v); } catch (e) { /* ingen lagring: valet gäller bara nu */ }
    }
    let pa = las() === 'pa';

    function hamtaKontext() {
      if (!pa) return null;
      if (!kontext) {
        try { kontext = skapaKontext(); } catch (e) { kontext = null; }
      }
      if (kontext && kontext.state === 'suspended' && typeof kontext.resume === 'function') {
        try { const p = kontext.resume(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* tyst */ }
      }
      return kontext;
    }

    function ton(k, frekvens, start, langd, vag) {
      const t0 = (k.currentTime || 0) + start;
      const osc = k.createOscillator();
      const gain = k.createGain();
      osc.type = vag;
      osc.frequency.setValueAtTime(frekvens, t0);
      // Kort in- och uttoning så att tonen inte klickar.
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(0.2, t0 + Math.min(0.01, langd / 4));
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + langd);
      osc.connect(gain);
      gain.connect(k.destination);
      osc.start(t0);
      osc.stop(t0 + langd + 0.02);
    }

    const api = {
      NYCKEL,
      paSlaget: () => pa,
      slaPa() {
        pa = true;
        skriv('pa');
        hamtaKontext();
        return pa;
      },
      slaAv() {
        pa = false;
        skriv('av');
        return pa;
      },
      vaxla() { return pa ? api.slaAv() : api.slaPa(); },
      /** Spelar ett av ljuden. Tyst (och utan vibration) när ljudet är av. Returnerar true om det spelades. */
      spela(namn) {
        if (!pa || !LJUD[namn]) return false;
        if (VIBRATION[namn]) { try { vibrera(VIBRATION[namn]); } catch (e) { /* tyst */ } }
        const k = hamtaKontext();
        if (!k) return false;
        try {
          for (const [f, s, l, v] of LJUD[namn]) ton(k, f, s, l, v);
        } catch (e) { return false; }
        return true;
      },
    };
    return api;
  }

  const Ljud = skapaLjud();
  Ljud.skapaLjud = skapaLjud;
  Ljud.LJUD = LJUD;
  root.Ljud = Ljud;
  if (typeof module !== 'undefined' && module.exports) module.exports = Ljud;
})(typeof globalThis !== 'undefined' ? globalThis : this);
