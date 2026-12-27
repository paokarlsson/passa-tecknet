/* Sidornas delar i designen Scenen: startskärmen, flikarna, spelet, Pluggkort och övningarna.
 * Sidornas egna element flyttas in på sina platser på scenen och bladet, med id och lyssnare kvar.
 *
 * start({ recept })  gör klart startskärmen: scenen med en person som vinkar, och flikarna. Bladen ligger i index.html.
 *                    Fliken Titta finns på samma sida (#titta). Plugga leder till plugg.html. Bygger också om
 *                    spelets skärmar: frågan med scenen och ett blad, överlämningen och resultatet.
 * plugg()            bygger om Pluggkort: scenen överst med hur mycket man kan och startknappen, ämnena under.
 * ovning()           bygger om Bokstäver, Meningar, Samtal och Möt tecknarna: personen på scenen och resten på bladet.
 */
import { TeckenScen } from '../motor/render3d.js';
import { Tecken, Personer } from '../motor/index.js';

const $ = (id) => document.getElementById(id);
const D = window.Design;
const lugn = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function el(tagg, attribut = {}, ...barn) {
  const e = document.createElement(tagg);
  for (const [k, v] of Object.entries(attribut)) e.setAttribute(k, v);
  e.append(...barn);
  return e;
}

/** Flikarna längst ner. vald: 'spela', 'plugga' eller 'titta'. */
function flikar(vald) {
  const nav = el('nav', { class: 'flikar', 'aria-label': 'Delar av appen' });
  for (const [id, namn, href] of [['spela', 'Spela', './'], ['plugga', 'Plugga', './plugg.html'], ['titta', 'Titta', './#titta']]) {
    nav.append(el('a', { href, id: 'flik-' + id, ...(id === vald ? { 'aria-current': 'page' } : {}) }, namn));
  }
  const P = window.Paminnelse;
  let antal = 0;
  try { antal = P ? P.antalPaTur(localStorage.getItem(P.NYCKEL), Date.now()) : 0; } catch (e) { antal = 0; }
  if (antal && vald !== 'plugga') {
    nav.children[1].append(el('span', { class: 'flikmarke' }, String(antal), el('span', { class: 'sr' }, ' kort att repetera')));
  }
  return nav;
}

/** Knappen i scenens nedre hörn. Den finns bara i webbläsare som kan visa sidan i helskärm. */
function helskarmsknapp() {
  const H = window.Helskarm, knapp = $('helskarm');
  const visa = () => {
    const text = H.pa() ? 'Lämna helskärm' : 'Helskärm';
    knapp.hidden = !H.kan();
    knapp.classList.toggle('pa', H.pa());
    knapp.setAttribute('aria-label', text);
    knapp.title = text;
  };
  knapp.addEventListener('click', () => H.vaxla());
  H.vidAndring(visa);
  visa();
  return knapp;
}

/** Raden Installera appen på bladet. På iPhone och iPad går det bara via Dela, så där visas stegen i en ruta. */
function installation() {
  const H = window.Helskarm, rad = $('installera'), ruta = $('installeraDialog');
  const visa = () => { rad.hidden = !H.installation(); };
  rad.addEventListener('click', () => { if (H.installation() === 'dela') ruta.showModal(); else H.installera(); });
  $('installera-stang').addEventListener('click', () => ruta.close());
  H.vidAndring(visa);
  visa();
}

/** Personen som vinkar på startskärmen. Ett tryck byter person. */
function vinkare(knapp, recept) {
  const duk = knapp.querySelector('canvas'), namn = knapp.querySelector('.scennamn');
  let scen;
  try { scen = new TeckenScen(duk, {}); } catch (e) { knapp.hidden = true; return { byt() {} }; }
  let person = null, tl = null, t = 0, forra = 0, ritar = false, syns = false, b = 1, h = 1;
  const rita = () => scen.visa(tl, t, { zoom: 1.12 * Math.min(1, b / h), sikte: [-0.1, 0.12, 0] });
  const slinga = (nu) => {
    if (!syns || document.hidden) { ritar = false; return; }
    t += forra ? Math.min(0.1, (nu - forra) / 1000) : 0;
    forra = nu;
    // Personen vinkar en gång och står sedan kvar med handen uppe, så att mobilen får vila.
    const klar = t >= tl.slagSlut;
    if (klar) t = tl.slagSlut;
    rita();
    if (klar) ritar = false; else requestAnimationFrame(slinga);
  };
  const vack = () => { if (!ritar && syns && tl) { ritar = true; forra = 0; requestAnimationFrame(slinga); } };
  function byt() {
    person = Personer.personISituation(Personer.nastaPerson(person ? person.id : null, Math.random), 'standard');
    scen.utseende(person);
    namn.textContent = person.id;
    D.scen(D.farg(person.id));
    tl = Tecken.kompilera(recept.hej, { figur: scen.L.figur });
    t = lugn() ? tl.slagSlut : 0;
    vack();
  }
  new ResizeObserver(([e]) => {
    b = Math.round(e.contentRect.width); h = Math.round(e.contentRect.height);
    if (b > 0 && h > 0) { scen.storlek(b, h); if (tl) rita(); }
  }).observe(duk);
  new IntersectionObserver((p) => { syns = p[p.length - 1].isIntersecting; vack(); }).observe(duk);
  document.addEventListener('visibilitychange', vack);
  knapp.addEventListener('click', byt);
  byt();
  return { byt };
}

