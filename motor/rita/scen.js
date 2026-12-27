/* Scenen: en tecknare i en WebGL-duk.
 *
 *   const scen = new TeckenScen(canvas, { utseende });
 *   const tl = kompilera(recept, { figur: scen.L.figur });   // tidslinjen gäller för scenens tecknare
 *   scen.visa(tl, t);
 *
 * scen.L är utseendet uträknat (utseende.js, los): mått, former, färger och L.figur, figurens
 * mått för motorn. scen.figur är den ritade figuren (en THREE.Group).
 */
import * as THREE from './three.js';
import { MUNFORM, BLINK, blinkVid, kompilera, poseVid, bildruta, speglaBildruta } from '../engine.js';
import { los } from '../utseende.js';
import { frigor } from './grund.js';
import { byggArm, stallArm } from './hand.js';
import { byggKropp, stallOverkropp } from './kropp.js';
import { byggHuvud, stallOgon, stallBryn, stallHuvud, undanVidHuvud, stallMun } from './huvud.js';

/** Så många byggda tecknare sparas för snabbt byte (förvalen är tio, plus några slumpade). */
const FIGURCACHE = 14;
/**
 * Zoomen för närbilden på munnen. På avståndet 3,3 m och med synvinkeln 21° rymmer zoom 1
 * cirka 1,2 m i höjd, så 5,5 ger cirka 0,22 m: mun, kinder och haka.
 */
const BARA_MUNNEN_ZOOM = 5.5;
const KAMERA_AVSTAND = 3.3;
/**
 * Kameran ser tecknaren något uppifrån (grader). Rakt framifrån blir en hand som pekar framåt bara
 * fingertoppar; så här syns handryggen och hur händerna ligger mot varandra.
 */
const KAMERA_HOJD = 13;
/** Skuggans upplösning i bildpunkter. */
const SKUGGA_PX = 1024;
const VILORECEPT = { ord: '', form: 'flat', rikt: 'upp', vrid: 'fram', steg: [] };
const BLICK_FRAM = { x: 0, y: 0 }, BRYN_VILA = { lyft: 0, ihop: 0 }, HUVUD_RAKT = { nick: 0, vrid: 0, luta: 0, fram: 0 };

/** En hel figur för utseendet L: kropp, huvud och två armar. */
function byggFigur(L) {
  const figur = new THREE.Group();
  const kropp = byggKropp(L), huvud = byggHuvud(L), H = byggArm(L), Vh = byggArm(L);
  // Huvudet sitter under ett fäste som får bålens lutning och vridning, så att det följer med halsen.
  // Huvudets egna rörelser ligger kvar på huvud.grupp, i fästets koordinater.
  huvud.fast = new THREE.Group(); huvud.fast.add(huvud.grupp);
  figur.add(kropp.grupp, huvud.fast, H.grupp, Vh.grupp);
  figur.scale.setScalar(L.skala);
  return { L, figur, kropp, huvud, H, Vh };
}

/** Scenens egen blinkning: ögonen sluts kort var 2,7:e sekund. */
const tickBlink = (t) => Math.max(0, 1 - Math.abs(((t + 0.6) % 2.7) - 1.3) / 0.07);
/** Sluts tidslinjens ögonlock inom en halv sekund från t? En blinkning varar BLINK.tid, så steg om 0,05 s träffar den. */
function blinkarNara(tl, t) {
  const fonster = 0.5, steg = 0.05;
  for (let d = -fonster - BLINK.tid; d <= fonster + 1e-9; d += steg) {
    if (blinkVid(tl, t + d) > 0) return true;
  }
  return false;
}

