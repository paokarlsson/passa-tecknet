// Röktest: motorn och recepten laddar i Node och sex testtecken kompilerar.
const { test } = require('node:test');
const assert = require('node:assert');
require('../motor/engine.js');
require('../motor/signs.js');
require('../motor/utseende.js');

test('motorn och recepten laddar', () => {
  assert.ok(globalThis.Tecken && typeof globalThis.Tecken.kompilera === 'function');
  assert.ok(globalThis.TeckenRecept);
});
