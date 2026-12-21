// A11: synonymerna i data/tecken.json är giltiga och entydiga.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

require('../motor/engine.js');
const { valideraRecept } = require('../motor/validera.js');

const rot = path.join(__dirname, '..');
const recept = JSON.parse(fs.readFileSync(path.join(rot, 'data', 'tecken.json'), 'utf8'));
const norm = (s) => String(s).trim().toLowerCase();
const medSyn = Object.entries(recept).filter(([, r]) => r.synonymer !== undefined);

test('minst 30 recept har synonymer', () => {
  assert.ok(medSyn.length >= 30, 'bara ' + medSyn.length + ' recept har synonymer');
});

test('recepten med synonymer godkänns av validera', () => {
  for (const [id, r] of medSyn) {
    const fel = valideraRecept(id, r);
    assert.deepEqual(fel, [], id + ': ' + JSON.stringify(fel));
  }
});

test('ingen synonym är lika med ord eller synonym i något annat recept', () => {
  const agare = new Map();
  for (const [id, r] of Object.entries(recept)) {
    if (typeof r.ord === 'string') {
      const k = norm(r.ord);
      if (!agare.has(k)) agare.set(k, new Set());
      agare.get(k).add(id);
    }
  }
  for (const [id, r] of medSyn) {
    for (const s of r.synonymer) {
      const k = norm(s);
      if (!agare.has(k)) agare.set(k, new Set());
      agare.get(k).add(id);
    }
  }
  for (const [id, r] of medSyn) {
    for (const s of r.synonymer) {
      const ids = [...agare.get(norm(s))];
      assert.deepEqual(ids, [id], "synonymen '" + s + "' i " + id + ' finns också i ' + ids.join(', '));
    }
  }
});