export class TeckenScen {
  /**
   * val: utseende, bredd, hojd, dpr och renderer. Med val.renderer delar scenen en renderare med
   * andra (se TeckenRutnat): då skapas ingen egen WebGL-kontext, duken storleksätts inte och
   * stang() lämnar renderaren kvar.
   */
  constructor(canvas, val = {}) {
    this.delad = !!val.renderer;
    this.renderer = val.renderer || new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
    this.scen = new THREE.Scene();
    this.kamera = new THREE.PerspectiveCamera(21, 1, 0.5, 14);
    this.scen.add(new THREE.HemisphereLight(0xffffff, 0xcdbfae, 1.55));
    const sol = new THREE.DirectionalLight(0xffffff, 2.3); sol.position.set(-0.9, 2, 3.4);
    this.scen.add(sol);
    // Skuggan av händerna på kroppen och på varandra visar vad som är närmast.
    if (this.renderer.shadowMap) { this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFSoftShadowMap; }
    sol.castShadow = true; sol.shadow.mapSize.set(SKUGGA_PX, SKUGGA_PX);
    Object.assign(sol.shadow.camera, { left: -0.75, right: 0.75, top: 0.75, bottom: -0.75, near: 1.5, far: 6 });
    sol.shadow.normalBias = 0.014; sol.shadow.bias = -0.0015; sol.shadow.radius = 7; sol.shadow.intensity = 0.55;
    this._figurer = new Map();    // byggda figurer per utseende, senast använd sist
    this.byggda = 0;              // antal hela figurbyggen, för test och mätning
    this.utseende(val.utseende || {});
    this.storlek(val.bredd || canvas.clientWidth || 360, val.hojd || canvas.clientHeight || 360, val.dpr);
  }

  /**
   * Byt tecknarens utseende. Returnerar L, utseendet uträknat. Måtten ändras med tecknaren, så
   * tidslinjer ska kompileras för den nya figuren: kompilera(recept, { figur: L.figur }).
   * Byggda figurer sparas per utseende (högst FIGURCACHE, den som använts minst nyligen kastas),
   * så ett byte till en tecknare som redan har visats bygger inte om något.
   */
  utseende(u) {
    const nyckel = JSON.stringify(u || {});
    if (this.figur) this.scen.remove(this.figur);
    let f = this._figurer.get(nyckel);
    if (f) this._figurer.delete(nyckel);                    // läggs sist igen nedan
    else { f = byggFigur(los(u)); this.byggda++; }
    this._figurer.set(nyckel, f);
    for (const [k, g] of this._figurer) {
      if (this._figurer.size <= FIGURCACHE) break;
      if (g !== f) { frigor(g.figur); this._figurer.delete(k); }
    }
    this.L = f.L; this.figur = f.figur; this.kropp = f.kropp; this.huvud = f.huvud; this.H = f.H; this.Vh = f.Vh;
    this.scen.add(this.figur);
    return f.L;
  }

  storlek(b, h, dpr) {
    this.kamera.aspect = b / h;
    this.kamera.updateProjectionMatrix();
    if (this.delad) return;
    this.renderer.setPixelRatio(dpr || Math.min(2, globalThis.devicePixelRatio || 1));
    this.renderer.setSize(b, h, false);
  }

  /**
   * Rita poserna { H, V } (ur poseVid eller en bildruta). val styr resten av figuren och kameran:
   *   kroppLage { luta, vrid, axlar }, huvudLage { nick, vrid, luta, fram }, brynLage { lyft, ihop },
   *   blickLage { x, y }, blinkLage (ögonlocken, 0–1) och mun (en munform): som i motorns bildruta.
   *   blickLage anges ospeglad och vänds här när val.spegel är satt.
   *   bryn och brynIhop (tal) går före brynLage. blink (0–1) är scenens korta tickblinkning.
   *   huvudUndan { bratte, skarm, harBak } flyttar undan hatt och hår (huvudUndan i kontroll.js).
   *   vy (grader runt figuren), kameraHojd (grader uppifrån), zoom, sikte [x, y, z], skift (hela bilden så många
   *   meter neråt), helfigur, och baraMunnen: närbild på
   *   munnen med händer och armar dolda.
   */
  visaPoser(poser, val = {}) {
    const figur = this.L.figur, kl = val.kroppLage || null, ansikte = this.huvud.ansikte, hv = this.huvud.grupp;
    stallOverkropp([this.kropp.ov, this.huvud.fast], kl, figur);
    stallArm(this.H, poser.H, 1, kl, figur);
    stallArm(this.Vh, poser.V, -1, kl, figur);
    const blick = val.blickLage || BLICK_FRAM, bryn = val.brynLage || BRYN_VILA;
    stallOgon(ansikte, val.spegel ? { x: -blick.x, y: blick.y } : blick, val.blink || 0, val.blinkLage, this.L.ansikte.oga);
    stallBryn(ansikte, val.bryn != null ? val.bryn : bryn.lyft, val.brynIhop != null ? val.brynIhop : bryn.ihop);
    stallHuvud(hv, val.huvudLage || HUVUD_RAKT, figur);
    undanVidHuvud(hv, val.huvudUndan);
    stallMun(ansikte, val.mun || MUNFORM.vila);
    this.H.grupp.visible = this.Vh.grupp.visible = !val.baraMunnen;
    this._riktaKameran(val);
    this.renderer.render(this.scen, this.kamera);
  }