/** Spelets skärmar. Frågan får en scen med ett blad under, precis som i Pluggkort, och resultatet ett blad med listan. */
function spelet() {
  const vy = $('spelvy');
  const sceny = el('div', { class: 'scenyta', id: 'spelscen' }, $('tecknarkort'), vy.querySelector('.hjalprad'));
  const blad = el('div', { class: 'blad', id: 'spelblad' });
  $('smallhuvud').after(sceny, blad);
  for (const id of ['small-vem', 'uppgift', 'udda-rad', 'aterkoppling', 'tillsammans', 'svar', 'insats', 'roster', 'small-liv',
    'niva-rad', 'lexlank', 'valjsort', 'nasta']) blad.append($(id));

  // Överlämningen: pausknappen och raderna överst, namnet stort och knappen längst ner.
  const kort = $('passa').querySelector('.kort');
  kort.append(el('div', { class: 'passaknapp' }, $('redo'), $('passa-titta')));

  const slut = $('slut'), vinnare = slut.querySelector('.vinnarkort');
  const lista = el('div', { class: 'blad' });
  lista.append(...[...slut.children].filter((e) => e !== vinnare));
  slut.append(lista);
}

export function start({ recept }) {
  spelet();
  const kort = $('startkort'), spela = $('blad-spela'), titta = $('blad-titta');
  const scen = el('button', { type: 'button', class: 'scen', id: 'vinka' }, el('canvas', { 'aria-hidden': 'true' }),
    el('span', { class: 'scennamn' }), el('span', { class: 'sr' }, ' vinkar hej. Tryck för att byta person.'));
  const om = el('a', { class: 'omknapp', href: './om.html' }, 'Om');

  const nav = flikar('spela');
  kort.prepend(scen, helskarmsknapp(), om);
  kort.append(nav);
  installation();

  const visa = () => {
    const t = location.hash === '#titta';
    spela.hidden = t; titta.hidden = !t;
    nav.querySelector('[aria-current]')?.removeAttribute('aria-current');
    nav.children[t ? 2 : 0].setAttribute('aria-current', 'page');
  };
  // Spela och Titta är samma sida, så bytet sker utan omladdning.
  for (const [i, hash] of [[0, ''], [2, '#titta']]) nav.children[i].addEventListener('click', (e) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    if (location.hash === hash) return;
    history.pushState(null, '', location.pathname + location.search + hash);
    visa(); figur.byt(); scrollTo(0, 0);
  });
  addEventListener('popstate', visa);
  addEventListener('hashchange', visa);
  visa();
  const figur = vinkare(scen, recept);
  // Scenens färg gäller bara startkorten. Spelets egna skärmar har sina.
  const folj = () => document.body.classList.toggle('pascen', !kort.hidden && !$('start').hidden);
  for (const e of [kort, $('start')]) new MutationObserver(folj).observe(e, { attributeFilter: ['hidden'] });
  folj();
}

