// O6: Ingen data lämnar mobilen. Går igenom app/ och motor/ (utom vendor/) och kontrollerar
// att inget skickar data, laddar resurser från andra domäner eller sätter cookies.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROT = path.join(__dirname, '..');
const filer = ['app', 'motor'].flatMap((mapp) => fs.readdirSync(path.join(ROT, mapp))
  .filter((f) => /\.(js|html)$/.test(f))
  .map((f) => path.join(mapp, f)));
const las = (f) => fs.readFileSync(path.join(ROT, f), 'utf8');

// Uttrycklig vitlista: vanliga länkar (<a href>) som spelaren själv klickar på för att jämföra
// med lexikonet. De laddar ingenting och skickar inget förrän någon klickar.
const NAVIGERING = ['https://teckensprakslexikon.su.se/'];

// Kommentarer kan nämna adresser utan att något laddas; de tas bort innan kontrollen.
function utanKommentarer(text) {
  return text
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:'"\\])\/\/[^\n]*/g, '$1');
}

test('integritetstestet hittar filer i app/ och motor/ men inte i vendor/', () => {
  assert.ok(filer.includes(path.join('app', 'index.html')));
  assert.ok(filer.includes(path.join('motor', 'engine.js')));
  assert.ok(filer.every((f) => !f.includes('vendor')));
});

test('inga absoluta adresser utom W3C-namnrymder och vitlistade lexikonlänkar', () => {
  for (const f of filer) {
    const text = utanKommentarer(las(f));
    for (const m of text.matchAll(/https?:\/\/[^\s'"`<>)]*/g)) {
      const url = m[0];
      if (/^http:\/\/www\.w3\.org\//.test(url)) {
        const fore = text.slice(Math.max(0, m.index - 40), m.index);
        assert.match(fore, /(xmlns(:\w+)?=["']|createElementNS\(\s*['"])$/, `${f}: w3.org-adress utanför xmlns: ${url}`);
        continue;
      }
      assert.ok(NAVIGERING.some((v) => url.startsWith(v)), `${f}: absolut adress ${url}`);
      // Vitlistade adresser får bara vara länkar, aldrig src, fetch, import eller <link>.
      const rad = text.slice(text.lastIndexOf('\n', m.index) + 1, text.indexOf('\n', m.index));
      assert.ok(/<a\s[^>]*href=|\.href\s*=/.test(rad), `${f}: ${url} används inte som vanlig länk`);
      assert.ok(!/\bsrc\s*=|fetch\(|import\b|<link\b/.test(rad), `${f}: ${url} laddas automatiskt`);
    }
  }
});

test('src, href, import och fetch använder bara relativa sökvägar', () => {
  for (const f of filer) {
    const text = utanKommentarer(las(f));
    const kallor = [
      ...[...text.matchAll(/<(?:script|link|img|iframe|source|video|audio|embed|object)\b[^>]*?\b(?:src|href|data)\s*=\s*["']([^"']+)["']/gi)].map((m) => m[1]),
      ...[...text.matchAll(/\bimport\s*(?:[^'"]*?\bfrom\s*)?\(?\s*['"]([^'"]+)['"]/g)].map((m) => m[1]),
      ...[...text.matchAll(/\bfetch\(\s*(?:new URL\(\s*)?['"`]([^'"`]+)['"`]/g)].map((m) => m[1]),
      ...[...text.matchAll(/\burl\(\s*['"]?([^'")]+)/g)].map((m) => m[1]),
    ];
    for (const k of kallor) {
      assert.ok(!/^([a-z][a-z0-9+.-]*:|\/\/)/i.test(k) || /^data:/.test(k), `${f}: källa mot annan domän: ${k}`);
    }
  }
});

test('inga sendBeacon, XMLHttpRequest, WebSocket, EventSource, cookies eller analysverktyg', () => {
  const forbjudet = [
    /\bsendBeacon\b/, /\bXMLHttpRequest\b/, /\bWebSocket\b/, /\bEventSource\b/, /\bRTCPeerConnection\b/,
    /document\.cookie/, /\bcookieStore\b/, /\bnavigator\.geolocation\b/,
    /google-analytics|googletagmanager|gtag\(|\bplausible\b|\bmatomo\b|\bmixpanel\b|\bsegment\.io\b|\bsentry\b|\bhotjar\b/i,
  ];
  for (const f of filer) {
    const text = utanKommentarer(las(f));
    for (const r of forbjudet) assert.ok(!r.test(text), `${f}: ${r}`);
  }
});

test('fetch används bara mot egna filer (relativa sökvägar)', () => {
  for (const f of filer) {
    const text = utanKommentarer(las(f));
    for (const m of text.matchAll(/\bfetch\(\s*([^)]*)\)/g)) {
      const arg = m[1].trim();
      const tillaten = /^['"`]\.\.?\//.test(arg) || ['url', 'req'].includes(arg) || /^new URL\(\s*['"]\.\.?\//.test(arg);
      assert.ok(tillaten, `${f}: okänt fetch-anrop fetch(${arg})`);
    }
  }
  // fetch(url) i signs.js bygger en relativ adress; fetch(req) i sw.js gäller bara egen origin.
  assert.match(las('motor/signs.js'), /const url = new URL\('\.\.\/data\/tecken\.json', bas\)/);
  assert.match(las('app/sw.js'), /origin !== self\.location\.origin\) return/);
});

test('appen och README berättar att ingen data lämnar mobilen', () => {
  const html = las('app/index.html');
  const omData = html.slice(html.indexOf('id="om-data"'), html.indexOf('</details>', html.indexOf('id="om-data"')));
  assert.match(omData, /Om din data/);
  assert.match(omData, /Inga konton/);
  assert.match(omData, /ingen server/);
  assert.match(omData, /topplistan sparas bara i den här mobilen/);
  const readme = las('README.md');
  assert.match(readme, /^## Om din data/m);
  assert.match(readme, /Inga konton/);
  assert.match(readme, /ingen server/);
  assert.match(readme, /test\/integritet\.test\.js/);
});

test('kontrollerna slår larm på typiska läckor (självtest)', () => {
  const abs = /https?:\/\/[^\s'"`<>)]*/g;
  const exempel = utanKommentarer('<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=X">\n<script>navigator.sendBeacon("/x"); // https://kommentar.se\n</script>');
  const adresser = [...exempel.matchAll(abs)].map((m) => m[0]);
  assert.deepStrictEqual(adresser, ['https://fonts.googleapis.com/css2?family=X']);
  assert.ok(/\bsendBeacon\b/.test(exempel));
  assert.ok(/document\.cookie/.test(utanKommentarer('document.cookie = "a=1";')));
});
