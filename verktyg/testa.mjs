#!/usr/bin/env node
// Kör testerna tyst: en rad när allt är grönt, annars bara de tester som föll.
//
//   node verktyg/testa.mjs                      hela sviten
//   node verktyg/testa.mjs test/plugg.test.js   bara de angivna filerna
//
// Skriptet finns för att agenter inte ska behöva läsa hundratals rader testutskrift.
// Tåget (verktyg/tag.mjs) använder samma funktion som grind före varje leverans.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const ALLA = 'test/**/*.test.js';
const MAX_FEL = 12;
const MAX_FELTEXT = 400;

/** Plockar ut summeringen och de fallna testerna ur nodes TAP-utskrift. */
export function tolkaTap(tap) {
  const rader = String(tap).split('\n');
  const summa = {};
  const fel = [];
  for (let i = 0; i < rader.length; i++) {
    const s = rader[i].match(/^# (tests|pass|fail|skipped|cancelled) (\d+)/);
    if (s) { summa[s[1]] = Number(s[2]); continue; }
    const m = rader[i].match(/^(\s*)not ok \d+ - (.*)$/);
    if (!m) continue;
    const post = { namn: m[2].replace(/ # .*$/, '').trim(), plats: '', fel: '' };
    let typ = '';
    for (let j = i + 1; j < rader.length && !/^\s*\.\.\.\s*$/.test(rader[j]); j++) {
      const r = rader[j];
      if (/^\s*(not )?ok \d+ - /.test(r)) break;
      const plats = r.match(/^\s*location: '?([^']*)'?/);
      if (plats && !post.plats) post.plats = plats[1];
      const ft = r.match(/^\s*failureType: '?([^']*)'?/);
      if (ft) typ = ft[1];
      const e = r.match(/^(\s*)error: (.*)$/);
      if (e && !post.fel) {
        if (/^\|/.test(e[2])) {
          const block = [];
          for (let k = j + 1; k < rader.length && rader[k].startsWith(`${e[1]}  `); k++) block.push(rader[k].trim());
          post.fel = block.join(' ');
        } else post.fel = e[2].replace(/^['"]|['"]$/g, '');
      }
    }
    // En förälder som bara föll för att ett deltest föll säger inget nytt.
    if (typ === 'subtestsFailed') continue;
    if (post.fel.length > MAX_FELTEXT) post.fel = `${post.fel.slice(0, MAX_FELTEXT)}…`;
    fel.push(post);
  }
  return { summa, fel };
}

/**
 * Kör node --test i katalogen cwd. Utan filer körs hela sviten.
 * Ger { ok, pass, fail, skipped, sekunder, fel: [{ namn, plats, fel }], saknas, text }.
 */
export function korTester(filer = [], { cwd = process.cwd(), tidsgransMs = 15 * 60 * 1000 } = {}) {
  const finns = filer.filter((f) => existsSync(join(cwd, f)));
  const saknas = filer.filter((f) => !finns.includes(f));
  if (filer.length && !finns.length) {
    return Promise.resolve({ ok: false, pass: 0, fail: 0, skipped: 0, sekunder: 0, fel: [], saknas,
      text: `RÖTT: testfilerna finns inte: ${saknas.join(', ')}` });
  }
  const start = Date.now();
  return new Promise((klar) => {
    const barn = spawn(process.execPath, ['--test', '--test-reporter=tap', ...(finns.length ? finns : [ALLA])],
      { cwd, stdio: ['ignore', 'pipe', 'pipe'] });
    let ut = '', err = '', avbruten = false;
    barn.stdout.on('data', (d) => { ut += d; });
    barn.stderr.on('data', (d) => { err += d; });
    const klocka = setTimeout(() => { avbruten = true; barn.kill('SIGKILL'); }, tidsgransMs);
    barn.on('error', (e) => { err += String(e); });
    barn.on('close', (kod) => {
      clearTimeout(klocka);
      const sekunder = Math.round((Date.now() - start) / 1000);
      const { summa, fel } = tolkaTap(ut);
      const pass = summa.pass ?? 0, fail = summa.fail ?? fel.length, skipped = summa.skipped ?? 0;
      const ok = kod === 0 && !avbruten && fail === 0 && summa.pass !== undefined && !saknas.length;
      const rader = [];
      if (ok) {
        rader.push(`GRÖNT: ${pass} godkända${skipped ? `, ${skipped} hoppade över` : ''} (${sekunder} s)`);
      } else {
        if (avbruten) rader.push(`RÖTT: testerna avbröts efter ${sekunder} s`);
        else if (summa.pass === undefined) rader.push(`RÖTT: testkörningen gav ingen summering (kod ${kod})`);
        else if (fail === 0 && saknas.length) rader.push(`RÖTT: ${saknas.length} testfil${saknas.length > 1 ? 'er' : ''} saknas (${pass} godkända i övriga)`);
        else rader.push(`RÖTT: ${fail} av ${pass + fail} föll (${sekunder} s)`);
        for (const f of fel.slice(0, MAX_FEL)) rader.push(`- ${f.namn}${f.plats ? ` (${f.plats.replace(`${resolve(cwd)}/`, '')})` : ''}: ${f.fel}`);
        if (fel.length > MAX_FEL) rader.push(`… och ${fel.length - MAX_FEL} till`);
        if (saknas.length) rader.push(`Testfiler som saknas: ${saknas.join(', ')}`);
        if (!fel.length && err.trim()) rader.push(err.trim().split('\n').slice(-8).join('\n'));
      }
      klar({ ok, pass, fail, skipped, sekunder, fel, saknas, text: rader.join('\n') });
    });
  });
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const r = await korTester(process.argv.slice(2));
  console.log(r.text);
  process.exit(r.ok ? 0 : 1);
}