export function plugg() {
  const main = $('plugg');
  D.scen(D.farg('Mei'));
  const bild = el('img', { class: 'pluggbild', src: './scen/plugga.webp', alt: '', width: '720', height: '720' });
  const topp = el('div', { class: 'pluggscen' }, bild, main.querySelector('.titelblock'), $('visa-installningar'), $('kan-raknare'));
  const fler = el('div', { class: 'fler' });
  for (const [href, namn, text, farg] of [['./bokstaver.html', 'Bokstäver', 'Handalfabetet', 'gul'], ['./meningar.html', 'Meningar', 'Tecken på rad', 'korall']]) {
    fler.append(el('a', { href, class: 'fargrad ' + farg }, el('span', { class: 'lagenamn' }, namn), el('span', { class: 'lagetext' }, text)));
  }
  $('tillbaka-start').remove(); // fliken Spela leder till startskärmen
  main.prepend(topp, $('startvy'));
  $('kategoriform').prepend(fler);
  // Den långa förklaringen flyttar till inställningarna.
  const hjalp = el('p', { class: 'hint' }, $('ingress').textContent);
  $('ingress').remove();
  $('nollstall-del').before(el('h3', {}, 'Så funkar Pluggkort'), hjalp);
  main.append(flikar('plugga'));

  // Frågan och svaren ligger på ett blad under scenen.
  const kort = $('kortvy');
  const blad = el('div', { class: 'blad', id: 'svarsblad' });
  blad.append($('kortfraga'), $('forstoring'), $('kortord'), $('kortinstruktion'), $('visaord'), $('alternativ'), $('valj'), $('nastakort'));
  const sceny = el('div', { class: 'scenyta' }, $('tecknarram'), $('plugg-rutnat'), $('plugg-webgl'));
  // Bladet ligger före scenen i koden (scenen.css vänder ordningen), så att Tab går från frågan till svaren och sedan till scenens knappar.
  kort.append(el('div', { class: 'steg', 'aria-hidden': 'true' }, el('span')), blad, sceny);

  // Talet i 'Du kan 12 av 218 tecken' visas stort. Texten är densamma.
  new MutationObserver(() => {
    const p = $('kan-raknare'), m = /^(\D+)(\d+)(.*)$/.exec(p.textContent);
    if (m && !p.querySelector('b')) p.replaceChildren(m[1], el('b', {}, m[2]), m[3]);
  }).observe($('kan-raknare'), { childList: true });

  // Ämnena får var sin bild på en person som gör ett tecken ur ämnet.
  new MutationObserver(() => {
    for (const r of $('amneslista').querySelectorAll('.amnesrad[data-amne]:not(:has(img))')) {
      r.append(el('img', { src: `./scen/${r.dataset.amne}.webp`, alt: '', width: '240', height: '168', loading: 'lazy' }));
    }
  }).observe($('amneslista'), { childList: true });
}

/** Bokstäver, Meningar, Samtal och Möt tecknarna. Alla har #lasvy med en tecknare, och en väg tillbaka till sin flik. */
export function ovning() {
  const main = document.querySelector('main'), sida = main.id, vy = $('lasvy');
  main.classList.add('ovning');
  const titta = sida === 'samtal' || sida === 'personer';
  const pil = main.querySelector('.tillbakapil');
  pil.href = titta ? './#titta' : './plugg.html';
  pil.setAttribute('aria-label', titta ? 'Tillbaka till Titta' : 'Tillbaka till Plugga');

  // Scenen med personen och uppspelningens knappar, och ett blad med resten.
  const figur = vy.querySelector('.lasram, .scen'), knappar = sida === 'samtal' ? null : vy.querySelector('.styr');
  if (sida === 'samtal') figur.className = 'duo';
  const blad = el('div', { class: 'blad lasblad' });
  blad.append(...[...vy.children].filter((e) => ![figur, knappar].includes(e) && !e.matches('.korthuvud')));
  vy.append(el('div', { class: 'scenyta' }, figur, ...(knappar ? [knappar] : [])), blad);

  // Resultatet: hur det gick stort på scenen, och vad man missade på bladet.
  const slut = $('slutvy');
  if (slut && !vy.contains(slut)) {
    const topp = el('div', { class: 'sluttopp' }, $('slut-rubrik'), $('slut-text'));
    slut.append(topp, el('div', { class: 'blad' }, ...[...slut.children].filter((e) => e !== topp)));
  }

  if (sida === 'meningar') {
    $('startvy').prepend(el('div', { class: 'pluggscen' }, el('img', { class: 'pluggbild', src: './scen/meningar.webp', alt: '', width: '720', height: '720' })));
  }
  if (sida === 'samtal') {
    // Varje samtal får en bild på de två som pratar.
    new MutationObserver(() => {
      for (const k of $('samtalslista').querySelectorAll('.lageskort:not(:has(img))')) {
        k.append(el('img', { src: `./scen/samtal-${k.dataset.id}.webp`, alt: '', width: '560', height: '400' }));
      }
    }).observe($('samtalslista'), { childList: true });
  }
  // Listorna är vita och Meningars förstasida korall. När någon tecknar gäller den personens färg.
  const farg = () => { if (vy.hidden && (vy.contains(slut) || !slut || slut.hidden)) D.scen(sida === 'meningar' ? D.farg('Kofi') : '#ffffff'); };
  for (const e of [vy, slut]) if (e) new MutationObserver(farg).observe(e, { attributeFilter: ['hidden'] });
  farg();
}
