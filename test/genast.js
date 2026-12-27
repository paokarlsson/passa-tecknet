'use strict';
// Hjälp till webbläsartesterna av spärrarna mot dubbeltryck (en halv till en sekund). Ett tryck från testet kommer
// fram för sent på en seg maskin, när spärren redan har gått ut. Därför trycker sidan själv, i samma ögonblick.

/** Förbereder ett tryck på knappen (id) så fort något matchar selektorn. Anropas före det som visar skärmen. */
const tryckGenast = (sida, selektor, knapp) => sida.evaluate(([s, id]) => {
  window.__genast = null;
  const o = new MutationObserver(() => {
    if (!document.querySelector(s)) return;
    o.disconnect();
    const k = document.getElementById(id);
    window.__genast = k.getAttribute('aria-disabled') === 'true' ? 'spärrad' : 'öppen';
    k.click();
  });
  o.observe(document.body, { subtree: true, attributes: true });
}, [selektor, knapp]);
/** 'spärrad' eller 'öppen' när trycket kom, null om det inte har kommit. */
const genast = (sida) => sida.evaluate(() => window.__genast);

/** Stänger sidor som ett underkänt test lämnade öppna, så att de inte sinkar testerna efter. */
const stangKvar = async (webblasare) => { if (webblasare) await Promise.all(webblasare.contexts().map((c) => c.close())); };

module.exports = { tryckGenast, genast, stangKvar };
