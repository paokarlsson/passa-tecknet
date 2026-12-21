// R10: nytt innehåll (turkortet och vinnarkortet) dyker upp med en kort pop.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');

const css = readFileSync(path.join(__dirname, '..', 'app', 'design.css'), 'utf8');
const html = readFileSync(path.join(__dirname, '..', 'app', 'index.html'), 'utf8');

// Plockar ut innehållet i varje @media (prefers-reduced-motion: reduce){...} med klammerräkning.
function lugnaBlock(text) {
  const block = [];
  const re = /@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{/g;
  let m;
  while ((m = re.exec(text))) {
    let djup = 1, i = re.lastIndex;
    while (i < text.length && djup > 0) {
      if (text[i] === '{') djup++;
      else if (text[i] === '}') djup--;
      i++;
    }
    block.push(text.slice(re.lastIndex, i - 1));
  }
  return block;
}

test('design.css har @keyframes pop från cirka 0,92 till 1', () => {
  const m = css.match(/@keyframes\s+pop\s*\{([\s\S]*?\})\s*\}/);
  assert.ok(m, '@keyframes pop saknas');
  assert.match(m[1], /scale\(\s*0?\.9[0-4]\s*\)/);
  assert.match(m[1], /100%\s*\{\s*transform:\s*scale\(\s*1\s*\)/);
});

test('.pop kör animationen pop på cirka 200 ms', () => {
  const m = css.match(/\.pop\s*\{([^}]*)\}/);
  assert.ok(m, '.pop-regel saknas');
  const tid = m[1].match(/animation:\s*pop\s+(\d+)ms/);
  assert.ok(tid, '.pop ska använda animationen pop');
  const ms = Number(tid[1]);
  assert.ok(ms >= 150 && ms <= 300, `oväntad längd ${ms} ms`);
});

test('popen stängs av vid prefers-reduced-motion', () => {
  const block = lugnaBlock(css);
  assert.ok(block.length > 0);
  assert.ok(block.some((b) => /\.pop\s*\{[^}]*animation:\s*none/.test(b)), '.pop stängs inte av');
});

test('index.html sätter .pop på turkortet och vinnarkortet', () => {
  const fn = html.match(/function popa\(kort\)\s*\{([\s\S]*?)\n  \}/);
  assert.ok(fn, 'funktionen popa saknas');
  assert.match(fn[1], /classList\.add\('pop'\)/);
  assert.match(fn[1], /prefers-reduced-motion: reduce/);
  // Rör inte fokus eller aria-live.
  assert.doesNotMatch(fn[1], /focus\(|aria-live/);
  assert.match(html, /function popaTurkort\(\)\s*\{\s*popa\(document\.querySelector\('#passa \.kort'\)\)/);
  // Varje gång passa-vyn visas poppar turkortet.
  const passa = html.match(/visaVy\('passa'\);/g) || [];
  const passaPop = html.match(/visaVy\('passa'\);\s*popaTurkort\(\);/g) || [];
  assert.ok(passa.length > 0);
  assert.equal(passaPop.length, passa.length);
  assert.match(html, /visaVy\('slut'\);\s*popa\(document\.querySelector\('#slut \.vinnarkort'\)\)/);
});
