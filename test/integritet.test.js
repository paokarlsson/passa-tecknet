// O6: Ingen data lämnar mobilen. Går igenom app/ och motor/ (utom vendor/) och kontrollerar
// att inget skickar data, laddar resurser från andra domäner eller sätter cookies.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const ROT = path.join(__dirname, '..');
const filer = ['app', 'motor'].flatMap((mapp) => fs.readdirSync(path.join(ROT, mapp))
  .filter((f) => /\.(js|html)$/.test(f))
  .map((f) => path.join(mapp, f)));
const las = (f) => fs.readFileSync(path.join(ROT, f), 'utf8');

// Uttrycklig vitlista: vanliga länkar (<a href>) som spelaren själv klickar på för att jämföra
// med lexikonet, och licenslänken i Om-rutan (F4). De laddar ingenting och skickar inget
// förrän någon klickar.
const NAVIGERING = [
  'https://teckensprakslexikon.su.se/',
  'https://creativecommons.org/licenses/by-nc-sa/4.0/',
];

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
      // Undantag: konstanten LEXIKON_BAS i app/spel.js (F4), som bara används av lexikonLank()
      // och sätts som .href på länken #lexlank (kontrolleras i testet nedan).
      const basKonstant = f === path.join('app', 'spel.js') && /^\s*const LEXIKON_BAS\s*=/.test(rad);
      assert.ok(basKonstant || /<a\s[^>]*href=|\.href\s*=/.test(rad), `${f}: ${url} används inte som vanlig länk`);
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

// B22: licens och källa. Lexikonets data (CC BY-NC-SA 4.0) används med erkännande; inga filmer i repot.
const FILMER = /\.(mp4|webm|mov|m4v)$/i;

function allaFiler(mapp = ROT, rel = '') {
  const ut = [];
  for (const e of fs.readdirSync(mapp, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name === '.git') continue;
    const r = rel ? rel + '/' + e.name : e.name;
    if (e.isDirectory()) ut.push(...allaFiler(path.join(mapp, e.name), r));
    else ut.push(r);
  }
  return ut;
}

test('B22: data/LICENS.md har CC BY-NC-SA 4.0 och SU:s erkännande ordagrant', () => {
  const s = las('data/LICENS.md');
  assert.ok(s.includes('CC BY-NC-SA 4.0'), 'licensen nämns inte');
  assert.ok(s.includes('Avdelningen för teckenspråk, Institutionen för lingvistik, Stockholms universitet'), 'erkännandet saknas');
  assert.ok(s.includes('Svenskt teckenspråkslexikon'));
  assert.ok(s.includes('https://creativecommons.org/licenses/by-nc-sa/4.0/'));
  assert.match(s, /maskinellt omvandlade/);
  assert.match(s, /ogranskade utkast/);
  assert.match(s, /[Ii]ngen kommersiell/);
});

test('B22: LICENSE är MIT-licensen', () => {
  assert.ok(fs.existsSync(path.join(ROT, 'LICENSE')), 'LICENSE saknas');
  const s = las('LICENSE');
  assert.ok(s.includes('MIT License'));
  assert.match(s, /Copyright \(c\) 2026 Passa tecknet-teamet/);
});

