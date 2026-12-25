'use strict';
// Hjälp för tester av sorterna i upplägget (S7: brickor med kryssruta).

/** Väljer bara sorten id, som om någon kryssade i den och ur de andra. */
async function valjSort(sida, id) {
  await sida.waitForSelector(`#sort-${id}`, { state: 'attached' });
  await sida.evaluate((v) => {
    const alla = [...document.querySelectorAll('input[name="sort"]')];
    for (const b of alla) b.checked = b.value === v;
    alla.find((b) => b.value === v).dispatchEvent(new Event('change', { bubbles: true }));
  }, id);
}
/** De valda sorterna, till exempel 'vanlig' eller 'udda,bokstavera'. */
const valdSort = (sida) => sida.$$eval('input[name="sort"]:checked', (l) => l.map((x) => x.value).join(','));

module.exports = { valjSort, valdSort };
