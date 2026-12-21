// Teckendatat som testerna läser: recepten (med arv upplöst), handalfabetet och meningarna.
const { losUppArv } = require('../../motor/arv.js');

const recept = losUppArv(require('../../data/tecken.json')).recept;
const alfabet = require('../../data/handalfabet.json');
const meningar = require('../../data/meningar.json').meningar;

module.exports = { recept, alfabet, meningar };