  _riktaKameran(val) {
    const s = this.L.skala, golv = this.kropp.golv * s, hv = this.huvud.grupp;
    const bara = !!val.baraMunnen, hel = val.helfigur && !bara, vy = (val.vy || 0) * Math.PI / 180;
    let sikte = val.sikte ? val.sikte.map((x) => x * s) : hel ? [0, (golv + 0.5 * s) / 2 + 0.03, 0] : [0, 0.115, 0];
    if (bara && !val.sikte) {
      // munnens mitt ligger 0,056 m under huvudets mitt (se byggHuvud), i huvudets egen skala
      const hs = hv.scale.x, hp = hv.position;
      sikte = [hp.x * s, (hp.y - 0.056 * hs) * s, (hp.z + this.L.figur.huvudR[2] * 0.9 * hs) * s];
    }
    const hojd = (bara ? 0 : val.kameraHojd == null ? KAMERA_HOJD : val.kameraHojd) * Math.PI / 180;
    if (val.skift) sikte = [sikte[0], sikte[1] + val.skift, sikte[2]];
    this.kamera.position.set(sikte[0] + Math.sin(vy) * Math.cos(hojd) * KAMERA_AVSTAND, sikte[1] + Math.sin(hojd) * KAMERA_AVSTAND, sikte[2] + Math.cos(vy) * Math.cos(hojd) * KAMERA_AVSTAND);
    this.kamera.zoom = (val.zoom || 1) * (bara ? BARA_MUNNEN_ZOOM : hel ? 0.6 : 1.22);
    this.kamera.lookAt(sikte[0], sikte[1], sikte[2]);
    this.kamera.updateProjectionMatrix();
  }

  /**
   * Rita tidslinjen tl vid tiden t. val som i visaPoser, och dessutom spegel (vänsterhänt
   * visning) och munAv (munnen i vila). Värden i val går före tidslinjens spår.
   */
  visa(tl, t, val = {}) {
    const rak = bildruta(tl, t), ruta = val.spegel ? speglaBildruta(rak) : rak;
    // Tidslinjens ögonlock går före tickblinkningen, så att figuren inte blinkar dubbelt.
    const blink = val.blinkLage == null && blinkarNara(tl, t) ? 0 : tickBlink(t);
    this.visaPoser({ H: ruta.H, V: ruta.V }, Object.assign({
      blink, mun: val.munAv ? null : ruta.mun, brynLage: ruta.bryn, huvudLage: ruta.huvud,
      blickLage: rak.blick, blinkLage: ruta.blink, kroppLage: ruta.kropp,
    }, val));
  }

  /** Figuren i vila, för porträtt och provning av kläder. */
  visaVila(val = {}) {
    const vila = kompilera(VILORECEPT, { figur: this.L.figur });
    this.visaPoser({ H: poseVid(vila.H, 0), V: poseVid(vila.V, 0) }, val);
  }

  stang() {
    for (const f of this._figurer.values()) frigor(f.figur);
    this._figurer.clear();
    if (!this.delad) this.renderer.dispose();
  }
}
