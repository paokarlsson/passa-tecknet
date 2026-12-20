// Prognosverktygets kapacitetsmodell (retro 1). Körs mot en tmp-kopia via PROGNOS_ROT.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');

const REPO = path.join(__dirname, '..');
const VERKTYG = path.join(REPO, 'verktyg/prognos.mjs');
const FIXTUR = path.join(__dirname, 'fixtures/prognos-s5');

function hashMapp(mapp) {
  const h = crypto.createHash('sha256');
  const gå = (d) => { for (const f of fs.readdirSync(d).sort()) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) gå(p); else h.update(p).update(fs.readFileSync(p)); } };
  gå(mapp);
  return h.digest('hex');
}
function lasCsv(fil) {
  const rader = fs.readFileSync(fil, 'utf8').replace(/\n+$/, '').split('\n').map((r) => r.split(';'));
  const huvud = rader[0];
  return { huvud, rader: rader.slice(1), obj: rader.slice(1).map((r) => Object.fromEntries(r.map((v, i) => [huvud[i], v]))) };
}
function kopia() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'prognos-'));
  fs.cpSync(path.join(REPO, 'docs'), path.join(tmp, 'docs'), { recursive: true });
  fs.cpSync(path.join(REPO, 'planering'), path.join(tmp, 'planering'), { recursive: true });
  // Läget efter sprint 5 (före modellbyte) är fryst i test/fixtures/prognos-s5 och läggs över kopian,
  // så att testet fortsätter fungera när repots planering/ har bytt modell och fått fler sprintar.
  fs.cpSync(FIXTUR, tmp, { recursive: true });
  return tmp;
}
const kor = (tmp, args) => execFileSync('node', [VERKTYG, ...args], { env: { ...process.env, PROGNOS_ROT: tmp }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
const nara = (x, mal, tol, namn) => assert.ok(Math.abs(Number(x) - mal) <= tol, `${namn}: ${x} ska vara ${mal} ±${tol}`);

const repoHash = hashMapp(path.join(REPO, 'planering'));
const tmp = kopia();
const P = (f) => path.join(tmp, 'planering', f);
const loggFore = lasCsv(P('prognoslogg.csv')).rader.length;
kor(tmp, ['modellbyte', '--sprint', '5', '--tid', '2026-12-20T09:41:00.000Z']);

test('modellbyte ger startvärdena ur sprint 1–5', () => {
  const kal = JSON.parse(fs.readFileSync(P('kalibrering.json'), 'utf8'));
  assert.equal(kal.modell, 'kapacitet');
  const p = kal.param;
  nara(p.C_T, 3514383, 1, 'C_T');
  nara(p.C_O, 26387, 1, 'C_O');
  nara(p.V, 1.11, 0.005, 'V');
  nara(p.D, 4.70, 0.01, 'D');
  nara(p.G, 0.285, 0.01, 'G');
  nara(p.B, 2.59e6, 0.02e6, 'B');
  assert.equal(p.n, 5);
  assert.equal(p.W_MIN, 0.2);
  assert.equal(kal.obs.length, 5);
  assert.ok(kal.obs.every((o) => o.svar > 0 && o.huvud_total > 0 && o.huvud_svar > 0));
  assert.equal(kal.historik.at(-1).typ, 'modellbyte');
});

test('modellbyte loggar PARAM, omräkningar och TOTAL med intervall', () => {
  const logg = lasCsv(P('prognoslogg.csv')).obj.slice(loggFore);
  const param = logg.filter((l) => l.id === 'PARAM');
  assert.deepEqual(param.map((l) => l.falt).sort(), ['B', 'C_O', 'C_T', 'D', 'G', 'V']);
  assert.ok(param.every((l) => l.metod === 'modellbyte'));
  assert.ok(logg.some((l) => !['PARAM', 'TOTAL'].includes(l.id) && l.metod === 'modellbyte' && l.falt === 'est_total'));
  const tot = Object.fromEntries(logg.filter((l) => l.id === 'TOTAL').map((l) => [l.falt, l]));
  for (const f of ['kvar_total', 'kvar_output', 'kvar_minuter']) assert.ok(tot[f], `TOTAL ${f} saknas`);
  nara(tot.kvar_total.nytt, 473e6, 473e6 * 0.03, 'kvar_total');
  assert.match(tot.kvar_total.orsak, /intervall \[\d+,\d+\]/);
  assert.match(tot.kvar_output.orsak, /intervall/);
  assert.match(tot.kvar_minuter.orsak, /vägg/);
  const est = lasCsv(P('prognos.csv'));
  assert.equal(est.huvud.at(-1), 'est_minuter');
});

test('modellbyte går inte att köra två gånger', () => {
  assert.throws(() => kor(tmp, ['modellbyte', '--sprint', '5']), /används redan/);
});

test('simulerad sprint 6 uppdaterar med w=0,2 och loggar termerna', () => {
  const kal0 = JSON.parse(fs.readFileSync(P('kalibrering.json'), 'utf8'));
  const fore = lasCsv(P('prognoslogg.csv')).rader.length;
  kor(tmp, ['sprint', '--sprint', '6', '--matning', P('matningar/sprint-5.json'), '--start', '2026-12-20T09:41:00.000Z',
    '--slut', '2026-12-20T09:46:00.000Z', '--plan', 'Q2:0.7', '--delvis', 'Q2:0.7', '--mal', 'x', '--tid', '2026-12-20T09:46:00.000Z']);
  const kal = JSON.parse(fs.readFileSync(P('kalibrering.json'), 'utf8'));
  nara(kal.param.C_T, kal0.param.C_T + 0.2 * (3696596 - kal0.param.C_T), 1, 'C_T efter sprint 6');
  assert.equal(kal.param.n, 6);
  const logg = lasCsv(P('prognoslogg.csv'));
  const nya = logg.obj.slice(fore);
  const param = nya.filter((l) => l.id === 'PARAM' && l.metod.startsWith('kapacitet: X+w'));
  assert.ok(param.length >= 4);
  assert.ok(param.every((l) => Number(l.faktor) === 0.2));
  const tot = nya.find((l) => l.id === 'TOTAL' && l.falt === 'kvar_total');
  for (const ord of ['levererat', 'kostnad', 'hastighet', 'scope', 'intervall']) assert.match(tot.orsak, new RegExp(ord));
  assert.ok(nya.some((l) => l.id === 'TOTAL' && l.falt === 'kvar_output'));
  assert.ok(nya.some((l) => l.id === 'TOTAL' && l.falt === 'kvar_minuter'));
  assert.ok(nya.some((l) => l.metod === 'omräkning kapacitet'));
  // Obruten nr-följd och lika många fält på varje rad.
  logg.obj.forEach((l, i) => assert.equal(Number(l.nr), i + 1, `nr på rad ${i + 1}`));
  for (const fil of ['prognoslogg.csv', 'prognos.csv', 'sprintar.csv']) {
    const c = lasCsv(P(fil));
    for (const r of c.rader) assert.equal(r.length, c.huvud.length, `${fil}: fel antal fält`);
  }
  const s6 = lasCsv(P('sprintar.csv')).obj.at(-1);
  assert.equal(s6.sprint, '6');
  assert.match(s6.intervall, /^\d+–\d+$/);
  assert.equal(s6.V_fore, '1.110');
  const q2 = lasCsv(P('prognos.csv')).obj.find((r) => r.id === 'Q2');
  assert.equal(Number(q2.kvar_andel), 0.3);
});

test('den gamla modellen fungerar när kal.modell saknas', () => {
  const t2 = kopia();
  kor(t2, ['sprint', '--sprint', '6', '--matning', path.join(t2, 'planering/matningar/sprint-5.json'), '--start', '2026-12-20T09:41:00.000Z',
    '--slut', '2026-12-20T09:46:00.000Z', '--plan', 'Q2:0.7', '--delvis', 'Q2:0.7', '--mal', 'x', '--tid', '2026-12-20T09:46:00.000Z']);
  const kal = JSON.parse(fs.readFileSync(path.join(t2, 'planering/kalibrering.json'), 'utf8'));
  assert.equal(kal.modell, undefined);
  assert.equal(kal.historik.at(-1).sprint, 6);
  const logg = lasCsv(path.join(t2, 'planering/prognoslogg.csv'));
  assert.ok(logg.obj.slice(-3).some((l) => l.metod === 'sprintutfall + kalibrering'));
  for (const r of logg.rader) assert.equal(r.length, logg.huvud.length);
});

test('repots egna planering/ är orörd', () => {
  assert.equal(hashMapp(path.join(REPO, 'planering')), repoHash);
});

test('kapacitetsmodellen avvisar en sprint som redan är registrerad och lämnar filerna orörda', () => {
  const fore = hashMapp(path.join(tmp, 'planering'));
  assert.throws(() => kor(tmp, ['sprint', '--sprint', '6', '--matning', P('matningar/sprint-5.json'), '--plan', 'Q2:0.3', '--delvis', 'Q2:0.3', '--mal', 'x']), /redan registrerad/);
  assert.equal(hashMapp(path.join(tmp, 'planering')), fore);
});

test('justera räknar est med kapacitetsmodellen och loggar ändringen', () => {
  const kal = JSON.parse(fs.readFileSync(P('kalibrering.json'), 'utf8'));
  const fore = lasCsv(P('prognoslogg.csv')).rader.length;
  const oppen = lasCsv(P('prognos.csv')).obj.find((r) => r.status !== 'Klar' && Number(r.est_sprintar) > 0 && r.id !== 'Q2');
  kor(tmp, ['justera', oppen.id, 'est_sprintar', '2', '--orsak', 'test', '--sprint', '6', '--tid', '2026-12-20T09:47:00.000Z']);
  const efter = lasCsv(P('prognos.csv')).obj.find((r) => r.id === oppen.id);
  nara(efter.est_total, 2 * kal.param.C_T / kal.param.V, 1, 'est_total efter justera');
  const nya = lasCsv(P('prognoslogg.csv')).obj.slice(fore);
  assert.ok(nya.some((l) => l.id === oppen.id && l.falt === 'est_total'));
  assert.ok(nya.some((l) => l.id === 'TOTAL' && l.falt === 'kvar_total'));
});

test('fixturen och repots huvudrader stämmer överens', () => {
  for (const f of ['prognos.csv', 'prognoslogg.csv']) {
    const repo = fs.readFileSync(path.join(REPO, 'planering', f), 'utf8').split('\n')[0];
    const fix = fs.readFileSync(path.join(FIXTUR, 'planering', f), 'utf8').split('\n')[0];
    assert.ok(repo.startsWith(fix.split(';').slice(0, 5).join(';')), `${f}: huvudet har ändrats oväntat`);
  }
});
