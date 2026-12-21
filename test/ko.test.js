// Tåget (verktyg/tag.mjs): kön ska gå att lita på, eftersom den styr vad agenterna bygger.
// Planer från projektledaren kontrolleras här innan de läggs in, och köfilen i repot ska alltid vara hel.
const { test } = require('node:test');
const assert = require('node:assert');
const { readFileSync, existsSync } = require('node:fs');
const { join } = require('node:path');

const rot = join(__dirname, '..');
const ko = () => import('../verktyg/ko.mjs');
const punkt = (extra = {}) => ({
  titel: 'Visa rekvisitan i pluggkortet', backlogg: ['K8'], beskrivning: 'Rita situationens rekvisita i hörnet av tecknarduken.',
  klart_nar: ['Rekvisitan syns i plugg.html'], filer: ['app/plugg.js', 'test/plugg.test.js'], tester: ['test/plugg.test.js'],
  storlek_min: 6, svar: false, ...extra,
});

test('köfilen i repot är hel', async () => {
  const K = await ko();
  assert.deepStrictEqual(K.kollaKo(K.lasKo(rot)), []);
});

test('tågloggen har lika många fält på varje rad', () => {
  const fil = join(rot, 'planering/taglogg.csv');
  if (!existsSync(fil)) return;
  const [h, ...rader] = readFileSync(fil, 'utf8').trim().split('\n');
  for (const r of rader) assert.strictEqual(r.split(';').length, h.split(';').length, `fel antal fält i «${r.slice(0, 60)}»`);
});

test('en punkt måste ha kriterier, filer inom repot, tester som täcks av filer och en rimlig storlek', async () => {
  const K = await ko();
  assert.deepStrictEqual(K.kollaInnehall(punkt()), []);
  assert.match(K.kollaInnehall(punkt({ klart_nar: [] })).join(), /klart_nar/);
  assert.match(K.kollaInnehall(punkt({ filer: ['../hemligt.txt'] })).join(), /ingen sökväg/);
  assert.match(K.kollaInnehall(punkt({ filer: ['/etc/passwd'] })).join(), /ingen sökväg/);
  assert.match(K.kollaInnehall(punkt({ filer: ['app/plugg.js'] })).join(), /täckas av filer/);
  assert.match(K.kollaInnehall(punkt({ tester: ['app/plugg.js'] })).join(), /test\/….test.js/);
  assert.match(K.kollaInnehall(punkt({ storlek_min: 40 })).join(), /storlek_min/);
  assert.match(K.kollaInnehall(punkt({ storlek_min: 'oförändrad' })).join(), /storlek_min/);
  assert.deepStrictEqual(K.kollaInnehall(punkt({ filer: ['app/', 'test/'] })), []);
});

test('filer överlappar när en mapp eller ett mönster kan träffa samma fil', async () => {
  const K = await ko();
  assert.ok(K.overlapparMonster('app/', 'app/plugg.js'));
  assert.ok(K.overlapparMonster('test/plugg*.test.js', 'test/pluggniva.test.js'));
  assert.ok(K.overlapparMonster('data/tecken.json', 'data/tecken.json'));
  assert.ok(!K.overlapparMonster('app/plugg.js', 'app/spel.js'));
  assert.ok(!K.overlapparMonster('motor/', 'app/'));
});

test('nästa punkt följer ordningen, väntar på föregångare och krockar inte med det som byggs', async () => {
  const K = await ko();
  const k = K.tomKo();
  const a = K.laggTill(k, punkt({ titel: 'Punkt A i plugg' })).id;
  const b = K.laggTill(k, punkt({ titel: 'Punkt B i plugg', efter: [a] })).id;
  const c = K.laggTill(k, punkt({ titel: 'Punkt C i spelet', filer: ['app/spel.js', 'test/spel.test.js'], tester: ['test/spel.test.js'] })).id;
  assert.strictEqual(K.nastaPunkt(k).id, a);
  k.punkter[0].status = 'pagar';
  assert.strictEqual(K.nastaPunkt(k).id, c, 'B väntar på A, C rör andra filer');
  k.punkter[2].status = 'pagar';
  assert.strictEqual(K.nastaPunkt(k), null);
  k.punkter[0].status = 'klar';
  assert.strictEqual(K.nastaPunkt(k).id, b);
});

