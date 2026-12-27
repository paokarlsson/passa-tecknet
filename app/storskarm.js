/**
 * Storskärmen: ett tryck på figuren öppnar tecknet i storskärm, och bara där går figuren att snurra.
 * Används av app/index.html (spelet) och app/plugg.html (pluggkorten), som äger var sin duk och ritslinga.
 * skapa({ duk, rita, igen, folj }) flyttar in duken i en egen dialog när den öppnas och tillbaka när den stängs:
 *   duk  – figurens <canvas>. En liten knapp läggs direkt efter den, i dukens nedre högra hörn.
 *   rita – ber sidans ritslinga om en ny bildruta.
 *   igen – () => funktionen som spelar tecknet igen, eller null när tecknet går i slinga av sig själv.
 *   folj – element som ska följa med in i dialogen (spelets puls i skärmens kant).
 *   hog  – (val, bredd, hojd) => val när duken på sidan kan vara högre än den är bred (den nya designen).
 * Ger { oppen, hojd(rect), val(val), text(t), stang() }:
 *   hojd ger dukens höjd för TeckenScen.storlek (duken är kvadratisk på sidan om inte hog är satt),
 *   val lägger vridningen och utzoomningen på värdena till TeckenScen.visa.
 * Sätter root.Storskarm i webbläsaren och module.exports i Node.
 */
(function (root) {
  'use strict';

  const GRADER_PER_PX = 0.6;

  /** Håller vridningen inom -180..180, så att man kan dra hela varv. */
  const inomVarv = (g) => (g > 180 ? g - 360 : g < -180 ? g + 360 : g);

  /** Kameran mäter på höjden. I en stående bild zoomas den ut så att bredden får plats. */
  function medVridning(val, snurr, bredd, hojd) {
    return Object.assign({}, val, { zoom: (val.zoom || 1) * Math.min(1, bredd / hojd), vy: (val.vy || 0) - snurr });
  }

  function skapa({ duk, rita, igen = () => null, folj = [], hog = null }) {
    const doc = duk.ownerDocument;
    const ikon = root.Ikoner ? root.Ikoner.svg('stang') : '×';
    const knapp = doc.createElement('button');
    knapp.type = 'button'; knapp.id = 'oppna-stor'; knapp.title = 'Storskärm';
    knapp.setAttribute('aria-label', 'Visa tecknet i storskärm');
    knapp.setAttribute('aria-haspopup', 'dialog');
    knapp.innerHTML = '<span aria-hidden="true">⤢</span>';
    duk.after(knapp);
    const dialog = doc.createElement('dialog');
    dialog.id = 'storskarm';
    dialog.setAttribute('aria-label', 'Tecknet i storskärm');
    dialog.innerHTML = `<div id="storskarm-duk"></div>
      <p id="storskarm-text" hidden></p>
      <button type="button" id="storskarm-stang" aria-label="Stäng storskärmen" title="Stäng">${ikon}</button>
      <div id="storskarm-rad"><label for="snurra">Snurra</label>
        <input type="range" id="snurra" min="-180" max="180" step="5" value="0">
        <button type="button" class="sekundar" id="storskarm-igen" hidden>Se igen</button></div>`;
    doc.body.append(dialog);
    const $ = (id) => dialog.querySelector('#' + id);

    let snurr = 0, bredd = 1, hojd = 1, dragX = null;
    let platser = []; // [element, markören där elementet stod]
    function vrid(grader) {
      snurr = grader;
      $('snurra').value = String(snurr);
      rita();
    }
    function flyttaIn(el, till) {
      const markor = doc.createComment('storskärm');
      el.before(markor);
      till.append(el);
      platser.push([el, markor]);
    }
    /** Lägger tillbaka allt på sidan, med figuren vänd framåt. */
    function aterstall() {
      if (!platser.length) return false;
      for (const [el, markor] of platser) markor.replaceWith(el);
      platser = []; dragX = null; bredd = hojd = 1;
      vrid(0);
      return true;
    }
    function oppna() {
      if (dialog.open || duk.hidden || typeof dialog.showModal !== 'function') return;
      flyttaIn(duk, $('storskarm-duk'));
      for (const el of folj) flyttaIn(el, dialog);
      $('storskarm-igen').hidden = !igen();
      dialog.showModal();
      vrid(0);
    }
    knapp.addEventListener('click', oppna);
    duk.addEventListener('click', oppna);
    $('storskarm-stang').addEventListener('click', () => dialog.close());
    // Också Escape och telefonens bakåtknapp. Har sidan stängt själv är allt redan tillbaka.
    dialog.addEventListener('close', () => { if (aterstall()) knapp.focus({ preventScroll: true }); });
    $('storskarm-igen').addEventListener('click', () => { const spela = igen(); if (spela) spela(); });
    $('snurra').addEventListener('input', () => vrid(Number($('snurra').value)));
    duk.addEventListener('pointerdown', (e) => {
      if (!dialog.open || !e.isPrimary) return;
      dragX = e.clientX;
      duk.setPointerCapture(e.pointerId);
    });
    duk.addEventListener('pointermove', (e) => {
      if (dragX === null || !e.isPrimary) return;
      vrid(inomVarv(snurr + (e.clientX - dragX) * GRADER_PER_PX));
      dragX = e.clientX;
    });
    for (const h of ['pointerup', 'pointercancel']) duk.addEventListener(h, () => { dragX = null; });

    return {
      get oppen() { return dialog.open; },
      hojd(rect) {
        bredd = Math.max(1, Math.round(rect.width));
        hojd = dialog.open || hog ? Math.max(1, Math.round(rect.height)) : bredd;
        return hojd;
      },
      val: (val) => (dialog.open ? medVridning(val, snurr, bredd, hojd) : hog ? hog(val, bredd, hojd) : val),
      text(t) { $('storskarm-text').textContent = t || ''; $('storskarm-text').hidden = !t; },
      /** Stänger när sidan byter innehåll. Fokus lämnas åt sidan. */
      stang() { if (dialog.open) { dialog.close(); aterstall(); } },
    };
  }

  const api = { skapa, medVridning, inomVarv };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Storskarm = api;
})(typeof self !== 'undefined' ? self : this);
