// motor/mening.js med projektets recept och handalfabet förvalda, så att testerna kan skriva
// Mening.tidslinje(m). Egna val (till exempel val.recept) går före.
const Mening = require('../../motor/mening.js');
const { recept, alfabet } = require('./data.js');

const medData = (fn) => (m, val) => fn(m, Object.assign({ recept, alfabet }, val));

module.exports = Object.assign({}, Mening, {
  tidslinje: medData(Mening.tidslinje),
  valideraMening: medData(Mening.valideraMening),
  valideraAlla: medData(Mening.valideraAlla),
});