test('en punkt som väntar på sina filer håller dem, så att en senare punkt inte går före', async () => {
  const K = await ko();
  const k = K.tomKo();
  K.laggTill(k, punkt({ titel: 'Pågående punkt i spelet', filer: ['app/spel.js'], tester: [] }));
  k.punkter[0].status = 'pagar';
  K.laggTill(k, punkt({ titel: 'Rättning som rör allt', filer: ['app/', 'test/'], tester: [] }));
  K.laggTill(k, punkt({ titel: 'Senare punkt i plugg' }));
  assert.strictEqual(K.nastaPunkt(k), null, 'rättningen väntar på spel.js och håller app/ under tiden');
  K.laggTill(k, punkt({ titel: 'Punkt i motorn', filer: ['motor/tal.js'], tester: [] }));
  assert.strictEqual(K.nastaPunkt(k).titel, 'Punkt i motorn');
});

test('en plan läggs in punkt för punkt: fel stoppar bara den punkten och ref blir riktiga id:n', async () => {
  const K = await ko();
  const k = K.tomKo();
  const gammal = K.laggTill(k, punkt({ titel: 'För stor punkt' })).id;
  k.punkter[0].status = 'for_stor';
  const klar = K.laggTill(k, punkt({ titel: 'Redan levererad' })).id;
  k.punkter[1].status = 'klar';
  const u = K.tillampaPlan(k, {
    ta_bort: [{ id: gammal, orsak: 'delas i två' }, { id: klar, orsak: 'ska inte gå' }, { id: 'K-9999', orsak: 'finns inte' }],
    nya: [
      punkt({ ref: 'del1', titel: 'Del 1 av den stora' }),
      punkt({ ref: 'del2', titel: 'Del 2 av den stora', efter: ['del1'] }),
      punkt({ titel: 'Trasig punkt', storlek_min: 0 }),
      punkt({ titel: 'Pekar på något som saknas', efter: ['finns-inte'] }),
      punkt({ titel: 'Brådskande rättning', forst: true }),
    ],
  });
  assert.deepStrictEqual(u.strukna, [gammal]);
  assert.strictEqual(u.tillagda.length, 3);
  assert.strictEqual(u.fel.length, 4);
  const [del1, del2] = u.tillagda;
  assert.deepStrictEqual(k.punkter.find((p) => p.id === del2).efter, [del1]);
  assert.strictEqual(k.punkter.find((p) => p.status === 'redo').titel, 'Brådskande rättning');
  assert.strictEqual(k.punkter.find((p) => p.id === klar).status, 'klar');
  assert.deepStrictEqual(K.kollaKo(k), []);
});

test('testa.mjs plockar ut de fallna testerna ur nodes utskrift', async () => {
  const { tolkaTap } = await import('../verktyg/testa.mjs');
  const tap = [
    'TAP version 13', '# Subtest: ett som går', 'ok 1 - ett som går', '  ---', '  duration_ms: 1', '  ...',
    '# Subtest: ett som faller', 'not ok 2 - ett som faller', '  ---', '  duration_ms: 2',
    "  location: '/repo/test/x.test.js:12:1'", "  failureType: 'testCodeFailure'", '  error: |-', '    1 !== 2', '    ', '  code: ERR_ASSERTION', '  ...',
    '1..2', '# tests 2', '# pass 1', '# fail 1', '# skipped 0',
  ].join('\n');
  const r = tolkaTap(tap);
  assert.deepStrictEqual(r.summa, { tests: 2, pass: 1, fail: 1, skipped: 0 });
  assert.strictEqual(r.fel.length, 1);
  assert.strictEqual(r.fel[0].namn, 'ett som faller');
  assert.strictEqual(r.fel[0].plats, '/repo/test/x.test.js:12:1');
  assert.match(r.fel[0].fel, /1 !== 2/);
});

test('en plan får sina testfiler under filer automatiskt, så att ett fynd inte tappas för det', async () => {
  const K = await ko();
  const k = K.tomKo();
  const u = K.tillampaPlan(k, { nya: [punkt({ filer: ['app/plugg.js'], tester: ['test/j3-plugg.test.js'] })] });
  assert.deepStrictEqual(u.fel, []);
  assert.deepStrictEqual(k.punkter[0].filer, ['app/plugg.js', 'test/j3-plugg.test.js']);
});
