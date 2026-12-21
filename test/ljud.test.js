// R10 (sprint 78): valfritt ljud. Avstängt från början, valet sparas, ingen AudioContext
// förrän ljudet slås på, och vibration bara när ljudet är på.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

const Ljud = require('../app/ljud.js');
const sw = require('../app/sw.js');

function minneslagring() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), m };
}

function attrapp() {
  const logg = { kontexter: 0, toner: [], vibrationer: [] };
  const param = () => ({ setValueAtTime() {}, exponentialRampToValueAtTime() {} });
  const skapaKontext = () => {
    logg.kontexter++;
    return {
      state: 'running',
      currentTime: 0,
      destination: {},
      createOscillator() {
        const o = { type: '', frequency: param(), connect() {}, start() {}, stop() {} };
        const sf = o.frequency.setValueAtTime;
        o.frequency.setValueAtTime = (f, t) => { logg.toner.push(f); sf(f, t); };
        return o;
      },
      createGain() { return { gain: param(), connect() {} }; },
    };
  };
  return { logg, skapaKontext, vibrera: (ms) => logg.vibrationer.push(ms) };
}

test('ljudet är av från början och spela() är tyst utan kontext och utan vibration', () => {
  const a = attrapp();
  const l = Ljud.skapaLjud({ lagring: minneslagring(), skapaKontext: a.skapaKontext, vibrera: a.vibrera });
  assert.equal(l.paSlaget(), false);
  for (const n of ['ratt', 'fel', 'kort']) assert.equal(l.spela(n), false);
  assert.equal(a.logg.kontexter, 0, 'ingen AudioContext får skapas när ljudet är av');
  assert.deepEqual(a.logg.vibrationer, [], 'ingen vibration när ljudet är av');
});

test('valet sparas i localStorage och läses tillbaka', () => {
  const lagring = minneslagring();
  const a = attrapp();
  const l = Ljud.skapaLjud({ lagring, skapaKontext: a.skapaKontext, vibrera: a.vibrera });
  l.slaPa();
  assert.equal(lagring.getItem('passa-tecknet:ljud'), 'pa');
  assert.equal(Ljud.skapaLjud({ lagring, skapaKontext: a.skapaKontext }).paSlaget(), true);
  l.vaxla();
  assert.equal(lagring.getItem('passa-tecknet:ljud'), 'av');
  assert.equal(Ljud.skapaLjud({ lagring, skapaKontext: a.skapaKontext }).paSlaget(), false);
});

test('en kontext skapas först efter slaPa(), en gång, och ljuden spelas med toner', () => {
  const a = attrapp();
  const l = Ljud.skapaLjud({ lagring: minneslagring(), skapaKontext: a.skapaKontext, vibrera: a.vibrera });
  assert.equal(a.logg.kontexter, 0);
  l.slaPa();
  assert.equal(a.logg.kontexter, 1);
  assert.equal(l.spela('ratt'), true);
  assert.deepEqual(a.logg.toner, [660, 880], 'rätt är två stigande toner');
  assert.equal(l.spela('fel'), true);
  assert.equal(l.spela('kort'), true);
  assert.equal(a.logg.kontexter, 1, 'samma kontext återanvänds');
  assert.deepEqual(a.logg.vibrationer, [80], 'kort vibration bara vid fel');
  assert.equal(l.spela('okant'), false);
  l.slaAv();
  assert.equal(l.spela('fel'), false);
  assert.deepEqual(a.logg.vibrationer, [80], 'ingen vibration efter slaAv()');
});

test('utan lagring och utan Web Audio kastar ljudet inga fel', () => {
  const l = Ljud.skapaLjud({ lagring: null, skapaKontext: () => null, vibrera: () => {} });
  assert.equal(l.paSlaget(), false);
  l.slaPa();
  assert.equal(l.spela('ratt'), false);
  const trasig = { getItem() { throw new Error('nej'); }, setItem() { throw new Error('nej'); } };
  const l2 = Ljud.skapaLjud({ lagring: trasig, skapaKontext: () => { throw new Error('nej'); } });
  assert.equal(l2.paSlaget(), false);
  assert.doesNotThrow(() => { l2.slaPa(); l2.spela('fel'); });
});