test('B22: ingen fil i repot är en film (.mp4/.webm/.mov/.m4v)', () => {
  let spårade = [];
  try {
    spårade = execFileSync('git', ['ls-files', '-z'], { cwd: ROT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
      .split('\0').filter(Boolean);
  } catch { /* inget git, då räcker den rekursiva genomgången */ }
  const filer = [...new Set([...spårade, ...allaFiler()])];
  assert.ok(filer.includes('README.md'), 'genomgången hittar inte README.md');
  const filmer = filer.filter((f) => FILMER.test(f));
  assert.deepStrictEqual(filmer, [], 'filmer i repot: ' + filmer.join(', '));
  assert.ok(FILMER.test('x/tecken.MP4') && FILMER.test('a.m4v') && !FILMER.test('a.mp3'), 'självtest');
});

test("B22: README säger inte längre att allt är nyskapat", () => {
  const s = las('README.md');
  assert.ok(!s.includes('allt är nyskapat'));
  assert.ok(!s.includes('är nyskapat material'));
  assert.ok(s.includes('data/LICENS.md') && s.includes('CC BY-NC-SA 4.0'));
});

// Sprint 27 (B22): lexikonlänkarna byggs från recept.lex, och inga filmer eller foton finns i repot.
const LEXADRESS = 'https://teckensprakslexikon.su.se/ord/';
const recepten = JSON.parse(las('data/tecken.json'));

test('B22: varje lex ger en lexikonlänk som är vitlistad, och lex är unikt', () => {
  const sedda = new Map();
  for (const [id, r] of Object.entries(recepten)) {
    assert.ok('lex' in r, `${id} saknar lex`);
    const url = LEXADRESS + r.lex;
    assert.match(url, /^https:\/\/teckensprakslexikon\.su\.se\/ord\/\d{5}$/, `${id}: ${url}`);
    assert.ok(url.startsWith(NAVIGERING[0]), `${id}: ${url} är inte vitlistad`);
    assert.ok(!sedda.has(r.lex), `${id} och ${sedda.get(r.lex)} har samma lex ${r.lex}`);
    sedda.set(r.lex, id);
  }
  assert.strictEqual(sedda.size, Object.keys(recepten).length);
});

test('B22: motor/index.html har ingen LEXIKON-karta och bygger facit-länken från recept.lex', () => {
  const html = las('motor/index.html');
  assert.ok(!/LEXIKON\s*=/.test(html), 'LEXIKON-kartan finns kvar');
  assert.ok(html.includes('.lex'), 'recept.lex används inte');
  assert.match(html, /\$\('facit'\)\.href = 'https:\/\/teckensprakslexikon\.su\.se\/ord\/' \+ lex/);
  assert.match(html, /\$\('facit'\)\.hidden = !lex/, 'länken döljs inte när lex saknas');
  assert.ok(!html.includes('Inget material från lexikonet finns på sidan'), 'gamla raden finns kvar');
  assert.match(html, /länkar till sin förlaga i Svenskt teckenspråkslexikon \(Stockholms universitet, CC BY-NC-SA 4\.0\)/);
});

const FILM_ELLER_FOTO = /\.(mp4|webm|mov|m4v|jpe?g|gif)$/i;

// Filerna som hör till repot: spårade och nya som inte är ignorerade. Lokala utdata i
// gitignorerade mappar (out/, _site/, .tag/) är inte repot och ska inte fälla testet lokalt.
function repoFiler() {
  try {
    return execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'],
      { cwd: ROT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).split('\0').filter(Boolean);
  } catch { return allaFiler(); } // inget git: gå igenom allt
}

test('B22: ingen fil i repot är en film eller ett foto (mp4/webm/mov/m4v/jpg/jpeg/gif)', () => {
  const filer = repoFiler();
  assert.ok(filer.includes('data/tecken.json'), 'genomgången hittar inte data/tecken.json');
  const traffar = filer.filter((f) => FILM_ELLER_FOTO.test(f));
  assert.deepStrictEqual(traffar, [], 'filmer eller foton i repot: ' + traffar.join(', '));
  assert.ok(FILM_ELLER_FOTO.test('a/b.JPEG') && FILM_ELLER_FOTO.test('x.jpg') && FILM_ELLER_FOTO.test('y.gif'), 'självtest');
  assert.ok(!FILM_ELLER_FOTO.test('ikon.png') && !FILM_ELLER_FOTO.test('figur.svg'), 'självtest');
});

test('F4: LEXIKON_BAS används bara för att bygga länken, aldrig för att ladda något', () => {
  const spel = utanKommentarer(las(path.join('app', 'spel.js')));
  const rader = spel.split('\n').filter((r) => r.includes('LEXIKON_BAS'));
  assert.ok(rader.length >= 1);
  for (const r of rader) assert.ok(!/fetch\(|\bsrc\b|import\b|XMLHttpRequest/.test(r), r);
  const index = utanKommentarer(las(path.join('app', 'index.html')));
  assert.match(index, /\$\('lexlank'\)\.href\s*=\s*lank/);
});
