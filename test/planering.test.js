// Planeringen måste gå att analysera: varje uppgift har en prognos och loggen är obruten.
const { test } = require('node:test');
const assert = require('node:assert');
const { readFileSync, existsSync } = require('node:fs');
const { join } = require('node:path');

const rot = join(__dirname, '..');
function csv(fil) {
  const [h, ...r] = readFileSync(join(rot, fil), 'utf8').trim().split('\n');
  const f = h.split(';');
  return r.map((x) => { const v = x.split(';'); assert.strictEqual(v.length, f.length, `${fil}: fel antal fält i «${x.slice(0, 60)}»`); return Object.fromEntries(f.map((k, i) => [k, v[i]])); });
}

test('varje backloggsuppgift har en prognos', () => {
  const backlogg = csv('docs/backlogg.csv');
  const prognos = csv('planering/prognos.csv');
  const ids = new Set(prognos.map((p) => p.id));
  for (const b of backlogg) assert.ok(ids.has(b.ID), `prognos saknas för ${b.ID}`);
  for (const p of prognos) {
    for (const k of ['est_output', 'est_total', 'bas_total', 'ursprung_total', 'kvar_andel', 'est_sprintar']) assert.ok(Number.isFinite(Number(p[k])), `${p.id}.${k} är inget tal`);
    assert.ok(['hel', 'delvis', 'manuell'].includes(p.ai_genomforbarhet), `${p.id}: okänd genomförbarhet`);
  }
});

test('status i prognosen och backloggen stämmer', () => {
  const backlogg = Object.fromEntries(csv('docs/backlogg.csv').map((b) => [b.ID, b.Status]));
  for (const p of csv('planering/prognos.csv')) assert.strictEqual(p.status, backlogg[p.id], `${p.id}: ${p.status} ≠ ${backlogg[p.id]}`);
});

test('prognosloggen är numrerad i följd och har orsak på varje rad', () => {
  const logg = csv('planering/prognoslogg.csv');
  assert.ok(logg.length > 0);
  logg.forEach((r, i) => {
    assert.strictEqual(Number(r.nr), i + 1, `loggrad ${i + 1} har nr ${r.nr}`);
    assert.ok(r.orsak && r.metod, `loggrad ${r.nr} saknar orsak eller metod`);
  });
});

test('varje sprint har mätning och loggade prognosändringar', () => {
  if (!existsSync(join(rot, 'planering/sprintar.csv'))) return;
  const logg = csv('planering/prognoslogg.csv');
  for (const s of csv('planering/sprintar.csv')) {
    assert.ok(existsSync(join(rot, `planering/matningar/sprint-${s.sprint}.json`)), `mätning saknas för sprint ${s.sprint}`);
    assert.ok(logg.some((r) => r.sprint === s.sprint && r.id === 'TOTAL'), `sprint ${s.sprint} saknar TOTAL-rad i loggen`);
    assert.ok(Number(s.faktisk_total) > 0, `sprint ${s.sprint} saknar faktiskt utfall`);
  }
});
