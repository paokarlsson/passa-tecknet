/* Rutnätet: upp till fyra tecknare i en enda WebGL-duk. */
import * as THREE from './three.js';
import { TeckenScen } from './scen.js';

/**
 * Indelningen av en duk på b x h CSS-pixlar i ett 2x2-rutnät. Ruta 0 är uppe till vänster,
 * 1 uppe till höger, 2 nere till vänster, 3 nere till höger. x och y räknas som i gl.viewport,
 * alltså y nedifrån. Udda mått ger vänster kolumn och övre rad den mindre halvan. Rutorna täcker
 * duken exakt och överlappar inte. Varje ruta har sitt eget aspektförhållande (aspekt = b / h).
 */
export function rutnatsRutor(b, h) {
  const b0 = Math.floor(b / 2), h0 = Math.floor(h / 2);
  const bredd = [b0, b - b0], hojd = [h0, h - h0];       // [vänster, höger], [övre, nedre]
  const rutor = [];
  for (let i = 0; i < 4; i++) {
    const kol = i % 2, rad = Math.floor(i / 2);
    const rb = bredd[kol], rh = hojd[rad];
    rutor.push({ x: kol ? b0 : 0, y: rad ? 0 : h - h0, b: rb, h: rh, aspekt: rh > 0 ? rb / rh : 1 });
  }
  return rutor;
}

/**
 * Fyra TeckenScen som delar en renderare (en WebGL-kontext), var och en med egen scen, figur
 * och kamera. Varje figur ritas i sin ruta av rutnatsRutor med setViewport och setScissor,
 * och kamerans aspekt följer rutan.
 *
 *   const r = new TeckenRutnat(canvas, { bredd, hojd, dpr, utseenden: [u0, u1, u2, u3] });
 *   r.visa([{ tl, t, val }, { tl, t, val }, ...]);   // högst fyra, null eller saknad ruta lämnas tom
 *   r.storlek(b, h, dpr); r.utseende(i, u); r.stang();
 *
 * tl ska vara kompilerad för rutans tecknare: kompilera(recept, { figur: r.rutor[i].L.figur }).
 * val är som i TeckenScen.visa. val.skapaRenderer(canvas) kan ersätta WebGLRenderer, till
 * exempel i tester.
 */
export class TeckenRutnat {
  constructor(canvas, val = {}) {
    const skapa = val.skapaRenderer || ((c) => new THREE.WebGLRenderer({ canvas: c, antialias: true, alpha: true, preserveDrawingBuffer: true }));
    this.canvas = canvas;
    this.renderer = skapa(canvas);
    this.renderer.autoClear = false;
    const u = val.utseenden || [];
    this.rutor = [0, 1, 2, 3].map((i) => new TeckenScen(canvas, { renderer: this.renderer, utseende: u[i] || u[0] || {}, bredd: 1, hojd: 1 }));
    this.storlek(val.bredd || canvas.clientWidth || 360, val.hojd || canvas.clientHeight || 360, val.dpr);
  }
  /** Byt tecknare i ruta i. Returnerar L som TeckenScen.utseende. */
  utseende(i, u) { return this.rutor[i].utseende(u); }
  storlek(b, h, dpr) {
    this.renderer.setPixelRatio(dpr || Math.min(2, globalThis.devicePixelRatio || 1));
    this.renderer.setSize(b, h, false);
    this.bredd = b; this.hojd = h;
    this.indelning = rutnatsRutor(b, h);
    this.indelning.forEach((r, i) => this.rutor[i].storlek(Math.max(1, r.b), Math.max(1, r.h)));
  }
  /** Rita upp till fyra figurer. lista[i] = { tl, t, val } eller null för tom ruta. */
  visa(lista = []) {
    if (lista.length > 4) throw new Error('TeckenRutnat: högst fyra figurer');
    const R = this.renderer;
    R.setScissorTest(true);
    R.setViewport(0, 0, this.bredd, this.hojd); R.setScissor(0, 0, this.bredd, this.hojd);
    R.clear();
    this.indelning.forEach((r, i) => {
      const p = lista[i];
      if (!p || !p.tl) return;
      R.setViewport(r.x, r.y, r.b, r.h);
      R.setScissor(r.x, r.y, r.b, r.h);
      this.rutor[i].visa(p.tl, p.t || 0, p.val || {});
    });
    R.setScissorTest(false);
    R.setViewport(0, 0, this.bredd, this.hojd);
  }
  stang() {
    for (const s of this.rutor) s.stang();
    this.renderer.dispose();
  }
}
