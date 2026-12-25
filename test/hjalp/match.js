'use strict';
// S1, S8: hjälp för tester som spelar vidare efter första frågan. Med bomb skickar ett rätt svar mobilen
// vidare, och ett fel svar ger en ny fråga till samma spelare.

/** Stänger av de slumpade frikorten i en startad match. */
const utanFrikort = (sida) => sida.evaluate(() => { window.__spel.frikortChans = 0; });

/** Klickar på rätt svar. Fungerar i de sorter där svarsknapparna har data-id. */
async function svaraRatt(sida) {
  const id = await sida.evaluate(() => window.__spel.fraga.tecken);
  await sida.click(`#svar button[data-id="${id}"]`);
}
async function svaraFel(sida) {
  const id = await sida.evaluate(() => window.__spel.fraga.tecken);
  await sida.locator(`#svar button:not([data-id="${id}"])`).first().click();
}
/** Trycker på knappen på överlämningsskärmen. Efter ett svar tar den emot tryck först efter en halv sekund. */
const taMobilen = (sida) => sida.click('#redo:not([aria-disabled])');
/** Namnet på den som har mobilen. */
const haller = (sida) => sida.evaluate(() => window.__spel.spelare[window.__spel.haller].namn);

module.exports = { utanFrikort, svaraRatt, svaraFel, taMobilen, haller };
