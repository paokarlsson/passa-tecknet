// R9-skydd: «prognos.mjs justera» vägrar värden som inte är tal i numeriska fält.
// Körs mot en tmp-kopia via PROGNOS_ROT, så repots planering/ rörs aldrig.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const REPO = path.join(__dirname, '..');
const VERKTYG = path.join(REPO, 'verktyg/prognos.mjs');

function kopia() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'prognos-justera-'));
  fs.mkdirSync(path.join(tmp, 'planering'));
  for (const f of ['prognos.csv', 'prognoslogg.csv', 'kalibrering.json', 'sprintar.csv']) {
    const k = path.join(REPO, 'planering', f);
    if (fs.existsSync(k)) fs.copyFileSync(k, path.join(tmp, 'planering', f));
  }
  fs.cpSync(path.join(REPO, 'docs'), path.join(tmp, 'docs'), { recursive: true });
  return tmp;
}
const kor = (tmp, args) => spawnSync('node', [VERKTYG, 'justera', ...args, '--sprint', '73', '--orsak', 'test', '--tid', '2026-12-20T00:00:00Z'],
  { env: { ...process.env, PROGNOS_ROT: tmp }, encoding: 'utf8' });
const forstaId = (tmp) => fs.readFileSync(path.join(tmp, 'planering', 'prognos.csv'), 'utf8').split('\n')[1].split(';')[0];

test('justera avvisar icke-tal i numeriska fält och lämnar filerna orörda', () => {
  const tmp = kopia();
  try {
    const id = forstaId(tmp);
    const fore = ['prognos.csv', 'prognoslogg.csv'].map((f) => fs.readFileSync(path.join(tmp, 'planering', f), 'utf8'));
    for (const [falt, varde] of [['est_sprintar', 'oförändrad'], ['kvar_andel', 'halv'], ['bas_output', ''], ['bas_total', '12abc'], ['est_sprintar', 'NaN']]) {
      const r = kor(tmp, [id, falt, varde]);
      assert.strictEqual(r.status, 1, `${falt}=${varde} borde ge exit 1`);
      assert.match(r.stderr, new RegExp(`${falt} är numeriskt`), r.stderr);
    }
    const efter = ['prognos.csv', 'prognoslogg.csv'].map((f) => fs.readFileSync(path.join(tmp, 'planering', f), 'utf8'));
    assert.deepStrictEqual(efter, fore);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});

test('justera tar fortfarande emot tal och text i textfält', () => {
  const tmp = kopia();
  try {
    const id = forstaId(tmp);
    let r = kor(tmp, [id, 'est_sprintar', '20']);
    assert.strictEqual(r.status, 0, r.stderr);
    r = kor(tmp, [id, 'kvar_andel', '0.5']);
    assert.strictEqual(r.status, 0, r.stderr);
    r = kor(tmp, [id, 'osakerhet', 'hög']);
    assert.strictEqual(r.status, 0, r.stderr);
    const rad = fs.readFileSync(path.join(tmp, 'planering', 'prognos.csv'), 'utf8').split('\n').find((x) => x.startsWith(id + ';')).split(';');
    assert.strictEqual(rad[8], '20');
    assert.strictEqual(rad[7], '0.5');
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});
