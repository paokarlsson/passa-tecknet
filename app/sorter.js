/**
 * Sorter som ändrar visningen (H4, grunden).
 * Ett gemensamt ramverk för sorter i spelet: varje sort har {id, namn, beskrivning, visning(t, slump)},
 * där t är sekunder sedan tecknet började visas och slump är en funktion med värden i [0,1)
 * (t.ex. PassaSpel.skapaSlump(fro) från app/spel.js). visning returnerar {spegel, vinkel, fart}:
 *   spegel – true visar tecknet spegelvänt (vänsterhänt tecknare),
 *   vinkel – kamerans vinkel i grader runt tecknaren (0 = framifrån, 90 = från sidan),
 *   fart   – uppspelningsfart (1 = normal fart).
 * Sorter: 'vanlig' (neutral visning), 'spegeln' (vänsterhänt eller från sidan, lottas en gång per runda)
 * och 'snabbare' (Snabbare och snabbare: farten börjar i kvarts fart och fördubblas var 4:e sekund
 * upp till normal fart).
 * H4: app/index.html har sortvalet (#sort) på startskärmen och använder visningFor i ritslingan:
 * spegel och vinkel går till render-valen och farten multipliceras med nivåns fart.
 * Ren logik utan DOM, så att den går att testa i Node.
 * Sätter root.Sorter i webbläsaren och module.exports i Node.
 */
(function (root) {
  'use strict';

  /** Farten i Snabbare och snabbare när tecknet börjar visas. */
  const START_FART = 0.25;
  /** Sekunder tills farten fördubblas i Snabbare och snabbare. */
  const FORDUBBLING = 4;

  /** De två vyerna i Spegeln. */
  const SPEGEL_VYER = Object.freeze([
    Object.freeze({ namn: 'vänsterhänt', spegel: true, vinkel: 0 }),
    Object.freeze({ namn: 'från sidan', spegel: false, vinkel: 90 }),
  ]);

  function neutral() {
    return { spegel: false, vinkel: 0, fart: 1 };
  }

  function standardSlump(slump) {
    return typeof slump === 'function' ? slump : Math.random;
  }

  /**
   * Väljer Spegelns vy med slump(): vänsterhänt eller från sidan.
   * Anropas en gång per runda; samma frö ger samma vy.
   */
  function valjSpegelVy(slump) {
    const r = standardSlump(slump)();
    const vy = r < 0.5 ? SPEGEL_VYER[0] : SPEGEL_VYER[1];
    return { namn: vy.namn, spegel: vy.spegel, vinkel: vy.vinkel };
  }

  /** Fartkurvan i Snabbare och snabbare: min(1, START_FART * 2^(t / FORDUBBLING)). */
  function snabbareFart(t) {
    const sek = Number.isFinite(t) && t > 0 ? t : 0;
    return Math.min(1, START_FART * Math.pow(2, sek / FORDUBBLING));
  }

  const SORTER = Object.freeze({
    vanlig: Object.freeze({
      id: 'vanlig',
      namn: 'Vanlig',
      beskrivning: 'Tecknet visas framifrån i normal fart.',
      visning: function () {
        return neutral();
      },
    }),
    spegeln: Object.freeze({
      id: 'spegeln',
      namn: 'Spegeln',
      beskrivning: 'Tecknet visas vänsterhänt eller från sidan. Vyn lottas en gång per runda.',
      visning: function (t, slump) {
        const vy = valjSpegelVy(slump);
        return { spegel: vy.spegel, vinkel: vy.vinkel, fart: 1 };
      },
    }),
    snabbare: Object.freeze({
      id: 'snabbare',
      namn: 'Snabbare och snabbare',
      beskrivning: 'Tecknet börjar i kvarts fart och blir snabbare tills det går i normal fart efter åtta sekunder.',
      visning: function (t) {
        return { spegel: false, vinkel: 0, fart: snabbareFart(t) };
      },
    }),
  });

  /** Hämtar en sort med ID. Kastar ett fel för okänd sort. */
  function hamtaSort(id) {
    if (typeof id !== 'string' || !Object.prototype.hasOwnProperty.call(SORTER, id)) {
      throw new Error('Okänd sort: ' + String(id) + '. Kända sorter: ' + Object.keys(SORTER).join(', ') + '.');
    }
    return SORTER[id];
  }

  /**
   * Visningen för sorten id vid tiden t (sekunder). slump används av sorter som lottar
   * (Spegeln) och ska anropas en gång per runda; spara resultatet för rundan.
   */
  function visningFor(id, t, slump) {
    return hamtaSort(id).visning(t, slump);
  }

  const Sorter = {
    SORTER, SPEGEL_VYER, START_FART, FORDUBBLING,
    hamtaSort, visningFor, valjSpegelVy, snabbareFart,
  };
  root.Sorter = Sorter;
  if (typeof module !== 'undefined' && module.exports) module.exports = Sorter;
})(typeof window !== 'undefined' ? window : globalThis);
